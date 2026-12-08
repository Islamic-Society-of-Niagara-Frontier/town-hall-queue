import { NextResponse } from "next/server";
import { ADMIN_COOKIE, clientIp, codeMatches, createSessionToken, sessionCookieOptions } from "@/lib/admin-auth";
import { err, SERVER_ERROR } from "@/lib/http";
import { supabaseServer } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

// F3.1: verify code server-side; 5 wrong attempts per minute per client.
export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    const db = supabaseServer();
    const { data: allowed, error } = await db.rpc("admin_login_allowed", { p_ip: ip });
    if (error) return SERVER_ERROR(error);
    if (!allowed) return err(429, "rate_limited", "Too many attempts. Please wait a minute and try again.");

    const body = await req.json().catch(() => ({}));
    if (!codeMatches(body?.code)) {
      await db.rpc("record_admin_login_failure", { p_ip: ip });
      return err(401, "incorrect_code", "Incorrect code");
    }

    const res = NextResponse.json({ ok: true });
    res.cookies.set(ADMIN_COOKIE, createSessionToken(), sessionCookieOptions);
    return res;
  } catch (e) {
    return SERVER_ERROR(e);
  }
}
