import { logServerEvent } from "@/lib/server/logger";
import type { ServerDatabaseState } from "@/lib/server/store";
import type {
  ExternalDataCacheRecord,
  ExternalIntegrationStatus,
  GitHubSyncSummary,
} from "@/lib/types";

const GITHUB_CACHE_TTL_MS = 6 * 60 * 60_000; // 6 hours
const GITHUB_TIMEOUT_MS = 8_000;

/**
 * Strictly extracts a GitHub username (SSRF-safe). Rejects arbitrary hosts,
 * IP literals, or malformed usernames.
 */
export function extractGitHubUsername(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  if (trimmed.includes("://") || trimmed.startsWith("github.com/")) {
    try {
      const normalized = trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
      const url = new URL(normalized);
      if (url.hostname !== "github.com" && url.hostname !== "www.github.com") {
        return null;
      }
      const seg = url.pathname.split("/").filter(Boolean)[0];
      if (!seg) return null;
      candidate = seg;
    } catch {
      return null;
    }
  }

  // GitHub username spec: 1-39 chars, alphanumeric or hyphen, no leading/trailing hyphen
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(candidate)) {
    return null;
  }
  return candidate;
}

export function getExternalIntegrationsStatus(): ExternalIntegrationStatus[] {
  const hasGitHubToken = Boolean(process.env.GITHUB_TOKEN?.trim());
  const hasAdzuna = Boolean(
    process.env.ADZUNA_APP_ID?.trim() && process.env.ADZUNA_APP_KEY?.trim()
  );
  const hasOnet = Boolean(process.env.ONET_API_KEY?.trim());
  const hasLearningApi = Boolean(process.env.COURSERA_API_KEY?.trim());

  return [
    {
      id: "github_rest_v3",
      name: "GitHub Public REST API v3",
      category: "code_portfolio",
      status: hasGitHubToken ? "active_authenticated" : "active_public",
      requires_env: ["GITHUB_TOKEN (optional — raises rate limit from 60 to 5,000 req/hr)"],
      documentation_url: "https://docs.github.com/en/rest",
      note: hasGitHubToken
        ? "Authenticated server-side adapter active with 6-hour response caching."
        : "Public unauthenticated adapter active (60 req/hr per IP, 6-hour cache). Add GITHUB_TOKEN for production traffic.",
    },
    {
      id: "adzuna_jobs",
      name: "Adzuna Jobs & Internships API",
      category: "jobs",
      status: hasAdzuna ? "active_authenticated" : "not_configured",
      requires_env: ["ADZUNA_APP_ID", "ADZUNA_APP_KEY"],
      documentation_url: "https://developer.adzuna.com/",
      note: hasAdzuna
        ? "Credentials present — ready for live verification."
        : "Not configured. Career Twin AI shows only real internal Career Ecosystem opportunities; zero fake external listings are injected.",
    },
    {
      id: "onet_skills",
      name: "O*NET Skills Taxonomy API",
      category: "skills_taxonomy",
      status: hasOnet ? "active_authenticated" : "not_configured",
      requires_env: ["ONET_API_KEY"],
      documentation_url: "https://services.onetcenter.org/",
      note: hasOnet
        ? "Credentials present — ready for taxonomy sync."
        : "Not configured. Uses documented internal pathway blueprints until API credentials are provisioned.",
    },
    {
      id: "learning_resources_provider",
      name: "Verified Learning Resource Provider",
      category: "learning",
      status: hasLearningApi ? "active_authenticated" : "not_configured",
      requires_env: ["COURSERA_API_KEY"],
      documentation_url: "https://building.coursera.org/developer-program/",
      note: hasLearningApi
        ? "Credentials present — ready for catalog verification."
        : "Not configured. Students track real self-directed or faculty-assigned learning activities explicitly marked self-reported.",
    },
  ];
}

export async function fetchGitHubPublicProfileAndRepos(params: {
  usernameOrUrl: string;
  db: ServerDatabaseState;
  forceRefresh?: boolean;
}): Promise<
  | { ok: true; summary: GitHubSyncSummary; cacheRecord?: ExternalDataCacheRecord }
  | { ok: false; status: number; errorCode: string; message: string }
