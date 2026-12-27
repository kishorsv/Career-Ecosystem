"use client";

import Link from "next/link";
import { syncLiveMutation } from "@/components/dashboard/useLiveWorkspaceSync";
import { useState, type FormEvent } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Plus,
  Search,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import {
  ChartMount,
  EmptyState,
  ModalDialog,
  SectionCard,
  StatusBadge,
} from "@/components/dashboard/DashboardPrimitives";
import type { CompanyPanelProps } from "@/components/company/CompanyOpportunityPanels";
import type {
  Application,
  ApplicationStatus,
  Assessment,
  CompanyTeamMember,
  ProjectItem,
  StudentProfile,
} from "@/lib/types";

export function CompanyTalentSearchPanel({
  company,
  store,
  searchQuery,
  onUpdateStore,
  onFlash,
}: CompanyPanelProps) {
  const [skillFilter, setSkillFilter] = useState("all");
  const [interestFilter, setInterestFilter] = useState("all");
  const [minReadiness, setMinReadiness] = useState(70);
  const [verifiedOnly, setVerifiedOnly] = useState(true);
  const [inspectStudent, setInspectStudent] = useState<StudentProfile | null>(
    null
  );

  const candidates = store.students.filter((st) => {
    const matchReadiness = st.readiness_score >= minReadiness;
    const matchSkill =
      skillFilter === "all" ||
      st.skills.some(
        (sk) =>
          sk.skill_name === skillFilter &&
          (!verifiedOnly || sk.is_verified)
      );
    const matchInterest =
      interestFilter === "all" ||
      (st.career_interests || []).some((ci) =>
        ci.toLowerCase().includes(interestFilter.toLowerCase())
      );
    const matchQ =
      !searchQuery ||
      st.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      st.college_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      st.skills.some((s) =>
        s.skill_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    return matchReadiness && matchSkill && matchInterest && matchQ;
  });

  const shortlistCandidate = (st: StudentProfile) => {
    const opp =
      store.opportunities.find((o) => o.company_id === company.id) ||
      store.opportunities[0];
    if (!opp) return;
    const existing = store.applications.find(
      (a) => a.student_id === st.id && a.opportunity_id === opp.id
    );
    if (existing) {
      onUpdateStore((prev) => ({
        ...prev,
        applications: prev.applications.map((a) =>
          a.id === existing.id ? { ...a, status: "shortlisted" } : a
        ),
      }));
    } else {
      onUpdateStore((prev) => ({
        ...prev,
        applications: [
          {
            id: `app-${Date.now()}`,
            opportunity_id: opp.id,
            opportunity_title: opp.title,
            opportunity_type: opp.opportunity_type,
            company_name: company.company_name,
            student_id: st.id,
            student_name: st.full_name,
            student_college: st.college_name,
            status: "shortlisted",
            skill_match_pct: st.readiness_score,
            cover_note: "Shortlisted directly via Verified Talent Search.",
            reviewer_notes: `Invited by ${company.company_name}`,
            created_at: new Date().toISOString(),
          },
          ...prev.applications,
        ],
      }));
    }
    onFlash(`Shortlisted ${st.full_name} for ${opp.title}.`);
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Verified Student Talent Discovery"
        subtitle="Discover candidates using verified project evidence, demonstrated skills, and student interests — unbiased transparent matching with zero demographic ranking"
      >
        <div className="mb-5 grid gap-3 rounded-xl border border-current/12 bg-black/[0.02] p-4 dark:bg-white/[0.02] sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Filter by Skill</label>
            <select
              aria-label="Filter candidates by skill"
              value={skillFilter}
              onChange={(e) => setSkillFilter(e.target.value)}
              className="ce-input-ctrl"
            >
              <option value="all">All Skills</option>
              {store.skillsCatalog.map((sk) => (
                <option key={sk.id} value={sk.name}>
                  {sk.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Career Interest</label>
            <select
              aria-label="Filter by student career interest"
              value={interestFilter}
              onChange={(e) => setInterestFilter(e.target.value)}
              className="ce-input-ctrl"
            >
              <option value="all">All Student Interests</option>
              <option value="Backend">Backend Systems</option>
              <option value="Data">Data & SQL Analytics</option>
              <option value="Full-Stack">Full-Stack Web</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Minimum Readiness: {minReadiness}%
            </label>
            <input
              type="range"
              min={40}
              max={95}
              value={minReadiness}
              onChange={(e) => setMinReadiness(Number(e.target.value))}
              className="mt-2 w-full accent-[#0d7480]"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 pt-5 text-xs font-medium">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
            />
            Require verified skill evidence
          </label>
        </div>

        {candidates.length === 0 ? (
          <EmptyState
            title="No candidates match current skill filters"
            description="Lower the readiness threshold or broaden the verified skill selection."
            actionLabel="Reset Candidate Filters"
            onAction={() => {
              setSkillFilter("all");
              setMinReadiness(60);
              setVerifiedOnly(false);
            }}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {candidates.map((st) => (
              <div
                key={st.id}
                className="flex flex-col justify-between rounded-xl border border-current/12 p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold">{st.full_name}</h3>
                      <p className="text-xs opacity-65">
                        {st.college_name} · Class of {st.graduation_year}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#0d7480]/12 px-3 py-1 font-mono text-xs font-semibold text-[#0d7480]">
                      Readiness {st.readiness_score}%
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs opacity-80">{st.headline}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {st.skills.map((sk) => (
                      <span
                        key={sk.id}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          sk.is_verified
                            ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                            : "bg-current/8 opacity-75"
                        }`}
                      >
                        {sk.skill_name} ({sk.verified_score}%)
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 rounded-lg border border-current/10 bg-black/[0.02] p-2.5 text-[11px] dark:bg-white/[0.02]">
                    <strong>Match Explanation:</strong>{" "}
                    {st.skills.filter((s) => s.is_verified).length} verified skills ·{" "}
                    {st.evidence.filter((e) => e.verified && e.visibility !== "private").length}{" "}
                    verified project artifact(s) · Interests:{" "}
                    {(st.career_interests || ["Open Engineering"]).join(", ")}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-current/10 pt-3">
                  <button
                    type="button"
                    onClick={() => setInspectStudent(st)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0d7480] hover:underline"
                  >
                    <Search className="h-3.5 w-3.5" /> Inspect Passport
                  </button>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/passport?slug=${st.passport_slug}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-3 py-1.5 text-xs"
                    >
                      Public Link <ExternalLink className="h-3 w-3" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => shortlistCandidate(st)}
                      className="rounded-full bg-[#0d7480] px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      Shortlist
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <ModalDialog
        open={Boolean(inspectStudent)}
        title={
          inspectStudent
            ? `${inspectStudent.full_name} — Work Proof Passport`
            : ""
        }
        subtitle={inspectStudent?.college_name}
        onClose={() => setInspectStudent(null)}
      >
        {inspectStudent && (
          <div className="space-y-4 text-xs sm:text-sm">
            <p className="opacity-80">{inspectStudent.bio}</p>
            <div className="flex flex-wrap gap-3 text-xs opacity-75">
              <span>City: {inspectStudent.city}</span>
              <span>
                CGPA:{" "}
                {inspectStudent.privacy_settings.show_cgpa && inspectStudent.cgpa
                  ? inspectStudent.cgpa
                  : "Hidden by student privacy"}
              </span>
              <span>
                Email:{" "}
                {inspectStudent.privacy_settings.show_email
                  ? inspectStudent.email
                  : "Hidden until stage advance"}
              </span>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider opacity-60">
                Visible Verified Artifacts (
                {
                  inspectStudent.evidence.filter(
                    (e) => e.visibility !== "private"
                  ).length
                }
                )
              </h4>
              <div className="space-y-2">
                {inspectStudent.evidence
                  .filter((e) => e.visibility !== "private")
                  .map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-current/12 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <strong>{ev.title}</strong>
                        <StatusBadge
                          status={ev.verified ? "verified" : "pending"}
                        />
                      </div>
                      <p className="mt-1 opacity-75">{ev.summary}</p>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}

export function CompanyApplicationsPanel({
  store,
  searchQuery,
  onUpdateStore,
  onFlash,
}: CompanyPanelProps) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  const apps = store.applications.filter((a) => {
    const matchStatus = statusFilter === "all" || a.status === statusFilter;
    const matchQ =
      !searchQuery ||
      a.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.opportunity_title.toLowerCase().includes(searchQuery.toLowerCase());
    return matchStatus && matchQ;
  });

  const updateStage = async (appId: string, status: ApplicationStatus) => {
    const customNote = noteInputs[appId]?.trim();
    const res = await syncLiveMutation<{ application: Application }>(
      "/api/applications",
      "PATCH",
      {
        application_id: appId,
        status,
        reviewer_notes: customNote || undefined,
      }
    );
    if (res.error) {
      onFlash(res.error);
      return;
    }
    onUpdateStore((prev) => ({
      ...prev,
      applications: prev.applications.map((a) =>
        a.id === appId
          ? res.data?.application || {
              ...a,
              status,
              reviewer_notes: customNote || a.reviewer_notes,
            }
          : a
      ),
    }));
    onFlash(`Updated application stage to "${status.replace(/_/g, " ")}".`);
  };

  return (
    <SectionCard
      title="Candidate Applications & Shortlisting"
      subtitle="Move candidates cleanly through review, assessment, interview, and offer stages"
      action={
        <select
          aria-label="Filter applications by stage"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="ce-input-ctrl w-auto text-xs"
        >
          <option value="all">All Pipeline Stages</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="assessment_assigned">Assessment Assigned</option>
          <option value="interview_scheduled">Interview Scheduled</option>
          <option value="offered">Offered</option>
          <option value="rejected">Rejected</option>
        </select>
      }
    >
      {apps.length === 0 ? (
        <EmptyState
          title="No applications match this filter"
          description="Change the stage filter or post an internship or problem brief."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-current/12 text-xs uppercase opacity-60">
                <th className="py-2.5 pr-4">Candidate</th>
                <th className="py-2.5 pr-4">Opportunity</th>
                <th className="py-2.5 pr-4">Match</th>
                <th className="py-2.5 pr-4">Stage</th>
                <th className="py-2.5 pr-4">Reviewer Note</th>
                <th className="py-2.5 text-right">Advance Pipeline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-current/8">
              {apps.map((app) => (
                <tr key={app.id}>
                  <td className="py-3 pr-4">
                    <div className="font-semibold">{app.student_name}</div>
                    <div className="text-[11px] opacity-65">
                      {app.student_college}
                    </div>
                  </td>
                  <td className="py-3 pr-4">{app.opportunity_title}</td>
                  <td className="py-3 pr-4 font-mono font-semibold text-[#0d7480]">
                    {app.skill_match_pct}%
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={app.status} />
                  </td>
                  <td className="py-3 pr-4">
                    <input
                      aria-label={`Reviewer note for ${app.student_name}`}
                      className="ce-input-ctrl w-48 text-xs"
                      placeholder={app.reviewer_notes || "Add feedback note..."}
                      value={noteInputs[app.id] ?? ""}
                      onChange={(e) =>
                        setNoteInputs((prev) => ({
                          ...prev,
                          [app.id]: e.target.value,
                        }))
                      }
                    />
                  </td>
                  <td className="py-3 text-right">
                    <select
                      aria-label={`Stage for ${app.student_name}`}
                      value={app.status}
                      onChange={(e) =>
                        updateStage(
                          app.id,
                          e.target.value as ApplicationStatus
                        )
                      }
                      className="ce-input-ctrl w-auto text-xs"
                    >
                      <option value="submitted">Submitted</option>
                      <option value="under_review">Under Review</option>
                      <option value="shortlisted">Shortlisted</option>
                      <option value="assessment_assigned">
                        Assessment Assigned
                      </option>
                      <option value="interview_scheduled">
                        Interview Scheduled
                      </option>
                      <option value="offered">Offered</option>
                      <option value="rejected">Rejected</option>
                    </select>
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

export function CompanyProjectCollaborationPanel({
  company,
  store,
  onUpdateStore,
  onFlash,
}: CompanyPanelProps) {
  const [reviewTarget, setReviewTarget] = useState<ProjectItem | null>(null);
  const [rating, setRating] = useState("4.8");
  const [feedback, setFeedback] = useState("");

  const submitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewTarget || feedback.trim().length < 10) return;
    const scoreNum = Number(rating);
    const res = await syncLiveMutation("/api/projects", "POST", {
      project_id: reviewTarget.id,
      rating: scoreNum,
      feedback: feedback.trim(),
      recognised: true,
    });
    if (res.error) {
      onFlash(res.error);
      return;
    }
    const nowIso = new Date().toISOString();

    onUpdateStore((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === reviewTarget.id
          ? {
              ...p,
              status: "verified",
              review_score: scoreNum,
              review_feedback: feedback.trim(),
            }
          : p
      ),
      students: prev.students.map((st) => {
        if (st.id !== reviewTarget.owner_id) return st;
        return {
          ...st,
          evidence: [
            {
              id: `ev-rev-${Date.now()}`,
              student_id: st.id,
              title: `${reviewTarget.title} — Signed Industry Review`,
              evidence_type: "review",
              summary: feedback.trim(),
              repo_url: reviewTarget.repo_url,
              skills_demonstrated: reviewTarget.tech_stack,
              reviewer_name: "Raghavendra Rao",
              reviewer_role: "Verified Company Reviewer",
              reviewer_org: company.company_name,
              rating: scoreNum,
              verified: true,
              visibility: "public",
              created_at: nowIso,
            },
            ...st.evidence,
          ],
        };
      }),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actor_email: "hiring@aravindmobility.in",
          actor_role: "company",
          action: "PROJECT_REVIEW_ISSUED",
          target_type: "project",
          target_id: reviewTarget.id,
          details: `Verified "${reviewTarget.title}" (${scoreNum}/5) and wrote review to ${reviewTarget.owner_name}'s passport.`,
          ip_address: "10.0.8.24",
          created_at: nowIso,
        },
        ...prev.auditLogs,
      ],
    }));
    onFlash(`Issued verified project review for "${reviewTarget.title}".`);
    setReviewTarget(null);
    setFeedback("");
  };

  return (
    <SectionCard
      title="Project Collaboration & Verified Project Reviews"
      subtitle="Evaluate student submissions from Real-World Problem Exchange and publish signed reviews onto Work Proof Passports"
    >
      <div className="grid gap-4 md:grid-cols-2">
        {store.projects.map((p) => (
          <div key={p.id} className="rounded-xl border border-current/12 p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold sm:text-base">{p.title}</h3>
                <p className="text-xs opacity-65">
                  Builder: {p.owner_name} · {p.category} ({p.difficulty})
                </p>
              </div>
              <StatusBadge status={p.status} />
            </div>
            <p className="mt-2.5 text-xs opacity-80">{p.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {p.tech_stack.map((t) => (
                <span
                  key={t}
                  className="rounded-md bg-[#0d7480]/10 px-2 py-0.5 text-[11px] font-medium text-[#0d7480]"
                >
                  {t}
                </span>
              ))}
            </div>
            {p.review_feedback && (
              <div className="mt-3 rounded-lg border border-emerald-500/25 bg-emerald-500/8 p-3 text-xs">
                <strong className="text-emerald-700 dark:text-emerald-300">
                  Signed Review ({p.review_score}/5):
                </strong>{" "}
                {p.review_feedback}
              </div>
            )}
            <div className="mt-4 flex items-center justify-between border-t border-current/10 pt-3">
              {p.repo_url ? (
                <a
                  href={p.repo_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0d7480] hover:underline"
                >
                  Inspect Code <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => {
                  setReviewTarget(p);
                  setFeedback(p.review_feedback || "");
                  setRating(String(p.review_score || 4.8));
                }}
                className="rounded-full bg-[#0d7480] px-4 py-1.5 text-xs font-semibold text-white"
              >
                {p.status === "verified" ? "Update Review" : "Sign & Verify Review"}
              </button>
            </div>
          </div>
        ))}
      </div>

      <ModalDialog
        open={Boolean(reviewTarget)}
        title={`Verified Review: ${reviewTarget?.title || ""}`}
        subtitle={`Student: ${reviewTarget?.owner_name || ""}`}
        onClose={() => setReviewTarget(null)}
      >
        <form onSubmit={submitReview} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">
              Rubric Score (1.0 – 5.0)
            </label>
            <input
              type="number"
              step="0.1"
              min="1"
              max="5"
              className="ce-input-ctrl"
              value={rating}
              onChange={(e) => setRating(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Structured Technical Feedback (min 10 chars)
            </label>
            <textarea
              className="ce-input-ctrl min-h-24"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Evaluate code modularity, test coverage, API safety, and database queries..."
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="rounded-lg border border-current/20 px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#0d7480] px-5 py-2 text-xs font-semibold text-white"
            >
              Publish Signed Review
            </button>
          </div>
        </form>
      </ModalDialog>
    </SectionCard>
  );
}

export function CompanyAssessmentsAndInterviewsPanel({
  company,
  store,
  onUpdateStore,
  onFlash,
}: CompanyPanelProps) {
  const [showNewAsmt, setShowNewAsmt] = useState(false);
  const [asmtTitle, setAsmtTitle] = useState("");
  const [asmtSkill, setAsmtSkill] = useState("Python & FastAPI");
  const [qPrompt, setQPrompt] = useState("");
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");

  const [schedAppId, setSchedAppId] = useState(store.applications[0]?.id || "");
  const [schedDate, setSchedDate] = useState("2027-01-12T10:30");
  const [schedLink, setSchedLink] = useState(
    "https://meet.careerecosystem.example/room-510"
  );

  const createAssessment = async (e: FormEvent) => {
    e.preventDefault();
    if (asmtTitle.trim().length < 4 || qPrompt.trim().length < 8) return;
    const payload = {
      title: asmtTitle.trim(),
      skill_category: asmtSkill,
      difficulty: "Intermediate" as const,
      duration_minutes: 20,
      pass_score: 70,
      questions: [
        {
          prompt: qPrompt.trim(),
          options: [
            optA.trim() || "Primary verified approach",
            optB.trim() || "Fallback option",
          ],
          correct_index: 0,
        },
      ],
    };
    const res = await syncLiveMutation<{ assessment: Assessment }>(
      "/api/assessments",
      "POST",
      payload
    );
    if (res.error) {
      onFlash(res.error);
      return;
    }
    const item: Assessment = res.data?.assessment || {
      id: `asmt-${Date.now()}`,
      title: payload.title,
      skill_category: payload.skill_category,
      difficulty: payload.difficulty,
      duration_minutes: payload.duration_minutes,
      company_name: company.company_name,
      pass_score: payload.pass_score,
      questions: payload.questions.map((q, idx) => ({
        id: `q-${Date.now()}-${idx}`,
        ...q,
      })),
    };
    onUpdateStore((prev) => ({
      ...prev,
      assessments: [item, ...prev.assessments],
    }));
    setAsmtTitle("");
    setQPrompt("");
    setOptA("");
    setOptB("");
    setShowNewAsmt(false);
    onFlash(`Published custom assessment "${item.title}".`);
  };

  const scheduleInterview = async (e: FormEvent) => {
    e.preventDefault();
    if (!schedAppId) return;
    const interviewIso = new Date(schedDate).toISOString();
    const res = await syncLiveMutation<{ application: Application }>(
      "/api/applications",
      "PATCH",
      {
        application_id: schedAppId,
        status: "interview_scheduled",
        interview_at: interviewIso,
        interview_link: schedLink.trim(),
      }
    );
    if (res.error) {
      onFlash(res.error);
      return;
    }
    onUpdateStore((prev) => ({
      ...prev,
      applications: prev.applications.map((a) =>
        a.id === schedAppId
          ? res.data?.application || {
              ...a,
              status: "interview_scheduled",
              interview_at: interviewIso,
              interview_link: schedLink.trim(),
            }
          : a
      ),
    }));
    onFlash("Interview slot scheduled and synced to candidate tracker.");
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Assessment Management"
        subtitle="Create role benchmarks and inspect candidate assessment results"
        action={
          <button
            type="button"
            onClick={() => setShowNewAsmt((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> New Assessment
          </button>
        }
      >
        {showNewAsmt && (
          <form
            onSubmit={createAssessment}
            className="mb-5 space-y-3 rounded-xl border border-[#0d7480]/30 bg-[#0d7480]/5 p-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                className="ce-input-ctrl"
                placeholder="Assessment title"
                value={asmtTitle}
                onChange={(e) => setAsmtTitle(e.target.value)}
                required
              />
              <select
                className="ce-input-ctrl"
                value={asmtSkill}
                onChange={(e) => setAsmtSkill(e.target.value)}
              >
                {store.skillsCatalog.map((sk) => (
                  <option key={sk.id} value={sk.name}>
                    {sk.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              className="ce-input-ctrl"
              placeholder="Question 1 prompt"
              value={qPrompt}
              onChange={(e) => setQPrompt(e.target.value)}
              required
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                className="ce-input-ctrl"
                placeholder="Correct answer choice"
                value={optA}
                onChange={(e) => setOptA(e.target.value)}
                required
              />
              <input
                className="ce-input-ctrl"
                placeholder="Distractor choice"
                value={optB}
                onChange={(e) => setOptB(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
            >
              Publish Assessment
            </button>
          </form>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {store.assessments.map((a) => (
            <div key={a.id} className="rounded-xl border border-current/12 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">{a.title}</h3>
                  <p className="text-xs opacity-65">
                    {a.skill_category} · {a.questions.length} question(s) · Pass{" "}
                    {a.pass_score}%
                  </p>
                </div>
                <ClipboardCheck className="h-4 w-4 text-[#0d7480]" />
              </div>
              <div className="mt-2.5 text-xs opacity-75">
                Submissions recorded:{" "}
                {
                  store.assessmentResults.filter(
                    (r) => r.assessment_id === a.id
                  ).length
                }
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Interview Scheduling"
        subtitle="Book technical rounds and push calendar details to student dashboards"
      >
        <form
          onSubmit={scheduleInterview}
          className="mb-5 grid gap-3 rounded-xl border border-current/12 bg-black/[0.02] p-4 dark:bg-white/[0.02] sm:grid-cols-4"
        >
          <select
            aria-label="Select candidate application"
            className="ce-input-ctrl"
            value={schedAppId}
            onChange={(e) => setSchedAppId(e.target.value)}
          >
            {store.applications.map((a) => (
              <option key={a.id} value={a.id}>
                {a.student_name} — {a.opportunity_title.slice(0, 28)}
              </option>
            ))}
          </select>
          <input
            aria-label="Interview date and time"
            type="datetime-local"
            className="ce-input-ctrl"
            value={schedDate}
            onChange={(e) => setSchedDate(e.target.value)}
          />
          <input
            aria-label="Meeting link"
            className="ce-input-ctrl"
            value={schedLink}
            onChange={(e) => setSchedLink(e.target.value)}
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
          >
            <CalendarClock className="h-3.5 w-3.5" /> Schedule Round
          </button>
        </form>

        <div className="space-y-2.5">
          {store.applications
            .filter((a) => a.status === "interview_scheduled" && a.interview_at)
            .map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/12 p-3.5 text-xs sm:text-sm"
              >
                <div>
                  <strong>{a.student_name}</strong> · {a.opportunity_title}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs">
                    {a.interview_at
                      ? new Date(a.interview_at).toLocaleString()
                      : ""}
                  </span>
                  {a.interview_link && (
                    <a
                      href={a.interview_link}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-medium text-[#0d7480] hover:underline"
                    >
                      Join Room
                    </a>
                  )}
                </div>
              </div>
            ))}
        </div>
      </SectionCard>
    </div>
  );
}

export function CompanyAnalyticsPanel({ store }: CompanyPanelProps) {
  const modeDistribution = [
    {
      name: "Remote",
      value: store.opportunities.filter((o) => o.work_mode === "Remote").length,
    },
    {
      name: "Hybrid",
      value: store.opportunities.filter((o) => o.work_mode === "Hybrid").length,
    },
    {
      name: "On-site",
      value: store.opportunities.filter((o) => o.work_mode === "On-site").length,
    },
  ];
  const colors = ["#0d7480", "#0284c7", "#475569"];
  const avgMatch =
    store.applications.length > 0
      ? Math.round(
          store.applications.reduce((acc, a) => acc + a.skill_match_pct, 0) /
            store.applications.length
        )
      : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <SectionCard
        title="Hiring Quality & Skill Match"
        subtitle={`Average verified skill match across ${store.applications.length} applications: ${avgMatch}%`}
      >
        <ChartMount height={240}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={store.applications.map((a) => ({
                candidate: a.student_name.split(" ")[0],
                matchPct: a.skill_match_pct,
              }))}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
              <XAxis dataKey="candidate" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="matchPct" fill="#0d7480" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartMount>
      </SectionCard>

      <SectionCard
        title="Opportunities by Work Mode"
        subtitle="Distribution of published internships, jobs, and problem briefs"
      >
        <ChartMount height={240}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={modeDistribution}
                dataKey="value"
                nameKey="name"
                outerRadius={82}
                label
              >
                {modeDistribution.map((_, i) => (
                  <Cell key={i} fill={colors[i % colors.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </ChartMount>
      </SectionCard>
    </div>
  );
}

export function CompanyNotificationsAndSettings({
  company,
  store,
  section,
  onUpdateStore,
  onFlash,
  onResetStore,
  onTriggerLoadingTest,
  onTriggerErrorTest,
}: CompanyPanelProps & {
  section: "notifications" | "settings";
  onResetStore: () => void;
  onTriggerLoadingTest: () => void;
  onTriggerErrorTest: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("Hiring Reviewer");
  const [perm, setPerm] =
    useState<CompanyTeamMember["permission"]>("reviewer");

  if (section === "notifications") {
    const mine = store.notifications.filter(
      (n) => n.user_id === company.user_id
    );
    return (
      <SectionCard
        title="Employer Notifications"
        subtitle="Candidate submissions, confirmations, and verification status"
        action={
          <button
            type="button"
            onClick={() => {
              onUpdateStore((prev) => ({
                ...prev,
                notifications: prev.notifications.map((n) =>
                  n.user_id === company.user_id ? { ...n, is_read: true } : n
                ),
              }));
              onFlash("Marked company notifications read.");
            }}
            className="rounded-lg border border-current/20 px-3 py-1.5 text-xs font-medium"
          >
            Mark all read
          </button>
        }
      >
        {mine.length === 0 ? (
          <EmptyState
            title="No employer notifications"
            description="Notifications appear when candidates apply or submit deliverables."
          />
        ) : (
          <div className="space-y-2.5">
            {mine.map((n) => (
              <div
                key={n.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/12 p-4"
              >
                <div>
                  <div className="text-sm font-semibold">{n.title}</div>
                  <p className="text-xs opacity-70">{n.message}</p>
                </div>
                <StatusBadge status={n.is_read ? "resolved" : "pending"} />
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    );
  }

  const members = store.companyMembers.filter(
    (m) => m.company_id === company.id
  );

  const inviteMember = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes("@")) return;
    onUpdateStore((prev) => ({
      ...prev,
      companyMembers: [
        ...prev.companyMembers,
        {
          id: `cm-${Date.now()}`,
          company_id: company.id,
          full_name: name.trim(),
          email: email.trim(),
          title: title.trim(),
          permission: perm,
          active: true,
        },
      ],
    }));
    setName("");
    setEmail("");
    onFlash("Invited hiring team member to Company Workspace.");
  };

  const toggleMember = (id: string) => {
    onUpdateStore((prev) => ({
      ...prev,
      companyMembers: prev.companyMembers.map((m) =>
        m.id === id ? { ...m, active: !m.active } : m
      ),
    }));
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Hiring Team & Reviewer Permissions"
        subtitle="Manage recruiters and engineering reviewers authorized to sign Work Proof Passport evaluations"
      >
        <form
          onSubmit={inviteMember}
          className="mb-5 grid gap-3 rounded-xl border border-current/12 bg-black/[0.02] p-4 dark:bg-white/[0.02] sm:grid-cols-5"
        >
          <input
            className="ce-input-ctrl"
            placeholder="Colleague name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            type="email"
            className="ce-input-ctrl"
            placeholder="Work email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            className="ce-input-ctrl"
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <select
            className="ce-input-ctrl"
            value={perm}
            onChange={(e) =>
              setPerm(e.target.value as CompanyTeamMember["permission"])
            }
          >
            <option value="recruiter">Recruiter</option>
            <option value="reviewer">Technical Reviewer</option>
            <option value="owner">Admin Owner</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
          >
            <UserPlus className="h-3.5 w-3.5" /> Invite
          </button>
        </form>

        <div className="space-y-2.5">
          {members.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-current/12 p-3.5 text-xs sm:text-sm"
            >
              <div>
                <strong>{m.full_name}</strong> · {m.title}
                <div className="text-xs opacity-65">{m.email}</div>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#0d7480]/10 px-2.5 py-0.5 text-xs capitalize text-[#0d7480]">
                  <ShieldCheck className="h-3 w-3" /> {m.permission}
                </span>
                <StatusBadge status={m.active ? "active" : "paused"} />
                <button
                  type="button"
                  onClick={() => toggleMember(m.id)}
                  className="rounded-lg border border-current/20 px-2.5 py-1 text-xs"
                >
                  {m.active ? "Suspend" : "Activate"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Workspace Diagnostics & Demo Reset"
        subtitle="Preview async UI states or reset company demo fixtures"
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Reset All Demo Data
          </button>
        </div>
      </SectionCard>
    </div>
  );
}
