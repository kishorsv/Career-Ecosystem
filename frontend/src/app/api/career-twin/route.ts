import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { getUserHourlyAiLimit } from "@/lib/server/billing";
import {
  buildCareerTwinSnapshot,
  getOrBuildBaseTwinProfile,
} from "@/lib/server/career-twin";
import { appendProgressEvent } from "@/lib/server/career-twin-db";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { CareerTwinProfileUpdateSchema } from "@/lib/server/validation";

function parsePositiveInt(raw: string | null, fallback: number, max = 100): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(max, Math.floor(n));
}

export async function GET(req: Request) {
  const auth = await requireRole(req, ["student", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  if (!student) {
    return NextResponse.json(
      {
        error:
          "Career Twin AI is private to student-owned profiles. Sign in with a student account to view your personal twin.",
      },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const pagination = {
    recPage: parsePositiveInt(searchParams.get("rec_page"), 1),
    recLimit: parsePositiveInt(searchParams.get("rec_limit"), 25),
    simPage: parsePositiveInt(searchParams.get("sim_page"), 1),
    simLimit: parsePositiveInt(searchParams.get("sim_limit"), 15),
    chatPage: parsePositiveInt(searchParams.get("chat_page"), 1),
    chatLimit: parsePositiveInt(searchParams.get("chat_limit"), 40),
  };

  const limit = getUserHourlyAiLimit(db, auth.user.id);
  const snapshot = buildCareerTwinSnapshot({
    db,
    student,
    usage: { remaining: limit, limit_per_hour: limit },
    pagination,
  });

  return NextResponse.json({ twin: snapshot });
}

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ["student", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  if (!student) {
    return NextResponse.json(
      { error: "Only student-owned profiles can update Career Twin goals." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CareerTwinProfileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid Career Twin update." },
      { status: 422 }
    );
  }

  const now = new Date().toISOString();
  const existing = db.careerTwinProfiles.find((p) => p.user_id === auth.user.id);
  const base = getOrBuildBaseTwinProfile(student, existing);
  const updatedProfile = {
    ...base,
    career_interests: parsed.data.career_interests ?? base.career_interests,
    career_goals: parsed.data.career_goals ?? base.career_goals,
    updated_at: now,
  };

  let nextDb = {
    ...db,
    careerTwinProfiles: [
      updatedProfile,
      ...db.careerTwinProfiles.filter((p) => p.user_id !== auth.user.id),
    ],
    students: db.students.map((s) =>
      s.user_id === auth.user.id && parsed.data.career_interests
        ? { ...s, career_interests: parsed.data.career_interests }
        : s
    ),
  };
  nextDb = appendProgressEvent(nextDb, {
    user_id: auth.user.id,
    event_type: "goals_updated",
    title: "Updated Career Interests & Goals",
    detail: `Saved ${updatedProfile.career_interests.length} interest(s) and ${updatedProfile.career_goals.length} goal(s).`,
    evidence_verified: false,
    source_table: "career_twin_profiles",
    source_id: updatedProfile.id,
  });
  persistServerDb(nextDb);

  const updatedStudent = nextDb.students.find((s) => s.user_id === auth.user.id)!;
  const limit = getUserHourlyAiLimit(nextDb, auth.user.id);
  return NextResponse.json({
    twin: buildCareerTwinSnapshot({
      db: nextDb,
      student: updatedStudent,
      usage: { remaining: limit, limit_per_hour: limit },
    }),
  });
}
