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
  CheckCircle2,
  Download,
  ExternalLink,
  FolderGit2,
  Handshake,
  Plus,
} from "lucide-react";
import {
  ChartMount,
  EmptyState,
  SectionCard,
  StatusBadge,
  downloadBlobFile,
} from "@/components/dashboard/DashboardPrimitives";
import type { CollegePanelProps } from "@/components/college/CollegeAcademicPanels";
import type { CollegePartnership } from "@/lib/types";

export function CollegeSkillTrackingPanel({ store }: CollegePanelProps) {
  const skillAverages = store.skillsCatalog.map((sk) => {
    const entries = store.students.flatMap((st) =>
      st.skills.filter((s) => s.skill_name === sk.name)
    );
    const avg =
      entries.length > 0
        ? Math.round(
            entries.reduce((a, b) => a + b.verified_score, 0) / entries.length
          )
        : 0;
    const verifiedCount = entries.filter((e) => e.is_verified).length;
    return {
      name: sk.name,
      shortName: sk.name.split("&")[0].trim(),
      category: sk.category,
      avgScore: avg,
      verifiedCount,
    };
  });

  return (
    <div className="space-y-6">
      <SectionCard
        title="Cohort Skill Verification Matrix"
        subtitle="Track benchmark scores and verified proof density across core engineering tracks"
      >
        <ChartMount height={250}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={skillAverages}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
              <XAxis dataKey="shortName" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="avgScore" fill="#0d7480" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartMount>
      </SectionCard>

      <SectionCard
        title="Skill Readiness Table"
        subtitle="Average demonstrated score vs count of verified student passports per skill"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[580px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-current/12 text-xs uppercase opacity-60">
                <th className="py-2 pr-4">Skill Track</th>
                <th className="py-2 pr-4">Domain</th>
                <th className="py-2 pr-4">Verified Students</th>
                <th className="py-2">Average Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-current/8">
              {skillAverages.map((row) => (
                <tr key={row.name}>
                  <td className="py-3 pr-4 font-semibold">{row.name}</td>
                  <td className="py-3 pr-4 opacity-70">{row.category}</td>
                  <td className="py-3 pr-4">{row.verifiedCount}</td>
                  <td className="py-3 font-mono font-semibold text-[#0d7480]">
                    {row.avgScore}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

export function CollegeProjectManagementPanel({
  store,
  onUpdateStore,
  onFlash,
}: CollegePanelProps) {
  const verifyCampusProject = (id: string) => {
    onUpdateStore((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === id
          ? {
              ...p,
              status: "verified",
              review_feedback:
                p.review_feedback ||
                "Verified by Campus Placement & Capstone Cell.",
              review_score: p.review_score || 4.7,
            }
          : p
      ),
    }));
    onFlash("Marked capstone/partner project verified.");
  };

  return (
    <SectionCard
      title="Campus & Partner Project Coordination"
      subtitle="Oversee industry Problem Exchange squads and campus capstones"
    >
      <div className="grid gap-4 md:grid-cols-2">
        {store.projects.map((p) => (
          <div key={p.id} className="rounded-xl border border-current/12 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <FolderGit2 className="mt-0.5 h-4 w-4 text-[#0d7480]" />
                <div>
                  <h3 className="text-sm font-semibold">{p.title}</h3>
                  <p className="text-xs opacity-65">
                    Lead: {p.owner_name}{" "}
                    {p.company_name ? `· Partner: ${p.company_name}` : ""}
                  </p>
                </div>
              </div>
              <StatusBadge status={p.status} />
            </div>
            <p className="mt-2 text-xs opacity-80">{p.description}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-current/10 pt-3">
              {p.repo_url ? (
                <a
                  href={p.repo_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0d7480] hover:underline"
                >
                  Repository <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span />
              )}
              {p.status !== "verified" ? (
                <button
                  type="button"
                  onClick={() => verifyCampusProject(p.id)}
                  className="rounded-full bg-[#0d7480] px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  Faculty Sign-Off
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Signed & Verified
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

export function CollegePartnershipsPanel({
  college,
  store,
  searchQuery,
  onUpdateStore,
  onFlash,
}: CollegePanelProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("");
  const [coordinator, setCoordinator] = useState("Dr. Meenakshi Sundaram");

  const list = store.partnerships.filter(
    (p) =>
      p.college_id === college.id &&
      (!searchQuery ||
        p.company_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.industry.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const addPartnership = (e: FormEvent) => {
    e.preventDefault();
    if (companyName.trim().length < 2) return;
    const item: CollegePartnership = {
      id: `part-${Date.now()}`,
      college_id: college.id,
      company_name: companyName.trim(),
      industry: industry.trim() || "Software Engineering",
      mou_status: "pending",
      open_roles_count: 1,
      students_hired: 0,
      coordinator: coordinator.trim(),
      updated_at: new Date().toISOString().slice(0, 10),
    };
    onUpdateStore((prev) => ({
      ...prev,
      partnerships: [item, ...prev.partnerships],
    }));
    setCompanyName("");
    setIndustry("");
    setShowAdd(false);
    onFlash(`Initiated Campus-to-Company Bridge record for "${item.company_name}".`);
  };

  const toggleMou = (id: string) => {
    onUpdateStore((prev) => ({
      ...prev,
      partnerships: prev.partnerships.map((p) =>
        p.id === id
          ? {
              ...p,
              mou_status:
                p.mou_status === "pending"
                  ? "in_discussion"
                  : p.mou_status === "in_discussion"
                    ? "active"
                    : "pending",
            }
          : p
      ),
    }));
    onFlash("Updated partnership MoU stage.");
  };

  return (
    <SectionCard
      title="Company Partnerships (Campus-to-Company Bridge)"
      subtitle="Connect verified employers to campus cohorts for problem briefs and structured hiring"
      action={
        <button
          type="button"
          onClick={() => setShowAdd((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Propose Partner MoU
        </button>
      }
    >
      {showAdd && (
        <form
          onSubmit={addPartnership}
          className="mb-5 grid gap-3 rounded-xl border border-[#0d7480]/30 bg-[#0d7480]/5 p-4 sm:grid-cols-4"
        >
          <input
            className="ce-input-ctrl"
            placeholder="Partner company name"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            required
          />
          <input
            className="ce-input-ctrl"
            placeholder="Industry"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
          />
          <input
            className="ce-input-ctrl"
            placeholder="Faculty lead"
            value={coordinator}
            onChange={(e) => setCoordinator(e.target.value)}
          />
          <button
            type="submit"
            className="rounded-lg bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
          >
            Create Partnership
          </button>
        </form>
      )}

      <div className="space-y-3">
        {list.map((p) => (
          <div
            key={p.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-current/12 p-4"
          >
            <div className="flex items-start gap-3">
              <Handshake className="mt-0.5 h-5 w-5 text-[#0d7480]" />
              <div>
                <h3 className="text-sm font-semibold">{p.company_name}</h3>
                <p className="text-xs opacity-65">
                  {p.industry} · Coordinator: {p.coordinator} · {p.open_roles_count}{" "}
                  active roles · {p.students_hired} hired
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <StatusBadge status={p.mou_status} />
              <button
                type="button"
                onClick={() => toggleMou(p.id)}
                className="rounded-lg border border-current/20 px-3 py-1.5 text-xs font-medium"
              >
                Advance MoU
              </button>
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

export function CollegePlacementsAndReportsPanel({
  college,
  store,
  section,
  onFlash,
}: CollegePanelProps & { section: "placements" | "reports" }) {
  const [typeFilter, setTypeFilter] = useState("all");

  const apps = store.applications.filter(
    (a) => typeFilter === "all" || a.opportunity_type === typeFilter
  );

  const exportCsv = () => {
    const headers = [
      "Department",
      "Code",
      "Programme",
      "Students",
      "Placed",
      "Rate(%)",
    ];
    const rows = store.departments
      .filter((d) => d.college_id === college.id)
      .map((d) => {
        const rate =
          d.student_count > 0
            ? Math.round((d.placed_count / d.student_count) * 100)
            : 0;
        return [
          `"${d.name}"`,
          d.code,
          d.programme_level,
          d.student_count,
          d.placed_count,
          rate,
        ].join(",");
      });
    downloadBlobFile(
      `${college.aishe_or_code}-placement-report.csv`,
      [headers.join(","), ...rows].join("\n"),
      "text/csv"
    );
    onFlash("Downloaded CSV institutional placement report.");
  };

  const exportJson = () => {
    downloadBlobFile(
      `${college.aishe_or_code}-cohort-analytics.json`,
      JSON.stringify(
        {
          institution: college,
          departments: store.departments,
          partnerships: store.partnerships,
          applications: store.applications,
        },
        null,
        2
      ),
      "application/json"
    );
    onFlash("Downloaded structured JSON cohort analytics snapshot.");
  };

  if (section === "placements") {
    return (
      <SectionCard
        title="Internship & Placement Tracking"
        subtitle="Monitor live student progress from application to interview and placement offer"
        action={
          <select
            aria-label="Filter placement records"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="ce-input-ctrl w-auto text-xs"
          >
            <option value="all">All Tracks</option>
            <option value="internship">Internships</option>
            <option value="job">Full-Time Jobs</option>
            <option value="project">Problem Exchange</option>
          </select>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-current/12 text-xs uppercase opacity-60">
                <th className="py-2 pr-4">Student</th>
                <th className="py-2 pr-4">Role / Brief</th>
                <th className="py-2 pr-4">Partner Employer</th>
                <th className="py-2 pr-4">Skill Match</th>
                <th className="py-2">Current Stage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-current/8">
              {apps.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 pr-4 font-semibold">{a.student_name}</td>
                  <td className="py-3 pr-4">{a.opportunity_title}</td>
                  <td className="py-3 pr-4">{a.company_name}</td>
                  <td className="py-3 pr-4 font-mono font-semibold text-[#0d7480]">
                    {a.skill_match_pct}%
                  </td>
                  <td className="py-3">
                    <StatusBadge status={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    );
  }

  return (
    <div className="space-y-6">
      <SectionCard
        title="Placement Reports & Compliance Exports"
        subtitle="Generate downloadable CSV/JSON reports for NAAC, NIRF, and employer partner reviews (Sample Data)"
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV Report
            </button>
            <button
              type="button"
              onClick={exportJson}
              className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-4 py-2 text-xs font-medium"
            >
              <Download className="h-3.5 w-3.5" /> Export JSON Snapshot
            </button>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-current/12 text-xs uppercase opacity-60">
                <th className="py-2 pr-4">Department</th>
                <th className="py-2 pr-4">Level</th>
                <th className="py-2 pr-4">Total Cohort</th>
                <th className="py-2 pr-4">Placed</th>
                <th className="py-2">Placement Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-current/8">
              {store.departments
                .filter((d) => d.college_id === college.id)
                .map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 pr-4 font-semibold">{d.name}</td>
                    <td className="py-3 pr-4 opacity-70">{d.programme_level}</td>
                    <td className="py-3 pr-4">{d.student_count}</td>
                    <td className="py-3 pr-4">{d.placed_count}</td>
                    <td className="py-3 font-mono font-semibold text-[#0d7480]">
                      {Math.round((d.placed_count / d.student_count) * 100)}%
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

export function CollegeNotificationsAndSettingsPanel({
  college,
  store,
  section,
  onUpdateStore,
  onFlash,
  onResetStore,
  onTriggerLoadingTest,
  onTriggerErrorTest,
}: CollegePanelProps & {
  section: "notifications" | "settings";
  onResetStore: () => void;
  onTriggerLoadingTest: () => void;
  onTriggerErrorTest: () => void;
}) {
  const [requireFacultyApproval, setRequireFacultyApproval] = useState(true);

  if (section === "notifications") {
    const mine = store.notifications.filter(
      (n) => n.user_id === college.user_id
    );
    return (
      <SectionCard
        title="Institution Notifications"
        subtitle="Placement offers, partner invitations, and capstone verification alerts"
        action={
          <button
            type="button"
            onClick={() => {
              onUpdateStore((prev) => ({
                ...prev,
                notifications: prev.notifications.map((n) =>
                  n.user_id === college.user_id ? { ...n, is_read: true } : n
                ),
              }));
              onFlash("Marked college notifications read.");
            }}
            className="rounded-lg border border-current/20 px-3 py-1.5 text-xs font-medium"
          >
            Mark all read
          </button>
        }
      >
        {mine.length === 0 ? (
          <EmptyState
            title="No notifications for institution"
            description="Notifications appear when students receive offers or employers initiate partnerships."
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

  return (
    <div className="space-y-6">
      <SectionCard
        title="Placement Cell Governance Settings"
        subtitle="Control capstone endorsement rules and employer MoU defaults"
      >
        <div className="space-y-4 text-xs sm:text-sm">
          <label className="flex items-center justify-between gap-4 rounded-xl border border-current/12 p-4">
            <div>
              <div className="font-semibold">
                Require faculty approval before campus endorsement badge
              </div>
              <div className="text-xs opacity-65">
                Ensures institutional endorsements on Work Proof Passports come from verified faculty accounts
              </div>
            </div>
            <input
              type="checkbox"
              checked={requireFacultyApproval}
              onChange={(e) => {
                setRequireFacultyApproval(e.target.checked);
                onFlash("Updated placement endorsement rule.");
              }}
            />
          </label>
        </div>
      </SectionCard>

      <SectionCard
        title="Demo Diagnostics & Data Reset"
        subtitle="Inspect loading/error recovery states or restore default institutional records"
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
