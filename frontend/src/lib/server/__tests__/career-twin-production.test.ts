import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  callStructuredAiProvider,
  estimateTokenCostUsd,
  getAiProviderHealth,
  resetAiCircuitForTests,
} from "@/lib/server/ai-provider";
import {
  extractGitHubUsername,
  fetchGitHubPublicProfileAndRepos,
} from "@/lib/server/external-adapters";
import { resetRateLimitsForTests } from "@/lib/server/rate-limit";
import { loadServerDb, resetServerDb } from "@/lib/server/store";

import { POST as loginPost } from "@/app/api/auth/login/route";
import { GET as healthGet } from "@/app/api/health/route";
import { GET as twinGet } from "@/app/api/career-twin/route";
import { POST as twinGeneratePost } from "@/app/api/career-twin/generate/route";
import {
  POST as activitiesPost,
  PATCH as activitiesPatch,
} from "@/app/api/career-twin/activities/route";
import { POST as evidencePost } from "@/app/api/career-twin/evidence/route";
import { POST as jobsPost, GET as jobsGet } from "@/app/api/career-twin/jobs/route";
import {
  GET as ghStatusGet,
  POST as ghSyncPost,
} from "@/app/api/career-twin/integrations/github/route";

process.env.CE_SERVER_DB_PATH = path.join(
  os.tmpdir(),
  `ce-ct-prod-test-${process.pid}.json`
);
process.env.SESSION_COOKIE_SECRET = "career-twin-prod-test-secret";
process.env.VERCEL_ENV = "preview";

async function loginAs(email: string, password = "PilotDemo#2026") {
  const res = await loginPost(
    new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    })
  );
  const json = await res.json();
  return { token: json.access_token as string, user: json.user };
}

