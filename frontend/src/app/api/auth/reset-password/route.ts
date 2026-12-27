import crypto from "node:crypto";
import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog } from "@/lib/server/auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rate-limit";
import { hashPassword, loadServerDb, persistServerDb } from "@/lib/server/store";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/server/supabase";
import { PasswordResetRequestSchema } from "@/lib/server/validation";

export async function POST(req: Request) {
  const ip = getClientIdentifier(req);
  const rl = checkRateLimit(`reset-pw:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    metric("auth.password_reset", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      { error: "Too many password reset requests. Try again shortly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: { email?: string; reset_token?: string; new_password?: string };
  try {
    body = (await req.json()) as {
      email?: string;
      reset_token?: string;
      new_password?: string;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  // Complete password reset using issued token in local mode
  if (body.reset_token && body.new_password) {
    if (body.new_password.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters." },
        { status: 422 }
      );
    }
    const db = loadServerDb();
    const match = db.passwordResetRequests.find(
      (r) =>
        r.token === body.reset_token &&
        new Date(r.expires_at).getTime() > Date.now()
    );
    if (!match) {
      return NextResponse.json(
        { error: "Reset token is invalid or expired." },
        { status: 400 }
      );
    }
    persistServerDb({
      ...db,
      users: db.users.map((u) =>
        u.email.toLowerCase() === match.email.toLowerCase()
          ? { ...u, password_hash: hashPassword(body.new_password!) }
          : u
      ),
      passwordResetRequests: db.passwordResetRequests.filter(
        (r) => r.token !== body.reset_token
      ),
    });
    appendAuditLog(
      req,
      { email: match.email, role: "student" },
      "PASSWORD_RESET_COMPLETED",
      "user",
      match.email,
      "Completed password reset."
    );
    metric("auth.password_reset", 1, { outcome: "completed" });
    return NextResponse.json({
      ok: true,
      message: "Password updated successfully. You may now sign in.",
    });
  }

  const parsed = PasswordResetRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Enter a valid email." },
      { status: 422 }
    );
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      await supabase.auth.resetPasswordForEmail(parsed.data.email, {
        redirectTo: `${origin}/auth/callback?next=/login?reset=1`,
      });
    }
  } else {
    const db = loadServerDb();
    const exists = db.users.some(
      (u) => u.email.toLowerCase() === parsed.data.email
    );
    if (exists) {
      const token = crypto.randomBytes(24).toString("hex");
      persistServerDb({
        ...db,
        passwordResetRequests: [
          {
            token,
            email: parsed.data.email,
            expires_at: new Date(Date.now() + 30 * 60_000).toISOString(),
          },
          ...db.passwordResetRequests.slice(0, 20),
        ],
      });
    }
  }

  metric("auth.password_reset", 1, { outcome: "requested" });
  return NextResponse.json({
    ok: true,
    message:
      "If an account exists for that email, password reset instructions have been issued.",
  });
}
