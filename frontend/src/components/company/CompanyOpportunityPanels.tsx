"use client";

import { useState, type FormEvent } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Lightbulb,
  Plus,
  ShieldCheck,
  Upload,
  Users,
} from "lucide-react";
import { uploadStorageFile } from "@/lib/api";
import { syncLiveMutation } from "@/components/dashboard/useLiveWorkspaceSync";
import {
  ChartMount,
  EmptyState,
  SectionCard,
  StatCard,
  StatusBadge,
} from "@/components/dashboard/DashboardPrimitives";
import type { WorkspaceStore } from "@/lib/local-store";
import type { CompanyProfile, Opportunity } from "@/lib/types";

export interface CompanyPanelProps {
  company: CompanyProfile;
  store: WorkspaceStore;
  searchQuery: string;
  onUpdateCompany: (updater: (prev: CompanyProfile) => CompanyProfile) => void;
  onUpdateStore: (updater: (prev: WorkspaceStore) => WorkspaceStore) => void;
  onNavigateTab: (tabId: string) => void;
  onFlash: (msg: string) => void;
}

export function CompanyOverviewPanel({
  company,
  store,
  onNavigateTab,
}: CompanyPanelProps) {
  const companyOpps = store.opportunities.filter(
    (o) => o.company_id === company.id
  );
  const companyApps = store.applications.filter(
    (a) => a.company_name === company.company_name
  );
  const interviews = companyApps.filter(
    (a) => a.status === "interview_scheduled"
  );

  const funnelData = [
    { stage: "Submitted", count: companyApps.filter((a) => a.status === "submitted").length },
    { stage: "Shortlisted", count: companyApps.filter((a) => a.status === "shortlisted").length },
    { stage: "Interview", count: interviews.length },
    { stage: "Offered", count: companyApps.filter((a) => a.status === "offered").length },
  ];

  const skillSupplyData = store.skillsCatalog.slice(0, 5).map((sk) => ({
    skill: sk.name.split("&")[0].trim(),
    verifiedCount: store.students.filter((st) =>
      st.skills.some((s) => s.skill_name === sk.name && s.is_verified)
    ).length,
  }));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Open Roles & Briefs"
          value={companyOpps.filter((o) => o.status === "open").length}
          badge={company.verified_badge ? "Verified Org" : "Verification Pending"}
          helper={`${companyOpps.filter((o) => o.opportunity_type === "project").length} Problem Exchange briefs`}
          icon={<Briefcase className="h-4 w-4" />}
        />
        <StatCard
          label="Applicant Pipeline"
          value={companyApps.length}
          helper={`${companyApps.filter((a) => a.status === "shortlisted").length} shortlisted`}
          icon={<Users className="h-4 w-4" />}
          tone="indigo"
        />
        <StatCard
          label="Interviews Scheduled"
          value={interviews.length}
          helper="Synced to candidate trackers"
          icon={<CalendarClock className="h-4 w-4" />}
          tone="amber"
        />
        <StatCard
          label="Problem Submissions"
          value={
            store.projects.filter(
              (p) => p.company_name === company.company_name
            ).length
          }
          helper="Ready for verified review"
          icon={<Lightbulb className="h-4 w-4" />}
          tone="emerald"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="Hiring Funnel Snapshot (Demo Data)"
          subtitle="Conversion stages across company roles and problem briefs"
          action={
            <button
              type="button"
              onClick={() => onNavigateTab("applications")}
              className="text-xs font-medium text-[#0d7480] hover:underline"
            >
              Manage Applications &rarr;
            </button>
          }
        >
          <ChartMount height={230}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="stage" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0d7480" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartMount>
        </SectionCard>

        <SectionCard
          title="Verified Talent Pool by Skill"
          subtitle="Number of sample students carrying verified evidence per benchmark"
          action={
            <button
              type="button"
              onClick={() => onNavigateTab("talent")}
              className="text-xs font-medium text-[#0d7480] hover:underline"
            >
              Browse Talent &rarr;
            </button>
          }
        >
          <ChartMount height={230}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={skillSupplyData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="skill" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="verifiedCount" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartMount>
        </SectionCard>
      </div>
    </div>
  );
}

