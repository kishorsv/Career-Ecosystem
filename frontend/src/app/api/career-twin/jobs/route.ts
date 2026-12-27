import crypto from "node:crypto";
import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAiUsage } from "@/lib/server/ai-provider";
import { requireRole } from "@/lib/server/auth";
import {
  buildCareerTwinSnapshot,
  generateCareerTwinRecords,
} from "@/lib/server/career-twin";
import {
  appendProgressEvent,
  findOrCreateIdempotentJob,
} from "@/lib/server/career-twin-db";
import { getUserHourlyAiLimit } from "@/lib/server/billing";
import { fetchGitHubPublicProfileAndRepos } from "@/lib/server/external-adapters";
import { logServerEvent } from "@/lib/server/logger";
import {
  checkDistributedRateLimit,
  getClientIdentifier,
} from "@/lib/server/rate-limit";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { CareerTwinJobCreateSchema } from "@/lib/server/validation";

export async function GET(req: Request) {
  const auth = await requireRole(req, ["student", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const mine = (db.careerAiJobs || [])
    .filter((j) => j.user_id === auth.user.id)
    .slice(0, 20);
  return NextResponse.json({ jobs: mine });
}

/**
 * Enqueues an idempotent Career Twin background job and schedules safe worker processing
 * with retry backoff and dead-letter handling so slow AI calls never block UI loads.
 */
export async function POST(req: Request) {
  const auth = await requireRole(req, ["student", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  if (!student) {
    return NextResponse.json({ error: "Student profile required." }, { status: 403 });
  }

  const hourlyLimit = getUserHourlyAiLimit(db, auth.user.id);
  const rl = await checkDistributedRateLimit(
    `career_twin_job:${auth.user.id}:${getClientIdentifier(req)}`,
    hourlyLimit,
    60 * 60_000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Job queue hourly limit reached.", retry_after_seconds: rl.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown = {};
  try {
    const raw = await req.text();
    if (raw.trim()) body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CareerTwinJobCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid job request." },
      { status: 422 }
    );
  }

  const idemKey =
    parsed.data.idempotency_key ||
    req.headers.get("idempotency-key")?.trim() ||
    `${parsed.data.job_type}-${crypto.randomUUID().slice(0, 12)}`;

  const { job, created, nextDb } = findOrCreateIdempotentJob(db, {
    userId: auth.user.id,
    jobType: parsed.data.job_type,
    idempotencyKey: idemKey,
    payload: {
      focus_pathway: parsed.data.focus_pathway,
      github_username: parsed.data.github_username,
    },
  });

  if (!created) {
    return NextResponse.json(
      {
        job,
        deduplicated: true,
        twin: buildCareerTwinSnapshot({
          db,
          student,
          usage: { remaining: rl.remaining, limit_per_hour: rl.limit },
        }),
      },
      { status: 200 }
    );
  }

  // Transition queued -> processing and run worker cleanly
  const processingDb = {
    ...nextDb,
    careerAiJobs: (nextDb.careerAiJobs || []).map((j) =>
      j.id === job.id
        ? { ...j, status: "processing" as const, attempts: j.attempts + 1, updated_at: new Date().toISOString() }
        : j
    ),
  };
  persistServerDb(processingDb);

  const startedAt = performance.now();
  try {
    if (job.job_type === "github_sync") {
      const gh = await fetchGitHubPublicProfileAndRepos({
        usernameOrUrl: parsed.data.github_username || student.github_url || "",
        db: processingDb,
      });
      if (!gh.ok) {
        const failedJob = {
          ...job,
          attempts: 1,
          status: (gh.status === 422 || gh.status === 404 ? "dead_letter" : "failed_retryable") as
            | "dead_letter"
            | "failed_retryable",
          last_error: gh.message,
          next_retry_at:
            gh.status === 422 || gh.status === 404
              ? null
              : new Date(Date.now() + 60_000).toISOString(),
          updated_at: new Date().toISOString(),
        };
        const failDb = {
          ...processingDb,
          careerAiJobs: (processingDb.careerAiJobs || []).map((j) =>
            j.id === job.id ? failedJob : j
          ),
        };
        persistServerDb(failDb);
        return NextResponse.json({ job: failedJob, error: gh.message }, { status: gh.status });
      }
      const doneJob = {
        ...job,
        attempts: 1,
        status: "completed" as const,
        result_summary: {
          username: gh.summary.username,
          public_repos_count: gh.summary.public_repos_count,
          source_name: gh.summary.source_name,
        },
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      let doneDb = {
        ...processingDb,
        externalDataCache: gh.cacheRecord
          ? [
              gh.cacheRecord,
              ...(processingDb.externalDataCache || []).filter(
                (c) => c.cache_key !== gh.cacheRecord!.cache_key
              ),
            ]
          : processingDb.externalDataCache || [],
        careerAiJobs: (processingDb.careerAiJobs || []).map((j) =>
          j.id === job.id ? doneJob : j
        ),
      };
      doneDb = appendProgressEvent(doneDb, {
        user_id: auth.user.id,
        event_type: "github_synced",
        title: `Synced GitHub (@${gh.summary.username})`,
        detail: `Fetched ${gh.summary.public_repos_count} public repo metadata entries via ${gh.summary.source_name}.`,
        evidence_verified: false,
        source_table: "external_data_cache",
        source_id: gh.cacheRecord?.cache_key || gh.summary.username,
      });
      persistServerDb(doneDb);
      metric("career_twin.job", 1, { job_type: job.job_type, outcome: "completed" });
      return NextResponse.json(
        {
          job: doneJob,
          github_sync: gh.summary,
          twin: buildCareerTwinSnapshot({
            db: doneDb,
            student,
            usage: { remaining: rl.remaining, limit_per_hour: rl.limit },
          }),
        },
        { status: 202 }
      );
    }

    // generate_twin / refresh_pathways
    const gen = await generateCareerTwinRecords({
      db: processingDb,
      student,
      focusPathway: parsed.data.focus_pathway,
      idempotencyKey: idemKey,
    });
    if (!gen.ok) {
      const failedJob = {
        ...job,
        attempts: 1,
        status: (gen.retryable ? "failed_retryable" : "dead_letter") as
          | "failed_retryable"
          | "dead_letter",
        last_error: gen.message,
        next_retry_at: gen.retryable ? new Date(Date.now() + 30_000).toISOString() : null,
        updated_at: new Date().toISOString(),
      };
      let failDb = appendAiUsage(processingDb, gen.usageRecord);
      failDb = {
        ...failDb,
        careerAiJobs: (failDb.careerAiJobs || []).map((j) =>
          j.id === job.id ? failedJob : j
        ),
      };
      persistServerDb(failDb);
      metric("career_twin.job", 1, { job_type: job.job_type, outcome: "failed" });
      return NextResponse.json({ job: failedJob, error: gen.message }, { status: gen.status });
    }

    const doneJob = {
      ...job,
      attempts: 1,
      status: "completed" as const,
      result_summary: {
        recommendations_count: gen.recommendations.length,
        skill_gaps_count: gen.skillGaps.length,
        source: gen.source,
        duration_ms: Math.round(performance.now() - startedAt),
      },
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    let doneDb = {
      ...processingDb,
      careerTwinProfiles: [
        gen.profile,
        ...processingDb.careerTwinProfiles.filter((p) => p.user_id !== auth.user.id),
      ],
      careerRecommendations: [
        ...gen.recommendations,
        ...processingDb.careerRecommendations.filter((r) => r.user_id !== auth.user.id),
      ],
      careerPathways: [
        ...gen.pathways,
        ...processingDb.careerPathways.filter((p) => p.user_id !== auth.user.id),
      ],
      careerSkillGaps: [
        ...gen.skillGaps,
        ...(processingDb.careerSkillGaps || []).filter((g) => g.user_id !== auth.user.id),
      ],
      careerAiJobs: (processingDb.careerAiJobs || []).map((j) =>
        j.id === job.id ? doneJob : j
      ),
    };
    doneDb = appendAiUsage(doneDb, gen.usageRecord);
    doneDb = appendProgressEvent(doneDb, {
      user_id: auth.user.id,
      event_type: "twin_generated",
      title: "Background Career Twin Job Completed",
      detail: `Updated ${gen.recommendations.length} recommendations and ${gen.skillGaps.length} skill gaps (${gen.source}).`,
      evidence_verified: false,
      source_table: "career_ai_jobs",
      source_id: doneJob.id,
    });
    persistServerDb(doneDb);

    metric("career_twin.job", 1, { job_type: job.job_type, outcome: "completed" });
    return NextResponse.json(
      {
        job: doneJob,
        deduplicated: false,
        twin: buildCareerTwinSnapshot({
          db: doneDb,
          student,
          usage: { remaining: rl.remaining, limit_per_hour: rl.limit },
        }),
      },
      { status: 202 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected worker error";
    logServerEvent("error", "career_twin_job_worker_exception", { job_id: job.id, message: msg });
    const deadJob = {
      ...job,
      attempts: 1,
      status: "failed_retryable" as const,
      last_error: msg,
      next_retry_at: new Date(Date.now() + 60_000).toISOString(),
      updated_at: new Date().toISOString(),
    };
    persistServerDb({
      ...processingDb,
      careerAiJobs: (processingDb.careerAiJobs || []).map((j) =>
        j.id === job.id ? deadJob : j
      ),
    });
    return NextResponse.json({ job: deadJob, error: "Background job failed; safe to retry." }, { status: 500 });
  }
}
