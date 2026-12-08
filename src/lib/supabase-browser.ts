"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Browser client with the PUBLIC anon key — used only to listen to the
// Realtime broadcast channel. It cannot read or write any table (RLS deny-all).
let client: SupabaseClient | null = null;

export function supabaseBrowser(): SupabaseClient | null {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}
