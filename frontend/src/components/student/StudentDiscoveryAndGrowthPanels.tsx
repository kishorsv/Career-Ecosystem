"use client";

import { useState, type FormEvent } from "react";
import {
  Award,
  CheckCircle2,
  Compass,
  Download,
  ExternalLink,
  FolderGit2,
  MapPin,
  Plus,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  EmptyState,
  ModalDialog,
  SectionCard,
  StatusBadge,
  downloadBlobFile,
} from "@/components/dashboard/DashboardPrimitives";
import {
  CAREER_TRACKS,
  buildTrackMilestones,
  computeSkillGap,
} from "@/components/dashboard/SkillGapHelper";
import { syncLiveMutation } from "@/components/dashboard/useLiveWorkspaceSync";
import type { WorkspaceStore } from "@/lib/local-store";
import type {
  Application,
  CertificateItem,
  Opportunity,
  ProjectItem,
  StudentProfile,
  Team,
} from "@/lib/types";

interface PanelProps {
  student: StudentProfile;
  store: WorkspaceStore;
  searchQuery: string;
  onUpdateStudent: (updater: (prev: StudentProfile) => StudentProfile) => void;
  onUpdateStore: (updater: (prev: WorkspaceStore) => WorkspaceStore) => void;
  onNavigateTab: (tabId: string) => void;
  onFlash: (msg: string) => void;
}

