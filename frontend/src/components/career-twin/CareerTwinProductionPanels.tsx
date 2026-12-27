"use client";

import { useState, type FormEvent } from "react";
import {
  Activity,
  BookOpenCheck,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Globe2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { SectionCard } from "@/components/dashboard/DashboardPrimitives";
import type {
  CareerAiJob,
  CareerLearningActivity,
  ExternalIntegrationStatus,
  GitHubSyncSummary,
} from "@/lib/types";

interface CareerTwinProductionPanelsProps {
  githubUrl?: string;
  githubSync?: GitHubSyncSummary | null;
  integrations: ExternalIntegrationStatus[];
  learningActivities: CareerLearningActivity[];
  aiUsageSummary?: {
    total_calls: number;
    total_tokens: number;
    estimated_cost_usd: number;
    failed_calls: number;
  };
  providerHealth: "healthy" | "degraded" | "open_circuit" | "unconfigured";
  pendingJobs: CareerAiJob[];
  busyKey: string | null;
  onSyncGitHub: (usernameOrUrl: string, forceRefresh?: boolean) => Promise<void>;
  onCreateActivity: (payload: {
    title: string;
    skill_focus: string;
    activity_type: "course" | "reading" | "practice" | "project" | "assessment";
    provider_name: string;
    resource_url?: string;
  }) => Promise<void>;
  onUpdateActivityStatus: (
    activityId: string,
    status: "planned" | "in_progress" | "completed"
  ) => Promise<void>;
  onSubmitEvidence: (payload: {
    title: string;
    summary: string;
    repo_url?: string;
    skills_demonstrated: string[];
  }) => Promise<void>;
  onRunAsyncJob: () => Promise<void>;
}

export function CareerTwinProductionPanels({
  githubUrl = "",
  githubSync,
  integrations,
  learningActivities,
  aiUsageSummary,
  providerHealth,
  pendingJobs,
  busyKey,
  onSyncGitHub,
  onCreateActivity,
  onUpdateActivityStatus,
  onSubmitEvidence,
  onRunAsyncJob,
}: CareerTwinProductionPanelsProps) {
  const [ghInput, setGhInput] = useState(githubUrl);
  const [actTitle, setActTitle] = useState("");
  const [actSkill, setActSkill] = useState("");
  const [actType, setActType] = useState<"course" | "reading" | "practice" | "project" | "assessment">("course");
  const [actProvider, setActProvider] = useState("Self-Directed");
  const [actUrl, setActUrl] = useState("");

  const [evTitle, setEvTitle] = useState("");
  const [evSummary, setEvSummary] = useState("");
  const [evRepo, setEvRepo] = useState("");
  const [evSkills, setEvSkills] = useState("");

  const handleAddActivity = async (e: FormEvent) => {
    e.preventDefault();
    if (actTitle.trim().length < 3 || actSkill.trim().length < 2) return;
    await onCreateActivity({
      title: actTitle.trim(),
      skill_focus: actSkill.trim(),
      activity_type: actType,
      provider_name: actProvider.trim() || "Self-Directed",
      resource_url: actUrl.trim() || undefined,
    });
    setActTitle("");
    setActSkill("");
    setActUrl("");
  };

  const handleEvidenceSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const skills = evSkills
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (evTitle.trim().length < 4 || evSummary.trim().length < 15 || skills.length === 0) return;
    await onSubmitEvidence({
      title: evTitle.trim(),
      summary: evSummary.trim(),
      repo_url: evRepo.trim() || undefined,
      skills_demonstrated: skills,
    });
    setEvTitle("");
    setEvSummary("");
    setEvRepo("");
    setEvSkills("");
  };

  return (
    <div className="space-y-6">
      {/* Learning Activities & Project Evidence Submission */}
      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard
          title="Learning Activities Tracker"
          subtitle="Self-directed activities are saved to your database and remain labelled Self-Reported until reviewed"
        >
          <div className="space-y-4">
            <form onSubmit={handleAddActivity} className="space-y-2.5 rounded-xl border border-[var(--ce-divider)] bg-[var(--ce-surface-subtle)] p-3.5">
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={actTitle}
                  onChange={(e) => setActTitle(e.target.value)}
                  placeholder="Activity title (e.g. SQL Indexing Lab)"
                  aria-label="Learning activity title"
                  className="rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-3 py-2 text-xs text-[var(--ce-ink)]"
                />
                <input
                  type="text"
                  value={actSkill}
                  onChange={(e) => setActSkill(e.target.value)}
                  placeholder="Skill focus (e.g. PostgreSQL)"
                  aria-label="Skill focus"
                  className="rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-3 py-2 text-xs text-[var(--ce-ink)]"
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  value={actType}
                  onChange={(e) =>
                    setActType(e.target.value as typeof actType)
                  }
                  aria-label="Activity type"
                  className="rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-2.5 py-2 text-xs text-[var(--ce-ink)]"
                >
                  <option value="course">Course</option>
                  <option value="reading">Reading</option>
                  <option value="practice">Practice</option>
                  <option value="project">Project</option>
                  <option value="assessment">Assessment</option>
                </select>
                <input
                  type="text"
                  value={actProvider}
                  onChange={(e) => setActProvider(e.target.value)}
                  placeholder="Provider"
                  aria-label="Provider name"
                  className="rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-3 py-2 text-xs text-[var(--ce-ink)]"
                />
                <input
                  type="url"
                  value={actUrl}
                  onChange={(e) => setActUrl(e.target.value)}
                  placeholder="https://... (optional)"
                  aria-label="Resource URL"
                  className="rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-3 py-2 text-xs text-[var(--ce-ink)]"
                />
              </div>
              <button
                type="submit"
                disabled={busyKey === "activity" || actTitle.trim().length < 3 || actSkill.trim().length < 2}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#087f8c] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#066b76] disabled:opacity-50"
              >
                {busyKey === "activity" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Add Learning Activity
              </button>
            </form>

            <div className="space-y-2">
              {learningActivities.length === 0 ? (
                <p className="text-xs text-[var(--ce-ink-secondary)]">
                  No learning activities logged yet. Add a course, reading, or practice task above.
                </p>
              ) : (
                learningActivities.slice(0, 6).map((act) => (
                  <div
                    key={act.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ce-divider)] bg-[var(--ce-card-bg)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <BookOpenCheck className="h-3.5 w-3.5 text-[#087f8c]" />
                        <span className="truncate text-xs font-semibold text-[var(--ce-ink)]">
                          {act.title}
                        </span>
                        <span className="rounded-full bg-slate-500/12 px-2 py-0.5 text-[10px] font-medium text-[var(--ce-ink-secondary)]">
                          {act.verification_state === "verified" ? "Verified" : "Self-Reported"}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--ce-ink-secondary)]">
                        {act.skill_focus} · {act.provider_name}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyKey === `act-${act.id}`}
                      onClick={() =>
                        void onUpdateActivityStatus(
                          act.id,
                          act.status === "completed" ? "in_progress" : "completed"
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                        act.status === "completed"
                          ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                          : "border-[var(--ce-card-border)] text-[var(--ce-ink)] hover:border-[#087f8c]"
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {act.status === "completed" ? "Completed" : "Mark Complete"}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Submit Project Evidence"
          subtitle="Adds deliverables to your Work Proof Passport as Pending Review — never auto-verified"
        >
          <form onSubmit={handleEvidenceSubmit} className="space-y-3">
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/8 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Submitted evidence stays marked <strong>Unverified / Pending Review</strong> until signed off by authorised faculty or company reviewers.
              </span>
            </div>
            <input
              type="text"
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="Project title (min 4 chars)"
              aria-label="Project evidence title"
              className="w-full rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-3 py-2 text-xs text-[var(--ce-ink)]"
            />
            <textarea
              value={evSummary}
              onChange={(e) => setEvSummary(e.target.value)}
              rows={2}
              placeholder="Describe what you built, tests added, and trade-offs (min 15 chars)..."
              aria-label="Project evidence summary"
              className="w-full rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-3 py-2 text-xs text-[var(--ce-ink)]"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="url"
                value={evRepo}
                onChange={(e) => setEvRepo(e.target.value)}
                placeholder="https://github.com/user/repo"
                aria-label="Repository URL"
                className="rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-3 py-2 text-xs text-[var(--ce-ink)]"
              />
              <input
                type="text"
                value={evSkills}
                onChange={(e) => setEvSkills(e.target.value)}
                placeholder="Skills (comma-separated)"
                aria-label="Skills demonstrated"
                className="rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-3 py-2 text-xs text-[var(--ce-ink)]"
              />
            </div>
            <button
              type="submit"
              disabled={
                busyKey === "evidence" ||
                evTitle.trim().length < 4 ||
                evSummary.trim().length < 15 ||
                evSkills.trim().length < 2
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#087f8c] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#066b76] disabled:opacity-50"
            >
              {busyKey === "evidence" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              Submit for Review
            </button>
          </form>
        </SectionCard>
      </div>

      {/* External Data Adapters & Live GitHub Sync */}
      <SectionCard
        title="External Data Integrations & GitHub Sync"
        subtitle="Only documented APIs with real credentials or public access run here — zero fabricated listings"
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={ghInput}
                onChange={(e) => setGhInput(e.target.value)}
                placeholder="GitHub username or https://github.com/username"
                aria-label="GitHub username or URL"
                className="flex-1 rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-3 py-2 text-xs text-[var(--ce-ink)]"
              />
              <button
                type="button"
                disabled={busyKey === "github" || !ghInput.trim()}
                onClick={() => void onSyncGitHub(ghInput.trim(), false)}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#111b22] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#243640] disabled:opacity-50"
              >
                {busyKey === "github" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <GitBranch className="h-3.5 w-3.5" />
                )}
                Sync Public GitHub
              </button>
            </div>

            {githubSync && (
              <div className="space-y-2 rounded-xl border border-[var(--ce-divider)] bg-[var(--ce-surface-subtle)] p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={githubSync.profile_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#06606a] hover:underline dark:text-[#6edbe6]"
                  >
                    @{githubSync.username} ({githubSync.public_repos_count} public repos)
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <span className="text-[10px] text-[var(--ce-ink-secondary)]">
                    {githubSync.source_name} · {githubSync.from_cache ? "Cached" : "Fresh"} ·{" "}
                    {githubSync.retrieved_at.slice(0, 10)}
                  </span>
                </div>
                {githubSync.top_languages.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {githubSync.top_languages.map((lang) => (
                      <span
                        key={lang.language}
                        className="rounded-full bg-[var(--ce-card-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--ce-ink)]"
                      >
                        {lang.language} ({lang.repo_count})
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-[10px] text-[var(--ce-ink-secondary)]">{githubSync.disclaimer}</p>
              </div>
            )}
          </div>

          <div className="space-y-2">
            {integrations.map((intg) => (
              <div
                key={intg.id}
                className="rounded-lg border border-[var(--ce-divider)] bg-[var(--ce-card-bg)] p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ce-ink)]">
                    <Globe2 className="h-3.5 w-3.5 text-[#087f8c]" />
                    {intg.name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      intg.status === "not_configured"
                        ? "bg-slate-500/15 text-slate-700 dark:text-slate-300"
                        : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {intg.status === "active_authenticated"
                      ? "Active (Authenticated)"
                      : intg.status === "active_public"
                        ? "Active (Public API)"
                        : "Not Configured"}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--ce-ink-secondary)]">{intg.note}</p>
              </div>
            ))}
          </div>
        </div>
      </SectionCard>

      {/* AI Reliability, Cost Tracking & Background Job Queue */}
      <SectionCard
        title="AI Health, Usage & Async Jobs"
        subtitle="Transparent server-side telemetry, token/cost tracking, and idempotent background processing"
        action={
          <button
            type="button"
            disabled={busyKey === "job"}
            onClick={() => void onRunAsyncJob()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] px-3 py-1.5 text-xs font-medium text-[var(--ce-ink)] hover:border-[#087f8c]"
          >
            {busyKey === "job" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Queue Background Refresh
          </button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-[var(--ce-divider)] bg-[var(--ce-surface-subtle)] p-3">
            <div className="text-[11px] text-[var(--ce-ink-secondary)]">Provider Health</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold capitalize text-[var(--ce-ink)]">
              <Activity className="h-4 w-4 text-[#087f8c]" />
              {providerHealth.replaceAll("_", " ")}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--ce-divider)] bg-[var(--ce-surface-subtle)] p-3">
            <div className="text-[11px] text-[var(--ce-ink-secondary)]">Total AI Calls</div>
            <div className="mt-1 text-sm font-semibold text-[var(--ce-ink)]">
              {aiUsageSummary?.total_calls ?? 0} ({aiUsageSummary?.failed_calls ?? 0} failed)
            </div>
          </div>
          <div className="rounded-lg border border-[var(--ce-divider)] bg-[var(--ce-surface-subtle)] p-3">
            <div className="text-[11px] text-[var(--ce-ink-secondary)]">Tokens Recorded</div>
            <div className="mt-1 text-sm font-semibold text-[var(--ce-ink)]">
              {(aiUsageSummary?.total_tokens ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--ce-divider)] bg-[var(--ce-surface-subtle)] p-3">
            <div className="text-[11px] text-[var(--ce-ink-secondary)]">Est. Spend (USD)</div>
            <div className="mt-1 text-sm font-semibold text-[var(--ce-ink)]">
              ${(aiUsageSummary?.estimated_cost_usd ?? 0).toFixed(4)}
            </div>
          </div>
        </div>

        {pendingJobs.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ce-ink-secondary)]">
              Recent Background Jobs ({pendingJobs.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {pendingJobs.slice(0, 5).map((j) => (
                <span
                  key={j.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ce-divider)] bg-[var(--ce-card-bg)] px-2.5 py-1 text-[11px] text-[var(--ce-ink)]"
                >
                  <span>{j.job_type}</span>
                  <span className="rounded-full bg-[#087f8c]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#06606a] dark:text-[#6edbe6]">
                    {j.status}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
