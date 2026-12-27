import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { getUserHourlyAiLimit } from "@/lib/server/billing";
import {
  buildCareerTwinSnapshot,
  getOrBuildBaseTwinProfile,
  runCareerSimulation,
} from "@/lib/server/career-twin";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rate-limit";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { CareerTwinSimulationSchema } from "@/lib/server/validation";

export async function POST(req: Request) {
  const startedAt = performance.now();
  const auth = await requireRole(req, ["student", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  if (!student) {
    return NextResponse.json(
      { error: "Career Twin simulations require a student-owned profile." },
      { status: 403 }
    );
  }

  const hourlyLimit = getUserHourlyAiLimit(db, auth.user.id);
  const ip = getClientIdentifier(req);
  const rl = checkRateLimit(
    `career_twin_sim:${auth.user.id}:${ip}`,
    hourlyLimit,
    60 * 60_000
  );
  if (!rl.allowed) {
    metric("career_twin.simulate", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      {
        error: "Career simulation rate limit reached. Please retry after reset.",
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

  const parsed = CareerTwinSimulationSchema.safeParse(body);
  if (!parsed.success) {
    metric("career_twin.simulate", 1, { outcome: "validation_error" });
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid simulation request." },
      { status: 422 }
    );
  }

  const twinProfile = getOrBuildBaseTwinProfile(
    student,
    db.careerTwinProfiles.find((p) => p.user_id === auth.user.id)
  );
  const record = runCareerSimulation({
    student,
    twinProfile,
    simulationName: parsed.data.simulation_name,
    selectedPathway: parsed.data.selected_pathway,
    comparePathways: parsed.data.compare_pathways,
  });

  const nextDb = {
    ...db,
    careerSimulationHistory: [record, ...db.careerSimulationHistory].slice(0, 100),
  };
  persistServerDb(nextDb);

  metric("career_twin.simulate", 1, { outcome: "success" });
  metric("career_twin.simulate.duration_ms", Math.round(performance.now() - startedAt));

  return NextResponse.json(
    {
      simulation: record,
      twin: buildCareerTwinSnapshot({
        db: nextDb,
        student,
        usage: { remaining: rl.remaining, limit_per_hour: rl.limit },
      }),
    },
    { status: 201 }
  );
}
