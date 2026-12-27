import type { AuthSession, User, UserRole } from "./types";
import { DEMO_USERS } from "./demo-data";

// Same-origin Next.js App Router API routes by default; optional override via NEXT_PUBLIC_API_URL
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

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

export function hasLiveServerSession(session: AuthSession | null): boolean {
  return Boolean(session && !session.access_token.startsWith("demo-token-"));
}

export function setStoredSession(session: AuthSession | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_KEY);
      document.cookie = "ce_demo_preview=; path=/; max-age=0; SameSite=Lax";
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

export function createDemoSession(
  role: UserRole,
  overrides?: Partial<Pick<User, "full_name" | "email">>
): AuthSession {
  const baseUser = DEMO_USERS[role] || DEMO_USERS.student;
  const user: User = {
    ...baseUser,
    full_name: overrides?.full_name?.trim() || baseUser.full_name,
    email: overrides?.email?.trim() || baseUser.email,
  };
  const session: AuthSession = {
    access_token: `demo-token-${role}`,
    token_type: "bearer",
    user,
  };
  setStoredSession(session);
  if (typeof document !== "undefined") {
    document.cookie = `ce_demo_preview=${role}; path=/; max-age=43200; SameSite=Lax`;
  }
  return session;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<{ data: T | null; error: string | null; status: number; fromBackend: boolean }> {
  const session = getStoredSession();
  const token =
    options.token ??
    (session && !session.access_token.startsWith("demo-token-")
      ? session.access_token
      : undefined);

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
      credentials: "include",
      headers,
    });
    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const errJson = await res.json();
        detail = errJson.error || errJson.detail || errJson.message || detail;
      } catch {
        // ignore parse failure
      }
      return { data: null, error: detail, status: res.status, fromBackend: true };
    }
    const json = (await res.json()) as T;
    return { data: json, error: null, status: res.status, fromBackend: true };
  } catch {
    return {
      data: null,
      error: "Backend API unreachable; using local demo state.",
      status: 0,
      fromBackend: false,
    };
  }
}

export async function uploadStorageFile(
  bucket:
    | "profile-images"
    | "project-documents"
    | "certificates"
    | "portfolio-attachments"
    | "verification-documents",
  file: File
) {
  const formData = new FormData();
  formData.append("bucket", bucket);
  formData.append("file", file);
  return apiRequest<{
    ok: boolean;
    storage_backend: string;
    bucket: string;
    storage_path: string;
    signed_url: string | null;
    size_bytes: number;
  }>("/api/storage/upload", {
    method: "POST",
    body: formData,
  });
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
