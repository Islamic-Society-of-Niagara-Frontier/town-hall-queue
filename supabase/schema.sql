-- =====================================================================
-- Town Hall Queue — Supabase schema
-- Paste the whole file into the Supabase SQL Editor and Run.
-- Safe to re-run: tables use IF NOT EXISTS, functions use CREATE OR REPLACE.
--
-- Security model: there are no end-user accounts (attendees are anonymous,
-- admin uses a shared code checked by the Next.js server). RLS is ENABLED on
-- every table with NO policies, so the public anon key can read/write nothing.
-- Only the Next.js server (service_role key, server-side only) touches data.
-- =====================================================================

-- ---------- Types ----------
do $$ begin
  create type entry_status as enum
    ('PENDING','IN_LINE','SPEAKING','DONE','REJECTED','REMOVED','LEFT','CLEARED');
exception when duplicate_object then null; end $$;

-- ---------- Tables ----------
create table if not exists entries (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 40),
  device_hash  text,                          -- sha256(device token); null for admin-added
  status       entry_status not null default 'PENDING',
  join_time    timestamptz not null default now(),
  position     integer,                       -- only meaningful while IN_LINE
  admin_added  boolean not null default false,
  updated_at   timestamptz not null default now()
);

-- One active spot per device (F2.2), enforced by the database.
create unique index if not exists entries_one_active_per_device
  on entries (device_hash)
  where device_hash is not null and status in ('PENDING','IN_LINE','SPEAKING');

create index if not exists entries_active_idx
  on entries (status, position, join_time)
  where status in ('PENDING','IN_LINE','SPEAKING');

create index if not exists entries_device_idx on entries (device_hash, join_time desc);

-- Single-row table holding settings + timer state.
create table if not exists app_state (
  id                         smallint primary key default 1 check (id = 1),
  duration_s                 integer not null default 120 check (duration_s between 15 and 1800),
  speaker_id                 uuid references entries(id) on delete set null,
  slot_total_ms              integer,      -- full length of current slot (incl. added time)
  timer_anchor_at            timestamptz,  -- when the countdown last (re)started running
  timer_anchor_remaining_ms  integer,      -- remaining ms at timer_anchor_at (or frozen value while paused)
  timer_paused               boolean not null default false,
  version                    bigint not null default 0,
  updated_at                 timestamptz not null default now()
);
insert into app_state (id) values (1) on conflict (id) do nothing;
-- Original length of the current slot (before any "Add time"), used by Reset.
alter table app_state add column if not exists slot_base_ms integer;

-- Failed admin login attempts, for rate limiting (serverless has no shared memory).
create table if not exists admin_login_attempts (
  ip  text not null,
  at  timestamptz not null default now()
);
create index if not exists admin_login_attempts_idx on admin_login_attempts (ip, at);

-- ---------- RLS: enabled, no policies => anon/authenticated get nothing ----------
alter table entries              enable row level security;
alter table app_state            enable row level security;
alter table admin_login_attempts enable row level security;

-- Table privileges: newer Supabase projects don't auto-grant new tables, so be
-- explicit. Server role gets full access; public roles get none (belt + braces).
revoke all on table entries, app_state, admin_login_attempts from anon, authenticated;
grant select, insert, update, delete on table entries, app_state, admin_login_attempts to service_role;

-- =====================================================================
-- Functions (called only by the server with the service_role key)
-- =====================================================================

-- Snapshot of everything active, plus the database clock.
create or replace function get_state()
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'now',   (extract(epoch from now()) * 1000)::bigint,
    'state', (select to_jsonb(s) from app_state s where id = 1),
    'entries', coalesce((
      select jsonb_agg(to_jsonb(e) - 'device_hash' order by e.position nulls last, e.join_time)
      from entries e
      where e.status in ('PENDING','IN_LINE','SPEAKING')
    ), '[]'::jsonb)
  );
$$;

-- Attendee joins (creates a PENDING entry with server join time).
-- Raises unique_violation if the device already has an active entry.
create or replace function join_queue(p_device_hash text, p_name text)
returns jsonb language plpgsql as $$
declare e entries;
begin
  insert into entries (name, device_hash, status)
  values (p_name, p_device_hash, 'PENDING')
  returning * into e;
  return to_jsonb(e) - 'device_hash';
end $$;

-- Attendee's most recent entry (any status) with live 1-based rank if IN_LINE,
-- the DB clock, and the timer state while this device is SPEAKING.
create or replace function get_my_entry(p_device_hash text)
returns jsonb language sql stable as $$
  with e as (
    select * from entries where device_hash = p_device_hash
    order by join_time desc limit 1
  )
  select jsonb_build_object(
    'now', (extract(epoch from now()) * 1000)::bigint,
    'entry', (
      select (to_jsonb(e) - 'device_hash') || jsonb_build_object(
        'rank', case when e.status = 'IN_LINE' then (
          select count(*) + 1 from entries o
          where o.status = 'IN_LINE'
            and (o.position < e.position or (o.position = e.position and o.join_time < e.join_time))
        ) end)
      from e
    ),
    'state', (
      select to_jsonb(s) from app_state s
      where s.id = 1 and exists (select 1 from e where e.status = 'SPEAKING')
    )
  );
$$;

