import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { resetRateLimitsForTests } from "@/lib/server/rate-limit";
import { resetServerDb } from "@/lib/server/store";

import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { PATCH as profilePatch } from "@/app/api/profiles/route";
import { POST as skillsPost } from "@/app/api/skills/route";
import { GET as oppsGet, POST as oppsPost } from "@/app/api/opportunities/route";
import { GET as problemsGet, POST as problemsPost } from "@/app/api/problems/route";
import { GET as teamsGet, POST as teamsPost, PATCH as teamsPatch } from "@/app/api/teams/route";
import { POST as passportPost, PATCH as passportPatch } from "@/app/api/passport/route";
import { GET as passportSlugGet } from "@/app/api/passport/[slug]/route";
import { POST as appsPost, PATCH as appsPatch } from "@/app/api/applications/route";
import { POST as projectsPost } from "@/app/api/projects/route";
import { GET as talentGet, POST as talentPost } from "@/app/api/company/talent/route";
import { GET as collegeGet, POST as collegePost } from "@/app/api/college/route";
import { GET as adminGet, PATCH as adminPatch } from "@/app/api/admin/route";
import { GET as adminGrowthGet } from "@/app/api/admin/growth/route";
import { GET as adminRevenueGet } from "@/app/api/admin/revenue/route";
import { PATCH as adminPricingPatch } from "@/app/api/admin/pricing/route";
import { GET as notifGet } from "@/app/api/notifications/route";

process.env.CE_SERVER_DB_PATH = path.join(
  os.tmpdir(),
  `ce-journeys-test-db-${process.pid}.json`
);
process.env.SESSION_COOKIE_SECRET = "journeys-test-session-secret";
process.env.VERCEL_ENV = "preview";

function bearer(token: string, json = true): HeadersInit {
  return json
    ? { authorization: `Bearer ${token}`, "content-type": "application/json" }
    : { authorization: `Bearer ${token}` };
}

