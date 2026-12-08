"use client";
import { useCallback, useRef, useState } from "react";
import type { PublicState } from "@/lib/api-types";
import { useLiveSync } from "./useLiveSync";

/** Display page state: applies broadcasts directly, refetches as fallback. */
export function usePublicState() {
  const [state, setState] = useState<PublicState | null>(null);
  const [offline, setOffline] = useState(false);
  const clockOffset = useRef(0);

  const apply = useCallback((s: PublicState) => {
    setState((prev) => {
      // Ignore out-of-order messages (older version than what we have).
      if (prev && s.version < prev.version) return prev;
      clockOffset.current = s.serverNow - Date.now();
      return s;
    });
  }, []);

  const resync = useCallback(async () => {
    try {
      const res = await fetch("/api/public-state", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      apply(await res.json());
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [apply]);

  const { connected } = useLiveSync(resync, (s) => {
    apply(s);
    setOffline(false);
  });

  return { state, offline, connected, clockOffset };
}
