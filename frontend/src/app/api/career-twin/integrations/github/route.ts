import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { getUserHourlyAiLimit } from "@/lib/server/billing";
import { buildCareerTwinSnapshot } from "@/lib/server/career-twin";
import { appendProgressEvent } from "@/lib/server/career-twin-db";
import {
  fetchGitHubPublicProfileAndRepos,
  getExternalIntegrationsStatus,
} from "@/lib/server/external-adapters";
import {
  checkDistributedRateLimit,
  getClientIdentifier,
} from "@/lib/server/rate-limit";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { GitHubSyncSchema } from "@/lib/server/validation";

export async function GET(req: Request) {
  const auth = await requireRole(req, ["student", "admin"]);
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    integrations: getExternalIntegrationsStatus(),
  });
}

export async function POST(req: Request) {
  const auth = await requireRole(req, ["student", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  if (!student) {
    return NextResponse.json({ error: "Student profile required." }, { status: 403 });
  }

  const rl = await checkDistributedRateLimit(
    `github_sync:${auth.user.id}:${getClientIdentifier(req)}`,
    20,
    60 * 60_000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "GitHub sync limit reached. Try again later.", retry_after_seconds: rl.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = GitHubSyncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid GitHub URL or username." },
      { status: 422 }
    );
  }

  const res = await fetchGitHubPublicProfileAndRepos({
    usernameOrUrl: parsed.data.username_or_url,
    db,
    forceRefresh: parsed.data.force_refresh,
  });

  if (!res.ok) {
    metric("career_twin.github_sync", 1, { outcome: "error", code: res.errorCode });
    return NextResponse.json(
      { error: res.message, error_code: res.errorCode },
      { status: res.status }
    );
  }

  let nextDb = {
    ...db,
    students: db.students.map((s) =>
      s.id === student.id ? { ...s, github_url: res.summary.profile_url } : s
    ),
    externalDataCache: res.cacheRecord
      ? [
          res.cacheRecord,
          ...(db.externalDataCache || []).filter(
            (c) => c.cache_key !== res.cacheRecord!.cache_key
          ),
        ].slice(0, 500)
      : db.externalDataCache || [],
  };
  nextDb = appendProgressEvent(nextDb, {
    user_id: auth.user.id,
    event_type: "github_synced",
    title: `GitHub Repos Retrieved (@${res.summary.username})`,
    detail: `${res.summary.public_repos_count} public repo(s) retrieved from GitHub REST API v3 (${res.summary.from_cache ? "cache hit" : "fresh fetch"}).`,
    evidence_verified: false,
    source_table: "external_data_cache",
    source_id: `github:user:${res.summary.username.toLowerCase()}`,
  });
  persistServerDb(nextDb);

  metric("career_twin.github_sync", 1, {
    outcome: "success",
    cached: String(res.summary.from_cache),
  });

  const updatedStudent = nextDb.students.find((s) => s.id === student.id)!;
  const limit = getUserHourlyAiLimit(nextDb, auth.user.id);
  return NextResponse.json({
    github_sync: res.summary,
    twin: buildCareerTwinSnapshot({
      db: nextDb,
      student: updatedStudent,
      usage: { remaining: limit, limit_per_hour: limit },
    }),
  });
}
