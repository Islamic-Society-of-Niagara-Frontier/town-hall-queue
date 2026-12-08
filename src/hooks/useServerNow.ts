"use client";
import { useEffect, useState } from "react";

/** Current server time (ms), re-rendering every `everyMs`. */
export function useServerNow(clockOffset: number, everyMs = 100) {
  const [now, setNow] = useState(() => Date.now() + clockOffset);
  useEffect(() => {
    setNow(Date.now() + clockOffset);
    const id = setInterval(() => setNow(Date.now() + clockOffset), everyMs);
    return () => clearInterval(id);
  }, [clockOffset, everyMs]);
  return now;
}
