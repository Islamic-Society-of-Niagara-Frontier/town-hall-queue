import "server-only";
import { createHash } from "crypto";

export const DEVICE_HEADER = "x-device-token";

/**
 * Reads the attendee's device token from the request header and returns its
 * sha256 hash (only the hash is stored). Returns null if missing/malformed.
 */
export function deviceHashFrom(req: Request): string | null {
  const token = req.headers.get(DEVICE_HEADER);
  if (!token || !/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  return createHash("sha256").update(token).digest("hex");
}
