import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import nextConfig from "../../../../next.config";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { checkRateLimit, resetRateLimitsForTests } from "@/lib/server/rate-limit";
import {
  escapeHtml,
  isSafeExternalUrl,
  paginateArray,
  parsePaginationParams,
} from "@/lib/server/security";
import { loadServerDb, persistServerDb, resetServerDb } from "@/lib/server/store";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { GET as invoiceGet } from "@/app/api/billing/invoices/[id]/route";
import { GET as oppsGet } from "@/app/api/opportunities/route";
import { ProfileUpdateSchema } from "@/lib/server/validation";

process.env.CE_SERVER_DB_PATH = path.join(
  os.tmpdir(),
  `ce-security-test-db-${process.pid}.json`
);
process.env.SESSION_COOKIE_SECRET = "security-test-session-secret";
process.env.VERCEL_ENV = "preview";

describe("Stage 6 Production Security, XSS, Headers, Pagination & SEO", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
    resetServerDb();
  });

  afterAll(() => {
    if (process.env.CE_SERVER_DB_PATH && fs.existsSync(process.env.CE_SERVER_DB_PATH)) {
      fs.rmSync(process.env.CE_SERVER_DB_PATH, { force: true });
    }
  });

  it("neutralizes HTML XSS payloads and blocks dangerous URL schemes", () => {
    expect(escapeHtml(`<script>alert("xss")</script>`)).toBe(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;"
    );
    expect(isSafeExternalUrl("https://github.com/kishorsv/Career-Ecosystem")).toBe(true);
    expect(isSafeExternalUrl("/files/sample.pdf")).toBe(true);
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeExternalUrl("//evil.example/phish")).toBe(false);

    const badProfile = ProfileUpdateSchema.safeParse({
      github_url: "javascript:alert(document.cookie)",
    });
    expect(badProfile.success).toBe(false);
  });

  it("escapes user-controlled names and line items in printable HTML invoices and enforces CSP", async () => {
    const loginRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "aarav.mehta@campus.edu.in",
          password: "PilotDemo#2026",
        }),
      })
    );
    const { access_token } = (await loginRes.json()) as { access_token: string };

    const db = loadServerDb();
    persistServerDb({
      ...db,
      invoices: [
        {
          id: "inv-xss-test",
          invoice_number: "CE-INV-2026-9999",
          order_id: "order_xss_test",
          user_id: "usr-student-1",
          customer_name: `<img src=x onerror="alert(1)">`,
          customer_type: "student",
          line_item: `<script>steal()</script>`,
          subtotal_inr: 299,
          gst_rate_pct: 18,
          gst_inr: 54,
          total_inr: 353,
          currency: "INR",
          status: "paid",
          is_sandbox: true,
          issued_at: "2026-12-27T00:00:00Z",
        },
        ...db.invoices,
      ],
    });

    const res = await invoiceGet(
      new Request("http://localhost:3000/api/billing/invoices/inv-xss-test?format=html", {
        headers: { authorization: `Bearer ${access_token}` },
      }),
      { params: Promise.resolve({ id: "inv-xss-test" }) }
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    const html = await res.text();
    expect(html).not.toContain("<script>steal()</script>");
    expect(html).toContain("&lt;script&gt;steal()&lt;/script&gt;");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });

  it("enforces bounded pagination on list endpoints and prunes high-cardinality rate limit buckets", async () => {
    const parsed = parsePaginationParams(
      new Request("http://localhost:3000/api/opportunities?page=2&limit=500")
    );
    expect(parsed.page).toBe(2);
    expect(parsed.limit).toBe(100);

    const samplePaged = paginateArray([1, 2, 3, 4, 5], 2, 2);
    expect(samplePaged.items).toEqual([3, 4]);
    expect(samplePaged.pagination.total_pages).toBe(3);

    const oppsRes = await oppsGet(
      new Request("http://localhost:3000/api/opportunities?page=1&limit=2")
    );
    expect(oppsRes.status).toBe(200);
    const json = await oppsRes.json();
    expect(json.opportunities.length).toBeLessThanOrEqual(2);
    expect(json.pagination.limit).toBe(2);
    expect(json.pagination.total).toBeGreaterThanOrEqual(json.opportunities.length);

    // Trigger bucket pruning safely across >2000 distinct keys
    for (let i = 0; i < 2050; i++) {
      checkRateLimit(`ip-flood-${i}`, 5, 1000);
    }
    expect(checkRateLimit("fresh-ip", 5, 60_000).allowed).toBe(true);
  });

  it("ships baseline security headers, disabled X-Powered-By, and valid robots/sitemap metadata", async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    const headerRules = (await nextConfig.headers?.()) || [];
    const globalRule = headerRules.find((r) => r.source === "/(.*)");
    const keys = globalRule?.headers.map((h) => h.key.toLowerCase()) || [];
    expect(keys).toEqual(
      expect.arrayContaining([
        "x-content-type-options",
        "x-frame-options",
        "referrer-policy",
        "permissions-policy",
        "strict-transport-security",
        "content-security-policy",
      ])
    );
    const apiRule = headerRules.find((r) => r.source === "/api/(.*)");
    expect(apiRule?.headers.some((h) => h.value.includes("no-store"))).toBe(true);

    const r = robots();
    expect(r.sitemap).toContain("/sitemap.xml");
    const sm = sitemap();
    expect(sm.length).toBeGreaterThanOrEqual(10);
    expect(sm.some((item) => item.url.endsWith("/pricing"))).toBe(true);
  });
});
