import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { err } from "./http";

// F3: shared admin code (env only) -> signed, httpOnly session cookie.
// The cookie has no Max-Age, so it's a browser-session cookie: closing the
// browser logs the admin out (F3.2). Tokens also expire server-side after 24h.

export const ADMIN_COOKIE = "thq_admin";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function secret(): string {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("ADMIN_SESSION_SECRET missing or too short");
  return s;
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

function safeEqual(a: string, b: string): boolean {
  // Hash first so lengths always match and timing doesn't leak length.
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** Constant-time comparison of a submitted code against ADMIN_CODE. */
export function codeMatches(submitted: unknown): boolean {
  const code = process.env.ADMIN_CODE;
  if (!code) throw new Error("ADMIN_CODE is not set");
  return typeof submitted === "string" && safeEqual(submitted, code);
}

export function createSessionToken(now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ iat: now, n: randomBytes(8).toString("hex") })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined, now = Date.now()): boolean {
  if (!token) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return false;
  try {
    const { iat } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof iat === "number" && now - iat < MAX_AGE_MS && iat <= now + 60_000;
  } catch {
    return false;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  // Secure in production; on plain-http LAN dev a Secure cookie would be dropped.
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  // no maxAge/expires => session cookie
};

/** True if the current request carries a valid admin session. */
export async function isAdmin(): Promise<boolean> {
  const jar = await cookies();
  return verifySessionToken(jar.get(ADMIN_COOKIE)?.value);
}

/** Use at the top of every admin route: returns a 401 response if not admin. */
export async function requireAdmin() {
  return (await isAdmin()) ? null : err(401, "unauthorized", "Admin login required.");
}

/** Client IP for rate limiting (Netlify sets x-nf-client-connection-ip). */
export function clientIp(req: Request): string {
  return (
    req.headers.get("x-nf-client-connection-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "local"
  );
}