beforeEach(() => {
  resetRateLimitsForTests();
  resetAiCircuitForTests();
  resetServerDb();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Career Twin AI — Production Reliability, Adapters, Workflows & Health", () => {
  it("reports DB health, AI circuit state, rate-limit backend, and job queue depth on /api/health", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.database_health).toBeDefined();
    expect(data.ai_health.state).toBe("unconfigured");
    expect(data.rate_limit_backend).toBe("in_memory");
    expect(data.career_ai_job_queue.queued).toBe(0);
  });

  it("retries transient OpenAI 429/500 errors, tracks tokens & cost, and opens circuit breaker on repeated failure", async () => {
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("OPENAI_API_KEY", "sk-test-mock-key");
    vi.stubEnv("AI_MODEL", "gpt-4o-mini");
    vi.stubEnv("AI_MAX_RETRIES", "2");
    vi.stubEnv("AI_CIRCUIT_COOLDOWN_MS", "15000");

    let calls = 0;
    const mockFetch = vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      calls++;
      if (calls === 1) return new Response("rate limited", { status: 429 });
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ ok: true }) } }],
          usage: { prompt_tokens: 1000, completion_tokens: 500 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });

    const okRes = await callStructuredAiProvider({
      systemPrompt: "sys",
      userPrompt: "usr",
    });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(calls).toBe(2);
      expect(okRes.totalTokens).toBe(1500);
      expect(okRes.estimatedCostUsd).toBe(estimateTokenCostUsd("gpt-4o-mini", 1000, 500));
    }

    // HTTP 401 fails fast with zero retries
    mockFetch.mockReset();
    let authCalls = 0;
    mockFetch.mockImplementation(async () => {
      authCalls++;
      return new Response("unauthorized", { status: 401 });
    });
    for (let i = 0; i < 3; i++) {
      const fail = await callStructuredAiProvider({ systemPrompt: "s", userPrompt: "u" });
      expect(fail.ok).toBe(false);
    }
    expect(authCalls).toBe(3); // 1 attempt per call, never retried!
    expect(getAiProviderHealth().state).toBe("open_circuit");

    const blocked = await callStructuredAiProvider({ systemPrompt: "s", userPrompt: "u" });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.errorCode).toBe("circuit_open");
    }
  });

  it("returns HTTP 503 with NO fake AI output when a configured provider fails or AI_REQUIRE_LIVE_PROVIDER=true", async () => {
    const stu = await loginAs("aarav.mehta@campus.edu.in");
    const headers = {
      authorization: `Bearer ${stu.token}`,
      "content-type": "application/json",
    };

    // Case 1: AI_REQUIRE_LIVE_PROVIDER=true without credentials -> 503
    vi.stubEnv("AI_PROVIDER", "deterministic_fallback");
    vi.stubEnv("AI_REQUIRE_LIVE_PROVIDER", "true");
    const reqStrict = await twinGeneratePost(
      new Request("http://localhost:3000/api/career-twin/generate", {
        method: "POST",
        headers,
        body: JSON.stringify({}),
      })
    );
    expect(reqStrict.status).toBe(503);

    // Case 2: Configured OpenAI key returns 500 -> 503 (never fake recommendations)
    vi.stubEnv("AI_REQUIRE_LIVE_PROVIDER", "false");
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("OPENAI_API_KEY", "sk-test-outage");
    vi.stubEnv("AI_MAX_RETRIES", "0");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("upstream error", { status: 500 })
    );

    const outageRes = await twinGeneratePost(
      new Request("http://localhost:3000/api/career-twin/generate", {
        method: "POST",
        headers,
        body: JSON.stringify({}),
      })
    );
    expect(outageRes.status).toBe(503);
    const db = loadServerDb();
    expect(db.careerRecommendations.filter((r) => r.user_id === stu.user.id)).toHaveLength(0);
    expect(db.careerAiUsage.some((u) => u.status === "provider_error")).toBe(true);
  });

  it("validates GitHub usernames (SSRF-safe), caches responses, and handles 404/403 cleanly", async () => {
    expect(extractGitHubUsername("https://evil.example.com/root")).toBeNull();
    expect(extractGitHubUsername("http://169.254.169.254/latest/meta-data")).toBeNull();
    expect(extractGitHubUsername("https://github.com/octocat")).toBe("octocat");
    expect(extractGitHubUsername("octocat")).toBe("octocat");

    const stu = await loginAs("aarav.mehta@campus.edu.in");
    const headers = {
      authorization: `Bearer ${stu.token}`,
      "content-type": "application/json",
    };

    const statusRes = await ghStatusGet(
      new Request("http://localhost:3000/api/career-twin/integrations/github", { headers })
    );
    expect(statusRes.status).toBe(200);
    const statusJson = await statusRes.json();
    expect(
      statusJson.integrations.find((i: { id: string }) => i.id === "adzuna_jobs").status
    ).toBe("not_configured");

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/repos")) {
        return new Response(
          JSON.stringify([
            {
              name: "telemetry-api",
              html_url: "https://github.com/octocat/telemetry-api",
              description: "FastAPI demo",
              language: "Python",
              stargazers_count: 12,
              updated_at: "2026-12-20T00:00:00Z",
              fork: false,
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          login: "octocat",
          html_url: "https://github.com/octocat",
          public_repos: 1,
          followers: 5,
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });

    const first = await ghSyncPost(
      new Request("http://localhost:3000/api/career-twin/integrations/github", {
        method: "POST",
        headers,
        body: JSON.stringify({ username_or_url: "https://github.com/octocat" }),
      })
    );
    expect(first.status).toBe(200);
    const firstJson = await first.json();
    expect(firstJson.github_sync.from_cache).toBe(false);
    expect(firstJson.github_sync.source_name).toBe("GitHub REST API v3");

    // Second call uses cache (no extra fetch!)
    const callsBefore = fetchMock.mock.calls.length;
    const second = await ghSyncPost(
      new Request("http://localhost:3000/api/career-twin/integrations/github", {
        method: "POST",
        headers,
        body: JSON.stringify({ username_or_url: "octocat" }),
      })
    );
    expect(second.status).toBe(200);
    expect((await second.json()).github_sync.from_cache).toBe(true);
    expect(fetchMock.mock.calls.length).toBe(callsBefore);

    // Rate-limit response handled cleanly
    fetchMock.mockResolvedValue(new Response("rate limited", { status: 403 }));
    const rlRes = await fetchGitHubPublicProfileAndRepos({
      usernameOrUrl: "another-user",
      db: loadServerDb(),
      forceRefresh: true,
    });
    expect(rlRes.ok).toBe(false);
    if (!rlRes.ok) expect(rlRes.status).toBe(429);
  });

  it("supports real learning activities, unverified evidence submission, idempotent async jobs, and pagination", async () => {
    const stu = await loginAs("aarav.mehta@campus.edu.in");
    const headers = {
      authorization: `Bearer ${stu.token}`,
      "content-type": "application/json",
    };

    // 1. Add and complete learning activity -> stays self_reported
    const actRes = await activitiesPost(
      new Request("http://localhost:3000/api/career-twin/activities", {
        method: "POST",
        headers,
        body: JSON.stringify({
          title: "PostgreSQL Query Plans Lab",
          skill_focus: "PostgreSQL & SQL",
          activity_type: "practice",
          provider_name: "Self-Directed",
        }),
      })
    );
    expect(actRes.status).toBe(201);
    const actId = (await actRes.json()).activity.id as string;

    const doneAct = await activitiesPatch(
      new Request("http://localhost:3000/api/career-twin/activities", {
        method: "PATCH",
        headers,
        body: JSON.stringify({ activity_id: actId, status: "completed" }),
      })
    );
    expect(doneAct.status).toBe(200);
    expect((await doneAct.json()).activity.verification_state).toBe("self_reported");

    // 2. Reject javascript: URL in evidence submission & accept safe HTTPS URL as unverified
    const badUrlRes = await evidencePost(
      new Request("http://localhost:3000/api/career-twin/evidence", {
        method: "POST",
        headers,
        body: JSON.stringify({
          title: "Malicious Evidence",
          summary: "Testing URL validation safety across Career Twin AI.",
          repo_url: "javascript:alert(1)",
          skills_demonstrated: ["REST API Security"],
        }),
      })
    );
    expect(badUrlRes.status).toBe(422);

    const evRes = await evidencePost(
      new Request("http://localhost:3000/api/career-twin/evidence", {
        method: "POST",
        headers,
        body: JSON.stringify({
          title: "Rate-Limited Auth Microservice",
          summary: "Implemented signed session cookies, Zod schemas, and integration tests.",
          repo_url: "https://github.com/aarav/auth-service",
          skills_demonstrated: ["REST API Security"],
        }),
      })
    );
    expect(evRes.status).toBe(201);
    const evJson = await evRes.json();
    expect(evJson.evidence.verified).toBe(false);
    expect(evJson.twin.needs_refresh).toBe(true);

    // 3. Idempotent background job queue
    const job1 = await jobsPost(
      new Request("http://localhost:3000/api/career-twin/jobs", {
        method: "POST",
        headers,
        body: JSON.stringify({
          job_type: "generate_twin",
          idempotency_key: "idem-job-unique-001",
        }),
      })
    );
    expect(job1.status).toBe(202);
    const job1Data = await job1.json();
    expect(job1Data.job.status).toBe("completed");
    expect(job1Data.deduplicated).toBe(false);

    const job2 = await jobsPost(
      new Request("http://localhost:3000/api/career-twin/jobs", {
        method: "POST",
        headers,
        body: JSON.stringify({
          job_type: "generate_twin",
          idempotency_key: "idem-job-unique-001",
        }),
      })
    );
    expect(job2.status).toBe(200);
    const job2Data = await job2.json();
    expect(job2Data.deduplicated).toBe(true);
    expect(job2Data.job.id).toBe(job1Data.job.id);

    const listJobs = await (
      await jobsGet(new Request("http://localhost:3000/api/career-twin/jobs", { headers }))
    ).json();
    expect(listJobs.jobs).toHaveLength(1);

    // 4. Pagination bounds on GET /api/career-twin
    const paged = await (
      await twinGet(
        new Request("http://localhost:3000/api/career-twin?rec_page=1&rec_limit=2", { headers })
      )
    ).json();
    expect(paged.twin.recommendations.length).toBeLessThanOrEqual(2);
    expect(paged.twin.pagination.recommendations.limit).toBe(2);
    expect(paged.twin.skill_gaps.length).toBeGreaterThan(0);
    expect(paged.twin.progress_events.length).toBeGreaterThan(0);
  });

  afterAll(() => {
    if (process.env.CE_SERVER_DB_PATH && fs.existsSync(process.env.CE_SERVER_DB_PATH)) {
      fs.rmSync(process.env.CE_SERVER_DB_PATH, { force: true });
    }
  });
});
