import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { getUserHourlyAiLimit } from "@/lib/server/billing";
import { buildCareerTwinSnapshot } from "@/lib/server/career-twin";
import { appendProgressEvent } from "@/lib/server/career-twin-db";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import type { CareerLearningActivity } from "@/lib/types";
import {
  CareerLearningActivityCreateSchema,
  CareerLearningActivityPatchSchema,
} from "@/lib/server/validation";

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

  const parsed = CareerLearningActivityCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid learning activity." },
      { status: 422 }
    );
  }

  const now = new Date().toISOString();
  const activity: CareerLearningActivity = {
    id: `cla-${crypto.randomUUID().slice(0, 10)}`,
    user_id: auth.user.id,
    pathway_id: parsed.data.pathway_id || null,
    title: parsed.data.title,
    skill_focus: parsed.data.skill_focus,
    activity_type: parsed.data.activity_type,
    provider_name: parsed.data.provider_name,
    resource_url: parsed.data.resource_url || "",
    status: "planned",
    // Self-directed learning activities are NEVER auto-verified
    verification_state: "self_reported",
    evidence_note: parsed.data.evidence_note || "",
    source_name: "Student Self-Tracked",
    retrieved_at: null,
    completed_at: null,
    created_at: now,
    updated_at: now,
  };

  let nextDb = {
    ...db,
    careerLearningActivities: [activity, ...(db.careerLearningActivities || [])],
  };
  nextDb = appendProgressEvent(nextDb, {
    user_id: auth.user.id,
    event_type: "profile_updated",
    title: `Planned Learning: ${activity.title}`,
    detail: `Tracked self-reported ${activity.activity_type} focused on ${activity.skill_focus}.`,
    evidence_verified: false,
    source_table: "career_learning_activities",
    source_id: activity.id,
  });
  persistServerDb(nextDb);

  const limit = getUserHourlyAiLimit(nextDb, auth.user.id);
  return NextResponse.json(
    {
      activity,
      twin: buildCareerTwinSnapshot({
        db: nextDb,
        student,
        usage: { remaining: limit, limit_per_hour: limit },
      }),
    },
    { status: 201 }
  );
}

export async function PATCH(req: Request) {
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

  const parsed = CareerLearningActivityPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid activity update." },
      { status: 422 }
    );
  }

  const target = (db.careerLearningActivities || []).find(
    (a) => a.id === parsed.data.activity_id && a.user_id === auth.user.id
  );
  if (!target) {
    return NextResponse.json(
      { error: "Learning activity not found for your account." },
      { status: 404 }
    );
  }

  const now = new Date().toISOString();
  const updated: CareerLearningActivity = {
    ...target,
    status: parsed.data.status,
    evidence_note: parsed.data.evidence_note ?? target.evidence_note,
    completed_at: parsed.data.status === "completed" ? now : null,
    // Keep strictly self-reported until reviewed by authorised faculty/company
    verification_state: target.verification_state === "verified" ? "verified" : "self_reported",
    updated_at: now,
  };

  let nextDb = {
    ...db,
    careerLearningActivities: (db.careerLearningActivities || []).map((a) =>
      a.id === updated.id ? updated : a
    ),
  };
  if (parsed.data.status === "completed") {
    nextDb = appendProgressEvent(nextDb, {
      user_id: auth.user.id,
      event_type: "learning_completed",
      title: `Completed Activity (Self-Reported): ${updated.title}`,
      detail: `Skill focus: ${updated.skill_focus}. Submit a project or assessment to obtain verified proof.`,
      evidence_verified: false,
      source_table: "career_learning_activities",
      source_id: updated.id,
    });
  }
  persistServerDb(nextDb);

  const limit = getUserHourlyAiLimit(nextDb, auth.user.id);
  return NextResponse.json({
    activity: updated,
    twin: buildCareerTwinSnapshot({
      db: nextDb,
      student,
      usage: { remaining: limit, limit_per_hour: limit },
    }),
  });
}
