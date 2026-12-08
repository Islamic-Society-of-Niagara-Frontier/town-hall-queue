import "server-only";
import { REALTIME_CHANNEL, REALTIME_EVENT } from "./api-types";
import { toPublicState } from "./public-state";
import { loadSnapshot } from "./queue-store";
import type { Snapshot } from "./queue/types";
import { supabaseServer } from "./supabase-server";

/**
 * Push the latest public state to every open page (display, admin, phones)
 * via Supabase Realtime. Sent over HTTP (no websocket needed on serverless).
 * Awaited by callers so the function isn't frozen before it sends.
 * Failures are logged, never thrown — pages also poll as a fallback.
 */
export async function broadcastState(snapshot?: Snapshot): Promise<void> {
  try {
    const snap = snapshot ?? (await loadSnapshot());
    const ch = supabaseServer().channel(REALTIME_CHANNEL);
    const res = await ch.httpSend(REALTIME_EVENT, toPublicState(snap));
    if (!res.success) console.error("broadcast failed", res);
  } catch (e) {
    console.error("broadcast error", e);
  }
}
