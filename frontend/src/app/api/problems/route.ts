import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { getAuthenticatedUser, requireRole } from "@/lib/server/auth";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { OpportunityCreateSchema, ProblemProposalSchema } from "@/lib/server/validation";
import type { Opportunity, ProjectItem } from "@/lib/types";

export async function GET(req: Request) {
  const actor = await getAuthenticatedUser(req);
  const db = loadServerDb();

  const challenges = db.opportunities.filter(
    (o) =>
      o.opportunity_type === "project" &&
      (actor?.role === "admin" ||
        actor?.role === "company" ||
        (o.status === "open" && o.moderation_status === "approved"))
  );

  return NextResponse.json({
    problem_statements: challenges,
    submissions: db.projects,
  });
}

export async function POST(req: Request) {
  const actor = await getAuthenticatedUser(req);
  if (!actor) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const db = loadServerDb();

  // Companies & admins publish problem statements; students submit proposals/evidence
  if (actor.role === "company" || actor.role === "admin") {
    const parsed = OpportunityCreateSchema.safeParse({
      ...body,
      opportunity_type: "project",
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid challenge brief." },
        { status: 422 }
      );
    }
    const comp =
      db.companies.find((c) => c.user_id === actor.id) || db.companies[0];
    if (!comp) {
      return NextResponse.json({ error: "Company profile required." }, { status: 404 });
    }
    const d = parsed.data;
    const challenge: Opportunity = {
      id: `opp-${Date.now()}`,
      company_id: comp.id,
      company_name: comp.company_name,
      company_verified: comp.verified_badge,
      title: d.title,
      opportunity_type: "project",
      location: d.location,
      work_mode: d.work_mode,
      stipend_or_ctc: d.stipend_or_ctc,
      duration: d.duration,
      required_skills: d.required_skills,
      description: d.description,
      problem_statement: d.problem_statement || d.description,
      status: "open",
      moderation_status: comp.verified_badge ? "approved" : "pending",
      applicants_count: 0,
      deadline: d.deadline,
      created_at: new Date().toISOString(),
    };
    persistServerDb({
      ...db,
      opportunities: [challenge, ...db.opportunities],
    });
    metric("problems.published", 1, { outcome: "success" });
    return NextResponse.json({ problem_statement: challenge }, { status: 201 });
  }

  if (actor.role === "student") {
    const parsed = ProblemProposalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid proposal payload." },
        { status: 422 }
      );
    }
    const student = db.students.find((s) => s.user_id === actor.id);
    if (!student) {
      return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
    }
    const brief = db.opportunities.find((o) => o.id === parsed.data.problem_id);
    if (!brief) {
      return NextResponse.json({ error: "Problem statement not found." }, { status: 404 });
    }

    const duplicateProp = db.projects.find(
      (p) =>
        p.owner_id === student.id &&
        p.title.toLowerCase() === parsed.data.title.toLowerCase() &&
        (p.status === "submitted" || p.status === "verified")
    );
    if (duplicateProp) {
      return NextResponse.json(
        { error: "You have already submitted a proposal with this title." },
        { status: 409 }
      );
    }

    const submission: ProjectItem = {
      id: `proj-${Date.now()}`,
      title: parsed.data.title,
      owner_id: student.id,
      owner_name: student.full_name,
      company_name: brief.company_name,
      category: "Real-World Problem Exchange",
      difficulty: "Industry Live",
      status: "submitted",
      tech_stack:
        parsed.data.tech_stack.length > 0
          ? parsed.data.tech_stack
          : brief.required_skills,
      description: parsed.data.summary,
      deliverables: parsed.data.deliverables,
      repo_url: parsed.data.repo_url || undefined,
      demo_url: parsed.data.demo_url || undefined,
      created_at: new Date().toISOString(),
    };

    const compOwnerId = db.companies.find((c) => c.id === brief.company_id)?.user_id;
    const nextNotifications = compOwnerId
      ? [
          {
            id: `not-prob-${Date.now()}`,
            user_id: compOwnerId,
            title: `Problem proposal received: ${brief.title}`,
            message: `${student.full_name} submitted "${submission.title}" for review.`,
            category: "review" as const,
            is_read: false,
            created_at: submission.created_at,
          },
          ...db.notifications,
        ]
      : db.notifications;

    persistServerDb({
      ...db,
      projects: [submission, ...db.projects],
      opportunities: db.opportunities.map((o) =>
        o.id === brief.id
          ? { ...o, applicants_count: o.applicants_count + 1 }
          : o
      ),
      notifications: nextNotifications,
    });

    metric("problems.proposal_submitted", 1, { outcome: "success" });
    return NextResponse.json({ submission }, { status: 201 });
  }

  return NextResponse.json(
    { error: `Role '${actor.role}' cannot submit to Problem Exchange.` },
    { status: 403 }
  );
}

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ["student"]);
  if (!auth.ok) return auth.response;

  let body: { project_id?: string; status?: ProjectItem["status"]; repo_url?: string; demo_url?: string };
  try {
    body = (await req.json()) as {
      project_id?: string;
      status?: ProjectItem["status"];
      repo_url?: string;
      demo_url?: string;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  if (!body.project_id) {
    return NextResponse.json({ error: "project_id required." }, { status: 422 });
  }

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  const existing = db.projects.find((p) => p.id === body.project_id);
  if (!student || !existing) {
    return NextResponse.json({ error: "Submission not found." }, { status: 404 });
  }
  if (existing.owner_id !== student.id) {
    return NextResponse.json(
      { error: "Forbidden: cannot update another student's project submission." },
      { status: 403 }
    );
  }
  // Prevent student from self-setting verified status
  const allowedStatus =
    body.status === "verified" ? existing.status : body.status || existing.status;

  const updated: ProjectItem = {
    ...existing,
    status: allowedStatus,
    repo_url: body.repo_url ?? existing.repo_url,
    demo_url: body.demo_url ?? existing.demo_url,
  };

  persistServerDb({
    ...db,
    projects: db.projects.map((p) => (p.id === existing.id ? updated : p)),
  });
  return NextResponse.json({ submission: updated });
}
