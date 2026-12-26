import type { AuthSession, UserRole } from "./types";
import { DEMO_USERS } from "./demo-data";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const SESSION_KEY = "ce_auth_session_v1";
const THEME_KEY = "ce_theme_v1";

export function getStoredSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function setStoredSession(session: AuthSession | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_KEY);
    } else {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

export function getDashboardPath(role: UserRole): string {
  switch (role) {
    case "student":
      return "/dashboard/student";
    case "company":
      return "/dashboard/company";
    case "college":
      return "/dashboard/college";
    case "admin":
      return "/dashboard/admin";
  }
}

export function createDemoSession(role: UserRole): AuthSession {
  const user = DEMO_USERS[role] || DEMO_USERS.student;
  const session: AuthSession = {
    access_token: `demo-token-${role}`,
    token_type: "bearer",
    user,
  };
  setStoredSession(session);
  return session;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<{ data: T | null; error: string | null; fromBackend: boolean }> {
  const session = getStoredSession();
  const token = options.token ?? session?.access_token;
  const headers: Record<string, string> = {
    ...(options.body instanceof FormData
      ? {}
      : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const errJson = await res.json();
        detail = errJson.detail || errJson.message || detail;
      } catch {
        // ignore JSON parse failure
      }
      return { data: null, error: detail, fromBackend: true };
    }
    const json = (await res.json()) as T;
    return { data: json, error: null, fromBackend: true };
  } catch {
    return {
      data: null,
      error: "Backend API unreachable; using local demo state.",
      fromBackend: false,
    };
  }
}

export function getSavedTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  const saved = window.localStorage.getItem(THEME_KEY);
  return saved === "dark" ? "dark" : "light";
}

export function saveTheme(theme: "light" | "dark"): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(THEME_KEY, theme);
}
