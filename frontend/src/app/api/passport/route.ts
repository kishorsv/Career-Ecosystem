import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { computeIndustryReadinessBreakdown } from "@/lib/server/intelligence";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { EvidenceCreateSchema, PassportPrivacySchema } from "@/lib/server/validation";
import type { WorkEvidence } from "@/lib/types";

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ["student"]);
  if (!auth.ok) return auth.response;

  let body: {
    privacy?: unknown;
    evidence_id?: string;
    visibility?: WorkEvidence["visibility"];
  };
  try {
    body = (await req.json()) as {
      privacy?: unknown;
      evidence_id?: string;
      visibility?: WorkEvidence["visibility"];
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  if (!student) {
    return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
  }

  let updatedStudent = student;

  if (body.privacy) {
    const parsed = PassportPrivacySchema.safeParse(body.privacy);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid privacy toggles." }, { status: 422 });
    }
    updatedStudent = {
      ...updatedStudent,
      passport_public:
        parsed.data.passport_public ?? updatedStudent.passport_public,
      privacy_settings: {
        ...updatedStudent.privacy_settings,
        show_email:
          parsed.data.show_email ?? updatedStudent.privacy_settings.show_email,
        show_cgpa:
          parsed.data.show_cgpa ?? updatedStudent.privacy_settings.show_cgpa,
        show_assessments:
          parsed.data.show_assessments ??
          updatedStudent.privacy_settings.show_assessments,
        show_reviews:
          parsed.data.show_reviews ?? updatedStudent.privacy_settings.show_reviews,
        show_endorsements:
          parsed.data.show_endorsements ??
          updatedStudent.privacy_settings.show_endorsements,
      },
    };
  }

  if (body.evidence_id && body.visibility) {
    updatedStudent = {
      ...updatedStudent,
      evidence: updatedStudent.evidence.map((ev) =>
        ev.id === body.evidence_id ? { ...ev, visibility: body.visibility! } : ev
      ),
    };
  }

  persistServerDb({
    ...db,
    students: db.students.map((s) =>
      s.id === student.id ? updatedStudent : s
    ),
  });

  metric("passport.privacy_updated", 1, { outcome: "success" });
  return NextResponse.json({ student: updatedStudent });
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

  const parsed = EvidenceCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid evidence payload." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  if (!student) {
    return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
  }

  const newEv: WorkEvidence = {
    id: `ev-${Date.now()}`,
    student_id: student.id,
    title: parsed.data.title,
    evidence_type: parsed.data.evidence_type,
    summary: parsed.data.summary,
    repo_url: parsed.data.repo_url,
    artifact_url: parsed.data.artifact_url,
    skills_demonstrated: parsed.data.skills_demonstrated,
    verified: false, // Self-submitted items await authorized employer/faculty review
    visibility: parsed.data.visibility,
    created_at: new Date().toISOString(),
  };

  const updatedStudent = {
    ...student,
    evidence: [newEv, ...student.evidence],
  };
  updatedStudent.readiness_score = computeIndustryReadinessBreakdown(
    updatedStudent,
    db.teams
  ).overallScore;

  persistServerDb({
    ...db,
    students: db.students.map((s) =>
      s.id === student.id ? updatedStudent : s
    ),
  });

  metric("passport.evidence_added", 1, { type: newEv.evidence_type });
  return NextResponse.json({ evidence: newEv, student: updatedStudent }, { status: 201 });
}
