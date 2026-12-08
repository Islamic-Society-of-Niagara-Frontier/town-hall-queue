"use client";
import { useEffect, useRef, useState } from "react";
import { REALTIME_CHANNEL, REALTIME_EVENT, type PublicState } from "@/lib/api-types";
import { supabaseBrowser } from "@/lib/supabase-browser";

const POLL_CONNECTED_MS = 10_000; // safety net while realtime is up
const POLL_DISCONNECTED_MS = 2_000; // keeps the 2s promise if realtime is down

/**
 * Keeps a page in sync with the server:
 *  - subscribes to the public Realtime broadcast and calls `onBroadcast`
 *  - calls `resync` on mount, on (re)connect, when the tab becomes visible,
 *    when the network returns, and on a fallback polling interval.
 * Returns whether the realtime channel is currently connected.
 */
export function useLiveSync(resync: () => void, onBroadcast?: (s: PublicState) => void) {
  const [connected, setConnected] = useState(false);
  // Keep latest callbacks without re-subscribing.
  const resyncRef = useRef(resync);
  const onBroadcastRef = useRef(onBroadcast);
  resyncRef.current = resync;
  onBroadcastRef.current = onBroadcast;

  // Realtime subscription
  useEffect(() => {
    const sb = supabaseBrowser();
    if (!sb) return;
    const channel = sb
      .channel(REALTIME_CHANNEL)
      .on("broadcast", { event: REALTIME_EVENT }, ({ payload }) => {
        const s = payload as PublicState;
        if (onBroadcastRef.current) onBroadcastRef.current(s);
        else resyncRef.current();
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setConnected(true);
          resyncRef.current(); // catch anything missed while disconnected
        } else {
          setConnected(false);
        }
      });
    return () => {
      sb.removeChannel(channel);
    };
  }, []);

  // Fallback polling + resync triggers
  useEffect(() => {
    const id = setInterval(() => resyncRef.current(), connected ? POLL_CONNECTED_MS : POLL_DISCONNECTED_MS);
    return () => clearInterval(id);
  }, [connected]);

  useEffect(() => {
    resyncRef.current();
    const onVisible = () => document.visibilityState === "visible" && resyncRef.current();
    const onOnline = () => resyncRef.current();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  return { connected };
}
