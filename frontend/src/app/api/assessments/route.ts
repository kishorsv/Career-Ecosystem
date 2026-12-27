import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { getAuthenticatedUser, requireRole } from "@/lib/server/auth";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { AssessmentCreateSchema } from "@/lib/server/validation";
import type { Assessment } from "@/lib/types";

export async function GET(req: Request) {
  const actor = await getAuthenticatedUser(req);
  const db = loadServerDb();

  // Never send correct_index answer keys to students or unauthenticated requests
  const safeAssessments =
    actor && (actor.role === "company" || actor.role === "admin")
      ? db.assessments
      : db.assessments.map((a) => ({
          ...a,
          questions: a.questions.map(({ id, prompt, options }) => ({
            id,
            prompt,
            options,
          })),
        }));

  const student =
    actor?.role === "student"
      ? db.students.find((s) => s.user_id === actor.id)
      : null;

  return NextResponse.json({
    assessments: safeAssessments,
    results: student
      ? db.assessmentResults.filter((r) => r.student_id === student.id)
      : actor && (actor.role === "company" || actor.role === "admin")
        ? db.assessmentResults
        : [],
  });
}

export async function POST(req: Request) {
  const auth = await requireRole(req, ["company", "admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = AssessmentCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid assessment schema." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const comp = db.companies.find((c) => c.user_id === auth.user.id);
  const created: Assessment = {
    id: `asmt-${Date.now()}`,
    title: parsed.data.title,
    skill_category: parsed.data.skill_category,
    difficulty: parsed.data.difficulty,
    duration_minutes: parsed.data.duration_minutes,
    company_name: comp?.company_name || "Career Ecosystem",
    pass_score: parsed.data.pass_score,
    questions: parsed.data.questions.map((q, idx) => ({
      id: `q-${Date.now()}-${idx}`,
      prompt: q.prompt,
      options: q.options,
      correct_index: Math.min(q.correct_index, q.options.length - 1),
    })),
  };

  persistServerDb({
    ...db,
    assessments: [created, ...db.assessments],
  });

  metric("assessments.created", 1, { difficulty: created.difficulty });
  return NextResponse.json({ assessment: created }, { status: 201 });
}