export function StudentDiscoveryPanel({
  student,
  store,
  searchQuery,
  onUpdateStore,
  onFlash,
}: PanelProps) {
  const [typeFilter, setTypeFilter] = useState<"all" | "internship" | "job">("all");
  const [modeFilter, setModeFilter] = useState<string>("all");
  const [applyTarget, setApplyTarget] = useState<Opportunity | null>(null);
  const [coverNote, setCoverNote] = useState("");
  const [applyErr, setApplyErr] = useState<string | null>(null);

  const roles = store.opportunities.filter((o) => {
    if (o.opportunity_type === "project" || o.status !== "open") return false;
    const matchType = typeFilter === "all" || o.opportunity_type === typeFilter;
    const matchMode = modeFilter === "all" || o.work_mode === modeFilter;
    const matchQ =
      !searchQuery ||
      o.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.company_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.required_skills.some((s) =>
        s.toLowerCase().includes(searchQuery.toLowerCase())
      );
    return matchType && matchMode && matchQ;
  });

  const submitApplication = async (e: FormEvent) => {
    e.preventDefault();
    if (!applyTarget) return;
    if (coverNote.trim().length < 15) {
      setApplyErr("Write at least 15 characters explaining your relevant work proof.");
      return;
    }
    const already = store.applications.some(
      (a) =>
        a.opportunity_id === applyTarget.id &&
        a.student_id === student.id &&
        a.status !== "withdrawn"
    );
    if (already) {
      setApplyErr("You already have an active application for this opportunity.");
      return;
    }
    const res = await syncLiveMutation<{ application: Application }>(
      "/api/applications",
      "POST",
      {
        opportunity_id: applyTarget.id,
        cover_note: coverNote.trim(),
      }
    );
    if (res.error) {
      setApplyErr(res.error);
      return;
    }
    const gap = computeSkillGap(student.skills, applyTarget.required_skills);
    const newApp: Application = res.data?.application || {
      id: `app-${Date.now()}`,
      opportunity_id: applyTarget.id,
      opportunity_title: applyTarget.title,
      opportunity_type: applyTarget.opportunity_type,
      company_name: applyTarget.company_name,
      student_id: student.id,
      student_name: student.full_name,
      student_college: student.college_name,
      status: "submitted",
      skill_match_pct: gap.matchPct,
      cover_note: coverNote.trim(),
      created_at: new Date().toISOString(),
    };
    onUpdateStore((prev) => ({
      ...prev,
      applications: [newApp, ...prev.applications],
      opportunities: prev.opportunities.map((o) =>
        o.id === applyTarget.id
          ? { ...o, applicants_count: o.applicants_count + 1 }
          : o
      ),
      notifications: [
        {
          id: `not-${Date.now()}`,
          user_id: student.user_id,
          title: `Application sent: ${applyTarget.title}`,
          message: `Submitted with ${gap.matchPct}% verified skill match to ${applyTarget.company_name}.`,
          category: "application",
          is_read: false,
          created_at: new Date().toISOString(),
        },
        ...prev.notifications,
      ],
    }));
    onFlash(`Applied to "${applyTarget.title}" with Work Proof Passport attached.`);
    setCoverNote("");
    setApplyTarget(null);
  };

  return (
    <SectionCard
      title="Internships & Full-Time Jobs Discovery"
      subtitle="Live deterministic Skill Gap Intelligence comparing your verified skills to role specs"
      action={
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by role type"
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as "all" | "internship" | "job")
            }
            className="ce-input-ctrl w-auto text-xs"
          >
            <option value="all">Internships & Jobs</option>
            <option value="internship">Internships only</option>
            <option value="job">Jobs only</option>
          </select>
          <select
            aria-label="Filter by work mode"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="ce-input-ctrl w-auto text-xs"
          >
            <option value="all">All Modes</option>
            <option value="Remote">Remote</option>
            <option value="Hybrid">Hybrid</option>
            <option value="On-site">On-site</option>
          </select>
        </div>
      }
    >
      {roles.length === 0 ? (
        <EmptyState
          title="No matching internships or jobs"
          description="Clear search terms or change role/work-mode filters."
          actionLabel="Reset Filters"
          onAction={() => {
            setTypeFilter("all");
            setModeFilter("all");
          }}
        />
      ) : (
        <div className="space-y-4">
          {roles.map((opp) => {
            const gap = computeSkillGap(student.skills, opp.required_skills);
            const applied = store.applications.find(
              (a) =>
                a.opportunity_id === opp.id &&
                a.student_id === student.id &&
                a.status !== "withdrawn"
            );
            return (
              <div
                key={opp.id}
                className="rounded-xl border border-current/12 p-5 transition hover:border-[#0d7480]/40"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold">{opp.title}</h3>
                      <StatusBadge status={opp.opportunity_type} />
                      {(opp.is_sponsored || opp.is_featured) && (
                        <span className="rounded-full border border-amber-500/45 bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                          {opp.sponsorship_label || (opp.is_sponsored ? "Sponsored" : "Featured")}
                        </span>
                      )}
                      {opp.company_verified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          <ShieldCheck className="h-3 w-3" /> Verified Org
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs opacity-70">
                      {opp.company_name} ·{" "}
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {opp.location} ({opp.work_mode})
                      </span>{" "}
                      · {opp.stipend_or_ctc} · Deadline {opp.deadline}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-xs opacity-60">Skill Gap Match</div>
                    <div className="font-mono text-lg font-bold text-[#0d7480]">
                      {gap.matchPct}%
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed opacity-85 sm:text-sm">
                  {opp.description}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {gap.matchedSkills.map((m) => (
                    <span
                      key={m.name}
                      className="rounded-md bg-emerald-500/12 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                    >
                      {m.name} ({m.score}%)
                    </span>
                  ))}
                  {gap.missingSkills.map((miss) => (
                    <span
                      key={miss}
                      className="rounded-md bg-amber-500/12 px-2.5 py-1 text-[11px] font-medium text-amber-800 dark:text-amber-300"
                    >
                      Gap: {miss}
                    </span>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-current/10 pt-3">
                  <span className="text-xs opacity-70">
                    Diagnostic: {gap.recommendedAction}
                  </span>
                  {applied ? (
                    <StatusBadge status={applied.status} />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setApplyTarget(opp);
                        setApplyErr(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
                    >
                      <Send className="h-3.5 w-3.5" /> Apply with Passport
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={Boolean(applyTarget)}
        title={applyTarget ? `Apply: ${applyTarget.title}` : ""}
        subtitle={applyTarget?.company_name}
        onClose={() => setApplyTarget(null)}
      >
        <form onSubmit={submitApplication} className="space-y-4">
          <p className="text-xs opacity-75">
            Your visible Work Proof Passport artifacts and verified skills will
            be attached for employer review.
          </p>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Application Note & Evidence Highlight
            </label>
            <textarea
              className="ce-input-ctrl min-h-28"
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              placeholder="Summarize relevant verified projects or assessment milestones..."
            />
          </div>
          {applyErr && <p className="text-xs font-medium text-rose-600">{applyErr}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setApplyTarget(null)}
              className="rounded-lg border border-current/20 px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#0d7480] px-5 py-2 text-xs font-semibold text-white"
            >
              Submit Application
            </button>
          </div>
        </form>
      </ModalDialog>
    </SectionCard>
  );
}

export function StudentProblemsPanel({
  student,
  store,
  searchQuery,
  onUpdateStore,
  onFlash,
}: PanelProps) {
  const [selectedProblem, setSelectedProblem] = useState<Opportunity | null>(
    null
  );
  const [repoUrl, setRepoUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const briefs = store.opportunities.filter(
    (o) =>
      o.opportunity_type === "project" &&
      o.status === "open" &&
      (!searchQuery ||
        o.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (o.problem_statement || "")
          .toLowerCase()
          .includes(searchQuery.toLowerCase()))
  );

  const submitBriefSolution = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProblem) return;
    if (repoUrl.trim().length < 8 || summary.trim().length < 15) {
      setErr("Provide a valid repository link and at least 15 characters of deliverable summary.");
      return;
    }
    const res = await syncLiveMutation<{ submission: ProjectItem }>(
      "/api/problems",
      "POST",
      {
        problem_id: selectedProblem.id,
        title: selectedProblem.title,
        summary: summary.trim(),
        repo_url: repoUrl.trim(),
        deliverables: ["Repository submission", "Solution summary"],
        tech_stack: selectedProblem.required_skills,
      }
    );
    if (res.error) {
      setErr(res.error);
      return;
    }
    const newProj: ProjectItem = res.data?.submission || {
      id: `proj-${Date.now()}`,
      title: selectedProblem.title,
      owner_id: student.id,
      owner_name: student.full_name,
      company_name: selectedProblem.company_name,
      category: "Real-World Problem Exchange",
      difficulty: "Industry Live",
      status: "submitted",
      tech_stack: selectedProblem.required_skills,
      description: summary.trim(),
      deliverables: ["Repository submission", "Solution summary"],
      repo_url: repoUrl.trim(),
      created_at: new Date().toISOString(),
    };
    onUpdateStore((prev) => ({
      ...prev,
      projects: [newProj, ...prev.projects],
    }));
    onFlash("Submitted problem statement solution for verified employer review.");
    setSelectedProblem(null);
    setRepoUrl("");
    setSummary("");
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Real-World Problem Exchange"
        subtitle="Industry-published engineering and product challenges open to students and squads"
      >
        {briefs.length === 0 ? (
          <EmptyState
            title="No open problem statements found"
            description="Adjust search keywords to inspect all industry problem briefs."
          />
        ) : (
          <div className="space-y-4">
            {briefs.map((b) => (
              <div key={b.id} className="rounded-xl border border-current/12 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold">{b.title}</h3>
                      {(b.is_sponsored || b.is_featured) && (
                        <span className="rounded-full border border-amber-500/45 bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                          {b.sponsorship_label || (b.is_sponsored ? "Sponsored" : "Featured")}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs opacity-65">
                      {b.company_name} · {b.duration} · {b.stipend_or_ctc}
                    </p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
                {b.problem_statement && (
                  <div className="mt-3 rounded-lg border border-current/10 bg-black/[0.02] p-3 text-xs dark:bg-white/[0.03]">
                    <strong>Problem Statement:</strong> {b.problem_statement}
                  </div>
                )}
                <p className="mt-2.5 text-xs opacity-80">{b.description}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {b.required_skills.map((s) => (
                      <span
                        key={s}
                        className="rounded-md bg-[#0d7480]/10 px-2 py-0.5 text-[11px] font-medium text-[#0d7480]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedProblem(b);
                      setErr(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <FolderGit2 className="h-3.5 w-3.5" /> Submit Solution
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="My Problem Brief Submissions"
        subtitle="Track company evaluation scores and signed review comments"
      >
        <div className="grid gap-4 md:grid-cols-2">
          {store.projects.map((p) => (
            <div key={p.id} className="rounded-xl border border-current/12 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold">{p.title}</h4>
                  <p className="text-xs opacity-65">
                    Owner: {p.owner_name}{" "}
                    {p.company_name ? `· Partner: ${p.company_name}` : ""}
                  </p>
                </div>
                <StatusBadge status={p.status} />
              </div>
              <p className="mt-2 text-xs opacity-80">{p.description}</p>
              {p.review_score && (
                <p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  Employer Rating: {p.review_score}/5 — {p.review_feedback}
                </p>
              )}
              {p.repo_url && (
                <a
                  href={p.repo_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#0d7480] hover:underline"
                >
                  Inspect Submission Repo <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      </SectionCard>

      <ModalDialog
        open={Boolean(selectedProblem)}
        title={`Submit Deliverable: ${selectedProblem?.title || ""}`}
        subtitle={selectedProblem?.company_name}
        onClose={() => setSelectedProblem(null)}
      >
        <form onSubmit={submitBriefSolution} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">
              GitHub / Repository Link
            </label>
            <input
              className="ce-input-ctrl"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/..."
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Architecture & Benchmark Notes
            </label>
            <textarea
              className="ce-input-ctrl min-h-24"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Outline approach, tests passed, and limitations..."
            />
          </div>
          {err && <p className="text-xs font-medium text-rose-600">{err}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSelectedProblem(null)}
              className="rounded-lg border border-current/20 px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#0d7480] px-5 py-2 text-xs font-semibold text-white"
            >
              Submit Deliverable
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

export function StudentTeamsPanel({
  student,
  store,
  onUpdateStore,
  onFlash,
}: PanelProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [focusArea, setFocusArea] = useState("Full-Stack Engineering");
  const [taskInputs, setTaskInputs] = useState<Record<string, string>>({});
  const [fbTeamId, setFbTeamId] = useState(store.teams[0]?.id || "");
  const [fbRecipient, setFbRecipient] = useState("Kavya Iyer");
  const [fbDim, setFbDim] = useState("Code & Architecture Quality");
  const [fbComment, setFbComment] = useState("");

  const createTeam = async (e: FormEvent) => {
    e.preventDefault();
    if (teamName.trim().length < 3 || projectTitle.trim().length < 3) return;
    const res = await syncLiveMutation<{ team: Team }>("/api/teams", "POST", {
      name: teamName.trim(),
      project_title: projectTitle.trim(),
      focus_area: focusArea,
      max_members: 4,
    });
    if (res.error) {
      onFlash(res.error);
      return;
    }
    const newTeam: Team = res.data?.team || {
      id: `team-${Date.now()}`,
      name: teamName.trim(),
      project_title: projectTitle.trim(),
      focus_area: focusArea,
      max_members: 4,
      members: [
        {
          user_id: student.user_id,
          name: student.full_name,
          role_in_team: "Squad Lead",
        },
      ],
      tasks: [
        {
          id: `t-${Date.now()}`,
          title: "Set up shared repository and test plan",
          done: false,
          assignee: student.full_name,
        },
      ],
    };
    onUpdateStore((prev) => ({
      ...prev,
      teams: [newTeam, ...prev.teams],
    }));
    setTeamName("");
    setProjectTitle("");
    setShowCreate(false);
    onFlash(`Created squad "${newTeam.name}".`);
  };

  const toggleMembership = async (teamId: string) => {
    const res = await syncLiveMutation<{ team: Team }>("/api/teams", "PATCH", {
      action: "toggle_join",
      team_id: teamId,
    });
    if (res.error) {
      onFlash(res.error);
      return;
    }
    onUpdateStore((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => {
        if (t.id !== teamId) return t;
        if (res.data?.team) return res.data.team;
        const isMember = t.members.some((m) => m.user_id === student.user_id);
        return {
          ...t,
          members: isMember
            ? t.members.filter((m) => m.user_id !== student.user_id)
            : [
                ...t.members,
                {
                  user_id: student.user_id,
                  name: student.full_name,
                  role_in_team: "Contributor",
                },
              ],
        };
      }),
    }));
    onFlash("Updated team membership.");
  };

  const toggleTask = async (teamId: string, taskId: string) => {
    const res = await syncLiveMutation<{ team: Team }>("/api/teams", "PATCH", {
      action: "toggle_task",
      team_id: teamId,
      task_id: taskId,
    });
    onUpdateStore((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === teamId
          ? res.data?.team || {
              ...t,
              tasks: t.tasks.map((tk) =>
                tk.id === taskId ? { ...tk, done: !tk.done } : tk
              ),
            }
          : t
      ),
    }));
  };

  const addTask = async (teamId: string) => {
    const title = (taskInputs[teamId] || "").trim();
    if (!title) return;
    const res = await syncLiveMutation<{ team: Team }>("/api/teams", "PATCH", {
      action: "add_task",
      team_id: teamId,
      title,
    });
    if (res.error) {
      onFlash(res.error);
      return;
    }
    onUpdateStore((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === teamId
          ? res.data?.team || {
              ...t,
              tasks: [
                ...t.tasks,
                {
                  id: `t-${Date.now()}`,
                  title,
                  done: false,
                  assignee: student.full_name,
                },
              ],
            }
          : t
      ),
    }));
    setTaskInputs((prev) => ({ ...prev, [teamId]: "" }));
  };

  const recommendedPeers = store.students.filter(
    (s) => s.user_id !== student.user_id
  );

  const submitPeerFeedback = async (e: FormEvent) => {
    e.preventDefault();
    if (!fbTeamId || fbComment.trim().length < 10) return;
    const res = await syncLiveMutation<{ team: Team }>("/api/teams", "PATCH", {
      action: "peer_feedback",
      team_id: fbTeamId,
      recipient_name: fbRecipient,
      rubric_dimension: fbDim,
      comment: fbComment.trim(),
    });
    if (res.error) {
      onFlash(res.error);
      return;
    }
    onUpdateStore((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === fbTeamId
          ? res.data?.team || {
              ...t,
              peer_feedback: [
                {
                  id: `pf-${Date.now()}`,
                  author_name: student.full_name,
                  recipient_name: fbRecipient,
                  rubric_dimension: fbDim,
                  comment: fbComment.trim(),
                  created_at: new Date().toISOString(),
                },
                ...(t.peer_feedback || []),
              ],
            }
          : t
      ),
    }));
    setFbComment("");
    onFlash(`Recorded structured peer rubric review for ${fbRecipient}.`);
  };

  return (
    <div className="space-y-6">
    <SectionCard
      title="Project Collaboration & Teams"
      subtitle="Collaborate with peers on Problem Exchange deliverables — contribution quality combines milestones and peer reviews, never commit counts alone"
      action={
        <button
          type="button"
          onClick={() => setShowCreate((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Form New Squad
        </button>
      }
    >
      {showCreate && (
        <form
          onSubmit={createTeam}
          className="mb-5 grid gap-3 rounded-xl border border-[#0d7480]/30 bg-[#0d7480]/5 p-4 sm:grid-cols-4"
        >
          <input
            className="ce-input-ctrl"
            placeholder="Squad name"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            required
          />
          <input
            className="ce-input-ctrl"
            placeholder="Target problem brief or project"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            required
          />
          <input
            className="ce-input-ctrl"
            placeholder="Focus stack"
            value={focusArea}
            onChange={(e) => setFocusArea(e.target.value)}
          />
          <button
            type="submit"
            className="rounded-lg bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
          >
            Create Squad
          </button>
        </form>
      )}

      <div className="space-y-4">
        {store.teams.map((team) => {
          const isMember = team.members.some(
            (m) => m.user_id === student.user_id
          );
          return (
            <div key={team.id} className="rounded-xl border border-current/12 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-semibold">
                    <Users className="h-4 w-4 text-[#0d7480]" /> {team.name}
                  </h3>
                  <p className="mt-1 text-xs opacity-65">
                    Project: {team.project_title} · Focus: {team.focus_area} ·{" "}
                    {team.members.length}/{team.max_members} members
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleMembership(team.id)}
                  className="rounded-full border border-current/20 px-3.5 py-1.5 text-xs font-medium hover:border-[#0d7480]"
                >
                  {isMember ? "Leave Squad" : "Join Squad"}
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {team.members.map((m) => (
                  <span
                    key={m.user_id}
                    className="rounded-full border border-current/15 px-3 py-1 text-xs"
                  >
                    <strong>{m.name}</strong> · {m.role_in_team}
                  </span>
                ))}
              </div>

              <div className="mt-4 space-y-2 border-t border-current/10 pt-3">
                <div className="text-xs font-semibold uppercase tracking-wider opacity-60">
                  Sprint Checklist
                </div>
                {team.tasks.map((tk) => (
                  <label
                    key={tk.id}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-current/10 px-3 py-2 text-xs"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={tk.done}
                        onChange={() => toggleTask(team.id, tk.id)}
                      />
                      <span className={tk.done ? "line-through opacity-55" : ""}>
                        {tk.title}
                      </span>
                    </span>
                    <span className="opacity-60">{tk.assignee}</span>
                  </label>
                ))}
                <div className="flex gap-2 pt-1">
                  <input
                    className="ce-input-ctrl"
                    placeholder="Add shared sprint task..."
                    value={taskInputs[team.id] || ""}
                    onChange={(e) =>
                      setTaskInputs((prev) => ({
                        ...prev,
                        [team.id]: e.target.value,
                      }))
                    }
                  />
                  <button
                    type="button"
                    onClick={() => addTask(team.id)}
                    className="shrink-0 rounded-lg bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Add Task
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </SectionCard>

    <div className="grid gap-6 lg:grid-cols-2">
      <SectionCard
        title="Skill-Based Teammate Recommendations"
        subtitle="Peers offering complementary verified skills for upcoming briefs"
      >
        <div className="space-y-3">
          {recommendedPeers.map((peer) => {
            const compSkill =
              peer.skills.find(
                (ps) =>
                  !student.skills.some((ms) => ms.skill_name === ps.skill_name)
              )?.skill_name || peer.skills[0]?.skill_name;
            return (
              <div
                key={peer.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-current/12 p-3.5 text-xs"
              >
                <div>
                  <div className="font-semibold text-sm">{peer.full_name}</div>
                  <div className="opacity-65">
                    {peer.college_name} · Adds strength in{" "}
                    <strong>{compSkill || "Engineering"}</strong>
                  </div>
                </div>
                <span className="rounded-full bg-[#0d7480]/12 px-2.5 py-1 font-mono font-semibold text-[#0d7480]">
                  {peer.readiness_score}% Ready
                </span>
              </div>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard
        title="Structured Peer Feedback Rubric"
        subtitle="Evaluate teamwork quality meaningfully instead of raw task or commit volume"
      >
        <form onSubmit={submitPeerFeedback} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Select team for peer feedback"
              className="ce-input-ctrl"
              value={fbTeamId}
              onChange={(e) => setFbTeamId(e.target.value)}
            >
              {store.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Select teammate"
              className="ce-input-ctrl"
              value={fbRecipient}
              onChange={(e) => setFbRecipient(e.target.value)}
            >
              {recommendedPeers.map((p) => (
                <option key={p.id} value={p.full_name}>
                  {p.full_name}
                </option>
              ))}
            </select>
          </div>
          <select
            aria-label="Feedback rubric dimension"
            className="ce-input-ctrl"
            value={fbDim}
            onChange={(e) => setFbDim(e.target.value)}
          >
            <option value="Code & Architecture Quality">
              Code & Architecture Quality
            </option>
            <option value="Communication & Documentation">
              Communication & Documentation
            </option>
            <option value="Reliability & Testing">Reliability & Testing</option>
            <option value="Problem Solving">Problem Solving</option>
          </select>
          <textarea
            className="ce-input-ctrl min-h-20"
            placeholder="Specific quality observation from collaborating on deliverables..."
            value={fbComment}
            onChange={(e) => setFbComment(e.target.value)}
            required
          />
          <button
            type="submit"
            className="rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
          >
            Submit Peer Review
          </button>
        </form>
      </SectionCard>
    </div>
    </div>
  );
}

export function StudentApplicationsPanel({
  student,
  store,
  searchQuery,
  onUpdateStore,
  onFlash,
}: PanelProps) {
  const [statusFilter, setStatusFilter] = useState("all");

  const apps = store.applications.filter((a) => {
    const mine = a.student_id === student.id;
    const matchStatus = statusFilter === "all" || a.status === statusFilter;
    const matchQ =
      !searchQuery ||
      a.opportunity_title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.company_name.toLowerCase().includes(searchQuery.toLowerCase());
    return mine && matchStatus && matchQ;
  });

  const withdraw = async (id: string) => {
    const res = await syncLiveMutation("/api/applications", "PATCH", {
      application_id: id,
      status: "withdrawn",
    });
    if (res.error) {
      onFlash(res.error);
      return;
    }
    onUpdateStore((prev) => ({
      ...prev,
      applications: prev.applications.map((a) =>
        a.id === id ? { ...a, status: "withdrawn" } : a
      ),
    }));
    onFlash("Application withdrawn.");
  };

  return (
    <SectionCard
      title="Applications Tracker"
      subtitle="Live pipeline stages across internships, full-time roles, and Problem Exchange submissions"
      action={
        <select
          aria-label="Filter applications by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="ce-input-ctrl w-auto text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="interview_scheduled">Interview Scheduled</option>
          <option value="offered">Offered</option>
          <option value="withdrawn">Withdrawn</option>
        </select>
      }
    >
      {apps.length === 0 ? (
        <EmptyState
          title="No applications match this filter"
          description="Explore internships, jobs, or industry problem statements to apply with your Work Proof Passport."
          actionLabel="Clear Filter"
          onAction={() => setStatusFilter("all")}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-current/12 text-xs uppercase opacity-60">
                <th className="py-2.5 pr-4">Opportunity</th>
                <th className="py-2.5 pr-4">Organisation</th>
                <th className="py-2.5 pr-4">Skill Match</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Interview / Notes</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-current/8">
              {apps.map((app) => (
                <tr key={app.id}>
                  <td className="py-3 pr-4 font-medium">
                    <div>{app.opportunity_title}</div>
                    <div className="text-[11px] capitalize opacity-60">
                      {app.opportunity_type}
                    </div>
                  </td>
                  <td className="py-3 pr-4">{app.company_name}</td>
                  <td className="py-3 pr-4 font-mono font-semibold text-[#0d7480]">
                    {app.skill_match_pct}%
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={app.status} />
                  </td>
                  <td className="py-3 pr-4 text-xs opacity-75">
                    {app.interview_at ? (
                      <div>
                        Slot: {new Date(app.interview_at).toLocaleString()}
                      </div>
                    ) : (
                      app.reviewer_notes || "Awaiting review"
                    )}
                  </td>
                  <td className="py-3 text-right">
                    {app.status !== "withdrawn" && app.status !== "offered" ? (
                      <button
                        type="button"
                        onClick={() => withdraw(app.id)}
                        className="rounded-md border border-rose-500/30 px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-500/10"
                      >
                        Withdraw
                      </button>
                    ) : (
                      <span className="text-xs opacity-50">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}

export function StudentRoadmapPanel({
  student,
  store,
  onNavigateTab,
}: PanelProps) {
  const [trackId, setTrackId] = useState(CAREER_TRACKS[0].id);
  const track =
    CAREER_TRACKS.find((t) => t.id === trackId) || CAREER_TRACKS[0];
  const milestones = buildTrackMilestones(track, student);
  const doneCount = milestones.filter((m) => m.completed).length;
  const pct = Math.round((doneCount / milestones.length) * 100);
  const matchedOpps = track.recommendedOpportunities(store.opportunities);

  return (
    <div className="space-y-6">
      <SectionCard
        title="Career Path Intelligence & Roadmap"
        subtitle="Deterministic skill & evidence milestones mapped against verified target role requirements (no simulated AI)"
        action={
          <select
            aria-label="Target career track"
            value={trackId}
            onChange={(e) => setTrackId(e.target.value)}
            className="ce-input-ctrl w-auto text-xs"
          >
            {CAREER_TRACKS.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {tr.label}
              </option>
            ))}
          </select>
        }
      >
        <div className="mb-5 rounded-xl border border-current/12 bg-black/[0.02] p-4 dark:bg-white/[0.02]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
            <span className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#0d7480]" /> {track.label}
            </span>
            <span className="font-mono text-[#0d7480]">
              {doneCount} / {milestones.length} Milestones ({pct}%)
            </span>
          </div>
          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-current/10">
            <div
              className="h-full rounded-full bg-[#0d7480]"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="space-y-3">
          {milestones.map((ms) => (
            <div
              key={ms.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-current/12 p-4"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    ms.completed ? "text-emerald-600" : "opacity-25"
                  }`}
                />
                <div>
                  <div className="text-sm font-semibold">{ms.title}</div>
                  <p className="mt-0.5 text-xs opacity-70">{ms.detail}</p>
                </div>
              </div>
              {!ms.completed && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigateTab(
                      ms.type === "project" ? "problems" : "skills"
                    )
                  }
                  className="rounded-lg border border-[#0d7480] px-3 py-1.5 text-xs font-medium text-[#0d7480] hover:bg-[#0d7480] hover:text-white"
                >
                  Complete Milestone
                </button>
              )}
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Aligned Live Opportunities for This Track"
        subtitle="Filtered directly by required skill overlap"
      >
        <div className="grid gap-3 md:grid-cols-2">
          {matchedOpps.map((o) => (
            <div
              key={o.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-current/12 p-4"
            >
              <div>
                <div className="text-sm font-semibold">{o.title}</div>
                <div className="text-xs opacity-65">{o.company_name}</div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onNavigateTab(
                    o.opportunity_type === "project" ? "problems" : "discover"
                  )
                }
                className="shrink-0 rounded-full bg-[#0d7480]/12 px-3 py-1.5 text-xs font-medium text-[#0d7480]"
              >
                Inspect
              </button>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

export function StudentAchievementsPanel({
  student,
  store,
  searchQuery,
  onUpdateStore,
  onFlash,
}: PanelProps) {
  const [catFilter, setCatFilter] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState("");
  const [issuer, setIssuer] = useState("");
  const [category, setCategory] =
    useState<CertificateItem["category"]>("certification");
  const [credentialUrl, setCredentialUrl] = useState("");
  const [issuedDate, setIssuedDate] = useState("2026-12-20");

  const certs = store.certificates.filter((c) => {
    const mine = c.student_id === student.id;
    const matchCat = catFilter === "all" || c.category === catFilter;
    const matchQ =
      !searchQuery ||
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.issuer.toLowerCase().includes(searchQuery.toLowerCase());
    return mine && matchCat && matchQ;
  });

  const addCert = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || issuer.trim().length < 2) return;
    const item: CertificateItem = {
      id: `cert-${Date.now()}`,
      student_id: student.id,
      title: title.trim(),
      issuer: issuer.trim(),
      category,
      credential_url: credentialUrl.trim() || "https://careerecosystem.example/certs/demo",
      issued_date: issuedDate,
      verified: false,
    };
    onUpdateStore((prev) => ({
      ...prev,
      certificates: [item, ...prev.certificates],
    }));
    setTitle("");
    setIssuer("");
    setCredentialUrl("");
    setShowAdd(false);
    onFlash("Added achievement / certificate to passport queue.");
  };

  const exportDossier = () => {
    downloadBlobFile(
      `${student.passport_slug}-work-proof-passport.json`,
      JSON.stringify({ student, certificates: certs }, null, 2),
      "application/json"
    );
    onFlash("Exported Work Proof Passport JSON dossier.");
  };

  return (
    <SectionCard
      title="Achievements & Certificates"
      subtitle="Verified hackathons, capstone merits, and technical assessment credentials"
      action={
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter certificates by category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="ce-input-ctrl w-auto text-xs"
          >
            <option value="all">All Categories</option>
            <option value="certification">Certifications</option>
            <option value="capstone">Capstones</option>
            <option value="hackathon">Hackathons</option>
            <option value="technical">Technical Awards</option>
          </select>
          <button
            type="button"
            onClick={exportDossier}
            className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-3.5 py-2 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" /> Export Dossier
          </button>
          <button
            type="button"
            onClick={() => setShowAdd((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add Credential
          </button>
        </div>
      }
    >
      {showAdd && (
        <form
          onSubmit={addCert}
          className="mb-5 grid gap-3 rounded-xl border border-[#0d7480]/30 bg-[#0d7480]/5 p-4 sm:grid-cols-2"
        >
          <input
            className="ce-input-ctrl"
            placeholder="Certificate or achievement title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            className="ce-input-ctrl"
            placeholder="Issuing organisation"
            value={issuer}
            onChange={(e) => setIssuer(e.target.value)}
            required
          />
          <select
            className="ce-input-ctrl"
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as CertificateItem["category"])
            }
          >
            <option value="certification">Certification</option>
            <option value="capstone">Capstone</option>
            <option value="hackathon">Hackathon</option>
            <option value="technical">Technical Award</option>
          </select>
          <input
            type="date"
            className="ce-input-ctrl"
            value={issuedDate}
            onChange={(e) => setIssuedDate(e.target.value)}
          />
          <input
            className="ce-input-ctrl sm:col-span-2"
            placeholder="Credential verification URL (optional)"
            value={credentialUrl}
            onChange={(e) => setCredentialUrl(e.target.value)}
          />
          <div>
            <button
              type="submit"
              className="rounded-lg bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
            >
              Save Credential
            </button>
          </div>
        </form>
      )}

      {certs.length === 0 ? (
        <EmptyState
          title="No credentials in this category"
          description="Add a certificate, capstone award, or hackathon recognition above."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {certs.map((c) => (
            <div key={c.id} className="rounded-xl border border-current/12 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <Award className="mt-0.5 h-5 w-5 shrink-0 text-[#0d7480]" />
                  <div>
                    <h3 className="text-sm font-semibold">{c.title}</h3>
                    <p className="mt-0.5 text-xs opacity-65">
                      {c.issuer} · Issued {c.issued_date}
                    </p>
                  </div>
                </div>
                <StatusBadge status={c.verified ? "verified" : "pending"} />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="capitalize opacity-65">{c.category}</span>
                <a
                  href={c.credential_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#0d7480] hover:underline"
                >
                  Verify URL <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

export function StudentNotificationsPanel({
  student,
  store,
  onUpdateStore,
  onFlash,
}: PanelProps) {
  const [filter, setFilter] = useState("all");
  const mine = store.notifications.filter(
    (n) =>
      n.user_id === student.user_id &&
      (filter === "all" || (filter === "unread" ? !n.is_read : n.category === filter))
  );

  const markRead = async (id: string) => {
    await syncLiveMutation("/api/notifications", "PATCH", {
      notification_id: id,
    });
    onUpdateStore((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, is_read: true } : n
      ),
    }));
  };

  const markAll = async () => {
    await syncLiveMutation("/api/notifications", "PATCH", { mark_all: true });
    onUpdateStore((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.user_id === student.user_id ? { ...n, is_read: true } : n
      ),
    }));
    onFlash("Marked all student notifications read.");
  };

  return (
    <SectionCard
      title="Notifications Center"
      subtitle="Application updates, interview schedules, and Work Proof Passport verifications"
      action={
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter notifications"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="ce-input-ctrl w-auto text-xs"
          >
            <option value="all">All</option>
            <option value="unread">Unread</option>
            <option value="application">Applications</option>
            <option value="review">Reviews</option>
            <option value="verification">Verifications</option>
          </select>
          <button
            type="button"
            onClick={markAll}
            className="rounded-lg border border-current/20 px-3 py-1.5 text-xs font-medium"
          >
            Mark all read
          </button>
        </div>
      }
    >
      {mine.length === 0 ? (
        <EmptyState
          title="No notifications in this view"
          description="You are caught up across applications and Work Proof Passport updates."
        />
      ) : (
        <div className="space-y-2.5">
          {mine.map((n) => (
            <div
              key={n.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
                n.is_read
                  ? "border-current/10 opacity-80"
                  : "border-[#0d7480]/35 bg-[#0d7480]/5"
              }`}
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span>{n.title}</span>
                  <span className="rounded-full bg-current/10 px-2 py-0.5 text-[10px] uppercase">
                    {n.category}
                  </span>
                </div>
                <p className="mt-0.5 text-xs opacity-75">{n.message}</p>
              </div>
              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="rounded-lg border border-[#0d7480]/30 px-3 py-1 text-xs font-medium text-[#0d7480]"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

export function StudentSettingsPanel({
  student,
  onResetStore,
  onTriggerLoadingTest,
  onTriggerErrorTest,
}: {
  student: StudentProfile;
  onResetStore: () => void;
  onTriggerLoadingTest: () => void;
  onTriggerErrorTest: () => void;
}) {
  const [digest, setDigest] = useState("weekly");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <SectionCard
        title="Workspace Preferences & Consent"
        subtitle="18+ adult pilot consent record, notification cadence, and workspace controls"
      >
        <div className="space-y-4 text-xs sm:text-sm">
          <div className="rounded-xl border border-current/12 p-4">
            <div className="font-semibold">18+ Eligibility & Data Consent</div>
            <p className="mt-1 text-xs opacity-70">
              Account verified for adult India pilot access. Direct email
              exposure on public passport is controlled by you (currently{" "}
              <strong>
                {student.privacy_settings.show_email ? "Visible" : "Hidden"}
              </strong>
              ).
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-current/12 p-4">
            <div>
              <div className="font-semibold">Role & Skill Digest Cadence</div>
              <p className="text-xs opacity-65">
                Frequency of internship & Problem Exchange match alerts
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Digest frequency"
                value={digest}
                onChange={(e) => setDigest(e.target.value)}
                className="ce-input-ctrl w-auto text-xs"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="off">Paused</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  setSavedNotice(`Saved digest cadence (${digest}).`)
                }
                className="rounded-lg bg-[#0d7480] px-3.5 py-2 text-xs font-semibold text-white"
              >
                Save
              </button>
            </div>
          </div>
          {savedNotice && (
            <p className="text-xs font-medium text-emerald-700">{savedNotice}</p>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="Demo State & UI Diagnostics"
        subtitle="Test loading/error UI states or restore baseline Stage 2 fixtures"
      >
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onTriggerLoadingTest}
            className="rounded-lg border border-current/20 px-3.5 py-2 text-xs font-medium"
          >
            Preview Loading State
          </button>
          <button
            type="button"
            onClick={onTriggerErrorTest}
            className="rounded-lg border border-current/20 px-3.5 py-2 text-xs font-medium"
          >
            Preview Error Recovery State
          </button>
          <button
            type="button"
            onClick={onResetStore}
            className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300"
          >
            Reset All Demo Data
          </button>
        </div>
      </SectionCard>
    </div>
  );
}
