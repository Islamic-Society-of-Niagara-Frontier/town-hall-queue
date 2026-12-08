"use client";
import { useCallback, useRef, useState } from "react";
import type { MeResponse, PublicState } from "@/lib/api-types";
import { deviceFetch } from "@/lib/device-client";
import { useLiveSync } from "./useLiveSync";

/**
 * Keeps this device's entry in sync with the server.
 * On each realtime broadcast the phone updates its position locally when it
 * can (no request), and refetches /api/me only when the public snapshot can't
 * tell it what happened (e.g. rejected, removed, cleared). With ~200 phones
 * this keeps server load low. `offline` drives the "Reconnecting…" pill.
 */
export function useMyEntry() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [offline, setOffline] = useState(false);
  /** serverNow - Date.now(), to sync timers to the server clock. */
  const clockOffset = useRef(0);
  const meRef = useRef<MeResponse | null>(null);
  meRef.current = me;

  // Requests may overlap (poll + manual refresh); only the newest response wins.
  const seq = useRef(0);
  const applied = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const res = await deviceFetch("/api/me");
      if (!res.ok) throw new Error(String(res.status));
      const data: MeResponse = await res.json();
      if (mine < applied.current) return;
      applied.current = mine;
      clockOffset.current = data.serverNow - Date.now();
      setMe(data);
      setOffline(false);
    } catch {
      if (mine >= applied.current) setOffline(true);
    }
  }, []);

  /** Spread refetches over 0–400ms so 200 phones don't hit the server at once. */
  const jitteredRefresh = useCallback(() => {
    setTimeout(refresh, Math.random() * 400);
  }, [refresh]);

  const onBroadcast = useCallback(
    (s: PublicState) => {
      setOffline(false);
      const cur = meRef.current;
      const e = cur?.entry;
      // No active entry: nothing in the public snapshot concerns us.
      if (!cur || !e || !["PENDING", "IN_LINE", "SPEAKING"].includes(e.status)) return;

      const idx = s.line.findIndex((p) => p.id === e.id);
      if (idx >= 0) {
        // Approved, or position changed.
        setMe({ ...cur, serverNow: s.serverNow, entry: { ...e, status: "IN_LINE", rank: idx + 1 }, timer: undefined, durationS: undefined });
        return;
      }
      if (s.speaker?.id === e.id) {
        clockOffset.current = s.serverNow - Date.now();
        setMe({ ...cur, serverNow: s.serverNow, entry: { ...e, status: "SPEAKING", rank: null }, timer: s.timer, durationS: s.durationS });
        return;
      }
      // Still pending (or rejected/removed/done/cleared) — ask the server.
      jitteredRefresh();
    },
    [jitteredRefresh],
  );

  useLiveSync(refresh, onBroadcast);

  return { me, offline, refresh, clockOffset };
}
