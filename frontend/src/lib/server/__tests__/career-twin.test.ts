import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";

import { proxy } from "@/proxy";
import { signSessionToken } from "@/lib/server/auth";
import { checkRateLimit, resetRateLimitsForTests } from "@/lib/server/rate-limit";
import { resetServerDb } from "@/lib/server/store";

import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { GET as twinGet, PATCH as twinPatch } from "@/app/api/career-twin/route";
import { POST as twinGeneratePost } from "@/app/api/career-twin/generate/route";
import { PATCH as twinRecsPatch } from "@/app/api/career-twin/recommendations/route";
import { PATCH as twinPathwaysPatch } from "@/app/api/career-twin/pathways/route";
import { POST as twinSimulatePost } from "@/app/api/career-twin/simulate/route";
import { POST as twinChatPost } from "@/app/api/career-twin/chat/route";

process.env.CE_SERVER_DB_PATH = path.join(
  os.tmpdir(),
  `ce-career-twin-test-${process.pid}.json`
);
process.env.SESSION_COOKIE_SECRET = "career-twin-test-secret";
process.env.VERCEL_ENV = "preview";

async function loginAs(email: string, password = "PilotDemo#2026") {
  const res = await loginPost(
    new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    })
  );
  const json = await res.json();
  return { res, token: json.access_token as string, user: json.user };
}

beforeEach(() => {
  resetRateLimitsForTests();
  resetServerDb();
});

