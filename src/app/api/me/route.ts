import type { MeResponse } from "@/lib/api-types";
import { toTimer, type StateRow } from "@/lib/db-map";
import { deviceHashFrom } from "@/lib/device";
import { NO_DEVICE, ok, SERVER_ERROR } from "@/lib/http";
import { supabaseServer } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

// The device's most recent entry + live rank (F2.3).
export async function GET(req: Request) {
  const hash = deviceHashFrom(req);
  if (!hash) return NO_DEVICE();

  const { data, error } = await supabaseServer().rpc("get_my_entry", { p_device_hash: hash });
  if (error) return SERVER_ERROR(error);

  const e = data.entry;
  const state = data.state as StateRow | null;
  const res: MeResponse = {
    serverNow: Number(data.now),
    entry: e ? { id: e.id, name: e.name, status: e.status, rank: e.rank == null ? null : Number(e.rank) } : null,
    ...(state ? { timer: toTimer(state), durationS: state.duration_s } : {}),
  };
  return ok(res);
}
