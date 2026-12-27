import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { proxy } from "@/proxy";
import {
  signSessionToken,
  verifySessionToken,
} from "@/lib/server/auth";
import { checkRateLimit, resetRateLimitsForTests } from "@/lib/server/rate-limit";
import { resetServerDb } from "@/lib/server/store";
import { computeIndustryReadinessBreakdown } from "@/lib/server/intelligence";
import { validateUploadFile } from "@/lib/server/validation";

import { GET as healthGet } from "@/app/api/health/route";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { POST as resetPasswordPost } from "@/app/api/auth/reset-password/route";
import { GET as profileGet, PATCH as profilePatch } from "@/app/api/profiles/route";
import { POST as skillPost } from "@/app/api/skills/route";
import { GET as oppsGet, POST as oppsPost } from "@/app/api/opportunities/route";
import { POST as problemsPost } from "@/app/api/problems/route";
import { POST as appsPost, PATCH as appsPatch } from "@/app/api/applications/route";
import { GET as passportSlugGet } from "@/app/api/passport/[slug]/route";
import { PATCH as passportPatch } from "@/app/api/passport/route";
import { GET as assessmentsGet } from "@/app/api/assessments/route";
import { POST as assessmentsSubmit } from "@/app/api/assessments/submit/route";
import { GET as teamsGet, PATCH as teamsPatch } from "@/app/api/teams/route";
import { GET as talentGet } from "@/app/api/company/talent/route";
import { GET as collegeGet, POST as collegePost } from "@/app/api/college/route";
import { GET as adminGet, PATCH as adminPatch } from "@/app/api/admin/route";
import { POST as uploadPost } from "@/app/api/storage/upload/route";
import { POST as mentorPost } from "@/app/api/ai/mentor/route";

process.env.CE_SERVER_DB_PATH = path.join(
  os.tmpdir(),
  `ce-test-db-${process.pid}.json`
);
process.env.SESSION_COOKIE_SECRET = "backend-test-session-secret";
process.env.VERCEL_ENV = "preview";

