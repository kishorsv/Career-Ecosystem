import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { computeSkillGap } from "@/components/dashboard/SkillGapHelper";
import { requireRole } from "@/lib/server/auth";
import { paginateArray, parsePaginationParams } from "@/lib/server/security";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import {
  ApplicationCreateSchema,
  ApplicationUpdateSchema,
} from "@/lib/server/validation";
import type { Application } from "@/lib/types";

export async function GET(req: Request) {
  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const { user } = auth;

  const { page, limit } = parsePaginationParams(req, 50, 100);

  if (user.role === "student") {
    const stu = db.students.find((s) => s.user_id === user.id);
    const list = stu ? db.applications.filter((a) => a.student_id === stu.id) : [];
    const paged = paginateArray(list, page, limit);
    return NextResponse.json({ applications: paged.items, pagination: paged.pagination });
  }

  if (user.role === "company") {
    const comp = db.companies.find((c) => c.user_id === user.id);
    const compOppIds = new Set(
      db.opportunities
        .filter((o) => comp && o.company_id === comp.id)
        .map((o) => o.id)
    );
    const list = db.applications.filter(
      (a) =>
        compOppIds.has(a.opportunity_id) ||
        (comp && a.company_name === comp.company_name)
    );
    const paged = paginateArray(list, page, limit);
    return NextResponse.json({ applications: paged.items, pagination: paged.pagination });
  }

  const paged = paginateArray(db.applications, page, limit);
  return NextResponse.json({ applications: paged.items, pagination: paged.pagination });
}

export async function POST(req: Request) {
  const auth = await requireRole(req, ["student"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = ApplicationCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid application payload." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  const opp = db.opportunities.find((o) => o.id === parsed.data.opportunity_id);
  if (!student || !opp) {
    return NextResponse.json(
      { error: "Student profile or opportunity not found." },
      { status: 404 }
    );
  }
  if (opp.status !== "open") {
    return NextResponse.json(
      { error: "This opportunity is no longer accepting applications." },
      { status: 400 }
    );
  }

  const dup = db.applications.find(
    (a) =>
      a.opportunity_id === opp.id &&
      a.student_id === student.id &&
      a.status !== "withdrawn"
  );
  if (dup) {
    return NextResponse.json(
      { error: "You have already applied to this opportunity." },
      { status: 409 }
    );
  }

  // Always compute Skill Gap Match server-side from verified student skills
  const gap = computeSkillGap(student.skills, opp.required_skills);
  const app: Application = {
    id: `app-${Date.now()}`,
    opportunity_id: opp.id,
    opportunity_title: opp.title,
    opportunity_type: opp.opportunity_type,
    company_name: opp.company_name,
    student_id: student.id,
    student_name: student.full_name,
    student_college: student.college_name,
    status: "submitted",
    skill_match_pct: gap.matchPct,
    cover_note: parsed.data.cover_note,
    created_at: new Date().toISOString(),
  };

  const companyOwnerUserId = db.companies.find((c) => c.id === opp.company_id)?.user_id;
  const nowNotif = new Date().toISOString();
  const nextNotifications = [
    {
      id: `not-app-stu-${Date.now()}`,
      user_id: student.user_id,
      title: `Application submitted: ${opp.title}`,
      message: `Server recorded ${gap.matchPct}% verified skill alignment.`,
      category: "application" as const,
      is_read: false,
      created_at: nowNotif,
    },
    ...(companyOwnerUserId
      ? [
          {
            id: `not-app-comp-${Date.now()}`,
            user_id: companyOwnerUserId,
            title: `New application: ${opp.title}`,
            message: `${student.full_name} applied with ${gap.matchPct}% verified skill match.`,
            category: "application" as const,
            is_read: false,
            created_at: nowNotif,
          },
        ]
      : []),
    ...db.notifications,
  ];

  persistServerDb({
    ...db,
    applications: [app, ...db.applications],
    opportunities: db.opportunities.map((o) =>
      o.id === opp.id ? { ...o, applicants_count: o.applicants_count + 1 } : o
    ),
    notifications: nextNotifications,
  });

  metric("applications.submitted", 1, { type: opp.opportunity_type });
  return NextResponse.json({ application: app, skill_gap: gap }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ["student", "company", "admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = ApplicationUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid status update." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const app = db.applications.find((a) => a.id === parsed.data.application_id);
  if (!app) {
    return NextResponse.json({ error: "Application not found." }, { status: 404 });
  }

  // Ownership check: students may only withdraw their own application
  if (auth.user.role === "student") {
    const stu = db.students.find((s) => s.user_id === auth.user.id);
    if (!stu || app.student_id !== stu.id) {
      return NextResponse.json(
        { error: "Forbidden: cannot modify another student's application." },
        { status: 403 }
      );
    }
    if (parsed.data.status !== "withdrawn") {
      return NextResponse.json(
        { error: "Forbidden: students can only withdraw applications." },
        { status: 403 }
      );
    }
  } else if (auth.user.role === "company") {
    const comp = db.companies.find((c) => c.user_id === auth.user.id);
    const opp = db.opportunities.find((o) => o.id === app.opportunity_id);
    if (!comp || !opp || opp.company_id !== comp.id) {
      return NextResponse.json(
        { error: "Forbidden: this application belongs to another company." },
        { status: 403 }
      );
    }
  }

  const updated: Application = {
    ...app,
    status: parsed.data.status,
    reviewer_notes: parsed.data.reviewer_notes ?? app.reviewer_notes,
    interview_at: parsed.data.interview_at ?? app.interview_at,
    interview_link: parsed.data.interview_link ?? app.interview_link,
  };

  const stuOwnerUserId = db.students.find((s) => s.id === app.student_id)?.user_id;
  const stageNotifs =
    auth.user.role !== "student" && stuOwnerUserId
      ? [
          {
            id: `not-stage-${Date.now()}`,
            user_id: stuOwnerUserId,
            title: `Application update: ${app.opportunity_title}`,
            message: `Status moved to "${updated.status.replace(/_/g, " ")}" by ${app.company_name}.`,
            category: "application" as const,
            is_read: false,
            created_at: new Date().toISOString(),
          },
          ...db.notifications,
        ]
      : db.notifications;

  persistServerDb({
    ...db,
    applications: db.applications.map((a) => (a.id === app.id ? updated : a)),
    notifications: stageNotifs,
  });

  metric("applications.status_changed", 1, { status: updated.status });
  return NextResponse.json({ application: updated });
}
