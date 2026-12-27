import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { computeIndustryReadinessBreakdown } from "@/lib/server/intelligence";
import { loadServerDb } from "@/lib/server/store";

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const actor = await getAuthenticatedUser(req);
  const db = loadServerDb();

  const student = db.students.find((s) => s.passport_slug === slug);
  if (!student) {
    return NextResponse.json({ error: "Work Proof Passport not found." }, { status: 404 });
  }

  const isOwner = actor?.id === student.user_id;
  const isAuthorizedViewer =
    isOwner ||
    actor?.role === "company" ||
    actor?.role === "college" ||
    actor?.role === "admin";

  if (!student.passport_public && !isAuthorizedViewer) {
    return NextResponse.json(
      { error: "This Work Proof Passport is currently set to private." },
      { status: 403 }
    );
  }

  // Filter artifacts strictly by student visibility settings
  const visibleEvidence = student.evidence.filter((ev) => {
    if (isOwner || actor?.role === "admin") return true;
    if (ev.visibility === "private") return false;
    if (ev.visibility === "employers_and_colleges") return isAuthorizedViewer;
    return true;
  });

  const filteredEvidence = visibleEvidence.filter((ev) => {
    if (isOwner) return true;
    if (ev.evidence_type === "assessment" && !student.privacy_settings.show_assessments) {
      return false;
    }
    if (ev.evidence_type === "review" && !student.privacy_settings.show_reviews) {
      return false;
    }
    return true;
  });

  const visibleEndorsements =
    isOwner || student.privacy_settings.show_endorsements
      ? student.endorsements.filter((e) => e.visibility === "public" || isOwner)
      : [];

  const certificates = db.certificates.filter((c) => c.student_id === student.id);
  const teamContributions = db.teams
    .filter((t) => t.members.some((m) => m.user_id === student.user_id))
    .map((t) => ({
      team_id: t.id,
      team_name: t.name,
      project_title: t.project_title,
      role_in_team:
        t.members.find((m) => m.user_id === student.user_id)?.role_in_team ||
        "Contributor",
      completed_tasks: t.tasks.filter(
        (tk) => tk.done && tk.assignee === student.full_name
      ).length,
      peer_feedback_count: (t.peer_feedback || []).filter(
        (pf) => pf.recipient_name === student.full_name
      ).length,
    }));

  const readiness = computeIndustryReadinessBreakdown(student, db.teams);

  return NextResponse.json({
    passport: {
      ...student,
      email:
        isOwner || student.privacy_settings.show_email ? student.email : "Hidden by privacy setting",
      cgpa:
        isOwner || student.privacy_settings.show_cgpa ? student.cgpa : undefined,
      evidence: filteredEvidence,
      endorsements: visibleEndorsements,
      certificates,
      team_contributions: teamContributions,
      readiness_breakdown: readiness,
      projects: db.projects.filter((p) => p.owner_id === student.id),
    },
  });
}
