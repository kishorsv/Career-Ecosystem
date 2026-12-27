import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rate-limit";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/server/supabase";

export async function POST(req: Request) {
  const ip = getClientIdentifier(req);
  const rl = checkRateLimit(`verify-email:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many verification requests." },
      { status: 429 }
    );
  }

  const actor = await getAuthenticatedUser(req);
  if (!actor) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: actor.email,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({
        ok: true,
        message: `Verification email dispatched to ${actor.email}.`,
      });
    }
  }

  const db = loadServerDb();
  persistServerDb({
    ...db,
    users: db.users.map((u) =>
      u.id === actor.id ? { ...u, email_verified: true } : u
    ),
  });

  return NextResponse.json({
    ok: true,
    email_verified: true,
    message: `Email verified for ${actor.email} in local persistence mode.`,
  });
}
