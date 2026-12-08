# Town Hall Queue — Product Requirements

> **For Claude:** This file defines *what* to build and *how we know it's done*. Tech stack, architecture and tooling are defined in a separate file — follow that one for implementation choices. Each feature has an ID (e.g. `F3.2`) and testable acceptance criteria (AC). A feature is complete only when **all** of its AC pass. Items in [§9 Defaults](#9-defaults-chosen-for-unspecified-details) are reasonable choices made where the owner didn't specify; flag them if something conflicts.

---

## 1. Overview

A web app that runs a speaking queue for a live event, like a town hall. Attendees scan a QR code shown on a big screen, enter their name on their phone, and request to join the line. An admin approves requests, manages the order, and runs a timed speaking slot for each person.

### 1.1 Goals
- Attendees can join the line from their phone in under 30 seconds with no account.
- Everyone in the room can see who is speaking, how much time is left, and who is next.
- One admin can moderate the line and run the timer from a single page.

### 1.2 Users
| Role | Device | Access |
|---|---|---|
| **Attendee** | Their phone | Scans QR code; no login |
| **Display** | Big screen / projector | Public page, view-only |
| **Admin** | Laptop or tablet | `/admin`, unlocked with a shared code |

### 1.3 Scope
- **One event / one queue at a time.** No multiple rooms or events.
- Branding (logo, colors) will be added later. Build with a theme that's easy to swap (centralized colors, logo slot in the header).

---

## 2. Glossary

| Term | Meaning |
|---|---|
| **Pending list** | People who asked to join and are waiting for admin approval. |
| **Line** (queue) | Approved people waiting to speak, in order. Position 1 is next. |
| **Now Speaking** | The single person whose slot is active. They are no longer in the line. |
| **Slot** | One person's speaking turn, from **Start** until it is ended. |
| **Join time** | Timestamp recorded when a person enters the pending list (or when an admin adds them). Used for ordering. |
| **Device** | A phone/browser, identified by a token stored in that browser. |

---

## 3. Routes

| Route | Who | Purpose |
|---|---|---|
| `/` | Display | Big-screen page: QR code, instructions, timer, Now Speaking, live line |
| `/join` | Attendee | Phone page the QR code points to |
| `/admin` | Admin | Code entry, then the admin dashboard |

---

## 4. Participant lifecycle

Every participant is in exactly one state at a time:

```
             (attendee joins)                 (admin approves)
  [none] ───────────────────► PENDING ─────────────────────► IN_LINE
                                 │  │                          │   │
               (attendee leaves) │  │ (admin rejects)          │   │ (admin clicks Start
                                 ▼  ▼                          │   │  while they're #1)
                              LEFT  REJECTED                   │   ▼
                                                               │  SPEAKING
           (admin adds a name directly) ──────► IN_LINE        │   │
                                                               │   │ (next Start, End slot,
           (attendee leaves / admin removes) ◄─────────────────┘   │  or Clear all)
                         LEFT / REMOVED                            ▼
                                                                 DONE
```

- `REJECTED`, `REMOVED`, `LEFT` and `DONE` are terminal for that entry. The device can join again, creating a **new** entry with a new join time.
- **Clear all** (F5.9) moves everyone to a terminal state.

---

## 5. Features

### F1 — Display page (`/`)

**F1.1 Layout.** The page shows, all visible without scrolling on a 1920×1080 screen:
- Header with org logo placeholder and event title
- QR code linking to `/join`
- Short join instructions
- Now Speaking name
- Timer
- Total in line
- The live line, in order

**AC**
- [ ] All elements above are visible at 1920×1080 with no scrolling when the line has ≤ 10 people.
- [ ] With more than 10 people the line area scrolls or truncates with "+N more" — the rest of the page does not move.
- [ ] Text is readable from across a room (names ≥ 28px, timer ≥ 120px at 1080p).
- [ ] The page has no admin controls and no way to navigate to `/admin`.

**F1.2 QR code.** Encodes the full absolute URL of `/join` for the current deployment.

**AC**
- [ ] Scanning the QR code with a standard iOS and Android camera app opens `/join`.
- [ ] The URL is derived from the deployed origin (not hard-coded to localhost).

**F1.3 Instructions.** Concise, numbered steps, for example:
1. Scan the QR code with your phone camera
2. Enter your name and tap **Join the Line**
3. Keep the page open — it will show your place in line

**AC**
- [ ] 3 steps or fewer, ≤ 12 words each.

**F1.4 Live line.** Shows only **approved** people (`IN_LINE`), numbered from 1, in queue order. Pending people are not shown.

