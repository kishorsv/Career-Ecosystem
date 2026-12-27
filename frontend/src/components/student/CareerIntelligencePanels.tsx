"use client";

import { useState, type FormEvent } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Bot,
  Info,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  ChartMount,
  ErrorBanner,
  SectionCard,
} from "@/components/dashboard/DashboardPrimitives";
import { computeSkillGap } from "@/components/dashboard/SkillGapHelper";
import { apiRequest } from "@/lib/api";
import type { WorkspaceStore } from "@/lib/local-store";
import type {
  AiMentorResult,
  IndustryReadinessBreakdown,
  StudentProfile,
  Team,
} from "@/lib/types";

function computeLocalReadinessBreakdown(
  student: StudentProfile,
  teams: Team[]
): IndustryReadinessBreakdown {
  const verifiedSkills = student.skills.filter((s) => s.is_verified);
  const avgSkill =
    student.skills.length > 0
      ? student.skills.reduce((a, b) => a + b.verified_score, 0) /
        student.skills.length
      : 0;
  const technicalScore = Math.min(
    100,
    Math.round(avgSkill * 0.65 + Math.min(35, verifiedSkills.length * 10))
  );
  const projectArtifacts = student.evidence.filter(
    (e) => e.evidence_type === "project" || e.evidence_type === "review"
  );
  const verifiedProjects = projectArtifacts.filter((e) => e.verified);
  const practicalScore = Math.min(
    100,
    verifiedProjects.length * 35 + Math.min(30, projectArtifacts.length * 15)
  );
  const portfolioScore = Math.min(
    100,
    (student.bio.length >= 40 ? 30 : 10) +
      (student.github_url ? 25 : 0) +
      (student.resume_url ? 25 : 0) +
      Math.min(20, student.endorsements.length * 10)
  );
  const myTeams = teams.filter((t) =>
    t.members.some((m) => m.user_id === student.user_id)
  );
  const completedTasks = myTeams.flatMap((t) =>
    t.tasks.filter((tk) => tk.done)
  ).length;
  const peerReviews = myTeams.flatMap((t) => t.peer_feedback || []).length;
  const collaborationScore = Math.min(
    100,
    myTeams.length * 30 +
      Math.min(40, peerReviews * 20) +
      Math.min(30, completedTasks * 10)
  );
  const communicationScore = Math.min(
    100,
    (student.headline.length >= 25 ? 25 : 10) +
      Math.min(
        45,
        projectArtifacts.filter((p) => p.summary.length >= 40).length * 22
      ) +
      Math.min(30, student.endorsements.length * 15)
  );
  const problemSolvingScore = Math.min(
    100,
    Math.min(40, verifiedSkills.length * 12) +
      Math.min(60, verifiedProjects.length * 30)
  );

  const rawOverall = Math.round(
    technicalScore * 0.22 +
      practicalScore * 0.24 +
      problemSolvingScore * 0.18 +
      collaborationScore * 0.14 +
      communicationScore * 0.11 +
      portfolioScore * 0.11
  );
  const hasRealProjectProof = verifiedProjects.length >= 1;
  const overallScore = hasRealProjectProof
    ? rawOverall
    : Math.min(rawOverall, 58);

  return {
    overallScore,
    jobReadyClaimed: false,
    readinessLabel: !hasRealProjectProof
      ? "Quiz-Only Guard Active (Needs Verified Project Proof)"
      : overallScore >= 80
        ? "Industry Verified Builder"
        : overallScore >= 60
          ? "Progressing Toward Readiness"
          : "Foundation Stage",
    transparencyNote:
      "Transparent weighted calculation across 6 observable axes. Passing assessments alone caps readiness at 58% until at least one practical project deliverable receives verified review.",
    dimensions: [
      {
        key: "technical",
        label: "Technical Skills",
        score: technicalScore,
        weightPct: 22,
        evidenceSummary: `${verifiedSkills.length} verified / ${student.skills.length} skills`,
        formulaNote: "65% average benchmark score + up to 35 pts verified count",
      },
      {
        key: "practical",
        label: "Practical Experience",
        score: practicalScore,
        weightPct: 24,
        evidenceSummary: `${verifiedProjects.length} verified project deliverable(s)`,
        formulaNote: "35 pts per verified project + 15 pts per submitted repo",
      },
      {
        key: "problem_solving",
        label: "Problem-Solving",
        score: problemSolvingScore,
        weightPct: 18,
        evidenceSummary: `${verifiedProjects.length} reviewed challenges`,
        formulaNote: "30 pts per reviewed problem solution + benchmark fluency",
      },
      {
        key: "collaboration",
        label: "Collaboration",
        score: collaborationScore,
        weightPct: 14,
        evidenceSummary: `${myTeams.length} squad(s), ${peerReviews} peer rubric reviews`,
        formulaNote: "Squad participation + peer rubric quality (never commit count alone)",
      },
      {
        key: "communication",
        label: "Communication",
        score: communicationScore,
        weightPct: 11,
        evidenceSummary: `${projectArtifacts.filter((p) => p.summary.length >= 40).length} documented artifacts`,
        formulaNote: "Technical write-ups, endorsements, and summary clarity",
      },
      {
        key: "portfolio",
        label: "Professional Portfolio",
        score: portfolioScore,
        weightPct: 11,
        evidenceSummary: `${student.github_url ? "GitHub attached" : "Missing GitHub"} · ${student.endorsements.length} endorsements`,
        formulaNote: "Bio completeness + repository link + resume + endorsements",
      },
    ],
  };
}