-- Attendee leaves (PENDING or IN_LINE -> LEFT). Bumps version so a concurrent
-- admin commit based on stale data is rejected and retried.
create or replace function leave_queue(p_device_hash text)
returns boolean language plpgsql as $$
declare n integer;
begin
  perform 1 from app_state where id = 1 for update;
  update entries set status = 'LEFT', position = null, updated_at = now()
   where device_hash = p_device_hash and status in ('PENDING','IN_LINE');
  get diagnostics n = row_count;
  if n > 0 then
    update app_state set version = version + 1, updated_at = now() where id = 1;
  end if;
  return n > 0;
end $$;

-- Apply an admin change atomically with optimistic concurrency.
--   p_entries: [{id, name?, status, position, join_time?, admin_added?}, ...]
--              rows with an unknown id are inserted (admin "Add a name").
--   p_state:   app_state fields to set (null = leave as is) or null.
-- Raises 'stale_version' (SQLSTATE P0001) if someone else committed first.
create or replace function commit_admin_change(p_expected_version bigint, p_entries jsonb, p_state jsonb)
returns bigint language plpgsql as $$
declare cur bigint; r record;
begin
  select version into cur from app_state where id = 1 for update;
  if cur <> p_expected_version then
    raise exception 'stale_version';
  end if;

  for r in select * from jsonb_to_recordset(coalesce(p_entries, '[]'::jsonb))
      as x(id uuid, name text, status entry_status, position integer,
           join_time timestamptz, admin_added boolean)
  loop
    -- Update existing rows; insert only genuinely new ones. (An upsert would
    -- fail NOT NULL on `name` for existing rows, since only status/position are sent.)
    update entries set status = r.status, position = r.position, updated_at = now()
     where id = r.id;
    if not found then
      insert into entries (id, name, status, position, join_time, admin_added, device_hash)
      values (r.id, r.name, r.status, r.position, coalesce(r.join_time, now()), coalesce(r.admin_added, false), null);
    end if;
  end loop;

  if p_state is not null then
    update app_state set
      duration_s                = case when p_state ? 'duration_s' then (p_state->>'duration_s')::int else duration_s end,
      speaker_id                = case when p_state ? 'speaker_id' then (p_state->>'speaker_id')::uuid else speaker_id end,
      slot_base_ms              = case when p_state ? 'slot_base_ms' then (p_state->>'slot_base_ms')::int else slot_base_ms end,
      slot_total_ms             = case when p_state ? 'slot_total_ms' then (p_state->>'slot_total_ms')::int else slot_total_ms end,
      timer_anchor_at           = case when p_state ? 'timer_anchor_at' then to_timestamp((p_state->>'timer_anchor_at')::bigint / 1000.0) else timer_anchor_at end,
      timer_anchor_remaining_ms = case when p_state ? 'timer_anchor_remaining_ms' then (p_state->>'timer_anchor_remaining_ms')::int else timer_anchor_remaining_ms end,
      timer_paused              = case when p_state ? 'timer_paused' then (p_state->>'timer_paused')::boolean else timer_paused end
    where id = 1;
  end if;

  update app_state set version = version + 1, updated_at = now() where id = 1 returning version into cur;
  return cur;
end $$;

-- Clear all (F5.10): every active entry becomes terminal; timer cleared; duration kept.
create or replace function clear_all()
returns bigint language plpgsql as $$
declare v bigint;
begin
  perform 1 from app_state where id = 1 for update;
  update entries set status = 'DONE', position = null, updated_at = now() where status = 'SPEAKING';
  update entries set status = 'CLEARED', position = null, updated_at = now() where status in ('PENDING','IN_LINE');
  update app_state set speaker_id = null, slot_base_ms = null, slot_total_ms = null, timer_anchor_at = null,
         timer_anchor_remaining_ms = null, timer_paused = false,
         version = version + 1, updated_at = now()
   where id = 1 returning version into v;
  return v;
end $$;

-- Admin login rate limit: returns true if this IP may attempt now.
create or replace function admin_login_allowed(p_ip text, p_max integer default 5)
returns boolean language sql stable as $$
  select count(*) < p_max from admin_login_attempts
   where ip = p_ip and at > now() - interval '1 minute';
$$;

create or replace function record_admin_login_failure(p_ip text)
returns void language sql as $$
  delete from admin_login_attempts where at < now() - interval '10 minutes';
  insert into admin_login_attempts (ip) values (p_ip);
$$;

-- ---------- Lock functions down to the server role ----------
revoke all on function get_state()                                   from public, anon, authenticated;
revoke all on function join_queue(text, text)                        from public, anon, authenticated;
revoke all on function get_my_entry(text)                            from public, anon, authenticated;
revoke all on function leave_queue(text)                             from public, anon, authenticated;
revoke all on function commit_admin_change(bigint, jsonb, jsonb)     from public, anon, authenticated;
revoke all on function clear_all()                                   from public, anon, authenticated;
revoke all on function admin_login_allowed(text, integer)            from public, anon, authenticated;
revoke all on function record_admin_login_failure(text)              from public, anon, authenticated;

grant execute on function get_state()                                to service_role;
grant execute on function join_queue(text, text)                     to service_role;
grant execute on function get_my_entry(text)                         to service_role;
grant execute on function leave_queue(text)                          to service_role;
grant execute on function commit_admin_change(bigint, jsonb, jsonb)  to service_role;
grant execute on function clear_all()                                to service_role;
grant execute on function admin_login_allowed(text, integer)         to service_role;
grant execute on function record_admin_login_failure(text)           to service_role;
