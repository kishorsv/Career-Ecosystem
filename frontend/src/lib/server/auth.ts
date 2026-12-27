import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { logServerEvent } from "@/lib/server/logger";
import { getClientIdentifier } from "@/lib/server/rate-limit";
import {
  loadServerDb,
  persistServerDb,
  sanitizeUser,
  type StoredAuthRecord,
} from "@/lib/server/store";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/server/supabase";
import type { User, UserRole } from "@/lib/types";

export const SESSION_COOKIE_NAME = "ce_server_session";
export const DEMO_COOKIE_NAME = "ce_demo_preview";

let warnedMissingSecret = false;

function getCookieSecret(): string | null {
  const configured = process.env.SESSION_COOKIE_SECRET;
  if (configured) return configured;
  if (process.env.NODE_ENV === "development") {
    return "career-ecosystem-local-dev-signing-key-change-in-production";
  }
  if (process.env.NODE_ENV === "production" && !warnedMissingSecret) {
    warnedMissingSecret = true;
    logServerEvent("error", "session_secret_missing_in_production", {
      note: "Set SESSION_COOKIE_SECRET to a strong 64-char random hex value.",
    });
  }
  return null;
}

export function shouldUseSecureCookie(): boolean {
  return (
    process.env.VERCEL === "1" ||
    Boolean(process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://"))
  );
}

export interface SignedSessionPayload {
  userId: string;
  email: string;
  role: UserRole;
  exp: number;
}

export function signSessionToken(payload: SignedSessionPayload): string {
  const secret = getCookieSecret();
  if (!secret) {
    throw new Error("SESSION_COOKIE_SECRET must be configured to sign sessions.");
  }
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined | null
): SignedSessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const secret = getCookieSecret();
  if (!secret) return null;
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SignedSessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (!["student", "company", "college", "admin"].includes(parsed.role)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function attachSessionCookie(
  res: NextResponse,
  user: User
): NextResponse {
  const token = signSessionToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: shouldUseSecureCookie(),
    maxAge: 60 * 60 * 12,
  });
  return res;
}

export function clearSessionCookies(res: NextResponse): NextResponse {
  res.cookies.delete(SESSION_COOKIE_NAME);
  res.cookies.delete(DEMO_COOKIE_NAME);
  return res;
}

export async function getAuthenticatedUser(
  req?: Request
): Promise<StoredAuthRecord | null> {
  const db = loadServerDb();

  // 1. Check Authorization Bearer header if passed programmatically/in tests
  const authHeader = req?.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const verified = verifySessionToken(token);
    if (verified) {
      const found = db.users.find((u) => u.id === verified.userId);
      if (found && found.is_active) return found;
    }
  }

  // 2. Check signed server session cookie
  try {
    const cookieStore = await cookies();
    const signedCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const verified = verifySessionToken(signedCookie);
    if (verified) {
      const found = db.users.find((u) => u.id === verified.userId);
      if (found && found.is_active) return found;
    }

    // 3. Check live Supabase SSR auth user when configured
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const {
          data: { user: sbUser },
        } = await supabase.auth.getUser();
        if (sbUser?.email) {
          const existing = db.users.find(
            (u) => u.email.toLowerCase() === sbUser.email!.toLowerCase()
          );
          if (existing && existing.is_active) return existing;
        }
      }
    }
  } catch {
    // cookies() outside request scope in tests uses Bearer header branch above
  }

  return null;
}

export async function requireRole(
  req: Request,
  allowedRoles: UserRole[]
): Promise<
  | { ok: true; user: User; raw: StoredAuthRecord }
  | { ok: false; response: NextResponse }
> {
  const actor = await getAuthenticatedUser(req);
  if (!actor) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required. Sign in before calling this endpoint." },
        { status: 401 }
      ),
    };
  }
  if (!actor.is_active) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Account is suspended. Contact platform administration." },
        { status: 403 }
      ),
    };
  }
  if (!allowedRoles.includes(actor.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Forbidden: role '${actor.role}' cannot access this resource.`,
        },
        { status: 403 }
      ),
    };
  }
  return { ok: true, user: sanitizeUser(actor), raw: actor };
}

export function appendAuditLog(
  req: Request,
  actor: Pick<User, "email" | "role">,
  action: string,
  targetType: string,
  targetId: string,
  details: string
): void {
  const db = loadServerDb();
  const next = {
    ...db,
    auditLogs: [
      {
        id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        actor_email: actor.email,
        actor_role: actor.role,
        action,
        target_type: targetType,
        target_id: targetId,
        details,
        ip_address: getClientIdentifier(req),
        created_at: new Date().toISOString(),
      },
      ...db.auditLogs,
    ],
  };
  persistServerDb(next);
}