describe("Stage 8 Complete End-to-End User Journeys (Student, Company, College, Admin)", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
    resetServerDb();
  });

  afterAll(() => {
    if (process.env.CE_SERVER_DB_PATH && fs.existsSync(process.env.CE_SERVER_DB_PATH)) {
      fs.rmSync(process.env.CE_SERVER_DB_PATH, { force: true });
    }
  });

  it("executes complete interconnected Student, Company, College, and Admin journeys with notifications and audit logs", async () => {
    // --- Admin signs in ---
    const admLoginRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "ops@careerecosystem.in",
          password: "PilotDemo#2026",
        }),
      })
    );
    expect(admLoginRes.status).toBe(200);
    const admToken = ((await admLoginRes.json()) as { access_token: string }).access_token;

    // --- 1. COMPANY JOURNEY: Register -> Submit verification -> Admin verifies -> Profile -> Opportunity -> Challenge ---
    const compReg = await registerPost(
      new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          full_name: "Priya Menon",
          email: "priya@kavericloud.in",
          password: "StrongPassword#2026",
          role: "company",
          organisation_name: "Kaveri Cloud Labs",
          city: "Mysuru",
          is_adult_verified: true,
          consent_accepted: true,
        }),
      })
    );
    expect(compReg.status).toBe(201);
    const compLogin = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "priya@kavericloud.in",
          password: "StrongPassword#2026",
        }),
      })
    );
    const compJson = (await compLogin.json()) as { access_token: string; user: { id: string } };
    const compToken = compJson.access_token;

    const compVerSub = await talentPost(
      new Request("http://localhost:3000/api/company/talent", {
        method: "POST",
        headers: bearer(compToken),
        body: JSON.stringify({
          action: "submit_verification",
          registration_number: "CIN-U72900KA2025PTC999001",
          document_url: "/files/kaveri-incorporation.pdf",
        }),
      })
    );
    expect(compVerSub.status).toBe(201);
    const compVerId = (await compVerSub.json()).verification_id as string;

    const compApprove = await adminPatch(
      new Request("http://localhost:3000/api/admin", {
        method: "PATCH",
        headers: bearer(admToken),
        body: JSON.stringify({
          action: "decide_verification",
          verification_id: compVerId,
          status: "verified",
          notes: "Verified Mysuru corporate incorporation and domain.",
        }),
      })
    );
    expect(compApprove.status).toBe(200);

    // Company receives verification notification
    const compNotifs = await (
      await notifGet(new Request("http://localhost:3000/api/notifications", { headers: bearer(compToken, false) }))
    ).json();
    expect(
      compNotifs.notifications.some((n: { title: string }) =>
        n.title.includes("Verification verified")
      )
    ).toBe(true);

    // Update company profile
    const compProf = await profilePatch(
      new Request("http://localhost:3000/api/profiles", {
        method: "PATCH",
        headers: bearer(compToken),
        body: JSON.stringify({
          industry: "Cloud Infrastructure",
          website: "https://kavericloud.in",
          description: "Developer telemetry systems built in Mysuru.",
        }),
      })
    );
    expect(compProf.status).toBe(200);

    // Publish internship & real-world project challenge
    const oppRes = await oppsPost(
      new Request("http://localhost:3000/api/opportunities", {
        method: "POST",
        headers: bearer(compToken),
        body: JSON.stringify({
          title: "Backend Intern — Telemetry APIs",
          opportunity_type: "internship",
          location: "Mysuru",
          work_mode: "Hybrid",
          stipend_or_ctc: "₹25,000 / month",
          duration: "6 months",
          required_skills: ["TypeScript", "PostgreSQL"],
          description: "Design indexed ingestion APIs with automated tests and dashboards.",
          deadline: "2027-02-28",
        }),
      })
    );
    expect(oppRes.status).toBe(201);
    const createdOppId = (await oppRes.json()).opportunity.id as string;

    const challengeRes = await problemsPost(
      new Request("http://localhost:3000/api/problems", {
        method: "POST",
        headers: bearer(compToken),
        body: JSON.stringify({
          title: "Smart Grid Alert Pipeline Challenge",
          location: "Remote",
          work_mode: "Remote",
          stipend_or_ctc: "₹20,000 grant + verified review",
          duration: "3 weeks",
          required_skills: ["TypeScript", "PostgreSQL"],
          description: "Build a deduplicating alert pipeline with unit tests and README.",
          problem_statement: "Deduplicate sensor bursts into PostgreSQL incident windows.",
          deadline: "2027-03-10",
        }),
      })
    );
    expect(challengeRes.status).toBe(201);
    const challengeId = (await challengeRes.json()).problem_statement.id as string;

    // --- 2. COLLEGE JOURNEY: Register -> Verify -> Add Department (duplicate check) -> CSV Report ---
    await registerPost(
      new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          full_name: "Prof. Srinivas Kulkarni",
          email: "tpo@mysuruinst.edu.in",
          password: "StrongPassword#2026",
          role: "college",
          organisation_name: "Mysuru Institute of Computing",
          city: "Mysuru",
          is_adult_verified: true,
          consent_accepted: true,
        }),
      })
    );
    const colLogin = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "tpo@mysuruinst.edu.in",
          password: "StrongPassword#2026",
        }),
      })
    );
    const colToken = ((await colLogin.json()) as { access_token: string }).access_token;

    const colVerSub = await collegePost(
      new Request("http://localhost:3000/api/college", {
        method: "POST",
        headers: bearer(colToken),
        body: JSON.stringify({
          action: "submit_verification",
          aishe_or_code: "U-9001-MYS",
        }),
      })
    );
    expect(colVerSub.status).toBe(201);
    const colVerId = (await colVerSub.json()).verification_id as string;

    expect(
      (
        await adminPatch(
          new Request("http://localhost:3000/api/admin", {
            method: "PATCH",
            headers: bearer(admToken),
            body: JSON.stringify({
              action: "decide_verification",
              verification_id: colVerId,
              status: "verified",
              notes: "AISHE letter verified.",
            }),
          })
        )
      ).status
    ).toBe(200);

    const deptOk = await collegePost(
      new Request("http://localhost:3000/api/college", {
        method: "POST",
        headers: bearer(colToken),
        body: JSON.stringify({
          action: "add_department",
          name: "Computer Science",
          code: "CSE",
          student_count: 180,
        }),
      })
    );
    expect(deptOk.status).toBe(201);

    // Duplicate department code rejected with 409
    const deptDup = await collegePost(
      new Request("http://localhost:3000/api/college", {
        method: "POST",
        headers: bearer(colToken),
        body: JSON.stringify({
          action: "add_department",
          name: "Computer Science Dup",
          code: "CSE",
        }),
      })
    );
    expect(deptDup.status).toBe(409);

    // --- 3. STUDENT JOURNEY: Register -> Profile -> Skill -> Team -> Evidence -> Proposal -> Endorsement -> Review -> Passport -> Apply ---
    await registerPost(
      new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          full_name: "Divya Gowda",
          email: "divya.gowda@mysuruinst.edu.in",
          password: "StrongPassword#2026",
          role: "student",
          organisation_name: "Mysuru Institute of Computing",
          city: "Mysuru",
          career_interests: ["Backend Systems"],
          is_adult_verified: true,
          consent_accepted: true,
        }),
      })
    );
    const stuLogin = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "divya.gowda@mysuruinst.edu.in",
          password: "StrongPassword#2026",
        }),
      })
    );
    const stuToken = ((await stuLogin.json()) as { access_token: string }).access_token;

    const stuProfRes = await profilePatch(
      new Request("http://localhost:3000/api/profiles", {
        method: "PATCH",
        headers: bearer(stuToken),
        body: JSON.stringify({
          headline: "Backend engineer shipping indexed PostgreSQL APIs",
          bio: "Final-year student focused on verifiable distributed systems.",
          github_url: "https://github.com/divya-gowda-pilot",
        }),
      })
    );
    expect(stuProfRes.status).toBe(200);
    const stuProfile = (await stuProfRes.json()).profile;

    expect(
      (
        await skillsPost(
          new Request("http://localhost:3000/api/skills", {
            method: "POST",
            headers: bearer(stuToken),
            body: JSON.stringify({
              skill_name: "TypeScript",
              category: "Engineering",
              proficiency_level: "advanced",
            }),
          })
        )
      ).status
    ).toBe(201);

    // Discover problems & join/create team
    const discProblems = await (await problemsGet(new Request("http://localhost:3000/api/problems"))).json();
    expect(discProblems.problem_statements.some((p: { id: string }) => p.id === challengeId)).toBe(true);

    const newTeamRes = await teamsPost(
      new Request("http://localhost:3000/api/teams", {
        method: "POST",
        headers: bearer(stuToken),
        body: JSON.stringify({
          name: "Mysuru Grid Squad",
          project_title: "Smart Grid Alert Pipeline Challenge",
          focus_area: "Backend APIs",
          max_members: 4,
        }),
      })
    );
    expect(newTeamRes.status).toBe(201);
    const teamId = (await newTeamRes.json()).team.id as string;

    expect(
      (
        await teamsPatch(
          new Request("http://localhost:3000/api/teams", {
            method: "PATCH",
            headers: bearer(stuToken),
            body: JSON.stringify({
              action: "add_task",
              team_id: teamId,
              title: "Write deduplication SQL tests",
            }),
          })
        )
      ).status
    ).toBe(200);
    expect((await teamsGet(new Request("http://localhost:3000/api/teams", { headers: bearer(stuToken, false) }))).status).toBe(200);

    // Submit Problem Exchange solution (duplicate guarded!) + portfolio artifact
    const propRes = await problemsPost(
      new Request("http://localhost:3000/api/problems", {
        method: "POST",
        headers: bearer(stuToken),
        body: JSON.stringify({
          problem_id: challengeId,
          title: "Smart Grid Deduplicator v1",
          summary: "Built PostgreSQL window-based deduplicator with Vitest coverage.",
          repo_url: "https://github.com/divya-gowda-pilot/grid-dedup",
        }),
      })
    );
    expect(propRes.status).toBe(201);
    const submissionId = (await propRes.json()).submission.id as string;

    const dupProp = await problemsPost(
      new Request("http://localhost:3000/api/problems", {
        method: "POST",
        headers: bearer(stuToken),
        body: JSON.stringify({
          problem_id: challengeId,
          title: "Smart Grid Deduplicator v1",
          summary: "Duplicate accidental submission attempt.",
        }),
      })
    );
    expect(dupProp.status).toBe(409);

    expect(
      (
        await passportPost(
          new Request("http://localhost:3000/api/passport", {
            method: "POST",
            headers: bearer(stuToken),
            body: JSON.stringify({
              title: "Telemetry Rate Limiter",
              evidence_type: "project",
              summary: "Sliding-window TypeScript rate limiter with unit tests.",
              repo_url: "https://github.com/divya-gowda-pilot/limiter",
              skills_demonstrated: ["TypeScript"],
              visibility: "public",
            }),
          })
        )
      ).status
    ).toBe(201);

    // Company discovers candidate, reviews project submission, student gets notified
    const talJson = await (
      await talentGet(
        new Request("http://localhost:3000/api/company/talent?skills=TypeScript", {
          headers: bearer(compToken, false),
        })
      )
    ).json();
    expect(
      talJson.candidates.some((c: { student: { id: string } }) => c.student.id === stuProfile.id)
    ).toBe(true);

    expect(
      (
        await projectsPost(
          new Request("http://localhost:3000/api/projects", {
            method: "POST",
            headers: bearer(compToken),
            body: JSON.stringify({
              project_id: submissionId,
              rating: 4.9,
              feedback: "Clean SQL window logic, solid edge-case tests, clear README.",
              recognised: true,
            }),
          })
        )
      ).status
    ).toBe(201);

    // College endorses student & generates CSV placement report
    expect(
      (
        await collegePost(
          new Request("http://localhost:3000/api/college", {
            method: "POST",
            headers: bearer(colToken),
            body: JSON.stringify({
              action: "endorse_student",
              student_id: stuProfile.id,
              skill_tags: ["TypeScript"],
              comment: "Consistently strong execution across department lab reviews.",
              rating: 5,
            }),
          })
        )
      ).status
    ).toBe(201);

    const csvRes = await collegeGet(
      new Request("http://localhost:3000/api/college?format=csv", {
        headers: bearer(colToken, false),
      })
    );
    expect(csvRes.status).toBe(200);
    expect(await csvRes.text()).toContain('"Computer Science",CSE');

    // Student toggles passport privacy (hide email), checks public passport shows review + endorsement
    await passportPatch(
      new Request("http://localhost:3000/api/passport", {
        method: "PATCH",
        headers: bearer(stuToken),
        body: JSON.stringify({ privacy: { show_email: false, passport_public: true } }),
      })
    );
    const pubPass = await (
      await passportSlugGet(
        new Request(`http://localhost:3000/api/passport/${stuProfile.passport_slug}`),
        { params: Promise.resolve({ slug: stuProfile.passport_slug }) }
      )
    ).json();
    expect(pubPass.passport.email).toBe("Hidden by privacy setting");
    expect(pubPass.passport.endorsements.length).toBe(1);
    expect(
      pubPass.passport.evidence.some((e: { evidence_type: string }) => e.evidence_type === "review")
    ).toBe(true);

    // Student discovers opportunity, applies (duplicate blocked!), Company advances stage -> student notified
    const discOpps = await (await oppsGet(new Request("http://localhost:3000/api/opportunities"))).json();
    expect(discOpps.opportunities.some((o: { id: string }) => o.id === createdOppId)).toBe(true);

    const appRes = await appsPost(
      new Request("http://localhost:3000/api/applications", {
        method: "POST",
        headers: bearer(stuToken),
        body: JSON.stringify({
          opportunity_id: createdOppId,
          cover_note: "Completed your Smart Grid Deduplicator challenge with 4.9/5 review.",
        }),
      })
    );
    expect(appRes.status).toBe(201);
    const appId = (await appRes.json()).application.id as string;

    expect(
      (
        await appsPatch(
          new Request("http://localhost:3000/api/applications", {
            method: "PATCH",
            headers: bearer(compToken),
            body: JSON.stringify({
              application_id: appId,
              status: "shortlisted",
              reviewer_notes: "Strong verified challenge deliverable.",
            }),
          })
        )
      ).status
    ).toBe(200);

    // Confirm student received ALL 3 cross-module notifications (review, endorsement, application update)
    const stuNotifs = await (
      await notifGet(new Request("http://localhost:3000/api/notifications", { headers: bearer(stuToken, false) }))
    ).json();
    const titles = stuNotifs.notifications.map((n: { title: string }) => n.title).join(" | ");
    expect(titles).toContain("Verified project review");
    expect(titles).toContain("College endorsement issued");
    expect(titles).toContain("Application update");

    // --- 4. ADMIN JOURNEY: Users -> Moderation -> Growth -> Revenue -> Pricing -> Audit Logs ---
    expect(
      (
        await adminPatch(
          new Request("http://localhost:3000/api/admin", {
            method: "PATCH",
            headers: bearer(admToken),
            body: JSON.stringify({
              action: "toggle_user_active",
              user_id: compJson.user.id,
            }),
          })
        )
      ).status
    ).toBe(200);
    expect(
      (
        await adminPatch(
          new Request("http://localhost:3000/api/admin", {
            method: "PATCH",
            headers: bearer(admToken),
            body: JSON.stringify({
              action: "moderate_opportunity",
              opportunity_id: createdOppId,
              moderation_status: "approved",
            }),
          })
        )
      ).status
    ).toBe(200);

    const growth = await (
      await adminGrowthGet(new Request("http://localhost:3000/api/admin/growth", { headers: bearer(admToken, false) }))
    ).json();
    expect(growth.metrics.non_seeded_users).toBe(3); // Company + College + Student
    expect(growth.metrics.projects_completed).toBeGreaterThanOrEqual(1);

    expect(
      (
        await adminRevenueGet(new Request("http://localhost:3000/api/admin/revenue", { headers: bearer(admToken, false) }))
      ).status
    ).toBe(200);
    expect(
      (
        await adminPricingPatch(
          new Request("http://localhost:3000/api/admin/pricing", {
            method: "PATCH",
            headers: bearer(admToken),
            body: JSON.stringify({ slug: "student_premium", monthly_price_inr: 349 }),
          })
        )
      ).status
    ).toBe(200);

    const adminData = await (
      await adminGet(new Request("http://localhost:3000/api/admin", { headers: bearer(admToken, false) }))
    ).json();
    const actions = adminData.audit_logs.map((l: { action: string }) => l.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        "ADMIN_VERIFICATION_VERIFIED",
        "PROJECT_REVIEW_VERIFIED",
        "COLLEGE_ENDORSEMENT_GRANTED",
        "ADMIN_USER_SUSPENDED",
        "ADMIN_OPPORTUNITY_APPROVED",
        "ADMIN_PRICING_UPDATED",
      ])
    );
  }, 15_000);
});
