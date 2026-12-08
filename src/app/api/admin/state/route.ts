import { requireAdmin } from "@/lib/admin-auth";
import { toAdminState } from "@/lib/admin-state";
import { ok, SERVER_ERROR } from "@/lib/http";
import { loadSnapshot } from "@/lib/queue-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    return ok(toAdminState(await loadSnapshot()));
  } catch (e) {
    return SERVER_ERROR(e);
  }
}
