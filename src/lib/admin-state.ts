import "server-only";
import type { AdminEntry, AdminStateResponse } from "./api-types";
import { lineOf, pendingOf, speakerOf } from "./queue/reducers";
import type { Entry, Snapshot } from "./queue/types";

const slim = (e: Entry): AdminEntry => ({ id: e.id, name: e.name, joinTime: e.joinTime, adminAdded: e.adminAdded });

export function toAdminState(s: Snapshot): AdminStateResponse {
  const sp = speakerOf(s);
  return {
    serverNow: s.now,
    version: s.state.version,
    durationS: s.state.durationS,
    timer: s.state.timer,
    speaker: sp ? slim(sp) : null,
    pending: pendingOf(s.entries).map(slim),
    line: lineOf(s.entries).map(slim),
  };
}
