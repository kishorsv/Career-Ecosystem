"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FolderGit2,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  getStoredSession,
  hasLiveServerSession,
  uploadStorageFile,
} from "@/lib/api";
import { syncLiveMutation } from "@/components/dashboard/useLiveWorkspaceSync";
import {
  ChartMount,
  EmptyState,
  SectionCard,
  StatCard,
  StatusBadge,
} from "@/components/dashboard/DashboardPrimitives";
import type { WorkspaceStore } from "@/lib/local-store";
import type {
  Assessment,
  AssessmentResult,
  StudentProfile,
  StudentSkill,
  WorkEvidence,
} from "@/lib/types";

interface StudentPanelProps {
  student: StudentProfile;
  store: WorkspaceStore;
  searchQuery: string;
  onUpdateStudent: (updater: (prev: StudentProfile) => StudentProfile) => void;
  onUpdateStore: (updater: (prev: WorkspaceStore) => WorkspaceStore) => void;
  onNavigateTab: (tabId: string) => void;
  onFlash: (msg: string) => void;
}

export function StudentOverviewPanel({
  student,
  store,
  onNavigateTab,
}: StudentPanelProps) {
  const myApps = store.applications.filter((a) => a.student_id === student.id);
  const myNotifs = store.notifications.filter(
    (n) => n.user_id === student.user_id
  );
  const verifiedSkillsCount = student.skills.filter((s) => s.is_verified).length;
  const verifiedEvidenceCount = student.evidence.filter((e) => e.verified).length;

  const readinessHistory = [
    { month: "Sep", readiness: 54, artifacts: 1 },
    { month: "Oct", readiness: 69, artifacts: 2 },
    { month: "Nov", readiness: 79, artifacts: 3 },
    { month: "Dec", readiness: student.readiness_score, artifacts: student.evidence.length },
  ];

  const skillChartData = student.skills.map((s) => ({
    name: s.skill_name.split("&")[0].trim(),
    score: s.verified_score,
  }));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Industry Readiness"
          value={`${student.readiness_score}%`}
          badge="Sample Pilot Metric"
          helper="Based on verified artifacts"
          icon={<Sparkles className="h-4 w-4" />}
        />
        <StatCard
          label="Verified Skills"
          value={`${verifiedSkillsCount} / ${student.skills.length}`}
          helper="Assessed or project-backed"
          icon={<ClipboardCheck className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard
          label="Passport Proof Items"
          value={verifiedEvidenceCount}
          helper={`${student.endorsements.length} endorsements attached`}
          icon={<ShieldCheck className="h-4 w-4" />}
          tone="indigo"
        />
        <StatCard
          label="Active Applications"
          value={myApps.filter((a) => a.status !== "withdrawn").length}
          helper={`${myApps.filter((a) => a.status === "interview_scheduled").length} interview scheduled`}
          icon={<Briefcase className="h-4 w-4" />}
          tone="amber"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="Readiness Trajectory (Demo Cohort)"
          subtitle="Composite progression across completed projects and assessments"
        >
          <ChartMount height={230}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={readinessHistory}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="readiness"
                  stroke="#0d7480"
                  fill="#0d7480"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartMount>
        </SectionCard>

        <SectionCard
          title="Skill Benchmark Breakdown"
          subtitle="Latest assessed or project-reviewed competency scores"
          action={
            <button
              type="button"
              onClick={() => onNavigateTab("skills")}
              className="text-xs font-medium text-[#0d7480] hover:underline"
            >
              Take Assessment &rarr;
            </button>
          }
        >
          <ChartMount height={230}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={skillChartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="score" fill="#0d7480" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartMount>
        </SectionCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard
          title="Recent Activity & Alerts"
          subtitle="Updates from companies, faculty, and skill checks"
          className="lg:col-span-2"
          action={
            <button
              type="button"
              onClick={() => onNavigateTab("notifications")}
              className="text-xs font-medium text-[#0d7480] hover:underline"
            >
              View all
            </button>
          }
        >
          <div className="space-y-2.5">
            {myNotifs.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-current/10 p-3.5 text-sm"
              >
                <div>
                  <div className="font-medium">{item.title}</div>
                  <p className="mt-0.5 text-xs opacity-70">{item.message}</p>
                </div>
                <StatusBadge status={item.is_read ? "resolved" : "pending"} />
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Recommended Next Steps"
          subtitle="High-impact actions for your passport"
        >
          <div className="space-y-2.5 text-xs">
            <button
              type="button"
              onClick={() => onNavigateTab("passport")}
              className="flex w-full items-center justify-between rounded-xl border border-current/15 p-3 text-left font-medium hover:border-[#0d7480]"
            >
              <span>Inspect & share Work Proof Passport</span>
              <ExternalLink className="h-4 w-4 text-[#0d7480]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("discover")}
              className="flex w-full items-center justify-between rounded-xl border border-current/15 p-3 text-left font-medium hover:border-[#0d7480]"
            >
              <span>Check Skill Gap on {store.opportunities.length} roles</span>
              <Briefcase className="h-4 w-4 text-[#0d7480]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("problems")}
              className="flex w-full items-center justify-between rounded-xl border border-current/15 p-3 text-left font-medium hover:border-[#0d7480]"
            >
              <span>Join a Real-World Problem brief</span>
              <FolderGit2 className="h-4 w-4 text-[#0d7480]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("roadmap")}
              className="flex w-full items-center justify-between rounded-xl border border-current/15 p-3 text-left font-medium hover:border-[#0d7480]"
            >
              <span>Review deterministic Career Roadmap</span>
              <Award className="h-4 w-4 text-[#0d7480]" />
            </button>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

export function StudentProfilePanel({
  student,
  onUpdateStudent,
  onFlash,
}: StudentPanelProps) {
  const [form, setForm] = useState({
    full_name: student.full_name,
    headline: student.headline,
    bio: student.bio,
    college_name: student.college_name,
    department_name: student.department_name,
    programme: student.programme,
    graduation_year: String(student.graduation_year),
    cgpa: student.cgpa ? String(student.cgpa) : "",
    city: student.city,
    country: student.country,
    github_url: student.github_url || "",
    linkedin_url: student.linkedin_url || "",
    resume_url: student.resume_url || "",
  });
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (form.full_name.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    const yearNum = Number(form.graduation_year);
    if (!Number.isFinite(yearNum) || yearNum < 2020 || yearNum > 2035) {
      setError("Enter a valid graduation year (2020–2035).");
      return;
    }
    const cgpaNum = form.cgpa ? Number(form.cgpa) : undefined;
    if (cgpaNum !== undefined && (cgpaNum < 0 || cgpaNum > 10)) {
      setError("CGPA must be between 0.0 and 10.0.");
      return;
    }
    setError(null);
    const payload = {
      full_name: form.full_name.trim(),
      headline: form.headline.trim(),
      bio: form.bio.trim(),
      college_name: form.college_name.trim(),
      department_name: form.department_name.trim(),
      programme: form.programme.trim(),
      graduation_year: yearNum,
      cgpa: cgpaNum,
      city: form.city.trim(),
      country: form.country.trim(),
      github_url: form.github_url.trim() || undefined,
      linkedin_url: form.linkedin_url.trim() || undefined,
      resume_url: form.resume_url.trim() || undefined,
    };
    const res = await syncLiveMutation<{ profile: StudentProfile }>(
      "/api/profiles",
      "PATCH",
      payload
    );
    if (res.error) {
      setError(res.error);
      return;
    }
    onUpdateStudent((prev) => ({
      ...prev,
      ...(res.data?.profile || payload),
    }));
    onFlash(
      res.synced
        ? "Student profile saved to server workspace."
        : "Student profile updated in local demo workspace."
    );
  };

  return (
    <SectionCard
      title="Personal & Academic Profile"
      subtitle="Information shared selectively across your Work Proof Passport and applications"
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">Full Name</label>
            <input
              className="ce-input-ctrl"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Email (Verified 18+ Account)
            </label>
            <input className="ce-input-ctrl opacity-65" value={student.email} disabled />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium">Headline</label>
            <input
              className="ce-input-ctrl"
              value={form.headline}
              onChange={(e) => setForm({ ...form, headline: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium">Summary / Bio</label>
            <textarea
              className="ce-input-ctrl min-h-24"
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">College / University</label>
            <input
              className="ce-input-ctrl"
              value={form.college_name}
              onChange={(e) => setForm({ ...form, college_name: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Department</label>
            <input
              className="ce-input-ctrl"
              value={form.department_name}
              onChange={(e) => setForm({ ...form, department_name: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Programme</label>
            <input
              className="ce-input-ctrl"
              value={form.programme}
              onChange={(e) => setForm({ ...form, programme: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Graduation Year</label>
              <input
                type="number"
                className="ce-input-ctrl"
                value={form.graduation_year}
                onChange={(e) =>
                  setForm({ ...form, graduation_year: e.target.value })
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">CGPA (10-pt)</label>
              <input
                type="number"
                step="0.01"
                className="ce-input-ctrl"
                value={form.cgpa}
                onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">City</label>
            <input
              className="ce-input-ctrl"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Country</label>
            <input
              className="ce-input-ctrl"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">GitHub Profile URL</label>
            <input
              className="ce-input-ctrl"
              value={form.github_url}
              onChange={(e) => setForm({ ...form, github_url: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">LinkedIn Profile URL</label>
            <input
              className="ce-input-ctrl"
              value={form.linkedin_url}
              onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
            />
          </div>
        </div>
        {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            className="rounded-full bg-[#0d7480] px-5 py-2 text-xs font-semibold text-white hover:opacity-95"
          >
            Save Profile Changes
          </button>
          <span className="text-xs opacity-65">
            Passport handle: <code>/passport?slug={student.passport_slug}</code>
          </span>
        </div>
      </form>
    </SectionCard>
  );
}

export function StudentSkillsAndAssessmentsPanel({
  student,
  store,
  searchQuery,
  onUpdateStudent,
  onUpdateStore,
  onFlash,
}: StudentPanelProps) {
  const [catFilter, setCatFilter] = useState("all");
  const [newSkillName, setNewSkillName] = useState("System Architecture");
  const [newSkillCat, setNewSkillCat] = useState("Backend Engineering");
  const [newSkillLevel, setNewSkillLevel] =
    useState<StudentSkill["proficiency_level"]>("intermediate");
  const [activeAssessment, setActiveAssessment] = useState<Assessment | null>(
    null
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const categories = Array.from(
    new Set(["all", ...student.skills.map((s) => s.category)])
  );

  const visibleSkills = student.skills.filter((s) => {
    const matchCat = catFilter === "all" || s.category === catFilter;
    const matchQ =
      !searchQuery ||
      s.skill_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchQ;
  });

  const handleAddSkill = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    if (
      student.skills.some(
        (s) => s.skill_name.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      onFlash(`"${trimmed}" is already in your skill matrix.`);
      return;
    }
    const res = await syncLiveMutation<{ skill: StudentSkill }>(
      "/api/skills",
      "POST",
      {
        skill_name: trimmed,
        category: newSkillCat,
        proficiency_level: newSkillLevel,
      }
    );
    if (res.error) {
      onFlash(res.error);
      return;
    }
    const baseScore =
      newSkillLevel === "advanced" ? 80 : newSkillLevel === "intermediate" ? 68 : 55;
    const skillObj: StudentSkill = res.data?.skill || {
      id: `ss-${Date.now()}`,
      student_id: student.id,
      skill_id: `sk-${Date.now()}`,
      skill_name: trimmed,
      category: newSkillCat,
      proficiency_level: newSkillLevel,
      verified_score: baseScore,
      evidence_count: 0,
      is_verified: false,
    };
    onUpdateStudent((prev) => ({
      ...prev,
      skills: [...prev.skills, skillObj],
    }));
    onFlash(`Added "${trimmed}". Complete an assessment or project to verify it.`);
  };

  const handleRemoveSkill = async (id: string) => {
    await syncLiveMutation(
      `/api/skills?id=${encodeURIComponent(id)}`,
      "DELETE"
    );
    onUpdateStudent((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s.id !== id),
    }));
    onFlash("Skill removed from workspace matrix.");
  };

  const startQuiz = (asmt: Assessment) => {
    setActiveAssessment(asmt);
    setAnswers({});
  };

  const submitQuiz = async () => {
    if (!activeAssessment) return;
    if (hasLiveServerSession(getStoredSession())) {
      const res = await syncLiveMutation<{
        result: AssessmentResult;
        student?: StudentProfile;
        note?: string;
      }>("/api/assessments/submit", "POST", {
        assessment_id: activeAssessment.id,
        answers,
      });
      if (res.error || !res.data) {
        onFlash(res.error || "Failed to grade assessment.");
        return;
      }
      const { result, student: serverStudent, note } = res.data;
      onUpdateStore((prev) => ({
        ...prev,
        assessmentResults: [result, ...prev.assessmentResults],
      }));
      if (serverStudent) {
        onUpdateStudent(() => serverStudent);
      }
      onFlash(
        note ||
          (result.passed
            ? `Assessment passed with ${result.score}%!`
            : `Assessment submitted with ${result.score}%.`)
      );
      setActiveAssessment(null);
      return;
    }

    const total = activeAssessment.questions.length;
    const correct = activeAssessment.questions.filter(
      (q) => answers[q.id] === q.correct_index
    ).length;
    const score = total > 0 ? Math.round((correct / total) * 100) : 0;
    const passed = score >= activeAssessment.pass_score;
    const nowIso = new Date().toISOString();

    onUpdateStore((prev) => ({
      ...prev,
      assessmentResults: [
        {
          id: `res-${Date.now()}`,
          assessment_id: activeAssessment.id,
          assessment_title: activeAssessment.title,
          student_id: student.id,
          score,
          passed,
          submitted_at: nowIso,
        },
        ...prev.assessmentResults,
      ],
    }));

    if (passed) {
      onUpdateStudent((prev) => {
        const exists = prev.skills.some(
          (s) =>
            s.skill_name.toLowerCase() ===
            activeAssessment.skill_category.toLowerCase()
        );
        const updatedSkills = exists
          ? prev.skills.map((s) =>
              s.skill_name.toLowerCase() ===
              activeAssessment.skill_category.toLowerCase()
                ? {
                    ...s,
                    verified_score: Math.max(s.verified_score, score),
                    is_verified: true,
                    proficiency_level: "verified" as const,
                    evidence_count: s.evidence_count + 1,
                  }
                : s
            )
          : [
              ...prev.skills,
              {
                id: `ss-${Date.now()}`,
                student_id: prev.id,
                skill_id: `sk-${Date.now()}`,
                skill_name: activeAssessment.skill_category,
                category: "Verified Assessment",
                proficiency_level: "verified" as const,
                verified_score: score,
                evidence_count: 1,
                is_verified: true,
              },
            ];

        const newEv: WorkEvidence = {
          id: `ev-${Date.now()}`,
          student_id: prev.id,
          title: `${activeAssessment.title} (Passed ${score}%)`,
          evidence_type: "assessment",
          summary: `Completed timed assessment (${correct}/${total} correct) for ${activeAssessment.skill_category}.`,
          skills_demonstrated: [activeAssessment.skill_category],
          reviewer_name: "Career Ecosystem Benchmark",
          reviewer_role: "Assessment Engine",
          reviewer_org: activeAssessment.company_name || "Career Ecosystem",
          rating: Number((score / 20).toFixed(1)),
          verified: true,
          visibility: "public",
          created_at: nowIso,
        };

        return {
          ...prev,
          skills: updatedSkills,
          evidence: [newEv, ...prev.evidence],
        };
      });
    }

    onFlash(
      passed
        ? `Assessment passed with ${score}%! Added verified evidence to your passport.`
        : `Assessment submitted with ${score}%. Minimum pass score is ${activeAssessment.pass_score}%.`
    );
    setActiveAssessment(null);
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Skills Management Matrix"
        subtitle="Self-reported skills vs benchmark-verified evidence scores"
        action={
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={`rounded-full px-3 py-1 text-xs capitalize transition ${
                  catFilter === c
                    ? "bg-[#0d7480] text-white"
                    : "border border-current/15 opacity-75 hover:opacity-100"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        }
      >
        <form
          onSubmit={handleAddSkill}
          className="mb-5 grid gap-3 rounded-xl border border-current/10 bg-black/[0.02] p-4 dark:bg-white/[0.02] sm:grid-cols-4"
        >
          <select
            className="ce-input-ctrl"
            value={newSkillName}
            onChange={(e) => {
              setNewSkillName(e.target.value);
              const found = store.skillsCatalog.find(
                (sk) => sk.name === e.target.value
              );
              if (found) setNewSkillCat(found.category);
            }}
            aria-label="Select skill to add"
          >
            {store.skillsCatalog.map((sk) => (
              <option key={sk.id} value={sk.name}>
                {sk.name}
              </option>
            ))}
          </select>
          <input
            className="ce-input-ctrl"
            value={newSkillCat}
            onChange={(e) => setNewSkillCat(e.target.value)}
            placeholder="Category"
            aria-label="Skill category"
          />
          <select
            className="ce-input-ctrl"
            value={newSkillLevel}
            onChange={(e) =>
              setNewSkillLevel(e.target.value as StudentSkill["proficiency_level"])
            }
            aria-label="Proficiency level"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
          >
            <Plus className="h-3.5 w-3.5" /> Add Skill
          </button>
        </form>

        {visibleSkills.length === 0 ? (
          <EmptyState
            title="No skills match current filter"
            description="Adjust the category filter or add a demonstrated skill above."
            actionLabel="Show All Skills"
            onAction={() => setCatFilter("all")}
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {visibleSkills.map((sk) => (
              <div
                key={sk.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-current/12 p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">{sk.skill_name}</span>
                    <StatusBadge
                      status={sk.is_verified ? "verified" : "pending"}
                    />
                  </div>
                  <p className="mt-1 text-xs opacity-65">
                    {sk.category} · {sk.evidence_count} verified artifact(s)
                  </p>
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-current/10">
                    <div
                      className="h-full rounded-full bg-[#0d7480]"
                      style={{ width: `${sk.verified_score}%` }}
                    />
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className="font-mono text-sm font-semibold">
                    {sk.verified_score}%
                  </span>
                  {!sk.is_verified && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(sk.id)}
                      aria-label={`Remove ${sk.skill_name}`}
                      className="text-xs text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Timed Skill Assessments"
        subtitle="Pass verified checks to automatically add benchmark evidence to your Work Proof Passport"
      >
        {activeAssessment ? (
          <div className="space-y-5 rounded-xl border border-[#0d7480]/30 bg-[#0d7480]/5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold">
                  {activeAssessment.title}
                </h3>
                <p className="text-xs opacity-70">
                  {activeAssessment.skill_category} · Pass threshold{" "}
                  {activeAssessment.pass_score}% ·{" "}
                  {activeAssessment.questions.length} questions
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveAssessment(null)}
                className="rounded-lg border border-current/20 px-3 py-1.5 text-xs"
              >
                Cancel Quiz
              </button>
            </div>

            {activeAssessment.questions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-xl border border-current/10 bg-white p-4 dark:bg-[#141c21]"
              >
                <p className="text-sm font-medium">
                  {idx + 1}. {q.prompt}
                </p>
                <div className="mt-3 space-y-2">
                  {q.options.map((opt, optIdx) => (
                    <label
                      key={opt}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition ${
                        answers[q.id] === optIdx
                          ? "border-[#0d7480] bg-[#0d7480]/10 font-medium"
                          : "border-current/12 hover:bg-black/5 dark:hover:bg-white/5"
                      }`}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={answers[q.id] === optIdx}
                        onChange={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}

            <button
              type="button"
              disabled={
                Object.keys(answers).length < activeAssessment.questions.length
              }
              onClick={submitQuiz}
              className="rounded-full bg-[#0d7480] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-45"
            >
              Submit Assessment & Score
            </button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {store.assessments.map((asmt) => {
              const latestResult = store.assessmentResults.find(
                (r) =>
                  r.assessment_id === asmt.id && r.student_id === student.id
              );
              return (
                <div
                  key={asmt.id}
                  className="flex flex-col justify-between rounded-xl border border-current/12 p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold">{asmt.title}</h3>
                      <StatusBadge
                        status={
                          latestResult
                            ? latestResult.passed
                              ? "verified"
                              : "rejected"
                            : "open"
                        }
                      />
                    </div>
                    <p className="mt-1 text-xs opacity-65">
                      {asmt.skill_category} · {asmt.difficulty} ·{" "}
                      {asmt.duration_minutes} mins
                    </p>
                    {latestResult && (
                      <p className="mt-2 text-xs font-medium text-[#0d7480]">
                        Latest recorded score: {latestResult.score}%
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => startQuiz(asmt)}
                    className="mt-4 inline-flex items-center justify-center rounded-lg border border-[#0d7480] px-4 py-2 text-xs font-semibold text-[#0d7480] hover:bg-[#0d7480] hover:text-white"
                  >
                    {latestResult ? "Retake Assessment" : "Start Assessment"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

export function StudentPassportPanel({
  student,
  onUpdateStudent,
  onFlash,
}: StudentPanelProps) {
  const [copied, setCopied] = useState(false);

  const sharePath = `/passport?slug=${student.passport_slug}`;
  const handleCopy = () => {
    const full =
      typeof window !== "undefined"
        ? `${window.location.origin}${sharePath}`
        : sharePath;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(full).catch(() => {});
    }
    setCopied(true);
    onFlash("Shareable Work Proof Passport link copied.");
    window.setTimeout(() => setCopied(false), 2000);
  };

  const togglePrivacyKey = async (
    key: keyof StudentProfile["privacy_settings"]
  ) => {
    const nextVal = !student.privacy_settings[key];
    onUpdateStudent((prev) => ({
      ...prev,
      privacy_settings: {
        ...prev.privacy_settings,
        [key]: nextVal,
      },
    }));
    await syncLiveMutation("/api/passport", "PATCH", {
      privacy: { [key]: nextVal },
    });
  };

  const updateEvidenceVisibility = async (
    evId: string,
    visibility: WorkEvidence["visibility"]
  ) => {
    onUpdateStudent((prev) => ({
      ...prev,
      evidence: prev.evidence.map((ev) =>
        ev.id === evId ? { ...ev, visibility } : ev
      ),
    }));
    await syncLiveMutation("/api/passport", "PATCH", {
      evidence_id: evId,
      visibility,
    });
    onFlash(`Updated artifact visibility to "${visibility.replace(/_/g, " ")}".`);
  };

  return (
    <div className="space-y-6">
      <div className="ce-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480]/12 px-3 py-1 text-xs font-semibold text-[#0d7480]">
            <ShieldCheck className="h-3.5 w-3.5" /> Work Proof Passport Controls
          </span>
          <h2 className="mt-2 text-xl font-semibold">
            {student.full_name} · Readiness {student.readiness_score}%
          </h2>
          <p className="mt-1 text-xs opacity-70">
            Student-owned evidence record. You decide which artifacts and fields
            recruiters or institutions can inspect.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-4 py-2 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied Link
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy Share Link
              </>
            )}
          </button>
          <Link
            href={sharePath}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
          >
            View Live Public Passport <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard
          title="Privacy & Visibility Matrix"
          subtitle="Granular student consent controls"
        >
          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between gap-3 rounded-lg border border-current/12 p-3">
              <div>
                <div className="font-semibold">Public Passport Discovery</div>
                <div className="opacity-65">Allow verified recruiters to inspect URL</div>
              </div>
              <input
                type="checkbox"
                checked={student.passport_public}
                onChange={() =>
                  onUpdateStudent((prev) => ({
                    ...prev,
                    passport_public: !prev.passport_public,
                  }))
                }
              />
            </label>
            {(
              [
                ["show_reviews", "Show Employer Reviews"],
                ["show_endorsements", "Show College Endorsements"],
                ["show_assessments", "Show Skill Assessment Scores"],
                ["show_cgpa", "Show Academic CGPA"],
                ["show_email", "Show Direct Contact Email"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between gap-3 rounded-lg border border-current/10 px-3 py-2.5"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={student.privacy_settings[key]}
                  onChange={() => togglePrivacyKey(key)}
                />
              </label>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Verified Evidence Artifacts"
          subtitle="Control per-item sharing scope"
          className="lg:col-span-2"
        >
          <div className="space-y-3">
            {student.evidence.map((ev) => (
              <div
                key={ev.id}
                className="rounded-xl border border-current/12 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm">{ev.title}</span>
                      <StatusBadge status={ev.verified ? "verified" : "pending"} />
                    </div>
                    <p className="mt-1 text-xs opacity-70">{ev.summary}</p>
                    {ev.reviewer_org && (
                      <p className="mt-1.5 text-[11px] font-medium text-[#0d7480]">
                        Verified by {ev.reviewer_name} · {ev.reviewer_org}{" "}
                        {ev.rating ? `(${ev.rating}/5)` : ""}
                      </p>
                    )}
                  </div>
                  <select
                    aria-label={`Visibility for ${ev.title}`}
                    value={ev.visibility}
                    onChange={(e) =>
                      updateEvidenceVisibility(
                        ev.id,
                        e.target.value as WorkEvidence["visibility"]
                      )
                    }
                    className="ce-input-ctrl w-auto text-xs"
                  >
                    <option value="public">Public Link</option>
                    <option value="employers_and_colleges">
                      Verified Employers & Colleges
                    </option>
                    <option value="private">Private (Hidden)</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Signed Endorsements, Certificates & Team Contributions"
        subtitle="Verified credentials attached to your Work Proof Passport"
      >
        <div className="mb-4 grid gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-xl border border-current/12 p-3.5">
            <div className="opacity-65">Verified Endorsements</div>
            <div className="mt-1 text-lg font-semibold">
              {student.endorsements.length}
            </div>
          </div>
          <div className="rounded-xl border border-current/12 p-3.5">
            <div className="opacity-65">Certificates & Awards</div>
            <div className="mt-1 text-lg font-semibold">
              {student.evidence.filter((e) => e.evidence_type === "achievement" || e.evidence_type === "assessment").length}
            </div>
          </div>
          <div className="rounded-xl border border-current/12 p-3.5">
            <div className="opacity-65">Project Repos Verified</div>
            <div className="mt-1 text-lg font-semibold">
              {student.evidence.filter((e) => e.evidence_type === "project" && e.verified).length}
            </div>
          </div>
        </div>
        {student.endorsements.length === 0 ? (
          <EmptyState
            title="No endorsements yet"
            description="Complete a campus capstone or employer problem brief to receive verified endorsements."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {student.endorsements.map((end) => (
              <div key={end.id} className="rounded-xl border border-current/12 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">{end.endorser_name}</div>
                    <div className="text-xs opacity-65">
                      {end.endorser_role} · {end.endorser_org}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {end.rating}/5
                  </span>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed opacity-85">
                  &ldquo;{end.comment}&rdquo;
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {end.skill_tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-md bg-current/8 px-2 py-0.5 text-[11px]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

export function StudentPortfolioPanel({
  student,
  store,
  searchQuery,
  onUpdateStudent,
  onFlash,
}: StudentPanelProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [artifactUrl, setArtifactUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [skillsText, setSkillsText] = useState("Python & FastAPI, PostgreSQL & SQL");
  const [visibility, setVisibility] =
    useState<WorkEvidence["visibility"]>("public");
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    const res = await uploadStorageFile("project-documents", file);
    setUploading(false);
    if (res.data) {
      setArtifactUrl(res.data.signed_url || res.data.storage_path);
      onFlash(`Uploaded "${file.name}" (${res.data.storage_backend}).`);
    } else {
      setError(res.error || "File upload failed validation.");
    }
  };

  const items = student.evidence.filter(
    (e) =>
      !searchQuery ||
      e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.skills_demonstrated.some((sk) =>
        sk.toLowerCase().includes(searchQuery.toLowerCase())
      )
  );

  const addProjectArtifact = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || summary.trim().length < 10) {
      setError("Enter a clear project title and at least 10 characters of summary.");
      return;
    }
    setError(null);
    const skillsList = skillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await syncLiveMutation<{ evidence: WorkEvidence }>(
      "/api/passport",
      "POST",
      {
        title: title.trim(),
        evidence_type: "project",
        summary: summary.trim(),
        repo_url: repoUrl.trim() || undefined,
        artifact_url: artifactUrl.trim() || undefined,
        skills_demonstrated:
          skillsList.length > 0 ? skillsList : ["Full-Stack Engineering"],
        visibility,
      }
    );
    if (res.error) {
      setError(res.error);
      return;
    }
    const newItem: WorkEvidence = res.data?.evidence || {
      id: `ev-${Date.now()}`,
      student_id: student.id,
      title: title.trim(),
      evidence_type: "project",
      summary: summary.trim(),
      repo_url: repoUrl.trim() || undefined,
      artifact_url: artifactUrl.trim() || undefined,
      skills_demonstrated: skillsList,
      verified: false,
      visibility,
      created_at: new Date().toISOString(),
    };
    onUpdateStudent((prev) => ({
      ...prev,
      evidence: [newItem, ...prev.evidence],
    }));
    setTitle("");
    setSummary("");
    setRepoUrl("");
    setShowAdd(false);
    onFlash("Added project deliverable to portfolio and passport queue.");
  };

  const deleteArtifact = (id: string) => {
    onUpdateStudent((prev) => ({
      ...prev,
      evidence: prev.evidence.filter((e) => e.id !== id),
    }));
    onFlash("Removed portfolio item.");
  };

  return (
    <SectionCard
      title="Project Portfolio"
      subtitle={`Showing ${items.length} project artifacts and ${store.projects.length} campus deliverables`}
      action={
        <button
          type="button"
          onClick={() => setShowAdd((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Add Project Proof
        </button>
      }
    >
      {showAdd && (
        <form
          onSubmit={addProjectArtifact}
          className="mb-6 space-y-3 rounded-xl border border-[#0d7480]/30 bg-[#0d7480]/5 p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Project Title</label>
              <input
                className="ce-input-ctrl"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Campus Energy Audit API"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Repository URL</label>
              <input
                className="ce-input-ctrl"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/..."
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Technical Summary & Test Evidence
            </label>
            <textarea
              className="ce-input-ctrl min-h-20"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe architecture, metrics, and test suite..."
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">
                Demonstrated Skills (comma-separated)
              </label>
              <input
                className="ce-input-ctrl"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Passport Visibility</label>
              <select
                className="ce-input-ctrl"
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as WorkEvidence["visibility"])
                }
              >
                <option value="public">Public</option>
                <option value="employers_and_colleges">Employers & Colleges</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Attach Project Deliverable Document (PDF / Markdown / Image / ZIP, max 10 MB)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-current/20 px-3 py-1.5 text-xs font-medium hover:border-[#0d7480]">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Uploading..." : "Upload File"}
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.md,.txt,.png,.jpg,.jpeg,.zip"
                  onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
                />
              </label>
              {artifactUrl && (
                <span className="truncate text-xs text-emerald-700 dark:text-emerald-300">
                  Attached: {artifactUrl}
                </span>
              )}
            </div>
          </div>
          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
            >
              Save Project Deliverable
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-lg border border-current/20 px-4 py-2 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {items.length === 0 ? (
        <EmptyState
          title="No project deliverables match your search"
          description="Add a new project repository or clear the search box."
          actionLabel="Add Project Proof"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-current/12 p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold">{item.title}</h3>
                  <StatusBadge status={item.verified ? "verified" : "pending"} />
                </div>
                <p className="mt-2 text-xs leading-relaxed opacity-75">
                  {item.summary}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {item.skills_demonstrated.map((sk) => (
                    <span
                      key={sk}
                      className="rounded-md bg-[#0d7480]/10 px-2 py-0.5 text-[11px] font-medium text-[#0d7480] dark:text-[#6fd8e4]"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-current/10 pt-3 text-xs">
                <span className="inline-flex items-center gap-1 opacity-65">
                  <Lock className="h-3 w-3" /> {item.visibility.replace(/_/g, " ")}
                </span>
                <div className="flex items-center gap-3">
                  {item.repo_url && (
                    <a
                      href={item.repo_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#0d7480] hover:underline"
                    >
                      Repo <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {!item.verified && (
                    <button
                      type="button"
                      onClick={() => deleteArtifact(item.id)}
                      className="inline-flex items-center gap-1 text-rose-600 hover:underline"
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}