export function StudentAiMentorPanel({
  student,
  store,
  onNavigateTab,
}: {
  student: StudentProfile;
  store: WorkspaceStore;
  onNavigateTab: (tabId: string) => void;
}) {
  const [mode, setMode] = useState<
    | "career_paths"
    | "learning_resources"
    | "project_suggestions"
    | "interview_prep"
    | "role_breakdown"
    | "chat"
  >("career_paths");
  const [targetRole, setTargetRole] = useState("Backend Systems Engineer");
  const [interestsInput, setInterestsInput] = useState(
    (student.career_interests || ["Backend Systems", "PostgreSQL"]).join(", ")
  );
  const [prompt, setPrompt] = useState(
    "What projects and interview prep topics will close my skill gaps fastest?"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiMentorResult | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);

  const askMentor = async (e: FormEvent) => {
    e.preventDefault();
    if (prompt.trim().length < 3) {
      setError("Enter a question or prompt for Career Mentor.");
      return;
    }
    setLoading(true);
    setError(null);

    const interests = interestsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await apiRequest<{
      guidance: AiMentorResult;
      usage: { remaining: number; limit_per_hour: number };
    }>("/api/ai/mentor", {
      method: "POST",
      body: JSON.stringify({
        mode,
        target_role: targetRole,
        interests,
        prompt: prompt.trim(),
      }),
    });
    setLoading(false);

    if (res.data) {
      setResult(res.data.guidance);
      setRemaining(res.data.usage.remaining);
      return;
    }

    // Authenticated API required for server route; provide local fallback cleanly with explicit banner
    if (res.status === 401 || !res.fromBackend) {
      const gap = computeSkillGap(student.skills, [
        "Python & FastAPI",
        "PostgreSQL & SQL",
        "REST API Security",
        "Docker & CI/CD",
      ]);
      setResult({
        mode,
        targetRole,
        source: "deterministic_fallback",
        aiGeneratedLabel:
          res.status === 401
            ? "Deterministic Local Advisory Preview (Sign in for Server-Side AI Mentor & Rate Limits)"
            : "Deterministic Local Fallback",
        disclaimer:
          "AI and advisory suggestions are clearly separated from verified credentials and never grant certificates, scores, or verification badges.",
        verifiedPassportFacts: [
          `Verified Readiness Index: ${student.readiness_score}%`,
          `Verified Skills: ${
            student.skills
              .filter((s) => s.is_verified)
              .map((s) => `${s.skill_name} (${s.verified_score}%)`)
              .join(", ") || "None yet"
          }`,
          `Verified Deliverables: ${student.evidence.filter((e) => e.verified).length}`,
        ],
        recommendations: [
          {
            category: "Career Path",
            title: `${targetRole} Pathway Overview`,
            detail: `Current match against core backend standards is ${gap.matchPct}%. Prioritize ${gap.missingSkills.join(", ") || "system architecture"} to unlock senior internships.`,
            aiGenerated: true,
          },
          {
            category: "Project Build",
            title: `Recommended Challenge from ${store.opportunities.length} Open Briefs`,
            detail:
              store.opportunities[2]?.description ||
              "Build a tested REST service with relational indexing and submit it to Problem Exchange.",
            aiGenerated: true,
          },
          {
            category: "Interview Prep",
            title: "Architecture & Evidence Walkthrough",
            detail: `Prepare 3 concise trade-offs from "${student.evidence[0]?.title || "your portfolio"}" covering error handling, validation, and testing.`,
            aiGenerated: true,
          },
        ],
        nextAction: gap.recommendedAction,
      });
      return;
    }

    setError(res.error || "Unable to fetch AI Career Mentor guidance.");
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="AI Career Mentor"
        subtitle="Personalised career advisor grounded in your Work Proof Passport — AI suggestions remain strictly separated from verified records"
        action={
          remaining !== null ? (
            <span className="rounded-full bg-[#0d7480]/12 px-3 py-1 text-xs font-medium text-[#0d7480]">
              {remaining} hourly calls left
            </span>
          ) : undefined
        }
      >
        <form onSubmit={askMentor} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Guidance Mode</label>
              <select
                aria-label="Guidance mode"
                className="ce-input-ctrl"
                value={mode}
                onChange={(e) =>
                  setMode(e.target.value as typeof mode)
                }
              >
                <option value="career_paths">Explain Career Paths</option>
                <option value="learning_resources">Learning Resources</option>
                <option value="project_suggestions">Suggest Suitable Projects</option>
                <option value="interview_prep">Prepare for Interviews</option>
                <option value="role_breakdown">Explain Skill Requirements</option>
                <option value="chat">Open Mentor Question</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Target Role</label>
              <input
                className="ce-input-ctrl"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Career Interests</label>
              <input
                className="ce-input-ctrl"
                value={interestsInput}
                onChange={(e) => setInterestsInput(e.target.value)}
                placeholder="e.g. Distributed APIs, FinTech"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">
              Ask Career Mentor
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                className="ce-input-ctrl flex-1"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask about role paths, projects, interview questions, or skill gaps..."
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#0d7480] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating...
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" /> Ask Career Mentor
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} onRetry={() => setError(null)} />
          </div>
        )}
      </SectionCard>

      {result && (
        <div className="grid gap-6 lg:grid-cols-3">
          <SectionCard
            title="Verified Passport Facts"
            subtitle="Grounded database/portfolio records (not AI generated)"
          >
            <ul className="space-y-2.5 text-xs">
              {result.verifiedPassportFacts.map((fact) => (
                <li
                  key={fact}
                  className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/8 p-3"
                >
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{fact}</span>
                </li>
              ))}
            </ul>
          </SectionCard>

          <SectionCard
            title={result.aiGeneratedLabel}
            subtitle={result.disclaimer}
            className="lg:col-span-2"
            action={
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300">
                <Bot className="h-3 w-3" /> Advisory Output
              </span>
            }
          >
            <div className="space-y-3">
              {result.recommendations.map((rec, i) => (
                <div
                  key={`${rec.category}-${i}`}
                  className="rounded-xl border border-current/12 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{rec.title}</span>
                    <span className="rounded-md bg-sky-500/12 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                      AI / Advisory · {rec.category}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed opacity-80">
                    {rec.detail}
                  </p>
                </div>
              ))}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0d7480]/25 bg-[#0d7480]/8 p-3.5 text-xs">
                <span>
                  <strong>Recommended Next Step:</strong> {result.nextAction}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTab("problems")}
                  className="rounded-full bg-[#0d7480] px-3.5 py-1.5 font-semibold text-white"
                >
                  Explore Problem Exchange
                </button>
              </div>
            </div>
          </SectionCard>
        </div>
      )}
    </div>
  );
}

