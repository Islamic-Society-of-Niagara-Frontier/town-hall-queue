import { ok, SERVER_ERROR } from "@/lib/http";
import { toPublicState } from "@/lib/public-state";
import { loadSnapshot } from "@/lib/queue-store";

export const dynamic = "force-dynamic";

// Public, read-only: line (approved only), speaker, timer. No pending names.
export async function GET() {
  try {
    return ok(toPublicState(await loadSnapshot()));
  } catch (e) {
    return SERVER_ERROR(e);
  }
}
