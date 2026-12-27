import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { resetRateLimitsForTests } from "@/lib/server/rate-limit";
import { resetServerDb } from "@/lib/server/store";

import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as contactPost } from "@/app/api/public/contact/route";
import { POST as partnershipsPost } from "@/app/api/public/partnerships/route";
import {
  GET as adminPartnershipsGet,
  PATCH as adminPartnershipsPatch,
} from "@/app/api/admin/partnerships/route";
import { GET as adminGrowthGet } from "@/app/api/admin/growth/route";

process.env.CE_SERVER_DB_PATH = path.join(
  os.tmpdir(),
  `ce-launch-test-db-${process.pid}.json`
);
process.env.SESSION_COOKIE_SECRET = "launch-test-session-secret";
process.env.VERCEL_ENV = "preview";

async function loginAs(email: string, password = "PilotDemo#2026") {
  const res = await loginPost(
    new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    })
  );
  expect(res.status).toBe(200);
  return ((await res.json()) as { access_token: string }).access_token;
}

describe("Stage 7 Partnership CRM, Public Contact & Growth Analytics", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
    resetServerDb();
  });

  afterAll(() => {
    if (process.env.CE_SERVER_DB_PATH && fs.existsSync(process.env.CE_SERVER_DB_PATH)) {
      fs.rmSync(process.env.CE_SERVER_DB_PATH, { force: true });
    }
  });

  it("saves public contact and partnership enquiries and enforces consent validation", async () => {
    // Reject missing consent on partnership form
    const badPrt = await partnershipsPost(
      new Request("http://localhost:3000/api/public/partnerships", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          enquiry_type: "college",
          full_name: "Dr. Kavita Rao",
          email: "placement@mysuru-college.edu.in",
          city: "Mysuru",
          message: "Interested in onboarding one CSE batch for pilot.",
          consent_accepted: false,
        }),
      })
    );
    expect(badPrt.status).toBe(422);

    // Accept valid college partnership enquiry
    const okPrt = await partnershipsPost(
      new Request("http://localhost:3000/api/public/partnerships", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          enquiry_type: "college",
          full_name: "Dr. Kavita Rao",
          email: "placement@mysuru-college.edu.in",
          organisation_name: "Mysuru Engineering College",
          city: "Mysuru",
          cohort_or_team_size: "120 students",
          message: "Looking to pilot Work Proof Passport for final-year students.",
          consent_accepted: true,
        }),
      })
    );
    expect(okPrt.status).toBe(201);
    const prtJson = await okPrt.json();
    expect(prtJson.reference_id).toMatch(/^CE-PRT-/);

    // Accept contact enquiry
    const okContact = await contactPost(
      new Request("http://localhost:3000/api/public/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Rohan Desai",
          email: "rohan@bengalurustartup.in",
          organisation: "GridWorks BLR",
          topic: "company",
          message: "Want to run a 3-week backend problem statement sprint.",
        }),
      })
    );
    expect(okContact.status).toBe(201);
    const contactJson = await okContact.json();
    expect(contactJson.reference_id).toMatch(/^CE-ENQ-/);
  });

  it("restricts CRM and growth analytics to admins, tracks returning users, and defines every KPI", async () => {
    const stuToken = await loginAs("aarav.mehta@campus.edu.in");
    await loginAs("aarav.mehta@campus.edu.in"); // Second login creates returning user signal
    const adminToken = await loginAs("ops@careerecosystem.in");

    // Non-admins blocked from CRM & growth endpoints
    expect(
      (
        await adminPartnershipsGet(
          new Request("http://localhost:3000/api/admin/partnerships", {
            headers: { authorization: `Bearer ${stuToken}` },
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await adminGrowthGet(
          new Request("http://localhost:3000/api/admin/growth", {
            headers: { authorization: `Bearer ${stuToken}` },
          })
        )
      ).status
    ).toBe(403);

    // Seed one startup enquiry and advance CRM stage
    await partnershipsPost(
      new Request("http://localhost:3000/api/public/partnerships", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          enquiry_type: "startup",
          full_name: "Meera Nair",
          email: "meera@blrdev.in",
          organisation_name: "BLR Dev Tools",
          city: "Bengaluru",
          message: "Interested in sponsoring a practical API challenge.",
          consent_accepted: true,
        }),
      })
    );

    const listRes = await adminPartnershipsGet(
      new Request("http://localhost:3000/api/admin/partnerships?type=startup", {
        headers: { authorization: `Bearer ${adminToken}` },
      })
    );
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.enquiries.length).toBe(1);

    const patchRes = await adminPartnershipsPatch(
      new Request("http://localhost:3000/api/admin/partnerships", {
        method: "PATCH",
        headers: {
          authorization: `Bearer ${adminToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          id: listJson.enquiries[0].id,
          stage: "pilot_proposed",
          owner_email: "ops@careerecosystem.in",
          crm_notes: "Scheduled 30-min scoping call for sprint brief.",
        }),
      })
    );
    expect(patchRes.status).toBe(200);
    expect((await patchRes.json()).enquiry.stage).toBe("pilot_proposed");

    // Verify all 11 growth KPIs + explicit definitions + returning_users >= 1 + honest paid_conversions = 0
    const growthRes = await adminGrowthGet(
      new Request("http://localhost:3000/api/admin/growth", {
        headers: { authorization: `Bearer ${adminToken}` },
      })
    );
    expect(growthRes.status).toBe(200);
    const { metrics } = await growthRes.json();
    expect(metrics.returning_users).toBeGreaterThanOrEqual(1);
    expect(metrics.paid_conversions).toBe(0);
    expect(metrics.partnerships_total).toBe(1);
    expect(Object.keys(metrics.definitions)).toEqual(
      expect.arrayContaining([
        "registered_users",
        "verified_users",
        "active_students",
        "active_companies",
        "published_opportunities",
        "applications_count",
        "projects_started",
        "projects_completed",
        "returning_users",
        "paid_conversions",
        "customer_retention_pct",
      ])
    );
  });
});