export function StudentReadinessTrackerPanel({
  student,
  store,
}: {
  student: StudentProfile;
  store: WorkspaceStore;
}) {
  const breakdown = computeLocalReadinessBreakdown(student, store.teams);
  const radarData = breakdown.dimensions.map((d) => ({
    dimension: d.label.split(" ")[0],
    score: d.score,
  }));

  return (
    <div className="space-y-6">
      <div className="ce-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480]/12 px-3 py-1 text-xs font-semibold text-[#0d7480]">
            <Sparkles className="h-3.5 w-3.5" /> Transparent Scoring Criteria
          </span>
          <h2 className="mt-2 text-2xl font-semibold">
            Industry Readiness Index: {breakdown.overallScore}%
          </h2>
          <p className="mt-1 text-xs font-medium text-[#0d7480]">
            Classification: {breakdown.readinessLabel}
          </p>
          <p className="mt-1.5 max-w-2xl text-xs opacity-75">
            {breakdown.transparencyNote}
          </p>
        </div>
        <div className="rounded-xl border border-current/15 px-4 py-3 text-xs">
          <div className="flex items-center gap-1.5 font-semibold">
            <Info className="h-4 w-4 text-[#0d7480]" /> Quiz Guardrail Active
          </div>
          <p className="mt-1 max-w-xs opacity-70">
            Passing assessments alone never classifies a profile as fully
            industry-ready without verified project & review proof.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="6-Axis Competency Radar"
          subtitle="Visualizing practical skills, collaboration quality, and portfolio strength"
        >
          <ChartMount height={270}>
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid />
                <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Radar
                  name="Readiness"
                  dataKey="score"
                  stroke="#0d7480"
                  fill="#0d7480"
                  fillOpacity={0.25}
                />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </ChartMount>
        </SectionCard>

        <SectionCard
          title="Dimension Weights & Evidence Formula"
          subtitle="Exact criteria behind every component score"
        >
          <ChartMount height={270}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={breakdown.dimensions}
                margin={{ left: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                <YAxis
                  dataKey="label"
                  type="category"
                  width={130}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Bar dataKey="score" fill="#0d7480" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartMount>
        </SectionCard>
      </div>

      <SectionCard
        title="Transparent Score Breakdown by Criterion"
        subtitle="Audit exactly what evidence contributed to each dimension"
      >
        <div className="grid gap-3 md:grid-cols-2">
          {breakdown.dimensions.map((d) => (
            <div key={d.key} className="rounded-xl border border-current/12 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">
                  {d.label} ({d.weightPct}% weight)
                </span>
                <span className="font-mono text-sm font-bold text-[#0d7480]">
                  {d.score}/100
                </span>
              </div>
              <p className="mt-1 text-xs font-medium opacity-80">
                Evidence: {d.evidenceSummary}
              </p>
              <p className="mt-1 text-[11px] opacity-60">
                Formula: {d.formulaNote}
              </p>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
