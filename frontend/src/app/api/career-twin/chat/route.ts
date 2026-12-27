import crypto from "node:crypto";
import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAiUsage } from "@/lib/server/ai-provider";
import { requireRole } from "@/lib/server/auth";
import { getUserHourlyAiLimit } from "@/lib/server/billing";
import {
  answerCareerTwinQuestion,
  buildCareerTwinSnapshot,
  getOrBuildBaseTwinProfile,
} from "@/lib/server/career-twin";
import {
  checkDistributedRateLimit,
  getClientIdentifier,
} from "@/lib/server/rate-limit";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import type { CareerTwinChatMessage } from "@/lib/types";
import { CareerTwinChatSchema } from "@/lib/server/validation";

export async function POST(req: Request) {
  const startedAt = performance.now();
  const auth = await requireRole(req, ["student", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  if (!student) {
    return NextResponse.json(
      { error: "Career Twin conversation requires a student-owned profile." },
      { status: 403 }
    );
  }

  const hourlyLimit = getUserHourlyAiLimit(db, auth.user.id);
  const ip = getClientIdentifier(req);
  const rl = await checkDistributedRateLimit(
    `career_twin_chat:${auth.user.id}:${ip}`,
    hourlyLimit,
    60 * 60_000
  );
  if (!rl.allowed) {
    metric("career_twin.chat", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      {
        error: "Career Twin chat hourly usage limit reached. Please retry after reset.",
        retry_after_seconds: rl.retryAfterSeconds,
      },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CareerTwinChatSchema.safeParse(body);
  if (!parsed.success) {
    metric("career_twin.chat", 1, { outcome: "validation_error" });
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid chat question." },
      { status: 422 }
    );
  }

  const idempotencyKey =
    parsed.data.idempotency_key || req.headers.get("idempotency-key")?.trim() || undefined;
  const twinProfile = getOrBuildBaseTwinProfile(
    student,
    db.careerTwinProfiles.find((p) => p.user_id === auth.user.id)
  );
  const userMessage: CareerTwinChatMessage = {
    id: `cmsg-${crypto.randomUUID().slice(0, 8)}`,
    user_id: auth.user.id,
    role: "user",
    content: parsed.data.question,
    created_at: new Date().toISOString(),
  };

  const outcome = await answerCareerTwinQuestion({
    question: parsed.data.question,
    student,
    twinProfile,
    pathways: db.careerPathways.filter((p) => p.user_id === auth.user.id),
    opportunities: db.opportunities,
    idempotencyKey,
  });

  if (!outcome.ok) {
    const errDb = appendAiUsage(db, outcome.usageRecord);
    persistServerDb(errDb);
    metric("career_twin.chat", 1, {
      outcome: "provider_error",
      error_code: outcome.errorCode,
    });
    return NextResponse.json(
      {
        error: outcome.message,
        error_code: outcome.errorCode,
        retryable: outcome.retryable,
      },
      { status: outcome.status }
    );
  }

  let nextDb = {
    ...db,
    careerTwinChats: [...db.careerTwinChats, userMessage, outcome.message].slice(-200),
  };
  nextDb = appendAiUsage(nextDb, outcome.usageRecord);
  persistServerDb(nextDb);

  metric("career_twin.chat", 1, {
    outcome: "success",
    source: outcome.message.source || "deterministic_fallback",
  });
  metric("career_twin.chat.duration_ms", Math.round(performance.now() - startedAt), {
    source: outcome.message.source || "deterministic_fallback",
  });

  return NextResponse.json({
    message: outcome.message,
    twin: buildCareerTwinSnapshot({
      db: nextDb,
      student,
      usage: { remaining: rl.remaining, limit_per_hour: rl.limit },
    }),
  });
}
