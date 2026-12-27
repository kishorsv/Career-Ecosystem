/**
 * Career Twin AI — Reproducible Local Load & Capacity Test Harness
 *
 * Tests against a staging-like production `next start` instance backed by an isolated
 * temp database seeded with 1,000+ registered user records so capacity & latency metrics
 * reflect realistic dataset scale (never run against production user data).
 *
 * Usage:
 *   node frontend/scripts/load-test-career-twin.mjs --users 1000 --concurrency 20 --requests 200
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";

const args = process.argv.slice(2);
const argVal = (flag, fallback) => {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? Number(args[idx + 1]) : fallback;
};

const REGISTERED_USERS = Math.max(10, argVal("--users", 1000));
const CONCURRENCY = Math.max(1, argVal("--concurrency", 20));
const TOTAL_REQUESTS = Math.max(10, argVal("--requests", 200));
const PORT = argVal("--port", 3188);
const BASE = `http://127.0.0.1:${PORT}`;

const frontendDir = path.resolve(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1"), "..");
const tempDbPath = path.join(os.tmpdir(), `ce-loadtest-${process.pid}.json`);
const secret = crypto.randomBytes(32).toString("hex");

function signToken(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(1));
}

const nextBin = path.join(frontendDir, "node_modules", "next", "dist", "bin", "next");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const serverProc = spawn(
  process.execPath,
  [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"],
  {
    cwd: frontendDir,
    env: {
      ...process.env,
      CE_SERVER_DB_PATH: tempDbPath,
      SESSION_COOKIE_SECRET: secret,
      VERCEL_ENV: "preview",
      RATE_LIMIT_PER_MINUTE: "120",
      AI_RATE_LIMIT_PER_HOUR: "200",
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  }
);

try {
  // 1. Wait for initial seed & boot
  let ready = false;
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) { ready = true; break; }
    } catch {}
    await sleep(300);
  }
  if (!ready) throw new Error("Staging server failed to boot.");

  // 2. Seed 1,000+ registered accounts directly into temp DB before restarting?
  // Note: loadServerDb reads from disk once per cold boot; restart cleanly after seeding!
  const seededJson = JSON.parse(fs.readFileSync(tempDbPath, "utf8"));
  const baseStudent = seededJson.students[0];
  const baseUser = seededJson.users.find((u) => u.role === "student");
  const extraCount = Math.max(0, REGISTERED_USERS - seededJson.users.length);
  const seededTokens = [];
  for (let i = 0; i < extraCount; i++) {
    const uid = `usr-load-${i + 1}`;
    const email = `load.student.${i + 1}@campus.edu.in`;
    seededJson.users.push({
      ...baseUser,
      id: uid,
      email,
      full_name: `Load Test Student ${i + 1}`,
    });
    seededJson.students.push({
      ...baseStudent,
      id: `stu-load-${i + 1}`,
      user_id: uid,
      email,
      full_name: `Load Test Student ${i + 1}`,
      passport_slug: `load-student-${i + 1}`,
    });
    if (i < 50) {
      seededTokens.push(
        signToken({ userId: uid, email, role: "student", exp: Date.now() + 3600_000 })
      );
    }
  }
  fs.writeFileSync(tempDbPath, JSON.stringify(seededJson), "utf8");
  try { execFileSync("taskkill", ["/PID", String(serverProc.pid), "/T", "/F"], { stdio: "ignore" }); } catch {}
  await sleep(400);

  const server2 = spawn(
    process.execPath,
    [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"],
    {
      cwd: frontendDir,
      env: {
        ...process.env,
        CE_SERVER_DB_PATH: tempDbPath,
        SESSION_COOKIE_SECRET: secret,
        VERCEL_ENV: "preview",
        RATE_LIMIT_PER_MINUTE: "120",
        AI_RATE_LIMIT_PER_HOUR: "200",
      },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    }
  );

  try {
    ready = false;
    for (let i = 0; i < 60; i++) {
      try {
        const r = await fetch(`${BASE}/api/health`);
        if (r.ok) { ready = true; break; }
      } catch {}
      await sleep(300);
    }
    if (!ready) throw new Error("Seeded 1,000-user server failed to boot.");

    const dbMeta = JSON.parse(fs.readFileSync(tempDbPath, "utf8"));
    console.log(
      `SEEDED_USERS=${dbMeta.users.length} CONCURRENCY=${CONCURRENCY} TOTAL_REQUESTS=${TOTAL_REQUESTS}`
    );

    // 3. Fire mixed concurrent workload: GET /api/career-twin, GET /api/health, POST /api/career-twin/simulate, POST /api/career-twin/chat
    const latencies = [];
    const statusCounts = {};
    const endpointLatencies = { health: [], twin_get: [], simulate: [], chat: [] };
    let cursor = 0;
    const t0 = performance.now();

    const worker = async () => {
      while (true) {
        const idx = cursor++;
        if (idx >= TOTAL_REQUESTS) break;
        const token = seededTokens[idx % seededTokens.length];
        const kind = idx % 10;
        const start = performance.now();
        let label = "twin_get";
        let resp;
        try {
          if (kind === 0) {
            label = "health";
            resp = await fetch(`${BASE}/api/health`);
          } else if (kind === 1) {
            label = "simulate";
            resp = await fetch(`${BASE}/api/career-twin/simulate`, {
              method: "POST",
              headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
              body: JSON.stringify({
                selected_pathway: "Software Development",
                compare_pathways: ["Software Development", "Data Analytics"],
              }),
            });
          } else if (kind === 2) {
            label = "chat";
            resp = await fetch(`${BASE}/api/career-twin/chat`, {
              method: "POST",
              headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
              body: JSON.stringify({ question: "What skills am I missing?" }),
            });
          } else {
            label = "twin_get";
            resp = await fetch(`${BASE}/api/career-twin?rec_limit=10&sim_limit=5`, {
              headers: { authorization: `Bearer ${token}` },
            });
          }
          const dt = performance.now() - start;
          latencies.push(dt);
          endpointLatencies[label].push(dt);
          statusCounts[resp.status] = (statusCounts[resp.status] || 0) + 1;
          await resp.arrayBuffer();
        } catch {
          statusCounts.network_error = (statusCounts.network_error || 0) + 1;
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
    const elapsedSec = (performance.now() - t0) / 1000;
    const sorted = [...latencies].sort((a, b) => a - b);

    const summary = {
      registered_users: dbMeta.users.length,
      concurrent_workers: CONCURRENCY,
      total_requests: TOTAL_REQUESTS,
      duration_sec: Number(elapsedSec.toFixed(2)),
      throughput_rps: Number((TOTAL_REQUESTS / elapsedSec).toFixed(1)),
      status_counts: statusCounts,
      overall_ms: {
        p50: percentile(sorted, 50),
        p95: percentile(sorted, 95),
        p99: percentile(sorted, 99),
        max: percentile(sorted, 100),
      },
      by_endpoint_p95_ms: Object.fromEntries(
        Object.entries(endpointLatencies).map(([k, arr]) => [
          k,
          percentile([...arr].sort((a, b) => a - b), 95),
        ])
      ),
    };
    console.log("LOAD_TEST_RESULT:", JSON.stringify(summary, null, 2));
  } finally {
    try { execFileSync("taskkill", ["/PID", String(server2.pid), "/T", "/F"], { stdio: "ignore" }); } catch {}
  }
} finally {
  try { execFileSync("taskkill", ["/PID", String(serverProc.pid), "/T", "/F"], { stdio: "ignore" }); } catch {}
  try { fs.rmSync(tempDbPath, { force: true }); } catch {}
}