**AC**
- [ ] Approving, adding, removing, leaving, reordering, or starting a slot is reflected on the display within 2 seconds without a page refresh.
- [ ] Pending people never appear on the display.
- [ ] When the line is empty, shows: "No one in line yet. Scan the QR code to join!"

**F1.5 Total in line.** e.g. "5 in line". Counts `IN_LINE` only (not pending, not Now Speaking).

**AC**
- [ ] Count always equals the number of names in the live line.

**F1.6 Now Speaking.** Shows the current speaker's name near the timer. When no slot is active, shows nothing or a neutral placeholder (e.g. "Up next: [name #1]" or "—").

**AC**
- [ ] Name appears within 2 seconds of the admin clicking Start.
- [ ] Name clears within 2 seconds of the slot ending (End slot, Clear all) or is replaced on the next Start.

**F1.7 Timer display.** Counts down in `M:SS` from the current slot's duration.

Visual behavior *(revised by owner, 2026-12-07 — replaces the original halfway color fade)*:
- The timer sits in a tile with the **same white background as the other tiles** and a **thick border**.
- **More than 0:30 remaining:** border and digits in the normal (brand) color.
- **At ≤ 0:30 remaining:** border and digits turn **red immediately** (no fade); the **border flashes** (on/off about once per second) while the digits stay solid.
- **At 0:00:** stops at `0:00`, red and flashing (see §9), and does **not** advance to the next person.
- **Paused:** stops counting, stops flashing (stays red if ≤ 0:30), and shows a "Paused" label.
- **No active slot:** shows the configured duration in the normal color (see §9).

**AC**
- [ ] With a 2:00 slot, border and digits stay the normal color until 0:31 and turn red at 0:30.
- [ ] Flashing begins at 0:30 and not before. For a slot of 30 seconds or less, it is red and flashes from the start.
- [ ] Adding time that takes the remaining time above 0:30 returns the tile to the normal color.
- [ ] Timer never shows negative values.
- [ ] Display, admin page, and any other open display stay within 1 second of each other. Refreshing the display mid-slot shows the correct remaining time (timer state lives on the server, not the page).
- [ ] When time reaches 0:00, the Now Speaking person and the line stay unchanged until the admin acts.

---

### F2 — Attendee phone page (`/join`)

Mobile-first. Must work on current iOS Safari and Android Chrome at 360px wide.

**F2.1 Join form.** One name field and a **Join the Line** button.

**AC**
- [ ] Name is required. Leading/trailing spaces are trimmed; empty or whitespace-only names show an inline error and are not submitted.
- [ ] Max 40 characters (input stops at 40).
- [ ] Submitting creates a `PENDING` entry with the server's current time as join time.
- [ ] The button is disabled while submitting (no double submits).

**F2.2 One spot per device.** A device can have at most one active (`PENDING`, `IN_LINE`, or `SPEAKING`) entry.

**AC**
- [ ] After joining, refreshing the page or closing and reopening the browser tab returns to that entry's current status screen — not the join form.
- [ ] A device with an active entry cannot create a second one (the join form is not shown; the API also rejects it).
- [ ] Once the entry reaches a terminal state, the device may join again.

**F2.3 Status screens.** Each state has its own screen that updates live (within 2 seconds, no refresh):

| State | Screen shows | Actions |
|---|---|---|
| `PENDING` | "Waiting for approval…" and their name | **Leave** |
| `IN_LINE` | "You are **Nth** in line" (ordinal: 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st…). At position 1: "You're next!" | **Leave the Line** |
| `SPEAKING` | "It's your turn!" (and optionally the remaining time) | — |
| `DONE` | "Thanks for speaking!" | **Join the Line Again** |
| `REJECTED` | "Your request wasn't approved." | **Try Again** |
| `REMOVED` | "You've been removed from the line." | **Join the Line Again** |
| `LEFT` | Returns to the join form (name pre-filled) | — |

**AC**
- [ ] Position updates live as people ahead leave, are removed, start speaking, or as the admin reorders.
- [ ] Ordinals are correct for 1–100, including 11th, 12th, 13th, 111th-style edge cases.
- [ ] "Leave" asks for confirmation ("Leave the line? You'll lose your spot.") before acting.
- [ ] After leaving, the person disappears from the display and admin within 2 seconds.
- [ ] Rejoin buttons open the join form with the previous name pre-filled; rejoining creates a new entry with a new join time (goes to the back by join-time rules).
- [ ] If the admin clicks **Clear all**, every active phone shows the join form (or a neutral "The line was reset" message with a Join button).

---

### F3 — Admin access (`/admin`)

**F3.1 Code entry.** Visiting `/admin` without being unlocked shows a single code field and **Enter** button.

