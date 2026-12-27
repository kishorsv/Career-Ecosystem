/**
 * Stage 6 security helpers: strict HTML escaping, safe URL checks, and bounded pagination.
 */

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(input: unknown): string {
  return String(input ?? "").replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch] || ch);
}

export function isSafeExternalUrl(raw: string | undefined | null): boolean {
  if (!raw || raw.trim() === "") return true;
  const trimmed = raw.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function sanitizeExternalUrl(raw: string | undefined | null): string | undefined {
  if (!raw) return undefined;
  return isSafeExternalUrl(raw) ? raw.trim() : undefined;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export function parsePaginationParams(
  req: Request,
  defaultLimit = 50,
  maxLimit = 100
): { page: number; limit: number } {
  const { searchParams } = new URL(req.url);
  const rawPage = Number(searchParams.get("page") || 1);
  const rawLimit = Number(searchParams.get("limit") || defaultLimit);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(maxLimit, Math.floor(rawLimit))
      : defaultLimit;
  return { page, limit };
}

export function paginateArray<T>(
  items: T[],
  page: number,
  limit: number
): { items: T[]; pagination: PaginationMeta } {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  return {
    items: items.slice(start, start + limit),
    pagination: {
      page: safePage,
      limit,
      total,
      total_pages: totalPages,
    },
  };
}
