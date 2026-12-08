import { broadcastState } from "@/lib/broadcast";
import { deviceHashFrom } from "@/lib/device";
import { err, NO_DEVICE, ok, SERVER_ERROR } from "@/lib/http";
import { validateName } from "@/lib/queue/validation";
import { supabaseServer } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

// F2.1: create a PENDING entry with server join time.
// F2.2: one active entry per device — enforced by a unique index in the DB.
export async function POST(req: Request) {
  const hash = deviceHashFrom(req);
  if (!hash) return NO_DEVICE();

  const body = await req.json().catch(() => ({}));
  const name = validateName(body?.name);
  if (!name.ok) return err(400, "invalid_name", name.error);

  const { error } = await supabaseServer().rpc("join_queue", { p_device_hash: hash, p_name: name.value });
  if (error) {
    if (error.code === "23505") {
      return err(409, "already_active", "You're already in the queue on this device.");
    }
    return SERVER_ERROR(error);
  }
  await broadcastState(); // lets admins see the new pending request
  return ok({ ok: true }, 201);
}
