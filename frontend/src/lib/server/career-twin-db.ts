import crypto from "node:crypto";
import { logServerEvent } from "@/lib/server/logger";
import type { ServerDatabaseState } from "@/lib/server/store";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/server/supabase";
import type {
  CareerAiJob,
  CareerPathway,
  CareerProgressEvent,
  CareerRecommendation,
  CareerSkillGapRecord,
  CareerTwinProfile,
} from "@/lib/types";

export interface DatabaseHealthStatus {
  mode: "supabase_postgresql" | "local_file_store";
  supabase_configured: boolean;
  supabase_admin_configured: boolean;
  reachable: boolean;
  latency_ms: number | null;
  error: string | null;
}

export async function probeDatabaseHealth(): Promise<DatabaseHealthStatus> {
  if (!isSupabaseConfigured()) {
    return {
      mode: "local_file_store",
      supabase_configured: false,
      supabase_admin_configured: false,
      reachable: true,
      latency_ms: 0,
      error: null,
    };
  }

  const startedAt = performance.now();
  const client = createSupabaseAdminClient();
  if (!client) {
    return {
      mode: "supabase_postgresql",
      supabase_configured: true,
      supabase_admin_configured: false,
      reachable: false,
      latency_ms: null,
      error: "SUPABASE_SERVICE_ROLE_KEY is missing for server health probe.",
    };
  }

  try {
    const { error } = await client
      .from("skills")
      .select("id", { head: true, count: "exact" })
      .limit(1);
    const latencyMs = Math.round(performance.now() - startedAt);
    if (error) {
      return {
        mode: "supabase_postgresql",
        supabase_configured: true,
        supabase_admin_configured: true,
        reachable: false,
        latency_ms: latencyMs,
        error: error.message.slice(0, 160),
      };
    }
    return {
      mode: "supabase_postgresql",
      supabase_configured: true,
      supabase_admin_configured: true,
      reachable: true,
      latency_ms: latencyMs,
      error: null,
    };
  } catch (err) {
    return {
      mode: "supabase_postgresql",
      supabase_configured: true,
      supabase_admin_configured: true,
      reachable: false,
      latency_ms: Math.round(performance.now() - startedAt),
      error: err instanceof Error ? err.message.slice(0, 160) : "Probe error",
    };
  }
}

/**
 * Mirrors Career Twin generation atomically into Supabase PostgreSQL via the
 * commit_career_twin_generation RPC when live service-role credentials exist.
 * Falls back gracefully without throwing when Supabase is not provisioned.
 */
export async function syncGenerationToSupabaseIfConfigured(params: {
  profile: CareerTwinProfile;
  recommendations: CareerRecommendation[];
  skillGaps: CareerSkillGapRecord[];
  pathways: CareerPathway[];
  eventTitle: string;
  eventDetail: string;
}): Promise<{ synced: boolean; error?: string }> {
  if (!isSupabaseAdminConfigured()) return { synced: false };

  const client = createSupabaseAdminClient();
  if (!client) return { synced: false };

  try {
    const { error } = await client.rpc("commit_career_twin_generation", {
      p_user_id: params.profile.user_id,
      p_interests: params.profile.career_interests,
      p_goals: params.profile.career_goals,
      p_summary: params.profile.current_profile_summary,
      p_recommendations: params.recommendations.map((r) => ({
        recommendation_type: r.recommendation_type,
        title: r.title,
        description: r.description,
        reasoning: r.reasoning,
        supporting_evidence: r.supporting_evidence,
        confidence_label: r.confidence_label,
      })),
      p_skill_gaps: params.skillGaps.map((g) => ({
        pathway_title: g.pathway_title,
        skill_name: g.skill_name,
        current_score: g.current_score,
        evidence_status: g.evidence_status,
        priority: g.priority,
        gap_reason: g.gap_reason,
        next_action: g.next_action,
        limitations: g.limitations,
        source: g.source,
      })),
      p_event_title: params.eventTitle,
      p_event_detail: params.eventDetail,
    });
    if (error) {
      logServerEvent("warn", "supabase_career_twin_rpc_failed", {
        code: error.code,
        message: error.message,
      });
      return { synced: false, error: error.message };
    }
    return { synced: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "RPC sync failed";
    logServerEvent("warn", "supabase_career_twin_rpc_exception", { message: msg });
    return { synced: false, error: msg };
  }
}

export function appendProgressEvent(
  db: ServerDatabaseState,
  event: Omit<CareerProgressEvent, "id" | "occurred_at">
): ServerDatabaseState {
  const fullEvent: CareerProgressEvent = {
    id: `cpe-${crypto.randomUUID().slice(0, 10)}`,
    occurred_at: new Date().toISOString(),
    ...event,
  };
  return {
    ...db,
    careerProgressEvents: [fullEvent, ...(db.careerProgressEvents || [])].slice(0, 3000),
  };
}

export function getCareerTwinUsageSummary(
  db: ServerDatabaseState,
  userId: string
): {
  total_calls: number;
  total_tokens: number;
  estimated_cost_usd: number;
  failed_calls: number;
} {
  const mine = (db.careerAiUsage || []).filter((u) => u.user_id === userId);
  const totalTokens = mine.reduce((acc, u) => acc + u.total_tokens, 0);
  const totalCost = mine.reduce((acc, u) => acc + u.estimated_cost_usd, 0);
  const failedCalls = mine.filter(
    (u) => u.status === "provider_error" || u.status === "timeout"
  ).length;
  return {
    total_calls: mine.length,
    total_tokens: totalTokens,
    estimated_cost_usd: Number(totalCost.toFixed(6)),
    failed_calls: failedCalls,
  };
}

export function findOrCreateIdempotentJob(
  db: ServerDatabaseState,
  params: {
    userId: string;
    jobType: CareerAiJob["job_type"];
    idempotencyKey: string;
    payload: Record<string, unknown>;
    maxAttempts?: number;
  }
): { job: CareerAiJob; created: boolean; nextDb: ServerDatabaseState } {
  const existing = (db.careerAiJobs || []).find(
    (j) =>
      j.user_id === params.userId && j.idempotency_key === params.idempotencyKey
  );
  if (existing) {
    return { job: existing, created: false, nextDb: db };
  }
  const now = new Date().toISOString();
  const job: CareerAiJob = {
    id: `cjob-${crypto.randomUUID().slice(0, 10)}`,
    user_id: params.userId,
    job_type: params.jobType,
    idempotency_key: params.idempotencyKey,
    status: "queued",
    payload: params.payload,
    result_summary: null,
    attempts: 0,
    max_attempts: params.maxAttempts ?? 3,
    last_error: "",
    next_retry_at: null,
    completed_at: null,
    created_at: now,
    updated_at: now,
  };
  return {
    job,
    created: true,
    nextDb: {
      ...db,
      careerAiJobs: [job, ...(db.careerAiJobs || [])].slice(0, 2000),
    },
  };
}

export function getJobQueueCounts(db: ServerDatabaseState): {
  queued: number;
  processing: number;
  failed_retryable: number;
  dead_letter: number;
} {
  const jobs = db.careerAiJobs || [];
  return {
    queued: jobs.filter((j) => j.status === "queued").length,
    processing: jobs.filter((j) => j.status === "processing").length,
    failed_retryable: jobs.filter((j) => j.status === "failed_retryable").length,
    dead_letter: jobs.filter((j) => j.status === "dead_letter").length,
  };
}
