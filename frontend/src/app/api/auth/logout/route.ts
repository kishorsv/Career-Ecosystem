import { NextResponse } from "next/server";
import { clearSessionCookies } from "@/lib/server/auth";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/server/supabase";

export async function POST() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
  }
  const res = NextResponse.json({ ok: true, signed_out: true });
  return clearSessionCookies(res);
}
