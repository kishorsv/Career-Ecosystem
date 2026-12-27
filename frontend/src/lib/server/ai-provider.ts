import crypto from "node:crypto";
import { logServerEvent } from "@/lib/server/logger";
import type { ServerDatabaseState } from "@/lib/server/store";
import type { CareerAiUsageRecord } from "@/lib/types";

export interface AiProviderHealth {
  configured: boolean;
  provider: "openai" | "gemini" | "deterministic_fallback";
  model: string;
  state: "healthy" | "degraded" | "open_circuit" | "unconfigured";
  consecutive_failures: number;
  last_error: string | null;
  last_failure_at: string | null;
  circuit_open_until: string | null;
}

export type AiCallResult =
  | {
      ok: true;
      content: string;
      provider: "openai" | "gemini";
      model: string;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      estimatedCostUsd: number;
      latencyMs: number;
    }
  | {
      ok: false;
      unconfigured: boolean;
      errorCode:
        | "unconfigured"
        | "circuit_open"
        | "timeout"
        | "rate_limited"
        | "provider_auth_error"
        | "provider_error"
        | "invalid_response";
      message: string;
      retryable: boolean;
      latencyMs: number;
    };

// Conservative estimated USD pricing per 1M tokens (override or review regularly against provider billing)
const MODEL_PRICING_PER_1M: Record<string, { input: number; output: number }> = {
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "gpt-4o": { input: 2.5, output: 10.0 },
  "gemini-2.5-flash": { input: 0.15, output: 0.6 },
  "gemini-2.5-pro": { input: 1.25, output: 10.0 },
};

const circuitState = {
  consecutiveFailures: 0,
  openUntilMs: 0,
  lastError: null as string | null,
  lastFailureAt: null as string | null,
};

export function resetAiCircuitForTests(): void {
  circuitState.consecutiveFailures = 0;
  circuitState.openUntilMs = 0;
  circuitState.lastError = null;
  circuitState.lastFailureAt = null;
}

export function resolveAiProviderConfig(): {
  configured: boolean;
  provider: "openai" | "gemini" | "deterministic_fallback";
  apiKey: string | null;
  model: string;
  timeoutMs: number;
  maxRetries: number;
  cooldownMs: number;
  requireLive: boolean;
} {
  const rawProvider = (process.env.AI_PROVIDER || "").trim().toLowerCase();
  const openaiKey = process.env.OPENAI_API_KEY?.trim() || null;
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || null;
  const genericKey = process.env.AI_API_KEY?.trim() || null;
  const timeoutMs = Math.max(1000, Math.min(30_000, Number(process.env.AI_TIMEOUT_MS || 12_000)));
  const maxRetries = Math.max(0, Math.min(4, Number(process.env.AI_MAX_RETRIES ?? 2)));
  const cooldownMs = Math.max(1000, Number(process.env.AI_CIRCUIT_COOLDOWN_MS || 30_000));
  const requireLive = process.env.AI_REQUIRE_LIVE_PROVIDER === "true";

  if (rawProvider === "deterministic_fallback") {
    return {
      configured: false,
      provider: "deterministic_fallback",
      apiKey: null,
      model: "deterministic-rules-v1",
      timeoutMs,
      maxRetries,
      cooldownMs,
      requireLive,
    };
  }

  if (rawProvider === "gemini" || (!rawProvider && geminiKey)) {
    const key = genericKey || geminiKey;
    if (key) {
      return {
        configured: true,
        provider: "gemini",
        apiKey: key,
        model: process.env.AI_MODEL?.trim() || "gemini-2.5-flash",
        timeoutMs,
        maxRetries,
        cooldownMs,
        requireLive,
      };
    }
  }

  if (rawProvider === "openai" || openaiKey || genericKey) {
    const key = genericKey || openaiKey;
    if (key) {
      return {
        configured: true,
        provider: "openai",
        apiKey: key,
        model: process.env.AI_MODEL?.trim() || "gpt-4o-mini",
        timeoutMs,
        maxRetries,
        cooldownMs,
        requireLive,
      };
    }
  }

  return {
    configured: false,
    provider: "deterministic_fallback",
    apiKey: null,
    model: "deterministic-rules-v1",
    timeoutMs,
    maxRetries,
    cooldownMs,
    requireLive,
  };
}