describe("Career Twin AI — Auth, Persistence, Graph, Simulation, Chat & Isolation", () => {
  it("enforces authentication and role isolation on API routes and Next.js 16 proxy", async () => {
    expect((await twinGet(new Request("http://localhost:3000/api/career-twin"))).status).toBe(401);
    expect(
      (
        await twinGeneratePost(
          new Request("http://localhost:3000/api/career-twin/generate", { method: "POST" })
        )
      ).status
    ).toBe(401);

    const comp = await loginAs("hiring@aravindmobility.in");
    expect(
      (
        await twinGet(
          new Request("http://localhost:3000/api/career-twin", {
            headers: { authorization: `Bearer ${comp.token}` },
          })
        )
      ).status
    ).toBe(403);

    const compToken = signSessionToken({
      userId: comp.user.id,
      email: comp.user.email,
      role: "company",
      exp: Date.now() + 60_000,
    });
    const proxyRes = proxy(
      new NextRequest("http://localhost:3000/career-twin", {
        headers: { cookie: `ce_server_session=${compToken}` },
      })
    );
    expect(proxyRes.status).toBe(307);
    expect(proxyRes.headers.get("location")).toContain("/dashboard/company");

    process.env.ENFORCE_STRICT_DASHBOARD_AUTH = "true";
    const unauthProxy = proxy(new NextRequest("http://localhost:3000/career-twin"));
    expect(unauthProxy.status).toBe(307);
    expect(unauthProxy.headers.get("location")).toContain("/login");
    delete process.env.ENFORCE_STRICT_DASHBOARD_AUTH;
  });

  it("saves goals, generates grounded Career Twin data, updates milestones & recs, simulates pathways, and persists chat", async () => {
    const stu = await loginAs("aarav.mehta@campus.edu.in");
    const headers = {
      authorization: `Bearer ${stu.token}`,
      "content-type": "application/json",
    };

    // 1. Save career interests & goals
    const patchRes = await twinPatch(
      new Request("http://localhost:3000/api/career-twin", {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          career_interests: ["Backend Systems", "Cloud Security"],
          career_goals: ["Complete 2 verified backend API deliverables this semester"],
        }),
      })
    );
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()).twin;
    expect(patched.profile.career_interests).toContain("Cloud Security");
    expect(patched.profile.career_goals).toHaveLength(1);

    // 2. Generate Career Twin
    const genRes = await twinGeneratePost(
      new Request("http://localhost:3000/api/career-twin/generate", {
        method: "POST",
        headers,
        body: JSON.stringify({ focus_pathway: "Software Development" }),
      })
    );
    expect(genRes.status).toBe(200);
    const generated = (await genRes.json()).twin;
    expect(generated.profile.last_generated_at).toBeTruthy();
    expect(generated.recommendations.length).toBeGreaterThanOrEqual(4);
    expect(generated.recommendations[0].reasoning.length).toBeGreaterThan(10);
    expect(generated.pathways.length).toBeGreaterThanOrEqual(1);
    expect(generated.pathway_graph.stages).toHaveLength(6);
    expect(generated.skills_network.length).toBeGreaterThan(0);
    expect(generated.skills_network.some((s: { status: string }) => s.status === "verified" || s.status === "assessed")).toBe(true);
    expect(generated.timeline.length).toBeGreaterThan(1);

    // 3. Save recommendation
    const recId = generated.recommendations[0].id as string;
    const recRes = await twinRecsPatch(
      new Request("http://localhost:3000/api/career-twin/recommendations", {
        method: "PATCH",
        headers,
        body: JSON.stringify({ recommendation_id: recId, status: "saved" }),
      })
    );
    expect(recRes.status).toBe(200);
    expect(
      (await recRes.json()).twin.recommendations.find((r: { id: string }) => r.id === recId).status
    ).toBe("saved");

    // 4. Toggle pathway milestone complete & switch pathway
    const pw = generated.pathways[0];
    const ms = pw.milestones[0];
    const msRes = await twinPathwaysPatch(
      new Request("http://localhost:3000/api/career-twin/pathways", {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          pathway_id: pw.id,
          milestone_id: ms.id,
          completed: true,
        }),
      })
    );
    expect(msRes.status).toBe(200);
    const updatedPw = (await msRes.json()).twin.pathways.find((p: { id: string }) => p.id === pw.id);
    expect(updatedPw.milestones[0].completed).toBe(true);

    // 5. Run pathway simulation comparing 4 tracks
    const simRes = await twinSimulatePost(
      new Request("http://localhost:3000/api/career-twin/simulate", {
        method: "POST",
        headers,
        body: JSON.stringify({
          simulation_name: "2027 Track Comparison",
          selected_pathway: "Software Development",
          compare_pathways: [
            "Software Development",
            "Data Analytics",
            "AI and Machine Learning",
            "Cybersecurity",
          ],
        }),
      })
    );
    expect(simRes.status).toBe(201);
    const simJson = await simRes.json();
    expect(simJson.simulation.generated_result.comparisons).toHaveLength(4);
    expect(simJson.simulation.generated_result.disclaimer.toLowerCase()).toContain("do not guarantee employment");
    expect(simJson.twin.simulations).toHaveLength(1);

    // 6. Contextual AI conversation
    const chatRes = await twinChatPost(
      new Request("http://localhost:3000/api/career-twin/chat", {
        method: "POST",
        headers,
        body: JSON.stringify({ question: "What skills am I missing?" }),
      })
    );
    expect(chatRes.status).toBe(200);
    const chatJson = await chatRes.json();
    expect(chatJson.message.reasoning).toBeTruthy();
    expect(chatJson.twin.chat_history.length).toBe(2);

    // 7. Re-read GET confirms full DB persistence
    const reload = await (
      await twinGet(new Request("http://localhost:3000/api/career-twin", { headers }))
    ).json();
    expect(reload.twin.simulations).toHaveLength(1);
    expect(reload.twin.chat_history).toHaveLength(2);
    expect(reload.twin.recommendations.some((r: { status: string }) => r.status === "saved")).toBe(true);
  });

  it("enforces strict cross-student isolation and never fabricates missing profile data", async () => {
    const regRes = await registerPost(
      new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          full_name: "Empty Profile Student",
          email: "empty.twin@campus.edu.in",
          password: "StrongPassword123",
          role: "student",
          city: "Mysuru",
          is_adult_verified: true,
          consent_accepted: true,
        }),
      })
    );
    expect(regRes.status).toBe(201);
    const stuB = await loginAs("empty.twin@campus.edu.in", "StrongPassword123");
    const stuA = await loginAs("aarav.mehta@campus.edu.in");

    // Student A creates a recommendation
    const genA = await (
      await twinGeneratePost(
        new Request("http://localhost:3000/api/career-twin/generate", {
          method: "POST",
          headers: { authorization: `Bearer ${stuA.token}`, "content-type": "application/json" },
          body: JSON.stringify({}),
        })
      )
    ).json();
    const recAId = genA.twin.recommendations[0].id as string;

    // Student B cannot see Student A data and receives missing profile prompts instead of fake achievements
    const getB = await (
      await twinGet(
        new Request("http://localhost:3000/api/career-twin", {
          headers: { authorization: `Bearer ${stuB.token}` },
        })
      )
    ).json();
    expect(getB.twin.overview.evidence_achievements).toHaveLength(0);
    expect(getB.twin.overview.strengths).toHaveLength(0);
    expect(getB.twin.missing_profile_prompts.length).toBeGreaterThanOrEqual(4);
    expect(getB.twin.recommendations).toHaveLength(0);

    // Student B cannot modify Student A's recommendation
    const crossEdit = await twinRecsPatch(
      new Request("http://localhost:3000/api/career-twin/recommendations", {
        method: "PATCH",
        headers: { authorization: `Bearer ${stuB.token}`, "content-type": "application/json" },
        body: JSON.stringify({ recommendation_id: recAId, status: "dismissed" }),
      })
    );
    expect(crossEdit.status).toBe(404);
  });

  it("enforces rate limiting on Career Twin AI endpoints", () => {
    for (let i = 0; i < 2; i++) {
      expect(checkRateLimit("career_twin_test_rl", 2, 60_000).allowed).toBe(true);
    }
    expect(checkRateLimit("career_twin_test_rl", 2, 60_000).allowed).toBe(false);
  });

  afterAll(() => {
    if (process.env.CE_SERVER_DB_PATH && fs.existsSync(process.env.CE_SERVER_DB_PATH)) {
      fs.rmSync(process.env.CE_SERVER_DB_PATH, { force: true });
    }
  });
});
