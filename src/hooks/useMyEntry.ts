"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MeResponse } from "@/lib/api-types";
import { deviceFetch } from "@/lib/device-client";

const POLL_MS = 2000;

/**
 * Keeps this device's entry in sync with the server.
 * Polls every 2s, and refetches immediately when the tab becomes visible or
 * the network comes back. `offline` drives the "Reconnecting…" indicator.
 */
export function useMyEntry() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [offline, setOffline] = useState(false);
  /** serverNow - Date.now() at last fetch, to sync timers to the server clock. */
  const clockOffset = useRef(0);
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

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refresh);
    };
  }, [refresh]);

  return { me, offline, refresh, clockOffset };
}
