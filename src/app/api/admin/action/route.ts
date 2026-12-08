import { randomUUID } from "crypto";
import { requireAdmin } from "@/lib/admin-auth";
import { toAdminState } from "@/lib/admin-state";
import { broadcastState } from "@/lib/broadcast";
import type { AdminAction } from "@/lib/api-types";
import { err, ok, SERVER_ERROR } from "@/lib/http";
import { QueueError } from "@/lib/queue/ordering";
import * as R from "@/lib/queue/reducers";
import type { Change, Snapshot } from "@/lib/queue/types";
import { validateDuration } from "@/lib/queue/validation";
import { clearAll, loadSnapshot, runAdminAction } from "@/lib/queue-store";

export const dynamic = "force-dynamic";

const str = (v: unknown) => (typeof v === "string" && v.length <= 100 ? v : null);

/** Map a request body to a reducer. Returns null for unknown/invalid input. */
function reducerFor(a: AdminAction): ((s: Snapshot) => Change) | null {
  switch (a.type) {
    case "approve": { const id = str(a.id); return id ? (s) => R.approve(s, id) : null; }
    case "reject": { const id = str(a.id); return id ? (s) => R.reject(s, id) : null; }
    case "remove": { const id = str(a.id); return id ? (s) => R.remove(s, id) : null; }
    case "move": {
      const id = str(a.id);
      return id && Number.isInteger(a.toIndex) ? (s) => R.move(s, id, a.toIndex) : null;
    }
    case "add": {
      const newId = randomUUID();
      return (s) => R.addName(s, newId, typeof a.name === "string" ? a.name : "");
    }
    case "start": return R.start;
    case "pause": return R.pause;
    case "resume": return R.resume;
    case "endSlot": return R.endSlot;
    case "resetTimer": return R.resetTimer;
    case "addTime": return R.addTime;
    case "setDuration": {
      const v = validateDuration(a.minutes, a.seconds);
      if (!v.ok) throw new QueueError("invalid_duration", v.error, 400);
      return (s) => R.setDuration(s, v.value);
    }
    default: return null;
  }
}

// Every admin mutation goes through here; verified server-side (F3.1).
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const action = (await req.json().catch(() => null)) as AdminAction | null;
    if (!action || typeof action.type !== "string") return err(400, "bad_request", "Invalid action.");

    if (action.type === "clearAll") {
      await clearAll();
    } else {
      const reducer = reducerFor(action);
      if (!reducer) return err(400, "bad_request", "Invalid action.");
      await runAdminAction(reducer);
    }
    const snap = await loadSnapshot();
    await broadcastState(snap);
    return ok(toAdminState(snap));
  } catch (e) {
    if (e instanceof QueueError) return err(e.httpStatus, e.code, e.message);
    return SERVER_ERROR(e);
  }
}
