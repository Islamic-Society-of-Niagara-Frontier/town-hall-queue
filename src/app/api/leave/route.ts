import { broadcastState } from "@/lib/broadcast";
import { deviceHashFrom } from "@/lib/device";
import { NO_DEVICE, ok, SERVER_ERROR } from "@/lib/http";
import { supabaseServer } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

// F2.3: attendee leaves (PENDING or IN_LINE -> LEFT).
export async function POST(req: Request) {
  const hash = deviceHashFrom(req);
  if (!hash) return NO_DEVICE();
  const { data, error } = await supabaseServer().rpc("leave_queue", { p_device_hash: hash });
  if (error) return SERVER_ERROR(error);
  if (data) await broadcastState();
  return ok({ ok: true, left: Boolean(data) });
}
