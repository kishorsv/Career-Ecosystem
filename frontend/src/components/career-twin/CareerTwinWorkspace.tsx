"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Bot,
  CalendarClock,
  CheckCircle2,
  Compass,
  GitBranch,
  Layers,
  Loader2,
  Network,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/DashboardShell";
import {
  ErrorBanner,
  LoadingState,
  SectionCard,
  StatCard,
} from "@/components/dashboard/DashboardPrimitives";
import { CareerPathwayGraph } from "@/components/career-twin/CareerPathwayGraph";
import { SkillsNetworkCanvas } from "@/components/career-twin/SkillsNetworkCanvas";
import {
  CareerChatSection,
  CareerSimulationSection,
} from "@/components/career-twin/CareerSimulationAndChat";
import { CareerTwinProductionPanels } from "@/components/career-twin/CareerTwinProductionPanels";
import { apiRequest } from "@/lib/api";
import type {
  CareerRecommendationStatus,
  CareerRecommendationType,
  CareerTwinSnapshot,
} from "@/lib/types";

const REC_TYPE_LABELS: Record<CareerRecommendationType, string> = {
  pathway: "Pathway",
  skill_gap: "Skill Gap",
  learning: "Learning",
  project: "Project",
  development: "Development",
};

const CONFIDENCE_LABELS = {
  evidence_backed: { text: "Evidence Backed", cls: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" },
  high_alignment: { text: "High Alignment", cls: "bg-[#087f8c]/12 text-[#06606a] dark:text-[#6edbe6]" },
  moderate_alignment: { text: "Moderate Alignment", cls: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  exploratory: { text: "Exploratory", cls: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300" },
};

export function CareerTwinWorkspace() {
  const [twin, setTwin] = useState<CareerTwinSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authBlocked, setAuthBlocked] = useState<{ status: number; message: string } | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState("overview");
  const [recFilter, setRecFilter] = useState<"all" | "saved" | CareerRecommendationType>("all");
  const [interestInput, setInterestInput] = useState("");
  const [goalInput, setGoalInput] = useState("");
  const [draftInterests, setDraftInterests] = useState<string[]>([]);
  const [draftGoals, setDraftGoals] = useState<string[]>([]);

  const showFlash = (msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash(null), 4000);
  };

  const syncDrafts = (snapshot: CareerTwinSnapshot) => {
    setTwin(snapshot);
    setDraftInterests(snapshot.profile.career_interests);
    setDraftGoals(snapshot.profile.career_goals);
  };

  const loadTwin = useCallback(async () => {
    setLoading(true);
    setError(null);
    setAuthBlocked(null);
    const res = await apiRequest<{ twin?: CareerTwinSnapshot; error?: string }>("/api/career-twin");
    setLoading(false);
    if (res.error || !res.data?.twin) {
      if (res.status === 401 || res.status === 403) {
        setAuthBlocked({
          status: res.status,
          message:
            res.error ||
            "Sign in with a student account to access your private Career Twin AI workspace.",
        });
        return;
      }
      setError(res.error || "Unable to load Career Twin AI right now.");
      return;
    }
    syncDrafts(res.data.twin);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadTwin();
    });
  }, [loadTwin]);

  const handleGenerate = async (focusPathway?: string) => {
    setBusyKey("generate");
    setError(null);
    const res = await apiRequest<{ twin?: CareerTwinSnapshot; error?: string }>(
      "/api/career-twin/generate",
      {
        method: "POST",
        body: JSON.stringify({
          focus_pathway: focusPathway,
          career_interests: draftInterests,
          career_goals: draftGoals,
        }),
      }
    );
    setBusyKey(null);
    if (res.error || !res.data?.twin) {
      setError(res.error || "Career Twin generation failed.");
      return;
    }
    syncDrafts(res.data.twin);
    showFlash("Career Twin recommendations and pathways refreshed from your current profile.");
  };

  const handleSaveGoals = async (e?: FormEvent) => {
    e?.preventDefault();
    setBusyKey("save-goals");
    setError(null);
    const res = await apiRequest<{ twin?: CareerTwinSnapshot; error?: string }>(
      "/api/career-twin",
      {
        method: "PATCH",
        body: JSON.stringify({
          career_interests: draftInterests,
          career_goals: draftGoals,
        }),
      }
    );
    setBusyKey(null);
    if (res.error || !res.data?.twin) {
      setError(res.error || "Failed to save career interests and goals.");
      return;
    }
    syncDrafts(res.data.twin);
    showFlash("Career interests and goals saved to your Career Twin profile.");
  };

  const handleRecommendationStatus = async (
    recommendationId: string,
    status: CareerRecommendationStatus
  ) => {
    setBusyKey(`rec-${recommendationId}`);
    setError(null);
    const res = await apiRequest<{ twin?: CareerTwinSnapshot; error?: string }>(
      "/api/career-twin/recommendations",
      {
        method: "PATCH",
        body: JSON.stringify({ recommendation_id: recommendationId, status }),
      }
    );
    setBusyKey(null);
    if (res.error || !res.data?.twin) {
      setError(res.error || "Could not update recommendation.");
      return;
    }
    syncDrafts(res.data.twin);
    showFlash(`Recommendation marked as ${status}.`);
  };

  const handleToggleMilestone = async (
    pathwayId: string,
    milestoneId: string,
    completed: boolean
  ) => {
    setBusyKey(`ms-${milestoneId}`);
    setError(null);
    const res = await apiRequest<{ twin?: CareerTwinSnapshot; error?: string }>(
      "/api/career-twin/pathways",
      {
        method: "PATCH",
        body: JSON.stringify({ pathway_id: pathwayId, milestone_id: milestoneId, completed }),
      }
    );
    setBusyKey(null);
    if (res.error || !res.data?.twin) {
      setError(res.error || "Could not update milestone.");
      return;
    }
    syncDrafts(res.data.twin);
    showFlash(completed ? "Learning milestone marked complete." : "Milestone reopened.");
  };

  const handleActivatePathway = async (pathwayId: string) => {
    setBusyKey(`pw-${pathwayId}`);
    setError(null);
    const res = await apiRequest<{ twin?: CareerTwinSnapshot; error?: string }>(
      "/api/career-twin/pathways",
      {
        method: "PATCH",
        body: JSON.stringify({ pathway_id: pathwayId, pathway_status: "active" }),
      }
    );
    setBusyKey(null);
    if (res.error || !res.data?.twin) {
      setError(res.error || "Could not switch active pathway.");
      return;
    }
    syncDrafts(res.data.twin);
    showFlash("Active career pathway updated.");
  };

  const handleRunSimulation = async (payload: {
    simulation_name?: string;
    selected_pathway: string;
    compare_pathways: string[];
  }) => {
    setBusyKey("simulate");
    setError(null);
    const res = await apiRequest<{ twin?: CareerTwinSnapshot; error?: string }>(
      "/api/career-twin/simulate",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
    setBusyKey(null);
    if (res.error || !res.data?.twin) {
      setError(res.error || "Could not run pathway simulation.");
      return;
    }
    syncDrafts(res.data.twin);
    showFlash("Pathway simulation saved to history.");
  };

  const handleAskQuestion = async (question: string) => {
    setBusyKey("chat");
    setError(null);
    const res = await apiRequest<{ twin?: CareerTwinSnapshot; error?: string }>(
      "/api/career-twin/chat",
      {
        method: "POST",
        body: JSON.stringify({ question }),
      }
    );
    setBusyKey(null);
    if (res.error || !res.data?.twin) {
      setError(res.error || "Unable to answer right now.");
      return;
    }
    syncDrafts(res.data.twin);
  };

  const handleSyncGitHub = async (usernameOrUrl: string, forceRefresh = false) => {
    setBusyKey("github");
    setError(null);
    const res = await apiRequest<{ twin?: CareerTwinSnapshot; error?: string }>(
      "/api/career-twin/integrations/github",
      {
        method: "POST",
        body: JSON.stringify({ username_or_url: usernameOrUrl, force_refresh: forceRefresh }),
      }
    );
    setBusyKey(null);
    if (res.error || !res.data?.twin) {
      setError(res.error || "Unable to sync GitHub repositories right now.");
      return;
    }
    syncDrafts(res.data.twin);
    showFlash("Public GitHub metadata retrieved and cached.");
  };

  const handleCreateActivity = async (payload: {
    title: string;
    skill_focus: string;
    activity_type: "course" | "reading" | "practice" | "project" | "assessment";
    provider_name: string;
    resource_url?: string;
  }) => {
    setBusyKey("activity");
    setError(null);
    const res = await apiRequest<{ twin?: CareerTwinSnapshot; error?: string }>(
      "/api/career-twin/activities",
      { method: "POST", body: JSON.stringify(payload) }
    );
    setBusyKey(null);
    if (res.error || !res.data?.twin) {
      setError(res.error || "Could not add learning activity.");
      return;
    }
    syncDrafts(res.data.twin);
    showFlash("Learning activity saved (marked self-reported).");
  };

  const handleUpdateActivityStatus = async (
    activityId: string,
    status: "planned" | "in_progress" | "completed"
  ) => {
    setBusyKey(`act-${activityId}`);
    setError(null);
    const res = await apiRequest<{ twin?: CareerTwinSnapshot; error?: string }>(
      "/api/career-twin/activities",
      { method: "PATCH", body: JSON.stringify({ activity_id: activityId, status }) }
    );
    setBusyKey(null);
    if (res.error || !res.data?.twin) {
      setError(res.error || "Could not update activity status.");
      return;
    }
    syncDrafts(res.data.twin);
    showFlash(`Activity marked ${status} (self-reported).`);
  };

  const handleSubmitEvidence = async (payload: {
    title: string;
    summary: string;
    repo_url?: string;
    skills_demonstrated: string[];
  }) => {
    setBusyKey("evidence");
    setError(null);
    const res = await apiRequest<{ twin?: CareerTwinSnapshot; error?: string }>(
      "/api/career-twin/evidence",
      { method: "POST", body: JSON.stringify(payload) }
    );
    setBusyKey(null);
    if (res.error || !res.data?.twin) {
      setError(res.error || "Could not submit project evidence.");
      return;
    }
    syncDrafts(res.data.twin);
    showFlash("Project evidence submitted as Pending Review on your Work Proof Passport.");
  };

  const handleRunAsyncJob = async () => {
    setBusyKey("job");
    setError(null);
    const res = await apiRequest<{ twin?: CareerTwinSnapshot; error?: string }>(
      "/api/career-twin/jobs",
      {
        method: "POST",
        body: JSON.stringify({ job_type: "generate_twin" }),
      }
    );
    setBusyKey(null);
    if (res.error || !res.data?.twin) {
      setError(res.error || "Could not queue background job.");
      return;
    }
    syncDrafts(res.data.twin);
    showFlash("Background Career Twin refresh job completed.");
  };

  const jumpToSection = (sectionId: string) => {
    setActiveSection(sectionId);
    const el = document.getElementById(`ct-${sectionId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const filteredRecs = useMemo(() => {
    if (!twin) return [];
    if (recFilter === "all") return twin.recommendations;
    if (recFilter === "saved") return twin.recommendations.filter((r) => r.status === "saved");
    return twin.recommendations.filter((r) => r.recommendation_type === recFilter);
  }, [twin, recFilter]);

  const navItems: NavItem[] = [
    { id: "overview", label: "Twin Overview", icon: <Sparkles className="h-4 w-4" /> },
    { id: "intelligence", label: "Career Intelligence", icon: <Compass className="h-4 w-4" /> },
    { id: "pathway", label: "Pathway Graph", icon: <GitBranch className="h-4 w-4" /> },
    { id: "skills-network", label: "Skills Network", icon: <Network className="h-4 w-4" /> },
    { id: "timeline", label: "Readiness Timeline", icon: <CalendarClock className="h-4 w-4" /> },
    { id: "simulation", label: "Career Simulation", icon: <Layers className="h-4 w-4" /> },
    { id: "chat", label: "AI Conversation", icon: <Bot className="h-4 w-4" /> },
    {
      id: "back-student",
      label: "Student Dashboard",
      icon: <ArrowLeft className="h-4 w-4" />,
      href: "/dashboard/student",
    },
  ];

  return (
    <DashboardShell
      role="student"
      title="Career Twin AI"
      subtitle="Your Career. Your Future."
      navItems={navItems}
      activeTab={activeSection}
      onTabChange={jumpToSection}
    >
      <div className="space-y-6">
        {flash && (
          <div
            role="status"
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200"
          >
            {flash}
          </div>
        )}

        {error && <ErrorBanner message={error} onRetry={() => void loadTwin()} />}

        {loading ? (
          <LoadingState label="Loading your personal Career Twin AI workspace..." />
        ) : authBlocked ? (
          <SectionCard
            title="Authentication Required"
            subtitle="Career Twin AI keeps student goals, simulations, and evidence strictly private"
          >
            <div className="flex flex-col items-start gap-4 py-4">
              <p className="max-w-xl text-sm text-[var(--ce-ink-secondary)]">
                {authBlocked.message}
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/login?redirect=/career-twin"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#087f8c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#066b76]"
                >
                  Sign in as Student
                </Link>
                <Link
                  href="/dashboard/student"
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] px-4 py-2.5 text-sm font-medium text-[var(--ce-ink)] hover:border-[#087f8c]"
                >
                  Back to Student Dashboard
                </Link>
              </div>
            </div>
          </SectionCard>
        ) : twin ? (
          <>
            {/* A. Hero Section */}
            <section
              id="ct-hero"
              className="overflow-hidden rounded-[14px] border border-[#223440] bg-gradient-to-br from-[#111b22] via-[#152530] to-[#0b3b43] p-6 text-white shadow-md sm:p-7"
            >
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div className="max-w-2xl space-y-2.5">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#6edbe6]/30 bg-[#087f8c]/25 px-3 py-1 text-[11px] font-semibold text-[#b8f1f6]">
                    <Sparkles className="h-3.5 w-3.5" />
                    {twin.ai_disclosure.label}
                  </div>
                  <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                    Career Twin AI — Your Career. Your Future.
                  </h2>
                  <p className="text-sm leading-relaxed text-[#d3e0e8]">
                    Personalised career intelligence built strictly from your recorded skills, Work Proof Passport evidence, assessment results, and stated goals.
                  </p>
                  <p className="text-[11px] text-[#a5b4c0]">
                    {twin.ai_disclosure.disclaimer}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-start gap-2.5 lg:items-end">
                  <button
                    type="button"
                    disabled={busyKey === "generate"}
                    onClick={() => void handleGenerate()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#087f8c] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0991a0] disabled:opacity-60"
                  >
                    {busyKey === "generate" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : twin.profile.last_generated_at ? (
                      <RefreshCw className="h-4 w-4" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {twin.profile.last_generated_at
                      ? "Refresh Recommendations"
                      : "Generate Career Twin"}
                  </button>
                  <div className="text-xs text-[#a5b4c0]">
                    Last updated:{" "}
                    {twin.profile.last_generated_at
                      ? new Date(twin.profile.last_generated_at).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })
                      : "Not generated yet"}
                  </div>
                </div>
              </div>
            </section>

            {/* Missing profile completeness prompt */}
            {twin.needs_refresh && twin.profile.last_generated_at && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#087f8c]/35 bg-[#087f8c]/8 px-4 py-3 text-xs text-[var(--ce-ink)]">
                <span>
                  Your profile, goals, learning activities, or submitted evidence changed since your last Career Twin snapshot.
                </span>
                <button
                  type="button"
                  disabled={busyKey === "generate"}
                  onClick={() => void handleGenerate()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#087f8c] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#066b76]"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Refresh Twin
                </button>
              </div>
            )}

            {twin.missing_profile_prompts.length > 0 && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/8 p-4">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                      Complete missing profile inputs for sharper Career Twin accuracy
                    </div>
                    <ul className="list-disc space-y-1 pl-4 text-xs text-amber-800 dark:text-amber-200/90">
                      {twin.missing_profile_prompts.map((prompt) => (
                        <li key={prompt}>{prompt}</li>
                      ))}
                    </ul>
                    <Link
                      href="/dashboard/student"
                      className="inline-block pt-1 text-xs font-semibold text-[#06606a] hover:underline dark:text-[#6edbe6]"
                    >
                      Open Student Profile &amp; Skills &rarr;
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* B. Career Twin Overview */}
            <section id="ct-overview" className="scroll-mt-24 space-y-5">
              <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Evidence-Backed Strengths"
                  value={twin.overview.strengths.filter((s) => s.evidence_backed).length}
                  helper={`${twin.overview.strengths.length} strong skills tracked`}
                  icon={<ShieldCheck className="h-4 w-4" />}
                  tone="emerald"
                />
                <StatCard
                  label="Skill Development Areas"
                  value={twin.overview.development_areas.length}
                  helper="Missing or unverified gaps"
                  icon={<Target className="h-4 w-4" />}
                  tone="amber"
                />
                <StatCard
                  label="Verified Achievements"
                  value={twin.overview.evidence_achievements.filter((a) => a.verified).length}
                  helper="Work Proof artifacts & endorsements"
                  icon={<CheckCircle2 className="h-4 w-4" />}
                />
                <StatCard
                  label="Saved Recommendations"
                  value={twin.recommendations.filter((r) => r.status === "saved" || r.status === "completed").length}
                  helper={`${twin.recommendations.length} total active`}
                  icon={<Bookmark className="h-4 w-4" />}
                  tone="indigo"
                />
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                {/* Interests & Goals editor */}
                <SectionCard
                  title="Interests & Career Goals"
                  subtitle="Saved directly to your Career Twin profile to personalise pathways"
                >
                  <form onSubmit={handleSaveGoals} className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[var(--ce-ink)]" htmlFor="ct-interest-input">
                        Current Career Interests
                      </label>
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {draftInterests.length === 0 ? (
                          <span className="text-xs text-[var(--ce-ink-secondary)]">
                            No career interests added yet.
                          </span>
                        ) : (
                          draftInterests.map((item) => (
                            <span
                              key={item}
                              className="inline-flex items-center gap-1 rounded-full bg-[#087f8c]/12 px-2.5 py-1 text-xs font-medium text-[#06606a] dark:text-[#6edbe6]"
                            >
                              {item}
                              <button
                                type="button"
                                aria-label={`Remove interest ${item}`}
                                onClick={() => setDraftInterests((p) => p.filter((x) => x !== item))}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          id="ct-interest-input"
                          type="text"
                          value={interestInput}
                          onChange={(e) => setInterestInput(e.target.value)}
                          placeholder="e.g. Cloud Security, Distributed APIs"
                          className="flex-1 rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-3 py-2 text-xs text-[var(--ce-ink)]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const val = interestInput.trim();
                            if (val.length >= 2 && !draftInterests.includes(val)) {
                              setDraftInterests((p) => [...p, val]);
                              setInterestInput("");
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] px-3 py-2 text-xs font-medium text-[var(--ce-ink)] hover:border-[#087f8c]"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[var(--ce-ink)]" htmlFor="ct-goal-input">
                        Career Goals
                      </label>
                      <div className="mb-2 space-y-1.5">
                        {draftGoals.length === 0 ? (
                          <span className="text-xs text-[var(--ce-ink-secondary)]">
                            No goals saved yet — add concrete milestones you want to reach.
                          </span>
                        ) : (
                          draftGoals.map((goal) => (
                            <div
                              key={goal}
                              className="flex items-center justify-between gap-2 rounded-lg border border-[var(--ce-divider)] bg-[var(--ce-surface-subtle)] px-3 py-1.5 text-xs text-[var(--ce-ink)]"
                            >
                              <span>{goal}</span>
                              <button
                                type="button"
                                aria-label={`Remove goal ${goal}`}
                                onClick={() => setDraftGoals((p) => p.filter((x) => x !== goal))}
                                className="text-[var(--ce-ink-secondary)] hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          id="ct-goal-input"
                          type="text"
                          value={goalInput}
                          onChange={(e) => setGoalInput(e.target.value)}
                          placeholder="e.g. Ship 2 verified FastAPI projects this semester"
                          className="flex-1 rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-3 py-2 text-xs text-[var(--ce-ink)]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const val = goalInput.trim();
                            if (val.length >= 3 && !draftGoals.includes(val)) {
                              setDraftGoals((p) => [...p, val]);
                              setGoalInput("");
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] px-3 py-2 text-xs font-medium text-[var(--ce-ink)] hover:border-[#087f8c]"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={busyKey === "save-goals"}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#087f8c] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#066b76] disabled:opacity-60"
                    >
                      {busyKey === "save-goals" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Save Career Goals
                    </button>
                  </form>
                </SectionCard>

                {/* Strengths, Directions & Verified Achievements */}
                <SectionCard
                  title="Twin Snapshot"
                  subtitle={
                    twin.profile.current_profile_summary ||
                    "Click Generate Career Twin to compute your full AI career summary"
                  }
                >
                  <div className="space-y-4">
                    <div>
                      <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--ce-ink-secondary)]">
                        Recommended Career Directions (Advisory)
                      </div>
                      <div className="space-y-2.5">
                        {twin.overview.recommended_directions.map((dir) => (
                          <div key={dir.title} className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-semibold text-[var(--ce-ink)]">
                              <span>{dir.title}</span>
                              <span className="text-[#06606a] dark:text-[#6edbe6]">
                                {dir.alignment_pct}% alignment
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--ce-surface-subtle)]">
                              <div
                                className="h-full rounded-full bg-[#087f8c] transition-all"
                                style={{ width: `${dir.alignment_pct}%` }}
                              />
                            </div>
                            <p className="text-[11px] text-[var(--ce-ink-secondary)]">{dir.rationale}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--ce-ink-secondary)]">
                          Identified Strengths
                        </div>
                        <ul className="space-y-1 text-xs text-[var(--ce-ink)]">
                          {twin.overview.strengths.slice(0, 4).map((s) => (
                            <li key={s.label} className="rounded-md bg-[var(--ce-surface-subtle)] px-2.5 py-1.5">
                              <span className="font-medium">{s.label}</span>
                              <div className="text-[10px] text-[var(--ce-ink-secondary)]">{s.basis}</div>
                            </li>
                          ))}
                          {twin.overview.strengths.length === 0 && (
                            <li className="text-xs text-[var(--ce-ink-secondary)]">None verified yet.</li>
                          )}
                        </ul>
                      </div>
                      <div>
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--ce-ink-secondary)]">
                          Evidence-Backed Achievements
                        </div>
                        <ul className="space-y-1 text-xs text-[var(--ce-ink)]">
                          {twin.overview.evidence_achievements.slice(0, 4).map((ach) => (
                            <li key={ach.id} className="rounded-md bg-[var(--ce-surface-subtle)] px-2.5 py-1.5">
                              <span className="font-medium">{ach.title}</span>
                              <div className="text-[10px] text-[var(--ce-ink-secondary)]">
                                {ach.verified ? "Verified" : "Submitted"} · {ach.date}
                              </div>
                            </li>
                          ))}
                          {twin.overview.evidence_achievements.length === 0 && (
                            <li className="text-xs text-[var(--ce-ink-secondary)]">No evidence artifacts yet.</li>
                          )}
                        </ul>
                      </div>
                    </div>
                  </div>
                </SectionCard>
              </div>
            </section>

            {/* C. Career Intelligence */}
            <section id="ct-intelligence" className="scroll-mt-24">
              <SectionCard
                title="Career Intelligence"
                subtitle="Explainable recommendations, skill gaps, learning activities, and suggested projects"
                action={
                  <button
                    type="button"
                    disabled={busyKey === "generate"}
                    onClick={() => void handleGenerate()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] px-3 py-1.5 text-xs font-medium text-[var(--ce-ink)] hover:border-[#087f8c]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Refresh
                  </button>
                }
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {(["all", "saved", "pathway", "skill_gap", "learning", "project", "development"] as const).map(
                      (tabKey) => (
                        <button
                          key={tabKey}
                          type="button"
                          onClick={() => setRecFilter(tabKey)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition ${
                            recFilter === tabKey
                              ? "border-[#087f8c] bg-[#087f8c] text-white"
                              : "border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] text-[var(--ce-ink)] hover:border-[#087f8c]"
                          }`}
                        >
                          {tabKey === "skill_gap" ? "Skill Gap" : tabKey}
                        </button>
                      )
                    )}
                  </div>

                  {filteredRecs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--ce-divider)] p-8 text-center">
                      <p className="text-sm font-medium text-[var(--ce-ink)]">
                        {twin.recommendations.length === 0
                          ? "No Career Twin recommendations generated yet"
                          : "No recommendations match this filter"}
                      </p>
                      {twin.recommendations.length === 0 && (
                        <button
                          type="button"
                          onClick={() => void handleGenerate()}
                          className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#087f8c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#066b76]"
                        >
                          <Sparkles className="h-3.5 w-3.5" /> Generate Career Twin
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      {filteredRecs.map((rec) => {
                        const conf = CONFIDENCE_LABELS[rec.confidence_label];
                        return (
                          <article
                            key={rec.id}
                            className="flex h-full flex-col justify-between rounded-xl border border-[var(--ce-divider)] bg-[var(--ce-card-bg)] p-4"
                          >
                            <div className="space-y-2.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded-full bg-[var(--ce-surface-subtle)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ce-ink-secondary)]">
                                  {REC_TYPE_LABELS[rec.recommendation_type]}
                                </span>
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${conf.cls}`}>
                                  {conf.text}
                                </span>
                                <span className="rounded-full border border-[var(--ce-card-border)] px-2 py-0.5 text-[10px] text-[var(--ce-ink-secondary)]">
                                  {rec.source === "ai_model" ? "AI-Generated" : "Advisory Fallback"}
                                </span>
                              </div>
                              <h3 className="text-sm font-semibold text-[var(--ce-ink)]">
                                {rec.title}
                              </h3>
                              <p className="text-xs leading-relaxed text-[var(--ce-ink-secondary)]">
                                {rec.description}
                              </p>
                              <div className="rounded-lg bg-[var(--ce-surface-subtle)] p-2.5 text-[11px] text-[var(--ce-ink-secondary)]">
                                <strong className="text-[var(--ce-ink)]">Why recommended:</strong>{" "}
                                {rec.reasoning}
                                {rec.next_action && (
                                  <div className="mt-1">
                                    <strong className="text-[var(--ce-ink)]">Next action:</strong>{" "}
                                    {rec.next_action}
                                  </div>
                                )}
                                {rec.limitations && (
                                  <div className="mt-1 text-[10px] opacity-90">
                                    <strong>Limitations:</strong> {rec.limitations}
                                  </div>
                                )}
                              </div>
                              {rec.supporting_evidence.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {rec.supporting_evidence.map((ev) => (
                                    <span
                                      key={ev}
                                      className="rounded-md border border-[var(--ce-divider)] px-2 py-0.5 text-[10px] text-[var(--ce-ink-secondary)]"
                                    >
                                      {ev}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--ce-divider)] pt-3">
                              <button
                                type="button"
                                disabled={busyKey === `rec-${rec.id}`}
                                onClick={() =>
                                  void handleRecommendationStatus(
                                    rec.id,
                                    rec.status === "saved" ? "active" : "saved"
                                  )
                                }
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                                  rec.status === "saved"
                                    ? "border-[#087f8c] bg-[#087f8c]/12 text-[#06606a] dark:text-[#6edbe6]"
                                    : "border-[var(--ce-card-border)] text-[var(--ce-ink)] hover:border-[#087f8c]"
                                }`}
                              >
                                <Bookmark className="h-3 w-3" />
                                {rec.status === "saved" ? "Saved" : "Save"}
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `rec-${rec.id}`}
                                onClick={() =>
                                  void handleRecommendationStatus(
                                    rec.id,
                                    rec.status === "completed" ? "active" : "completed"
                                  )
                                }
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                                  rec.status === "completed"
                                    ? "border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                                    : "border-[var(--ce-card-border)] text-[var(--ce-ink)] hover:border-emerald-500"
                                }`}
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                {rec.status === "completed" ? "Completed" : "Mark Complete"}
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `rec-${rec.id}`}
                                onClick={() => void handleRecommendationStatus(rec.id, "dismissed")}
                                className="ml-auto text-[11px] text-[var(--ce-ink-secondary)] hover:text-rose-600"
                              >
                                Dismiss
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              </SectionCard>
            </section>

            {/* D. Interactive Career Pathway Graph */}
            <section id="ct-pathway" className="scroll-mt-24">
              <SectionCard
                title="Interactive Career Pathway Graph"
                subtitle="Explore how your current profile connects to skills, learning activities, projects, milestones, and potential opportunities"
              >
                <CareerPathwayGraph
                  activePathwayTitle={twin.pathway_graph.active_pathway_title}
                  stages={twin.pathway_graph.stages}
                  nodes={twin.pathway_graph.nodes}
                  pathways={twin.pathways}
                  busyKey={busyKey}
                  onToggleMilestone={handleToggleMilestone}
                  onActivatePathway={handleActivatePathway}
                />
              </SectionCard>
            </section>

            {/* E. Skills Network */}
            <section id="ct-skills-network" className="scroll-mt-24">
              <SectionCard
                title="Skills Network"
                subtitle="Distinguishes evidence-backed skills, assessment-only checks, self-reported skills, active development, and recommended additions"
              >
                <SkillsNetworkCanvas
                  studentName={twin.source_student.full_name}
                  skills={twin.skills_network}
                />
              </SectionCard>
            </section>

            {/* F. Career Readiness Timeline */}
            <section id="ct-timeline" className="scroll-mt-24">
              <SectionCard
                title="Career Readiness Timeline"
                subtitle="Chronological progress across profile baseline, assessments, verified project milestones, and upcoming goals"
              >
                <ol className="relative space-y-4 border-l-2 border-[var(--ce-divider)] pl-5">
                  {twin.timeline.map((ev) => (
                    <li key={ev.id} className="relative">
                      <span
                        className={`absolute -left-[27px] top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-[var(--ce-card-bg)] ${
                          ev.status === "completed"
                            ? "bg-emerald-500"
                            : ev.status === "in_progress"
                              ? "bg-[#087f8c]"
                              : "bg-indigo-400"
                        }`}
                        aria-hidden="true"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--ce-ink)]">
                            {ev.title}
                          </span>
                          <span className="rounded-full bg-[var(--ce-surface-subtle)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--ce-ink-secondary)]">
                            {ev.stage}
                          </span>
                          {ev.evidence_backed && (
                            <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                              Verified
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-[var(--ce-ink-secondary)]">
                          {ev.date_label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--ce-ink-secondary)]">
                        {ev.detail}
                      </p>
                    </li>
                  ))}
                </ol>
              </SectionCard>
            </section>

            {/* G. Career Simulation */}
            <section id="ct-simulation" className="scroll-mt-24">
              <CareerSimulationSection
                simulations={twin.simulations}
                busy={busyKey === "simulate"}
                onRunSimulation={handleRunSimulation}
              />
            </section>

            {/* H. AI Career Conversation Panel */}
            <section id="ct-chat" className="scroll-mt-24">
              <CareerChatSection
                messages={twin.chat_history}
                usage={twin.usage}
                busy={busyKey === "chat"}
                onAsk={handleAskQuestion}
              />
            </section>

            {/* I. Production Workflows, External Integrations & AI Operations */}
            <section id="ct-workflows" className="scroll-mt-24">
              <CareerTwinProductionPanels
                githubUrl={twin.source_student.github_url}
                githubSync={twin.github_sync}
                integrations={twin.external_integrations || []}
                learningActivities={twin.learning_activities || []}
                aiUsageSummary={twin.ai_usage_summary}
                providerHealth={twin.ai_disclosure.provider_health}
                pendingJobs={twin.pending_jobs || []}
                busyKey={busyKey}
                onSyncGitHub={handleSyncGitHub}
                onCreateActivity={handleCreateActivity}
                onUpdateActivityStatus={handleUpdateActivityStatus}
                onSubmitEvidence={handleSubmitEvidence}
                onRunAsyncJob={handleRunAsyncJob}
              />
            </section>
          </>
        ) : null}
      </div>
    </DashboardShell>
  );
}