> {
  const username = extractGitHubUsername(params.usernameOrUrl);
  if (!username) {
    return {
      ok: false,
      status: 422,
      errorCode: "invalid_github_username",
      message: "Provide a valid GitHub username or https://github.com/<username> URL.",
    };
  }

  const cacheKey = `github:user:${username.toLowerCase()}`;
  const now = Date.now();
  const cached = (params.db.externalDataCache || []).find(
    (c) => c.cache_key === cacheKey && Date.parse(c.expires_at) > now
  );
  if (cached && !params.forceRefresh) {
    return {
      ok: true,
      summary: {
        ...(cached.payload as unknown as GitHubSyncSummary),
        from_cache: true,
      },
    };
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "CareerEcosystem-CareerTwinAI/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GITHUB_TIMEOUT_MS);

  try {
    const profileUrl = `https://api.github.com/users/${encodeURIComponent(username)}`;
    const reposUrl = `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=10&type=owner`;

    const [profileRes, reposRes] = await Promise.all([
      fetch(profileUrl, { headers, signal: controller.signal }),
      fetch(reposUrl, { headers, signal: controller.signal }),
    ]);
    clearTimeout(timer);

    if (profileRes.status === 404) {
      return {
        ok: false,
        status: 404,
        errorCode: "github_user_not_found",
        message: `GitHub user "${username}" was not found.`,
      };
    }

    if (profileRes.status === 403 || profileRes.status === 429 || reposRes.status === 403) {
      const remaining = profileRes.headers.get("x-ratelimit-remaining");
      logServerEvent("warn", "github_api_rate_limited", {
        username,
        remaining,
        status: profileRes.status,
      });
      return {
        ok: false,
        status: 429,
        errorCode: "github_rate_limited",
        message: "GitHub API rate limit reached. Configure GITHUB_TOKEN on the server or retry later.",
      };
    }

    if (!profileRes.ok || !reposRes.ok) {
      return {
        ok: false,
        status: 503,
        errorCode: "github_upstream_error",
        message: `GitHub API is temporarily unavailable (HTTP ${profileRes.status}/${reposRes.status}).`,
      };
    }

    const profileData = (await profileRes.json()) as {
      login?: string;
      html_url?: string;
      public_repos?: number;
      followers?: number;
    };
    const reposData = (await reposRes.json()) as Array<{
      name?: string;
      html_url?: string;
      description?: string | null;
      language?: string | null;
      stargazers_count?: number;
      updated_at?: string;
      fork?: boolean;
    }>;

    const ownRepos = (Array.isArray(reposData) ? reposData : []).filter((r) => !r.fork);
    const langCounts = new Map<string, number>();
    for (const r of ownRepos) {
      if (r.language) {
        langCounts.set(r.language, (langCounts.get(r.language) || 0) + 1);
      }
    }

    const retrievedAt = new Date(now).toISOString();
    const expiresAt = new Date(now + GITHUB_CACHE_TTL_MS).toISOString();

    const summary: GitHubSyncSummary = {
      username: profileData.login || username,
      profile_url: profileData.html_url || `https://github.com/${username}`,
      public_repos_count: Number(profileData.public_repos ?? ownRepos.length),
      followers_count: Number(profileData.followers ?? 0),
      top_languages: [...langCounts.entries()]
        .map(([language, repo_count]) => ({ language, repo_count }))
        .sort((a, b) => b.repo_count - a.repo_count)
        .slice(0, 6),
      repositories: ownRepos.slice(0, 6).map((r) => ({
        name: r.name || "repository",
        html_url: r.html_url || `https://github.com/${username}`,
        description: (r.description || "No description provided.").slice(0, 200),
        language: r.language || "Unspecified",
        stars: Number(r.stargazers_count || 0),
        updated_at: (r.updated_at || retrievedAt).slice(0, 10),
      })),
      source_name: "GitHub REST API v3",
      retrieved_at: retrievedAt,
      expires_at: expiresAt,
      from_cache: false,
      disclaimer:
        "Public GitHub repository metadata retrieved directly from GitHub. Repo presence does NOT automatically mark any skill as verified without rubric review.",
    };

    const cacheRecord: ExternalDataCacheRecord = {
      cache_key: cacheKey,
      provider: "github",
      source_name: "GitHub REST API v3",
      source_url: profileUrl,
      payload: summary as unknown as Record<string, unknown>,
      http_status: 200,
      retrieved_at: retrievedAt,
      expires_at: expiresAt,
    };

    return { ok: true, summary, cacheRecord };
  } catch (err) {
    clearTimeout(timer);
    const isTimeout = err instanceof Error && err.name === "AbortError";
    logServerEvent("warn", "github_api_failed", {
      username,
      timeout: isTimeout,
    });
    return {
      ok: false,
      status: 503,
      errorCode: isTimeout ? "github_timeout" : "github_network_error",
      message: isTimeout
        ? "GitHub API request timed out. Existing cached data is preserved."
        : "Unable to reach GitHub API right now. Try again later.",
    };
  }
}
