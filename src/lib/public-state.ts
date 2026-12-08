import "server-only";
import type { PublicState } from "./api-types";
import { lineOf, speakerOf } from "./queue/reducers";
import type { Snapshot } from "./queue/types";

export function toPublicState(s: Snapshot): PublicState {
  const sp = speakerOf(s);
  return {
    serverNow: s.now,
    version: s.state.version,
    durationS: s.state.durationS,
    timer: s.state.timer,
    speaker: sp ? { id: sp.id, name: sp.name } : null,
    line: lineOf(s.entries).map((e) => ({ id: e.id, name: e.name })),
  };
}