async function loginAs(email: string, password = "PilotDemo#2026") {
  const req = new Request("http://localhost:3000/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const res = await loginPost(req);
  const json = await res.json();
  return { res, json, token: json.access_token as string };
}

beforeEach(() => {
  resetRateLimitsForTests();
  resetServerDb();
});

describe("Career Ecosystem Backend API, Security, RBAC & Intelligence", () => {
  it("reports healthy server capabilities cleanly", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.storage_buckets).toHaveLength(5);
    expect(data.pilot_policy.min_age_years).toBe(18);
  });

  it("blocks admin self-registration and enforces 18+ consent", async () => {
    const adminAttempt = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        full_name: "Attacker",
        email: "attacker@example.com",
        password: "StrongPassword123",
        role: "admin",
        is_adult_verified: true,
        consent_accepted: true,
      }),
    });
    const adminRes = await registerPost(adminAttempt);
    expect(adminRes.status).toBe(403);

    const minorAttempt = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        full_name: "Minor User",
        email: "minor@example.com",
        password: "StrongPassword123",
        role: "student",
        is_adult_verified: false,
        consent_accepted: true,
      }),
    });
    const minorRes = await registerPost(minorAttempt);
    expect(minorRes.status).toBe(422);

    const validStudent = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        full_name: "Ananya Verma",
        email: "ananya.verma@campus.edu.in",
        password: "StrongPassword123",
        role: "student",
        city: "Bengaluru",
        is_adult_verified: true,
        consent_accepted: true,
      }),
    });
    const okRes = await registerPost(validStudent);
    expect(okRes.status).toBe(201);
    const body = await okRes.json();
    expect(body.user.role).toBe("student");
  });

  it("authenticates users, handles invalid credentials, password reset, and logout", async () => {
    const bad = await loginAs("aarav.mehta@campus.edu.in", "WrongPassword1");
    expect(bad.res.status).toBe(401);

    const ok = await loginAs("aarav.mehta@campus.edu.in");
    expect(ok.res.status).toBe(200);
    expect(ok.token).toBeTruthy();

    const resetReq = new Request("http://localhost:3000/api/auth/reset-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "aarav.mehta@campus.edu.in" }),
    });
    const resetRes = await resetPasswordPost(resetReq);
    expect(resetRes.status).toBe(200);

    const outRes = await logoutPost();
    expect(outRes.status).toBe(200);
  });

  it("rejects seeded demo credentials outside preview deployments", async () => {
    const previousVercelEnv = process.env.VERCEL_ENV;
    process.env.VERCEL_ENV = "production";
    try {
      const result = await loginAs("ops@careerecosystem.in");
      expect(result.res.status).toBe(401);
    } finally {
      process.env.VERCEL_ENV = previousVercelEnv;
    }
  });

  it("fails closed when production has no session secret", () => {
    const payload = {
      userId: "usr-student-1",
      email: "aarav.mehta@campus.edu.in",
      role: "student" as const,
      exp: Date.now() + 60_000,
    };
    const token = signSessionToken(payload);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SESSION_COOKIE_SECRET", "");
    try {
      expect(verifySessionToken(token)).toBeNull();
      expect(() => signSessionToken(payload)).toThrow("SESSION_COOKIE_SECRET");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("enforces dashboard RBAC route boundaries in Next.js 16 proxy", () => {
    const studentToken = signSessionToken({
      userId: "usr-student-1",
      email: "aarav.mehta@campus.edu.in",
      role: "student",
      exp: Date.now() + 60_000,
    });

    const reqAdminAsStudent = new NextRequest("http://localhost:3000/dashboard/admin", {
      headers: { cookie: `ce_server_session=${studentToken}` },
    });
    const res = proxy(reqAdminAsStudent);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/dashboard/student");

    process.env.ENFORCE_STRICT_DASHBOARD_AUTH = "true";
    const unauthReq = new NextRequest("http://localhost:3000/dashboard/company");
    const unauthRes = proxy(unauthReq);
    expect(unauthRes.status).toBe(307);
    expect(unauthRes.headers.get("location")).toContain("/login");
    delete process.env.ENFORCE_STRICT_DASHBOARD_AUTH;
  });

  it("enforces unauthorized and cross-role rejection across protected APIs", async () => {
    const unauth = await profileGet(new Request("http://localhost:3000/api/profiles"));
    expect(unauth.status).toBe(401);

    const stuLogin = await loginAs("aarav.mehta@campus.edu.in");
    const adminAsStudent = await adminGet(
      new Request("http://localhost:3000/api/admin", {
        headers: { authorization: `Bearer ${stuLogin.token}` },
      })
    );
    expect(adminAsStudent.status).toBe(403);

    const oppAsStudent = await oppsPost(
      new Request("http://localhost:3000/api/opportunities", {
        method: "POST",
        headers: {
          authorization: `Bearer ${stuLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({}),
      })
    );
    expect(oppAsStudent.status).toBe(403);
  });

  it("handles end-to-end CRUD: profile update, skills, opportunity publish, application, interview, review & endorsement", async () => {
    const stuLogin = await loginAs("aarav.mehta@campus.edu.in");
    const compLogin = await loginAs("hiring@aravindmobility.in");
    const colLogin = await loginAs("placement@nittrichy-pilot.edu.in");
    const adminLogin = await loginAs("ops@careerecosystem.in");

    // 1. Update student profile
    const profRes = await profilePatch(
      new Request("http://localhost:3000/api/profiles", {
        method: "PATCH",
        headers: {
          authorization: `Bearer ${stuLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ city: "Chennai", career_interests: ["Systems", "PostgreSQL"] }),
      })
    );
    expect(profRes.status).toBe(200);
    const profJson = await profRes.json();
    expect(profJson.profile.city).toBe("Chennai");

    // 2. Add student skill
    const skRes = await skillPost(
      new Request("http://localhost:3000/api/skills", {
        method: "POST",
        headers: {
          authorization: `Bearer ${stuLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          skill_name: "System Architecture",
          category: "Backend Engineering",
          proficiency_level: "advanced",
        }),
      })
    );
    expect(skRes.status).toBe(201);

    // 3. Company posts new internship
    const oppRes = await oppsPost(
      new Request("http://localhost:3000/api/opportunities", {
        method: "POST",
        headers: {
          authorization: `Bearer ${compLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          title: "Distributed Systems Backend Intern",
          opportunity_type: "internship",
          location: "Bengaluru",
          work_mode: "Hybrid",
          stipend_or_ctc: "₹35,000 / month",
          duration: "6 months",
          required_skills: ["Python & FastAPI", "PostgreSQL & SQL"],
          description: "Build distributed partition ingestion pipelines with automated pytest checks.",
          deadline: "2027-03-01",
        }),
      })
    );
    expect(oppRes.status).toBe(201);
    const newOppId = (await oppRes.json()).opportunity.id as string;

    // 4. Student applies -> server computes skill gap match %
    const applyRes = await appsPost(
      new Request("http://localhost:3000/api/applications", {
        method: "POST",
        headers: {
          authorization: `Bearer ${stuLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          opportunity_id: newOppId,
          cover_note: "Demonstrated EV Telemetry Ingestion with FastAPI and PostgreSQL in Work Proof Passport.",
        }),
      })
    );
    expect(applyRes.status).toBe(201);
    const appData = await applyRes.json();
    expect(appData.application.skill_match_pct).toBeGreaterThan(70);

    // 5. Company advances application stage
    const stageRes = await appsPatch(
      new Request("http://localhost:3000/api/applications", {
        method: "PATCH",
        headers: {
          authorization: `Bearer ${compLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          application_id: appData.application.id,
          status: "interview_scheduled",
          interview_at: "2027-01-18T11:00:00Z",
        }),
      })
    );
    expect(stageRes.status).toBe(200);

    // 6. Problem Exchange proposal & peer collaboration feedback
    const propRes = await problemsPost(
      new Request("http://localhost:3000/api/problems", {
        method: "POST",
        headers: {
          authorization: `Bearer ${stuLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          problem_id: "opp-3",
          title: "Charger Heartbeat Anomaly Engine",
          summary: "Implemented sliding-window OCPP fault anomaly pipeline with integration tests.",
          repo_url: "https://github.com/sample-aarav-mehta/ocpp-engine",
        }),
      })
    );
    expect(propRes.status).toBe(201);

    const teamsRes = await teamsGet(
      new Request("http://localhost:3000/api/teams", {
        headers: { authorization: `Bearer ${stuLogin.token}` },
      })
    );
    expect(teamsRes.status).toBe(200);
    const teamsJson = await teamsRes.json();
    expect(teamsJson.recommended_teammates.length).toBeGreaterThan(0);

    const pfRes = await teamsPatch(
      new Request("http://localhost:3000/api/teams", {
        method: "PATCH",
        headers: {
          authorization: `Bearer ${stuLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          action: "peer_feedback",
          team_id: "team-1",
          recipient_name: "Kavya Iyer",
          rubric_dimension: "Code & Architecture Quality",
          comment: "Delivered clean indexed SQL rollup views and reproducible fixtures.",
        }),
      })
    );
    expect(pfRes.status).toBe(200);

    // 7. College issues endorsement & Admin decides verification + writes audit log
    const endRes = await collegePost(
      new Request("http://localhost:3000/api/college", {
        method: "POST",
        headers: {
          authorization: `Bearer ${colLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          action: "endorse_student",
          student_id: "stu-1",
          skill_tags: ["System Architecture"],
          comment: "Recognized for technical leadership across capstone reviews.",
          rating: 5,
        }),
      })
    );
    expect(endRes.status).toBe(201);

    const admRes = await adminPatch(
      new Request("http://localhost:3000/api/admin", {
        method: "PATCH",
        headers: {
          authorization: `Bearer ${adminLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          action: "decide_verification",
          verification_id: "ver-2",
          status: "verified",
          notes: "Verified CIN corporate domain credentials.",
        }),
      })
    );
    expect(admRes.status).toBe(200);

    const modRes = await adminPatch(
      new Request("http://localhost:3000/api/admin", {
        method: "PATCH",
        headers: {
          authorization: `Bearer ${adminLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          action: "moderate_opportunity",
          opportunity_id: newOppId,
          moderation_status: "approved",
        }),
      })
    );
    expect(modRes.status).toBe(200);

    const auditRes = await adminGet(
      new Request("http://localhost:3000/api/admin", {
        headers: { authorization: `Bearer ${adminLogin.token}` },
      })
    );
    const auditData = await auditRes.json();
    expect(
      auditData.audit_logs.some(
        (l: { action: string }) => l.action === "ADMIN_VERIFICATION_VERIFIED"
      )
    ).toBe(true);

    // 8. Unbiased talent discovery & College CSV export
    const talentRes = await talentGet(
      new Request("http://localhost:3000/api/company/talent?skills=Python%20%26%20FastAPI", {
        headers: { authorization: `Bearer ${compLogin.token}` },
      })
    );
    expect(talentRes.status).toBe(200);
    const talentJson = await talentRes.json();
    expect(talentJson.candidates[0].explanation.length).toBeGreaterThan(0);

    const csvRes = await collegeGet(
      new Request("http://localhost:3000/api/college?format=csv", {
        headers: { authorization: `Bearer ${colLogin.token}` },
      })
    );
    expect(csvRes.status).toBe(200);
    expect(await csvRes.text()).toContain("Department,Code,Programme");

    const pubOpps = await oppsGet(new Request("http://localhost:3000/api/opportunities"));
    expect(pubOpps.status).toBe(200);
  });

  it("enforces Work Proof Passport privacy & strips quiz answer keys", async () => {
    const stuLogin = await loginAs("aarav.mehta@campus.edu.in");

    // Strip answer keys from student quiz fetch
    const quizRes = await assessmentsGet(
      new Request("http://localhost:3000/api/assessments", {
        headers: { authorization: `Bearer ${stuLogin.token}` },
      })
    );
    const quizJson = await quizRes.json();
    expect(quizJson.assessments[0].questions[0].correct_index).toBeUndefined();

    // Grade quiz server-side
    const submitRes = await assessmentsSubmit(
      new Request("http://localhost:3000/api/assessments/submit", {
        method: "POST",
        headers: {
          authorization: `Bearer ${stuLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          assessment_id: "asmt-1",
          answers: { "q-1": 1, "q-2": 1, "q-3": 1 },
        }),
      })
    );
    expect(submitRes.status).toBe(200);
    const submitJson = await submitRes.json();
    expect(submitJson.result.score).toBe(100);
    expect(submitJson.student?.skills?.length).toBeGreaterThan(0);

    // Public passport exposes certificates & team contributions when enabled
    const publicPassport = await passportSlugGet(
      new Request("http://localhost:3000/api/passport/aarav-mehta"),
      { params: Promise.resolve({ slug: "aarav-mehta" }) }
    );
    expect(publicPassport.status).toBe(200);
    const pubJson = await publicPassport.json();
    expect(Array.isArray(pubJson.passport.certificates)).toBe(true);
    expect(Array.isArray(pubJson.passport.team_contributions)).toBe(true);

    // Ensure quiz-only profile without project deliverables stays capped below ready
    const quizOnlyBreakdown = computeIndustryReadinessBreakdown(
      {
        id: "stu-quiz",
        user_id: "usr-q",
        full_name: "Quiz Only",
        email: "q@example.com",
        headline: "",
        bio: "",
        college_name: "",
        department_name: "",
        programme: "",
        graduation_year: 2027,
        city: "Pune",
        country: "India",
        passport_slug: "quiz-only",
        readiness_score: 0,
        passport_public: true,
        privacy_settings: {
          show_email: false,
          show_cgpa: false,
          show_assessments: true,
          show_reviews: true,
          show_endorsements: true,
        },
        skills: [
          {
            id: "1",
            student_id: "stu-quiz",
            skill_id: "s1",
            skill_name: "Python & FastAPI",
            category: "Backend",
            proficiency_level: "verified",
            verified_score: 100,
            evidence_count: 1,
            is_verified: true,
          },
        ],
        evidence: [],
        endorsements: [],
      },
      []
    );
    expect(quizOnlyBreakdown.overallScore).toBeLessThanOrEqual(58);
    expect(quizOnlyBreakdown.readinessLabel).toContain("Requires Verified Project Proof");

    // Lock down passport privacy
    const privRes = await passportPatch(
      new Request("http://localhost:3000/api/passport", {
        method: "PATCH",
        headers: {
          authorization: `Bearer ${stuLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          privacy: { passport_public: false, show_cgpa: false },
        }),
      })
    );
    expect(privRes.status).toBe(200);

    const unauthPassport = await passportSlugGet(
      new Request("http://localhost:3000/api/passport/aarav-mehta"),
      { params: Promise.resolve({ slug: "aarav-mehta" }) }
    );
    expect(unauthPassport.status).toBe(403);
  });

  it("validates uploads safely and enforces rate limits + AI fallback labeling", async () => {
    const stuLogin = await loginAs("aarav.mehta@campus.edu.in");

    // Unit validation check for disallowed types and sizes
    expect(
      validateUploadFile("project-documents", "malware.exe", "application/x-msdownload", 500)
        .valid
    ).toBe(false);
    expect(
      validateUploadFile("profile-images", "avatar.png", "image/png", 8 * 1024 * 1024).valid
    ).toBe(false);
    expect(
      validateUploadFile("project-documents", "report.pdf", "application/pdf", 2048).valid
    ).toBe(true);

    // Valid upload request
    const form = new FormData();
    form.append("bucket", "project-documents");
    form.append(
      "file",
      new File([new Uint8Array([37, 80, 68, 70])], "architecture.pdf", {
        type: "application/pdf",
      })
    );
    const upRes = await uploadPost(
      new Request("http://localhost:3000/api/storage/upload", {
        method: "POST",
        headers: { authorization: `Bearer ${stuLogin.token}` },
        body: form,
      })
    );
    expect(upRes.status).toBe(201);

    // AI Career Mentor labeled fallback
    const mentorRes = await mentorPost(
      new Request("http://localhost:3000/api/ai/mentor", {
        method: "POST",
        headers: {
          authorization: `Bearer ${stuLogin.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          mode: "career_paths",
          target_role: "Backend Systems Engineer",
          interests: ["PostgreSQL"],
          prompt: "Recommend projects to improve backend readiness.",
        }),
      })
    );
    expect(mentorRes.status).toBe(200);
    const mentorData = await mentorRes.json();
    expect(mentorData.guidance.verifiedPassportFacts.length).toBeGreaterThan(0);
    expect(mentorData.guidance.recommendations[0].aiGenerated).toBe(true);

    // Rate limit enforcement
    for (let i = 0; i < 3; i++) {
      expect(checkRateLimit("test-bucket", 3, 60_000).allowed).toBe(true);
    }
    expect(checkRateLimit("test-bucket", 3, 60_000).allowed).toBe(false);
  });

  afterAll(() => {
    if (process.env.CE_SERVER_DB_PATH && fs.existsSync(process.env.CE_SERVER_DB_PATH)) {
      fs.rmSync(process.env.CE_SERVER_DB_PATH, { force: true });
    }
  });
});
