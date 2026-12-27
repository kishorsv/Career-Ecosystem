import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { getUserHourlyAiLimit } from "@/lib/server/billing";
import { generateCareerMentorGuidance } from "@/lib/server/intelligence";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rate-limit";
import { loadServerDb } from "@/lib/server/store";
import { AiMentorRequestSchema } from "@/lib/server/validation";

export async function POST(req: Request) {
  const startedAt = performance.now();
  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const hourlyLimit = getUserHourlyAiLimit(db, auth.user.id);
  const ip = getClientIdentifier(req);
  const rl = checkRateLimit(`ai:${auth.user.id}:${ip}`, hourlyLimit, 60 * 60_000);
  if (!rl.allowed) {
    metric("ai.mentor", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      {
        error: "AI Career Mentor hourly usage limit reached. Please retry after reset.",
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = AiMentorRequestSchema.safeParse(body);
  if (!parsed.success) {
    metric("ai.mentor", 1, { outcome: "validation_error" });
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid mentor request." },
      { status: 422 }
    );
  }

  const student =
    db.students.find((s) => s.user_id === auth.user.id) || db.students[0];
  if (!student) {
    return NextResponse.json({ error: "Student baseline record unavailable." }, { status: 404 });
  }

  const guidance = await generateCareerMentorGuidance({
    mode: parsed.data.mode,
    targetRole: parsed.data.target_role,
    interests:
      parsed.data.interests.length > 0
        ? parsed.data.interests
        : student.career_interests || [],
    prompt: parsed.data.prompt,
    student,
    opportunities: db.opportunities,
  });

  metric("ai.mentor", 1, { outcome: "success", source: guidance.source });
  metric("ai.mentor.duration_ms", Math.round(performance.now() - startedAt), {
    source: guidance.source,
  });

  return NextResponse.json(
    {
      guidance,
      usage: {
        remaining: rl.remaining,
        limit_per_hour: rl.limit,
      },
    },
    { headers: { "X-RateLimit-Remaining": String(rl.remaining) } }
  );
}