export function getAiProviderHealth(): AiProviderHealth {
  const cfg = resolveAiProviderConfig();
  if (!cfg.configured) {
    return {
      configured: false,
      provider: "deterministic_fallback",
      model: cfg.model,
      state: "unconfigured",
      consecutive_failures: 0,
      last_error: null,
      last_failure_at: null,
      circuit_open_until: null,
    };
  }
  const now = Date.now();
  const isOpen = circuitState.openUntilMs > now;
  const state = isOpen
    ? "open_circuit"
    : circuitState.consecutiveFailures > 0
      ? "degraded"
      : "healthy";

  return {
    configured: true,
    provider: cfg.provider,
    model: cfg.model,
    state,
    consecutive_failures: circuitState.consecutiveFailures,
    last_error: circuitState.lastError,
    last_failure_at: circuitState.lastFailureAt,
    circuit_open_until: isOpen ? new Date(circuitState.openUntilMs).toISOString() : null,
  };
}

export function estimateTokenCostUsd(
  model: string,
  promptTokens: number,
  completionTokens: number
): number {
  const pricing = MODEL_PRICING_PER_1M[model] || { input: 0.5, output: 1.5 };
  const cost =
    (Math.max(0, promptTokens) / 1_000_000) * pricing.input +
    (Math.max(0, completionTokens) / 1_000_000) * pricing.output;
  return Number(cost.toFixed(6));
}

function recordFailure(errMsg: string, cooldownMs: number): void {
  circuitState.consecutiveFailures += 1;
  circuitState.lastError = errMsg.slice(0, 200);
  circuitState.lastFailureAt = new Date().toISOString();
  if (circuitState.consecutiveFailures >= 3) {
    circuitState.openUntilMs = Date.now() + cooldownMs;
    logServerEvent("warn", "ai_circuit_breaker_opened", {
      consecutive_failures: circuitState.consecutiveFailures,
      cooldown_ms: cooldownMs,
    });
  }
}

