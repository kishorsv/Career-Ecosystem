import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { attachSessionCookie, signSessionToken } from "@/lib/server/auth";
import { DEMO_PLATFORM_USERS } from "@/lib/demo-data";
import { logServerEvent } from "@/lib/server/logger";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rate-limit";
import {
  loadServerDb,
  persistServerDb,
  sanitizeUser,
  verifyPasswordHash,
} from "@/lib/server/store";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/server/supabase";
import { LoginSchema } from "@/lib/server/validation";

export async function POST(req: Request) {
  const startedAt = performance.now();
  const ip = getClientIdentifier(req);
  const rl = checkRateLimit(`login:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    metric("auth.login", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      { error: "Too many sign-in attempts. Wait before trying again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    metric("auth.login", 1, { outcome: "validation_error" });
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid email or password." },
      { status: 422 }
    );
  }

  const { email, password } = parsed.data;
  const db = loadServerDb();
  const existing = db.users.find((u) => u.email.toLowerCase() === email);
  const isSeededDemoUser =
    existing &&
    DEMO_PLATFORM_USERS.some((demoUser) => demoUser.id === existing.id);

  if (isSeededDemoUser && process.env.VERCEL_ENV !== "preview") {
    metric("auth.login", 1, { outcome: "invalid_credentials" });
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { error: sbErr } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (sbErr) {
        metric("auth.login", 1, { outcome: "invalid_credentials" });
        return NextResponse.json(
          { error: "Invalid email or password." },
          { status: 401 }
        );
      }
    }
  } else {
    if (!existing || !verifyPasswordHash(password, existing.password_hash)) {
      logServerEvent("warn", "auth_login_failed", { ip });
      metric("auth.login", 1, { outcome: "invalid_credentials" });
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }
  }

  if (!existing) {
    return NextResponse.json(
      { error: "User profile record not found." },
      { status: 404 }
    );
  }

  if (!existing.is_active) {
    return NextResponse.json(
      { error: "Account is suspended. Contact platform administration." },
      { status: 403 }
    );
  }

  const safeUser = sanitizeUser(existing);
  const bearerToken = signSessionToken({
    userId: safeUser.id,
    email: safeUser.email,
    role: safeUser.role,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  });

  persistServerDb({
    ...db,
    activityEvents: [
      {
        user_id: safeUser.id,
        event_type: "login",
        occurred_at: new Date().toISOString(),
      },
      ...db.activityEvents,
    ].slice(0, 1000),
  });

  metric("auth.login", 1, { outcome: "success", role: safeUser.role });
  metric("auth.login.duration_ms", Math.round(performance.now() - startedAt), {
    role: safeUser.role,
  });

  const res = NextResponse.json({
    access_token: bearerToken,
    token_type: "bearer",
    user: safeUser,
  });
  return attachSessionCookie(res, safeUser);
}
