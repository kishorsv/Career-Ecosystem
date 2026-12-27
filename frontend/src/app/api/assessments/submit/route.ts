import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { computeIndustryReadinessBreakdown } from "@/lib/server/intelligence";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { AssessmentSubmitSchema } from "@/lib/server/validation";
import type { WorkEvidence } from "@/lib/types";

export async function POST(req: Request) {
  const auth = await requireRole(req, ["student"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = AssessmentSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid quiz submission." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  const asmt = db.assessments.find((a) => a.id === parsed.data.assessment_id);
  if (!student || !asmt) {
    return NextResponse.json(
      { error: "Assessment or student profile not found." },
      { status: 404 }
    );
  }

  const total = asmt.questions.length;
  const correct = asmt.questions.filter(
    (q) => parsed.data.answers[q.id] === q.correct_index
  ).length;
  const score = total > 0 ? Math.round((correct / total) * 100) : 0;
  const passed = score >= asmt.pass_score;
  const nowIso = new Date().toISOString();

  const result = {
    id: `res-${Date.now()}`,
    assessment_id: asmt.id,
    assessment_title: asmt.title,
    student_id: student.id,
    score,
    passed,
    submitted_at: nowIso,
  };

  let updatedStudent = student;
  if (passed) {
    const existingSkill = student.skills.find(
      (s) => s.skill_name.toLowerCase() === asmt.skill_category.toLowerCase()
    );
    const updatedSkills = existingSkill
      ? student.skills.map((s) =>
          s.id === existingSkill.id
            ? {
                ...s,
                verified_score: Math.max(s.verified_score, score),
                is_verified: true,
                proficiency_level: "verified" as const,
                evidence_count: s.evidence_count + 1,
              }
            : s
        )
      : [
          ...student.skills,
          {
            id: `ss-${Date.now()}`,
            student_id: student.id,
            skill_id: `sk-${Date.now()}`,
            skill_name: asmt.skill_category,
            category: "Verified Assessment",
            proficiency_level: "verified" as const,
            verified_score: score,
            evidence_count: 1,
            is_verified: true,
          },
        ];

    const ev: WorkEvidence = {
      id: `ev-${Date.now()}`,
      student_id: student.id,
      title: `${asmt.title} (${score}%)`,
      evidence_type: "assessment",
      summary: `Server-graded technical quiz (${correct}/${total} answers matched benchmark). Note: assessment score complements but does not replace verified project deliverables.`,
      skills_demonstrated: [asmt.skill_category],
      reviewer_name: "Career Ecosystem Benchmark",
      reviewer_role: "Server Assessment Grader",
      reviewer_org: asmt.company_name || "Career Ecosystem",
      rating: Number((score / 20).toFixed(1)),
      verified: true,
      visibility: "public",
      created_at: nowIso,
    };

    updatedStudent = {
      ...student,
      skills: updatedSkills,
      evidence: [ev, ...student.evidence],
    };
  }

  const readiness = computeIndustryReadinessBreakdown(updatedStudent, db.teams);
  updatedStudent.readiness_score = readiness.overallScore;

  persistServerDb({
    ...db,
    assessmentResults: [result, ...db.assessmentResults],
    students: db.students.map((s) =>
      s.id === student.id ? updatedStudent : s
    ),
  });

  metric("assessments.submitted", 1, { passed: String(passed) });
  return NextResponse.json({
    result,
    student: updatedStudent,
    readiness,
    note: passed
      ? "Quiz passed. Readiness still weighs verified projects & reviews to prevent quiz-only job-ready claims."
      : "Score recorded. Review missed areas and retake after practicing deliverables.",
  });
}
