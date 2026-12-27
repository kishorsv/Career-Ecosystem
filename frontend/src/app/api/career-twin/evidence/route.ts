import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { appendAuditLog, requireRole } from "@/lib/server/auth";
import { getUserHourlyAiLimit } from "@/lib/server/billing";
import { buildCareerTwinSnapshot } from "@/lib/server/career-twin";
import { appendProgressEvent } from "@/lib/server/career-twin-db";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import type { WorkEvidence } from "@/lib/types";
import { CareerEvidenceSubmitSchema } from "@/lib/server/validation";

/**
 * Allows students to submit project deliverables directly from Career Twin AI.
 * Evidence is ALWAYS stored with verified=false until an authorised reviewer signs off.
 */
export async function POST(req: Request) {
  const auth = await requireRole(req, ["student", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  if (!student) {
    return NextResponse.json({ error: "Student profile required." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CareerEvidenceSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid evidence submission." },
      { status: 422 }
    );
  }

  const now = new Date().toISOString();
  const evidenceItem: WorkEvidence = {
    id: `ev-${crypto.randomUUID().slice(0, 10)}`,
    student_id: student.id,
    title: parsed.data.title,
    evidence_type: "project",
    summary: parsed.data.summary,
    repo_url: parsed.data.repo_url || undefined,
    artifact_url: parsed.data.artifact_url || undefined,
    skills_demonstrated: parsed.data.skills_demonstrated,
    // Strictly pending review — NEVER auto-verified on self-submission
    verified: false,
    visibility: parsed.data.visibility,
    created_at: now,
  };

  let nextDb = {
    ...db,
    students: db.students.map((s) =>
      s.id === student.id ? { ...s, evidence: [evidenceItem, ...s.evidence] } : s
    ),
  };
  nextDb = appendProgressEvent(nextDb, {
    user_id: auth.user.id,
    event_type: "evidence_submitted",
    title: `Submitted Project Evidence: ${evidenceItem.title}`,
    detail: `Pending authorised rubric review. Demonstrated skills: ${evidenceItem.skills_demonstrated.join(", ")}.`,
    evidence_verified: false,
    source_table: "work_evidence",
    source_id: evidenceItem.id,
  });
  persistServerDb(nextDb);

  appendAuditLog(
    req,
    auth.user,
    "CAREER_TWIN_EVIDENCE_SUBMITTED",
    "work_evidence",
    evidenceItem.id,
    `Student submitted unverified project evidence "${evidenceItem.title}" (pending review).`
  );

  const updatedStudent = nextDb.students.find((s) => s.id === student.id)!;
  const limit = getUserHourlyAiLimit(nextDb, auth.user.id);
  return NextResponse.json(
    {
      evidence: evidenceItem,
      twin: buildCareerTwinSnapshot({
        db: nextDb,
        student: updatedStudent,
        usage: { remaining: limit, limit_per_hour: limit },
      }),
    },
    { status: 201 }
  );
}
