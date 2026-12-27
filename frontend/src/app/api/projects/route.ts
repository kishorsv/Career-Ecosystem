import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog, getAuthenticatedUser, requireRole } from "@/lib/server/auth";
import { computeIndustryReadinessBreakdown } from "@/lib/server/intelligence";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { ReviewSubmitSchema } from "@/lib/server/validation";
import type { WorkEvidence } from "@/lib/types";

export async function GET(req: Request) {
  const actor = await getAuthenticatedUser(req);
  const db = loadServerDb();
  if (!actor) {
    return NextResponse.json({
      projects: db.projects.filter((p) => p.status === "verified"),
    });
  }
  return NextResponse.json({ projects: db.projects });
}

export async function POST(req: Request) {
  const auth = await requireRole(req, ["company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = ReviewSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid review submission." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const project = db.projects.find((p) => p.id === parsed.data.project_id);
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const reviewerOrg =
    auth.user.role === "company"
      ? db.companies.find((c) => c.user_id === auth.user.id)?.company_name ||
        "Verified Employer"
      : auth.user.role === "college"
        ? db.colleges.find((c) => c.user_id === auth.user.id)?.institution_name ||
          "Campus Faculty"
        : "Career Ecosystem Governance";

  const nowIso = new Date().toISOString();
  const updatedProject = {
    ...project,
    status: "verified" as const,
    review_score: parsed.data.rating,
    review_feedback: parsed.data.feedback,
  };

  const nextStudents = db.students.map((st) => {
    if (st.id !== project.owner_id) return st;
    const ev: WorkEvidence = {
      id: `ev-rev-${Date.now()}`,
      student_id: st.id,
      title: `${project.title} — Verified Review`,
      evidence_type: "review",
      summary: parsed.data.feedback,
      repo_url: project.repo_url,
      skills_demonstrated: project.tech_stack,
      reviewer_name: auth.user.full_name,
      reviewer_role:
        auth.user.role === "college"
          ? "Faculty Evaluator"
          : "Authorized Industry Reviewer",
      reviewer_org: reviewerOrg,
      rating: parsed.data.rating,
      verified: true,
      visibility: "public",
      created_at: nowIso,
    };
    const nextStu = { ...st, evidence: [ev, ...st.evidence] };
    nextStu.readiness_score = computeIndustryReadinessBreakdown(
      nextStu,
      db.teams
    ).overallScore;
    return nextStu;
  });

  const ownerStudent = db.students.find((st) => st.id === project.owner_id);
  const nextNotifications = ownerStudent
    ? [
        {
          id: `not-rev-${Date.now()}`,
          user_id: ownerStudent.user_id,
          title: `Verified project review: ${project.title}`,
          message: `${reviewerOrg} rated your deliverable ${parsed.data.rating}/5 and added it to your Work Proof Passport.`,
          category: "review" as const,
          is_read: false,
          created_at: nowIso,
        },
        ...db.notifications,
      ]
    : db.notifications;

  persistServerDb({
    ...db,
    projects: db.projects.map((p) =>
      p.id === project.id ? updatedProject : p
    ),
    students: nextStudents,
    notifications: nextNotifications,
  });

  appendAuditLog(
    req,
    auth.user,
    "PROJECT_REVIEW_VERIFIED",
    "project",
    project.id,
    `Issued ${parsed.data.rating}/5 signed review on "${project.title}".`
  );

  metric("projects.verified_review", 1, { role: auth.user.role });
  return NextResponse.json({ project: updatedProject }, { status: 201 });
}