**AC**
- [ ] The admin code is a single shared code set via environment variable. It is never sent to or stored in client code.
- [ ] Wrong code shows "Incorrect code" and does not reveal any queue data.
- [ ] Correct code shows the dashboard.
- [ ] Every admin action is verified on the server. Calling admin endpoints without a valid admin session fails, even if someone crafts the request by hand.
- [ ] Repeated wrong attempts are rate-limited (e.g. 5 per minute per client).

**F3.2 Session.** The admin stays unlocked until they log out or close the browser.

**AC**
- [ ] Refreshing `/admin` keeps the admin logged in.
- [ ] Closing the browser and reopening `/admin` asks for the code again.
- [ ] Multiple admins may be logged in at the same time on different devices; all see the same live state.

**F3.3 Logout.** A **Logout** button ends the admin session and redirects to `/`.

**AC**
- [ ] After logout, going back to `/admin` shows the code entry screen.

---

### F4 — Admin: Pending list

**F4.1 View pending.** Lists all `PENDING` entries sorted by join time (oldest first), each showing name and join time (e.g. "7:42 PM" or "3 min ago").

**AC**
- [ ] New requests appear within 2 seconds without refresh.
- [ ] A count badge shows the number pending.

**F4.2 Approve.** Moves the person to `IN_LINE`, placed by **join time** (see §6 Ordering rules).

**AC**
- [ ] After approval the person appears in the line at the correct position and leaves the pending list.
- [ ] Their phone changes to "You are Nth in line" within 2 seconds.

**F4.3 Reject.** Moves the person to `REJECTED`.