function recordSuccess(): void {
  if (circuitState.consecutiveFailures > 0) {
    logServerEvent("info", "ai_circuit_breaker_recovered", {
      previous_failures: circuitState.consecutiveFailures,
    });
  }
  circuitState.consecutiveFailures = 0;
  circuitState.openUntilMs = 0;
  circuitState.lastError = null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function callStructuredAiProvider(params: {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxOutputTokens?: number;
}): Promise<AiCallResult> {
  const cfg = resolveAiProviderConfig();
  const startedAt = performance.now();

  if (!cfg.configured || !cfg.apiKey || cfg.provider === "deterministic_fallback") {
    return {
      ok: false,
      unconfigured: true,
      errorCode: "unconfigured",
      message: "No live AI provider API key is configured on the server.",
      retryable: false,
      latencyMs: 0,
    };
  }

  if (circuitState.openUntilMs > Date.now()) {
    return {
      ok: false,
      unconfigured: false,
      errorCode: "circuit_open",
      message: "AI provider is temporarily paused after repeated errors. Please retry shortly.",
      retryable: true,
      latencyMs: Math.round(performance.now() - startedAt),
    };
  }

  let lastError: AiCallResult | null = null;

  for (let attempt = 0; attempt <= cfg.maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

    try {
      let resp: Response;
      if (cfg.provider === "openai") {
        resp = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${cfg.apiKey}`,
          },
          body: JSON.stringify({
            model: cfg.model,
            temperature: params.temperature ?? 0.3,
            max_tokens: params.maxOutputTokens ?? 1000,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: params.systemPrompt },
              { role: "user", content: params.userPrompt },
            ],
          }),
        });
      } else {
        resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`,
          {
            method: "POST",
            signal: controller.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                { parts: [{ text: `${params.systemPrompt}\n\n${params.userPrompt}` }] },
              ],
              generationConfig: {
                responseMimeType: "application/json",
                temperature: params.temperature ?? 0.3,
                maxOutputTokens: params.maxOutputTokens ?? 1000,
              },
            }),
          }
        );
      }

      clearTimeout(timer);

      if (!resp.ok) {
        const latencyMs = Math.round(performance.now() - startedAt);
        const isRateLimit = resp.status === 429;
        const isAuthError = resp.status === 401 || resp.status === 403;
        const retryable = isRateLimit || resp.status >= 500;

        lastError = {
          ok: false,
          unconfigured: false,
          errorCode: isRateLimit
            ? "rate_limited"
            : isAuthError
              ? "provider_auth_error"
              : "provider_error",
          message: isRateLimit
            ? "AI provider rate limit reached. Please retry in a moment."
            : isAuthError
              ? "AI provider rejected server credentials."
              : `AI provider returned HTTP ${resp.status}.`,
          retryable,
          latencyMs,
        };

        logServerEvent("warn", "ai_provider_http_error", {
          provider: cfg.provider,
          model: cfg.model,
          status: resp.status,
          attempt: attempt + 1,
          retryable,
        });

        if (!retryable) {
          recordFailure(lastError.message, cfg.cooldownMs);
          return lastError;
        }
        if (attempt < cfg.maxRetries) {
          const jitter = Math.floor(Math.random() * 120);
          await sleep(Math.min(2000, 200 * 2 ** attempt) + jitter);
          continue;
        }
        recordFailure(lastError.message, cfg.cooldownMs);
        return lastError;
      }

      const json = (await resp.json()) as Record<string, unknown>;
      const latencyMs = Math.round(performance.now() - startedAt);

      let content = "";
      let promptTokens = 0;
      let completionTokens = 0;

      if (cfg.provider === "openai") {
        const choices = json.choices as
          | Array<{ message?: { content?: string } }>
          | undefined;
        content = choices?.[0]?.message?.content?.trim() || "";
        const usage = json.usage as
          | { prompt_tokens?: number; completion_tokens?: number }
          | undefined;
        promptTokens = Number(usage?.prompt_tokens || 0);
        completionTokens = Number(usage?.completion_tokens || 0);
      } else {
        const candidates = json.candidates as
          | Array<{ content?: { parts?: Array<{ text?: string }> } }>
          | undefined;
        content = candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
        const usageMeta = json.usageMetadata as
          | { promptTokenCount?: number; candidatesTokenCount?: number }
          | undefined;
        promptTokens = Number(usageMeta?.promptTokenCount || 0);
        completionTokens = Number(usageMeta?.candidatesTokenCount || 0);
      }

      if (!content) {
        recordFailure("Empty AI response body", cfg.cooldownMs);
        return {
          ok: false,
          unconfigured: false,
          errorCode: "invalid_response",
          message: "AI provider returned an empty response.",
          retryable: true,
          latencyMs,
        };
      }

      recordSuccess();
      return {
        ok: true,
        content,
        provider: cfg.provider,
        model: cfg.model,
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        estimatedCostUsd: estimateTokenCostUsd(cfg.model, promptTokens, completionTokens),
        latencyMs,
      };
    } catch (err) {
      clearTimeout(timer);
      const isTimeout = err instanceof Error && err.name === "AbortError";
      const latencyMs = Math.round(performance.now() - startedAt);
      lastError = {
        ok: false,
        unconfigured: false,
        errorCode: isTimeout ? "timeout" : "provider_error",
        message: isTimeout
          ? "AI provider request timed out."
          : "Network error while contacting AI provider.",
        retryable: true,
        latencyMs,
      };
      logServerEvent("warn", "ai_provider_request_failed", {
        provider: cfg.provider,
        model: cfg.model,
        attempt: attempt + 1,
        error_code: lastError.errorCode,
      });
      if (attempt < cfg.maxRetries) {
        const jitter = Math.floor(Math.random() * 120);
        await sleep(Math.min(2000, 200 * 2 ** attempt) + jitter);
        continue;
      }
      recordFailure(lastError.message, cfg.cooldownMs);
      return lastError;
    }
  }

  return (
    lastError || {
      ok: false,
      unconfigured: false,
      errorCode: "provider_error",
      message: "AI provider is temporarily unavailable.",
      retryable: true,
      latencyMs: Math.round(performance.now() - startedAt),
    }
  );
}

export function buildUsageRecord(params: {
  userId: string;
  operation: CareerAiUsageRecord["operation"];
  provider: string;
  model: string;
  promptTokens?: number;
  completionTokens?: number;
  estimatedCostUsd?: number;
  latencyMs: number;
  status: CareerAiUsageRecord["status"];
  errorCode?: string;
  idempotencyKey?: string;
}): CareerAiUsageRecord {
  const prompt = params.promptTokens ?? 0;
  const completion = params.completionTokens ?? 0;
  return {
    id: `aiu-${crypto.randomUUID().slice(0, 10)}`,
    user_id: params.userId,
    operation: params.operation,
    provider: params.provider,
    model: params.model,
    prompt_tokens: prompt,
    completion_tokens: completion,
    total_tokens: prompt + completion,
    estimated_cost_usd: params.estimatedCostUsd ?? 0,
    latency_ms: Math.max(0, Math.round(params.latencyMs)),
    status: params.status,
    error_code: params.errorCode,
    idempotency_key: params.idempotencyKey,
    created_at: new Date().toISOString(),
  };
}

export function appendAiUsage(
  db: ServerDatabaseState,
  record: CareerAiUsageRecord
): ServerDatabaseState {
  return {
    ...db,
    careerAiUsage: [record, ...(db.careerAiUsage || [])].slice(0, 5000),
  };
}
