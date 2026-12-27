/**
 * Structured JSON logger with automatic secret/PII redaction for Vercel & server logs.
 */

const SENSITIVE_KEY_PATTERN =
  /password|secret|token|cookie|signature|authorization|api_key|apikey|cvv|card_number|pin/i;

function redactObject(input: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      clean[k] = "[REDACTED]";
    } else if (v instanceof Error) {
      clean[k] = { name: v.name, message: v.message };
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      clean[k] = redactObject(v as Record<string, unknown>);
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

export function logServerEvent(
  level: "info" | "warn" | "error",
  event: string,
  context: Record<string, unknown> = {}
): void {
  const payload = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    event,
    service: "career-ecosystem-web",
    env: process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
    ...redactObject(context),
  });

  if (level === "error") {
    console.error(payload);
  } else if (level === "warn") {
    console.warn(payload);
  } else if (process.env.NODE_ENV !== "test") {
    console.log(payload);
  }
}