**AC**
- [ ] No confirmation required (it's reversible — they can rejoin).
- [ ] Their phone shows the rejected screen within 2 seconds.

**F4.4 (Nice-to-have) Approve all.** Approves all pending in join-time order. Not required for v1.

---

### F5 — Admin: Line management

**F5.1 View line.** Shows all `IN_LINE` entries in order with position number, name, join time, and a marker if the admin added them.

**F5.2 Add a name.** Text field + **Add** button. Goes straight to `IN_LINE` (no approval), with join time = now.

**AC**
- [ ] Same name validation as F2.1.
- [ ] Added person is placed by join-time rules (normally the back of the line).
- [ ] Admin-added entries have no phone attached; they appear on the display like anyone else.

**F5.3 Remove.** Each line entry has a **Remove** button. Moves the person to `REMOVED`.

**AC**
- [ ] Confirmation required ("Remove [name] from the line?").
- [ ] Display and the person's phone update within 2 seconds.

**F5.4 Reorder (drag and drop).** The admin can drag any entry to any position.

**AC**
- [ ] Dropping an entry updates the order on the admin page, display, and every affected phone within 2 seconds.
- [ ] The new order persists across refreshes and is the order used by Start.
- [ ] Works with mouse on desktop and with touch on a tablet.
- [ ] If two admins reorder at the same time, the final order is consistent across all screens (last write wins is acceptable).

**F5.5 Start.** Takes the person at position 1, sets them to `SPEAKING`, and starts the timer at the configured duration.

**AC**
- [ ] Disabled when the line is empty.
- [ ] Whoever was previously `SPEAKING` (if any) becomes `DONE`.
- [ ] Everyone remaining in the line moves up one position everywhere.
- [ ] The admin page shows Now Speaking and the timer, matching the display.
- [ ] After the timer reaches 0:00, nothing changes until the admin clicks Start (or End slot) again.
- [ ] If clicked while a slot is still running, it ends the current slot and starts the next one (see §9 for confirm behavior).

**F5.6 Pause / Resume.** Freezes and resumes the countdown.

**AC**
- [ ] Only enabled during an active slot with time remaining.
- [ ] Remaining time is identical before pausing and after resuming.
- [ ] Display shows "Paused" while paused.

**F5.7 End slot early.** Stops the timer and moves the speaker to `DONE`. Does not start the next person.

**AC**
- [ ] Only enabled while someone is `SPEAKING`.
- [ ] Display clears Now Speaking; the speaker's phone shows "Thanks for speaking!"

**F5.8 Reset timer.** Restarts the current slot's countdown from the full duration it started with.

**AC**
- [ ] Only enabled while someone is `SPEAKING`.
- [ ] Color and flashing return to the start-of-slot state (normal color unless the slot is 0:30 or shorter).
- [ ] If paused, the timer stays paused at the full duration (see §9).

**F5.9 Add time.** Adds 30 seconds to the current slot.

**AC**
- [ ] Only enabled while someone is `SPEAKING` (including at 0:00).
- [ ] Adding time at 0:00 restarts the countdown from 0:30.
- [ ] The red/flash rule is re-evaluated against the new remaining time (so the tile may return to the normal color).

**F5.10 Clear all.** Empties the pending list and line, and ends any active slot.

**AC**
- [ ] Requires confirmation that names the effect ("Clear the line, the pending list, and the current speaker? This can't be undone.").
- [ ] Afterwards, the display shows the empty-line message, and all phones return to the join form or a reset message.
- [ ] The timer duration setting is kept.

---

### F6 — Admin: Timer settings

**F6.1 Set duration.** The admin can set the slot duration in minutes and seconds.

**AC**
- [ ] Allowed range 0:15 to 30:00. Values outside the range show an inline error and aren't saved.
- [ ] Saved value persists across refreshes and server restarts.
- [ ] Changing the duration during an active slot does **not** affect that slot; it applies from the next Start.
- [ ] When no slot is active, the display's idle timer shows the new duration within 2 seconds.

---

## 6. Ordering rules

1. **Pending list** is always sorted by join time, oldest first.
2. **Join time** is set by the server when a person enters pending, or when the admin adds them. It does not change on approval.
3. **On approval**, the person is inserted into the line by join time: directly **before the first person in the current line whose join time is later than theirs**. If there is none, they go to the end.
   - This respects earlier joiners even if they're approved late (e.g. A joins at 7:00, B at 7:01; B is approved first; when A is approved, A goes ahead of B).
   - After a manual reorder, the rule still scans the **current** line order and inserts before the first later joiner it finds.
4. **Admin-added** people follow rule 3 with join time = time added (normally the end of the line).
5. **Manual reorder** overrides everything else; existing positions are not re-sorted by join time afterwards.
6. **Start** always takes position 1 of the current line order.

**AC**
- [ ] A at 7:00, B at 7:01, C at 7:02 all pending. Approve C, then A, then B → line is A, B, C.
- [ ] Line is A(7:00), C(7:02). Admin drags C above A → C, A. Then B(7:01) is approved → B goes before the first later joiner in current order, which is C → B, C, A.
- [ ] Admin adds "D" at 7:05 while E (7:03) is still pending → D is at the end; approving E then places E before D.

---

## 7. Real-time and reliability requirements

- All views (display, admin, phones) reflect changes within **2 seconds** without manual refresh.
- Queue state, timer state and settings are stored on the server; any page can be refreshed at any time and show correct state.
- If a page loses connection, it shows a subtle "Reconnecting…" indicator and resyncs on reconnect.
- Timer is computed from server-stored values (e.g. start time, duration, paused remaining) so every screen agrees and refreshes don't reset it.
- Supports at least **200** simultaneous attendee phones and a line of at least **100** people.

**AC**
- [ ] Kill and restore network on a phone for 30 seconds → it resyncs to correct status and position within 5 seconds of reconnecting.
- [ ] Two displays open side by side show identical line and timer (±1s).

---

## 8. Out of scope (v1)

- User accounts or authentication for attendees
- Multiple simultaneous events/rooms
- Notifications (SMS, push, email)
- History, analytics, or exporting the queue
- Profanity filtering (the admin approval step handles this)
- Final branding (placeholders only; owner will add)

---

## 9. Defaults chosen for unspecified details

These weren't specified. They're reasonable defaults — change them here if needed.

| Item | Default |
|---|---|
| Default slot duration | 2:00 |
| Max name length | 40 characters |
| Timer at 0:00 | Stays at `0:00`, red border and digits, keeps flashing until the admin acts |
| Idle timer (no active slot) | Shows configured duration in normal color |
| Start while a slot is running | Allowed; asks "End [name]'s slot and start the next person?" |
| Reset timer while paused | Resets to full duration and stays paused |
| Add time increment | +30 seconds |
| Leave confirmation on phone | Yes |
| Speaker's phone at 0:00 | Shows "Time's up — please wrap up" |
| Display line overflow | Show first 10, then "+N more" |
| Duplicate names | Allowed (different people can share a name) |

---

## 10. Definition of Done (whole app)

- [ ] Every AC in §5–§7 passes.
- [ ] Full flow works end to end on a real phone: scan QR → join → approved → position updates → Start → "It's your turn!" → slot ends → "Thanks for speaking!" → rejoin.
- [ ] Admin flow works end to end: enter code → approve/reject → add name → drag to reorder → set duration → Start / Pause / Add time / Reset / End slot → Clear all → Logout lands on `/`.
- [ ] No admin data or actions are reachable without the code (verified by calling admin endpoints directly).
- [ ] Display page tested at 1920×1080 and 1280×720; phone page tested at 360px and 430px widths.
- [ ] Brand colors and logo can be changed in one place.
