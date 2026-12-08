import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

// Confirms the server can reach Supabase and the schema is installed.
export async function GET() {
  try {
    const { data, error } = await supabaseServer().rpc("get_state");
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({
      ok: true,
      durationSeconds: data.state.duration_s,
      activeEntries: data.entries.length,
    });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
