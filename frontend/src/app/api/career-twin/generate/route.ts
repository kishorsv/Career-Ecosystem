import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAiUsage } from "@/lib/server/ai-provider";
import { appendAuditLog, requireRole } from "@/lib/server/auth";
import { getUserHourlyAiLimit } from "@/lib/server/billing";
import {
  buildCareerTwinSnapshot,
  generateCareerTwinRecords,
} from "@/lib/server/career-twin";
import {
  appendProgressEvent,
  syncGenerationToSupabaseIfConfigured,
} from "@/lib/server/career-twin-db";
import {
  checkDistributedRateLimit,
  getClientIdentifier,
} from "@/lib/server/rate-limit";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { CareerTwinGenerateSchema } from "@/lib/server/validation";

export async function POST(req: Request) {
  const startedAt = performance.now();
  const auth = await requireRole(req, ["student", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  if (!student) {
    return NextResponse.json(
      { error: "Career Twin generation requires a student-owned profile." },
      { status: 403 }
    );
  }

  const hourlyLimit = getUserHourlyAiLimit(db, auth.user.id);
  const ip = getClientIdentifier(req);
  const rl = await checkDistributedRateLimit(
    `career_twin_gen:${auth.user.id}:${ip}`,
    hourlyLimit,
    60 * 60_000
  );
  if (!rl.allowed) {
    metric("career_twin.generate", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      {
        error: "Career Twin generation hourly limit reached. Please retry after reset.",
        retry_after_seconds: rl.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rl.retryAfterSeconds),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  let body: unknown = {};
  try {
    const raw = await req.text();
    if (raw.trim()) body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CareerTwinGenerateSchema.safeParse(body);
  if (!parsed.success) {
    metric("career_twin.generate", 1, { outcome: "validation_error" });
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid generate request." },
      { status: 422 }
    );
  }

  const idempotencyKey = req.headers.get("idempotency-key")?.trim() || undefined;
  const generated = await generateCareerTwinRecords({
    db,
    student,
    focusPathway: parsed.data.focus_pathway,
    careerInterests: parsed.data.career_interests,
    careerGoals: parsed.data.career_goals,
    idempotencyKey,
  });

  if (!generated.ok) {
    const errDb = appendAiUsage(db, generated.usageRecord);
    persistServerDb(errDb);
    appendAuditLog(
      req,
      auth.user,
      "CAREER_TWIN_AI_UNAVAILABLE",
      "career_twin_profiles",
      auth.user.id,
      `Generation unavailable (${generated.errorCode}): existing data preserved.`
    );
    metric("career_twin.generate", 1, {
      outcome: "provider_error",
      error_code: generated.errorCode,
    });
    return NextResponse.json(
      {
        error: generated.message,
        error_code: generated.errorCode,
        retryable: generated.retryable,
      },
      { status: generated.status }
    );
  }

  let nextDb = {
    ...db,
    careerTwinProfiles: [
      generated.profile,
      ...db.careerTwinProfiles.filter((p) => p.user_id !== auth.user.id),
    ],
    careerRecommendations: [
      ...generated.recommendations,
      ...db.careerRecommendations.filter((r) => r.user_id !== auth.user.id),
    ],
    careerPathways: [
      ...generated.pathways,
      ...db.careerPathways.filter((p) => p.user_id !== auth.user.id),
    ],
    careerSkillGaps: [
      ...generated.skillGaps,
      ...(db.careerSkillGaps || []).filter((g) => g.user_id !== auth.user.id),
    ],
    students: db.students.map((s) =>
      s.user_id === auth.user.id
        ? { ...s, career_interests: generated.profile.career_interests }
        : s
    ),
  };
  nextDb = appendAiUsage(nextDb, generated.usageRecord);
  nextDb = appendProgressEvent(nextDb, {
    user_id: auth.user.id,
    event_type: "twin_generated",
    title: "Generated Career Twin Snapshot",
    detail: `Refreshed ${generated.recommendations.length} recommendation(s) and ${generated.skillGaps.length} skill gap record(s) (${generated.source}).`,
    evidence_verified: false,
    source_table: "career_twin_profiles",
    source_id: generated.profile.id,
  });
  persistServerDb(nextDb);

  // Mirror transactionally to Supabase PostgreSQL RPC when configured
  await syncGenerationToSupabaseIfConfigured({
    profile: generated.profile,
    recommendations: generated.recommendations,
    skillGaps: generated.skillGaps,
    pathways: generated.pathways,
    eventTitle: "Generated Career Twin Snapshot",
    eventDetail: `Refreshed ${generated.recommendations.length} recommendations.`,
  });

  const updatedStudent = nextDb.students.find((s) => s.user_id === auth.user.id)!;
  metric("career_twin.generate", 1, {
    outcome: "success",
    source: generated.source,
  });
  metric("career_twin.generate.duration_ms", Math.round(performance.now() - startedAt), {
    source: generated.source,
  });

  return NextResponse.json(
    {
      twin: buildCareerTwinSnapshot({
        db: nextDb,
        student: updatedStudent,
        usage: { remaining: rl.remaining, limit_per_hour: rl.limit },
      }),
    },
    { headers: { "X-RateLimit-Remaining": String(rl.remaining) } }
  );
}