export function CompanyProfilePanel({
  company,
  store,
  onUpdateCompany,
  onUpdateStore,
  onFlash,
}: CompanyPanelProps) {
  const [form, setForm] = useState({
    company_name: company.company_name,
    industry: company.industry,
    city: company.city,
    country: company.country,
    website: company.website,
    size_band: company.size_band,
    description: company.description,
  });
  const [regNo, setRegNo] = useState("CIN-U34100KA2022PTC100001");
  const [docUrl, setDocUrl] = useState("/files/incorporation-certificate.pdf");

  const existingVerification = store.verifications.find(
    (v) => v.org_id === company.id
  );

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (form.company_name.trim().length < 2) return;
    const res = await syncLiveMutation<{ profile: CompanyProfile }>(
      "/api/profiles",
      "PATCH",
      form
    );
    if (res.error) {
      onFlash(res.error);
      return;
    }
    onUpdateCompany((prev) => ({
      ...prev,
      ...(res.data?.profile || form),
    }));
    onFlash("Saved organisation profile.");
  };

  const submitVerification = (e: FormEvent) => {
    e.preventDefault();
    const recordId = existingVerification?.id || `ver-${Date.now()}`;
    onUpdateStore((prev) => {
      const rest = prev.verifications.filter((v) => v.id !== recordId);
      return {
        ...prev,
        verifications: [
          {
            id: recordId,
            org_id: company.id,
            org_name: form.company_name,
            org_type: "company",
            registration_number: regNo.trim(),
            domain: form.website.replace(/^https?:\/\//, ""),
            document_url: docUrl.trim(),
            status: "pending",
            notes: "Submitted corporate registry check from Company Workspace.",
            submitted_at: new Date().toISOString(),
          },
          ...rest,
        ],
        auditLogs: [
          {
            id: `aud-${Date.now()}`,
            actor_email: "hiring@aravindmobility.in",
            actor_role: "company",
            action: "VERIFICATION_SUBMITTED",
            target_type: "company_profile",
            target_id: company.id,
            details: `Submitted verification packet (${regNo}) for admin review.`,
            ip_address: "10.0.8.24",
            created_at: new Date().toISOString(),
          },
          ...prev.auditLogs,
        ],
      };
    });
    onFlash("Verification packet queued for Platform Admin review.");
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Organisation Profile"
        subtitle="Displayed publicly across internships, jobs, and problem statements"
        action={<StatusBadge status={company.verification_status} />}
      >
        <form onSubmit={saveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Company Name</label>
              <input
                className="ce-input-ctrl"
                value={form.company_name}
                onChange={(e) =>
                  setForm({ ...form, company_name: e.target.value })
                }
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Industry</label>
              <input
                className="ce-input-ctrl"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
              />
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
              <label className="mb-1 block text-xs font-medium">Website</label>
              <input
                className="ce-input-ctrl"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Team Size</label>
              <input
                className="ce-input-ctrl"
                value={form.size_band}
                onChange={(e) => setForm({ ...form, size_band: e.target.value })}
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
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">About Company</label>
              <textarea
                className="ce-input-ctrl min-h-24"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </div>
          </div>
          <button
            type="submit"
            className="rounded-full bg-[#0d7480] px-5 py-2 text-xs font-semibold text-white"
          >
            Save Organisation Details
          </button>
        </form>
      </SectionCard>

      <SectionCard
        title="Organisation Verification"
        subtitle="Corporate CIN / GST registration and domain verification packet"
        action={
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            {existingVerification
              ? `Status: ${existingVerification.status}`
              : "Not yet submitted"}
          </span>
        }
      >
        <form onSubmit={submitVerification} className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium">
              CIN / GSTIN / Registration ID
            </label>
            <input
              className="ce-input-ctrl"
              value={regNo}
              onChange={(e) => setRegNo(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Supporting Document Reference or Upload
            </label>
            <div className="flex gap-2">
              <input
                className="ce-input-ctrl"
                value={docUrl}
                onChange={(e) => setDocUrl(e.target.value)}
                required
              />
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-current/20 px-3 py-2 text-xs font-medium hover:border-[#0d7480]">
                <Upload className="h-3.5 w-3.5" />
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const res = await uploadStorageFile("verification-documents", file);
                    if (res.data) {
                      setDocUrl(res.data.storage_path);
                      onFlash(`Uploaded verification file: ${file.name}`);
                    } else {
                      onFlash(res.error || "Sign in to upload corporate verification documents.");
                    }
                  }}
                />
              </label>
            </div>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-lg border border-[#0d7480] px-4 py-2 text-xs font-semibold text-[#0d7480] hover:bg-[#0d7480] hover:text-white"
            >
              Submit / Refresh Verification Packet
            </button>
          </div>
        </form>
      </SectionCard>
    </div>
  );
}

export function CompanyPostOpportunitiesPanel({
  company,
  store,
  searchQuery,
  mode,
  onUpdateStore,
  onNavigateTab,
  onFlash,
}: CompanyPanelProps & { mode: "roles" | "problems" }) {
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [oppType, setOppType] = useState<Opportunity["opportunity_type"]>(
    mode === "problems" ? "project" : "internship"
  );
  const [workMode, setWorkMode] = useState<Opportunity["work_mode"]>("Hybrid");
  const [location, setLocation] = useState("Bengaluru, India");
  const [stipend, setStipend] = useState(
    mode === "problems" ? "₹25,000 grant + verified review" : "₹30,000 / month"
  );
  const [duration, setDuration] = useState(
    mode === "problems" ? "4 weeks" : "6 months"
  );
  const [selectedSkills, setSelectedSkills] = useState<string[]>([
    "Python & FastAPI",
    "PostgreSQL & SQL",
  ]);
  const [description, setDescription] = useState("");
  const [problemStatement, setProblemStatement] = useState("");
  const [deadline, setDeadline] = useState("2027-02-15");

  const listings = store.opportunities.filter((o) => {
    const isProblem = o.opportunity_type === "project";
    if (mode === "problems" && !isProblem) return false;
    if (mode === "roles" && isProblem) return false;
    const matchQ =
      !searchQuery ||
      o.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.required_skills.some((s) =>
        s.toLowerCase().includes(searchQuery.toLowerCase())
      );
    return matchQ;
  });

  const toggleSkill = (name: string) => {
    setSelectedSkills((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };

  const publish = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 4 || description.trim().length < 15) return;
    const requiredSkills =
      selectedSkills.length > 0 ? selectedSkills : ["Python & FastAPI"];
    const payload = {
      title: title.trim(),
      opportunity_type: mode === "problems" ? ("project" as const) : oppType,
      location: location.trim(),
      work_mode: workMode,
      stipend_or_ctc: stipend.trim(),
      duration: duration.trim(),
      required_skills: requiredSkills,
      problem_statement:
        mode === "problems" ? problemStatement.trim() || description.trim() : undefined,
      description: description.trim(),
      deadline,
    };
    const res = await syncLiveMutation<{
      opportunity?: Opportunity;
      problem_statement?: Opportunity;
    }>(mode === "problems" ? "/api/problems" : "/api/opportunities", "POST", payload);
    if (res.error) {
      onFlash(res.error);
      return;
    }
    const created: Opportunity = res.data?.opportunity ||
      res.data?.problem_statement || {
        id: `opp-${Date.now()}`,
        company_id: company.id,
        company_name: company.company_name,
        company_verified: company.verified_badge,
        ...payload,
        status: "open",
        moderation_status: company.verified_badge ? "approved" : "pending",
        applicants_count: 0,
        created_at: new Date().toISOString(),
      };
    onUpdateStore((prev) => ({
      ...prev,
      opportunities: [created, ...prev.opportunities],
    }));
    setTitle("");
    setDescription("");
    setProblemStatement("");
    setShowCreate(false);
    onFlash(
      `Published ${mode === "problems" ? "problem statement" : created.opportunity_type}: "${created.title}".`
    );
  };

  const cycleStatus = (opp: Opportunity) => {
    const nextStatus =
      opp.status === "open"
        ? "paused"
        : opp.status === "paused"
          ? "closed"
          : "open";
    onUpdateStore((prev) => ({
      ...prev,
      opportunities: prev.opportunities.map((o) =>
        o.id === opp.id ? { ...o, status: nextStatus } : o
      ),
    }));
    onFlash(`Updated "${opp.title}" status to ${nextStatus}.`);
  };

  return (
    <SectionCard
      title={
        mode === "problems"
          ? "Real-World Problem Statements"
          : "Internships & Full-Time Job Listings"
      }
      subtitle={
        mode === "problems"
          ? "Publish practical industry briefs for student squads and issue verified Work Proof reviews"
          : "Create and manage internships or full-time openings matched by verified skill benchmarks"
      }
      action={
        <button
          type="button"
          onClick={() => setShowCreate((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          {mode === "problems" ? "Publish Problem Brief" : "Post Internship / Job"}
        </button>
      }
    >
      {showCreate && (
        <form
          onSubmit={publish}
          className="mb-6 space-y-4 rounded-xl border border-[#0d7480]/30 bg-[#0d7480]/5 p-5"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Title</label>
              <input
                className="ce-input-ctrl"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  mode === "problems"
                    ? "e.g. Sub-second Inventory Ledger Checker"
                    : "e.g. Backend Engineering Intern"
                }
                required
              />
            </div>
            {mode === "roles" && (
              <div>
                <label className="mb-1 block text-xs font-medium">Type</label>
                <select
                  className="ce-input-ctrl"
                  value={oppType}
                  onChange={(e) =>
                    setOppType(e.target.value as Opportunity["opportunity_type"])
                  }
                >
                  <option value="internship">Internship</option>
                  <option value="job">Full-Time Job</option>
                </select>
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium">Location</label>
              <input
                className="ce-input-ctrl"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Work Mode</label>
              <select
                className="ce-input-ctrl"
                value={workMode}
                onChange={(e) =>
                  setWorkMode(e.target.value as Opportunity["work_mode"])
                }
              >
                <option value="Hybrid">Hybrid</option>
                <option value="Remote">Remote</option>
                <option value="On-site">On-site</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                {mode === "problems" ? "Grant / Incentive" : "Stipend or CTC"}
              </label>
              <input
                className="ce-input-ctrl"
                value={stipend}
                onChange={(e) => setStipend(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Duration</label>
                <input
                  className="ce-input-ctrl"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Deadline</label>
                <input
                  type="date"
                  className="ce-input-ctrl"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-medium">Required Verified Skills</div>
            <div className="flex flex-wrap gap-2">
              {store.skillsCatalog.map((sk) => {
                const active = selectedSkills.includes(sk.name);
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => toggleSkill(sk.name)}
                    className={`rounded-full border px-3 py-1 text-xs transition ${
                      active
                        ? "border-[#0d7480] bg-[#0d7480] text-white"
                        : "border-current/20"
                    }`}
                  >
                    {sk.name}
                  </button>
                );
              })}
            </div>
          </div>

          {mode === "problems" && (
            <div>
              <label className="mb-1 block text-xs font-medium">
                Practical Problem Statement
              </label>
              <textarea
                className="ce-input-ctrl min-h-20"
                value={problemStatement}
                onChange={(e) => setProblemStatement(e.target.value)}
                placeholder="Define the exact input data, throughput constraint, and rubric criteria..."
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium">
              Role / Deliverable Description
            </label>
            <textarea
              className="ce-input-ctrl min-h-20"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain responsibilities and required artifacts..."
              required
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-full bg-[#0d7480] px-5 py-2 text-xs font-semibold text-white"
            >
              Publish Listing
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-current/20 px-4 py-2 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {listings.length === 0 ? (
        <EmptyState
          title="No listings match your filter"
          description="Create a new internship, job, or real-world problem brief above."
          actionLabel="Create Listing"
          onAction={() => setShowCreate(true)}
        />
      ) : (
        <div className="space-y-3">
          {listings.map((opp) => (
            <div
              key={opp.id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-current/12 p-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold sm:text-base">{opp.title}</h3>
                  <StatusBadge status={opp.opportunity_type} />
                  <StatusBadge status={opp.status} />
                  {(opp.is_sponsored || opp.is_featured) && (
                    <span className="rounded-full border border-amber-500/45 bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                      {opp.sponsorship_label || (opp.is_sponsored ? "Sponsored" : "Featured")}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs opacity-65">
                  {opp.company_name} · {opp.location} ({opp.work_mode}) ·{" "}
                  {opp.stipend_or_ctc} · {opp.applicants_count} applicant(s)
                </p>
                {opp.problem_statement && (
                  <p className="mt-2 text-xs opacity-80">
                    <strong>Problem:</strong> {opp.problem_statement}
                  </p>
                )}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {opp.required_skills.map((s) => (
                    <span
                      key={s}
                      className="rounded-md bg-[#0d7480]/10 px-2 py-0.5 text-[11px] font-medium text-[#0d7480]"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigateTab("billing")}
                    className="rounded-lg border border-[#0d7480]/35 bg-[#0d7480]/8 px-3 py-1.5 text-xs font-medium text-[#0d7480] hover:bg-[#0d7480]/15"
                  >
                    {opp.is_sponsored || opp.is_featured
                      ? "Manage Boost"
                      : mode === "problems"
                        ? "Sponsor Brief"
                        : "Feature Listing"}
                  </button>
                  <button
                    type="button"
                    onClick={() => cycleStatus(opp)}
                    className="rounded-lg border border-current/20 px-3 py-1.5 text-xs font-medium hover:border-[#0d7480]"
                  >
                    Toggle Status
                  </button>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] opacity-65">
                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                  Moderation: {opp.moderation_status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}
