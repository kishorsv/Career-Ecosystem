import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog, requireRole } from "@/lib/server/auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rate-limit";
import { loadServerDb, persistServerDb, sanitizeUser } from "@/lib/server/store";
import type { VerificationStatus } from "@/lib/types";

export async function GET(req: Request) {
  const auth = await requireRole(req, ["admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  return NextResponse.json({
    users: db.users.map(sanitizeUser),
    verifications: db.verifications,
    companies: db.companies,
    colleges: db.colleges,
    opportunities: db.opportunities,
    moderation_reports: db.moderationReports,
    subscriptions: db.subscriptions,
    audit_logs: db.auditLogs,
    platform_config: db.platformConfig,
  });
}

export async function PATCH(req: Request) {
  const ip = getClientIdentifier(req);
  const rl = checkRateLimit(`admin:${ip}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Admin rate limit exceeded." }, { status: 429 });
  }

  const auth = await requireRole(req, ["admin"]);
  if (!auth.ok) return auth.response;

  let body: { action?: string } & Record<string, unknown>;
  try {
    body = (await req.json()) as { action?: string } & Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const db = loadServerDb();

  if (body.action === "decide_verification") {
    const id = String(body.verification_id || "");
    const decision = String(body.status || "") as VerificationStatus;
    const notes = String(body.notes || "Reviewed by platform governance.");
    if (!["verified", "rejected", "under_review"].includes(decision)) {
      return NextResponse.json({ error: "Invalid verification decision." }, { status: 422 });
    }
    const target = db.verifications.find((v) => v.id === id);
    if (!target) {
      return NextResponse.json({ error: "Verification item not found." }, { status: 404 });
    }

    const targetComp = db.companies.find((c) => c.id === target.org_id);
    const targetCol = db.colleges.find((col) => col.id === target.org_id);
    const ownerUserId = targetComp?.user_id || targetCol?.user_id;

    persistServerDb({
      ...db,
      verifications: db.verifications.map((v) =>
        v.id === id ? { ...v, status: decision, notes } : v
      ),
      companies: db.companies.map((c) =>
        c.id === target.org_id
          ? {
              ...c,
              verification_status: decision,
              verified_badge: decision === "verified",
            }
          : c
      ),
      colleges: db.colleges.map((col) =>
        col.id === target.org_id
          ? { ...col, verification_status: decision }
          : col
      ),
      users: ownerUserId
        ? db.users.map((u) =>
            u.id === ownerUserId ? { ...u, verification_status: decision } : u
          )
        : db.users,
      notifications: ownerUserId
        ? [
            {
              id: `not-ver-${Date.now()}`,
              user_id: ownerUserId,
              title: `Verification ${decision}: ${target.org_name}`,
              message: notes,
              category: "verification" as const,
              is_read: false,
              created_at: new Date().toISOString(),
            },
            ...db.notifications,
          ]
        : db.notifications,
    });

    appendAuditLog(
      req,
      auth.user,
      `ADMIN_VERIFICATION_${decision.toUpperCase()}`,
      target.org_type,
      target.org_id,
      `${target.org_name}: ${notes}`
    );
    metric("admin.verification_decided", 1, { decision });
    return NextResponse.json({ ok: true, verification_id: id, status: decision });
  }

  if (body.action === "toggle_user_active") {
    const userId = String(body.user_id || "");
    const targetUser = db.users.find((u) => u.id === userId);
    if (!targetUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    if (targetUser.id === auth.user.id) {
      return NextResponse.json(
        { error: "Admins cannot suspend their own active session." },
        { status: 400 }
      );
    }
    const nextActive = !targetUser.is_active;
    persistServerDb({
      ...db,
      users: db.users.map((u) =>
        u.id === userId ? { ...u, is_active: nextActive } : u
      ),
    });
    appendAuditLog(
      req,
      auth.user,
      nextActive ? "ADMIN_USER_ACTIVATED" : "ADMIN_USER_SUSPENDED",
      "user",
      userId,
      `${nextActive ? "Activated" : "Suspended"} ${targetUser.email}.`
    );
    metric("admin.user_status_changed", 1, { active: String(nextActive) });
    return NextResponse.json({ ok: true, is_active: nextActive });
  }

  if (body.action === "moderate_opportunity") {
    const oppId = String(body.opportunity_id || "");
    const moderationStatus = String(body.moderation_status || "approved") as
      | "approved"
      | "flagged";
    const status = moderationStatus === "flagged" ? "paused" : "open";
    const target = db.opportunities.find((o) => o.id === oppId);
    if (!target) {
      return NextResponse.json({ error: "Opportunity not found." }, { status: 404 });
    }
    persistServerDb({
      ...db,
      opportunities: db.opportunities.map((o) =>
        o.id === oppId ? { ...o, moderation_status: moderationStatus, status } : o
      ),
    });
    appendAuditLog(
      req,
      auth.user,
      `ADMIN_OPPORTUNITY_${moderationStatus.toUpperCase()}`,
      "opportunity",
      oppId,
      `Set moderation_status=${moderationStatus} on "${target.title}".`
    );
    metric("admin.opportunity_moderated", 1, { moderation: moderationStatus });
    return NextResponse.json({ ok: true, moderation_status: moderationStatus });
  }

  return NextResponse.json({ error: "Unsupported admin action." }, { status: 400 });
}
