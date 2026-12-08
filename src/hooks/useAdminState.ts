"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminAction, AdminStateResponse } from "@/lib/api-types";

const POLL_MS = 2000;

/**
 * Admin dashboard state: polls /api/admin/state and runs actions via
 * /api/admin/action (which returns the fresh state).
 * A poll that started before a mutation is discarded so it can't undo an
 * optimistic update (e.g. a drag) with stale data.
 */
export function useAdminState() {
  const [data, setData] = useState<AdminStateResponse | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const clockOffset = useRef(0);
  const mutations = useRef(0);

  const accept = useCallback((d: AdminStateResponse) => {
    clockOffset.current = d.serverNow - Date.now();
    setData(d);
    setOffline(false);
  }, []);

  const handleAuth = (res: Response) => {
    if (res.status === 401) {
      window.location.reload(); // session gone -> server shows the code screen
      return true;
    }
    return false;
  };

  const refresh = useCallback(async () => {
    const started = mutations.current;
    try {
      const res = await fetch("/api/admin/state", { cache: "no-store" });
      if (handleAuth(res)) return;
      if (!res.ok) throw new Error(String(res.status));
      const d: AdminStateResponse = await res.json();
      if (started === mutations.current) accept(d);
    } catch {
      setOffline(true);
    }
  }, [accept]);

  /** Run an admin action. Optionally apply an optimistic update first. */
  const act = useCallback(
    async (action: AdminAction, optimistic?: (d: AdminStateResponse) => AdminStateResponse) => {
      mutations.current++;
      if (optimistic) setData((d) => (d ? optimistic(d) : d));
      setBusy(true);
      setError(null);
      try {
        const res = await fetch("/api/admin/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action),
        });
        if (handleAuth(res)) return false;
        const body = await res.json().catch(() => null);
        mutations.current++;
        if (!res.ok) {
          setError(body?.message ?? "Action failed. Please try again.");
          await refresh(); // resync after stale/invalid actions
          return false;
        }
        accept(body as AdminStateResponse);
        return true;
      } catch {
        mutations.current++;
        setError("No connection. Please try again.");
        setOffline(true);
        await refresh();
        return false;
      } finally {
        setBusy(false);
      }
    },
    [accept, refresh],
  );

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

  return { data, offline, error, setError, busy, act, clockOffset };
}
