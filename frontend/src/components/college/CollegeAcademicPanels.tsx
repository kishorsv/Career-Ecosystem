"use client";

import Link from "next/link";
import { syncLiveMutation } from "@/components/dashboard/useLiveWorkspaceSync";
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
  Award,
  BookOpen,
  ExternalLink,
  GraduationCap,
  Handshake,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  ChartMount,
  EmptyState,
  ModalDialog,
  SectionCard,
  StatCard,
  StatusBadge,
} from "@/components/dashboard/DashboardPrimitives";
import type { WorkspaceStore } from "@/lib/local-store";
import type {
  CollegeProfile,
  Department,
  FacultyMember,
  StudentProfile,
} from "@/lib/types";

export interface CollegePanelProps {
  college: CollegeProfile;
  store: WorkspaceStore;
  searchQuery: string;
  onUpdateCollege: (updater: (prev: CollegeProfile) => CollegeProfile) => void;
  onUpdateStore: (updater: (prev: WorkspaceStore) => WorkspaceStore) => void;
  onNavigateTab: (tabId: string) => void;
  onFlash: (msg: string) => void;
}

export function CollegeOverviewPanel({
  college,
  store,
  onNavigateTab,
}: CollegePanelProps) {
  const collegeDepts = store.departments.filter(
    (d) => d.college_id === college.id
  );
  const totalStudentsCount = collegeDepts.reduce(
    (acc, d) => acc + d.student_count,
    0
  );
  const totalPlacedCount = collegeDepts.reduce(
    (acc, d) => acc + d.placed_count,
    0
  );
  const placementPct =
    totalStudentsCount > 0
      ? Math.round((totalPlacedCount / totalStudentsCount) * 100)
      : college.placement_rate;

  const deptChart = collegeDepts.map((d) => ({
    dept: d.code,
    students: d.student_count,
    placed: d.placed_count,
  }));

  const readinessChart = store.students.map((st) => ({
    student: st.full_name.split(" ")[0],
    readiness: st.readiness_score,
  }));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Cohort Students (Sample)"
          value={totalStudentsCount}
          badge={college.verification_status}
          helper={`${collegeDepts.length} active departments`}
          icon={<GraduationCap className="h-4 w-4" />}
        />
        <StatCard
          label="Placement Rate (Demo)"
          value={`${placementPct}%`}
          helper={`${totalPlacedCount} verified offers`}
          icon={<Award className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard
          label="Faculty Coordinators"
          value={store.faculty.filter((f) => f.college_id === college.id).length}
          helper="Authorized capstone endorsers"
          icon={<Users className="h-4 w-4" />}
          tone="indigo"
        />
        <StatCard
          label="Company Partners"
          value={
            store.partnerships.filter((p) => p.college_id === college.id).length
          }
          helper="Campus-to-Company Bridge"
          icon={<Handshake className="h-4 w-4" />}
          tone="amber"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="Department Placement Breakdown (Sample Pilot)"
          subtitle="Total cohort headcount vs placed students across departments"
          action={
            <button
              type="button"
              onClick={() => onNavigateTab("departments")}
              className="text-xs font-medium text-[#0d7480] hover:underline"
            >
              Manage Departments &rarr;
            </button>
          }
        >
          <ChartMount height={235}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptChart}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="dept" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="students" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="placed" fill="#0d7480" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartMount>
        </SectionCard>

        <SectionCard
          title="Student Passport Readiness Index"
          subtitle="Sample tracked student cohorts by verified work proof score"
          action={
            <button
              type="button"
              onClick={() => onNavigateTab("students")}
              className="text-xs font-medium text-[#0d7480] hover:underline"
            >
              Open Student Roster &rarr;
            </button>
          }
        >
          <ChartMount height={235}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={readinessChart}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="student" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="readiness" fill="#0d7480" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartMount>
        </SectionCard>
      </div>
    </div>
  );
}

export function CollegeProfilePanel({
  college,
  store,
  onUpdateCollege,
  onUpdateStore,
  onFlash,
}: CollegePanelProps) {
  const [form, setForm] = useState({
    institution_name: college.institution_name,
    aishe_or_code: college.aishe_or_code,
    city: college.city,
    state: college.state,
    country: college.country,
    website: college.website,
    accreditation: college.accreditation,
  });

  const existingVer = store.verifications.find((v) => v.org_id === college.id);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (form.institution_name.trim().length < 3) return;
    const res = await syncLiveMutation<{ profile: CollegeProfile }>(
      "/api/profiles",
      "PATCH",
      form
    );
    if (res.error) {
      onFlash(res.error);
      return;
    }
    onUpdateCollege((prev) => ({
      ...prev,
      ...(res.data?.profile || form),
    }));
    onFlash("Updated institutional profile.");
  };

  const requestReverification = () => {
    const id = existingVer?.id || `ver-${Date.now()}`;
    onUpdateStore((prev) => ({
      ...prev,
      verifications: [
        {
          id,
          org_id: college.id,
          org_name: form.institution_name,
          org_type: "college",
          registration_number: form.aishe_or_code,
          domain: form.website.replace(/^https?:\/\//, ""),
          document_url: "/files/institutional-aishe-letter.pdf",
          status: "pending",
          notes: "Submitted institutional accreditation verification refresh.",
          submitted_at: new Date().toISOString(),
        },
        ...prev.verifications.filter((v) => v.id !== id),
      ],
    }));
    onFlash("Institutional verification packet queued for Admin review.");
  };

  return (
    <SectionCard
      title="Institution Profile & Verification"
      subtitle="Verified AISHE / institutional registry details displayed to partner employers"
      action={<StatusBadge status={college.verification_status} />}
    >
      <form onSubmit={saveProfile} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">
              Institution Name
            </label>
            <input
              className="ce-input-ctrl"
              value={form.institution_name}
              onChange={(e) =>
                setForm({ ...form, institution_name: e.target.value })
              }
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              AISHE / Institutional Code
            </label>
            <input
              className="ce-input-ctrl"
              value={form.aishe_or_code}
              onChange={(e) =>
                setForm({ ...form, aishe_or_code: e.target.value })
              }
              required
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
            <label className="mb-1 block text-xs font-medium">State</label>
            <input
              className="ce-input-ctrl"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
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
            <label className="mb-1 block text-xs font-medium">Accreditation</label>
            <input
              className="ce-input-ctrl"
              value={form.accreditation}
              onChange={(e) =>
                setForm({ ...form, accreditation: e.target.value })
              }
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="submit"
            className="rounded-full bg-[#0d7480] px-5 py-2 text-xs font-semibold text-white"
          >
            Save Institution Profile
          </button>
          <button
            type="button"
            onClick={requestReverification}
            className="rounded-full border border-current/20 px-4 py-2 text-xs font-medium"
          >
            Submit Verification Refresh
          </button>
        </div>
      </form>
    </SectionCard>
  );
}

export function CollegeStudentManagementPanel({
  college,
  store,
  searchQuery,
  onUpdateStore,
  onFlash,
}: CollegePanelProps) {
  const [deptFilter, setDeptFilter] = useState("all");
  const [endorseTarget, setEndorseTarget] = useState<StudentProfile | null>(
    null
  );
  const [comment, setComment] = useState("");
  const [skillTag, setSkillTag] = useState("System Architecture");

  const students = store.students.filter((st) => {
    const matchDept =
      deptFilter === "all" || st.department_name === deptFilter;
    const matchQ =
      !searchQuery ||
      st.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      st.department_name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchDept && matchQ;
  });

  const deptNames = Array.from(
    new Set(["all", ...store.students.map((s) => s.department_name)])
  );

  const issueEndorsement = async (e: FormEvent) => {
    e.preventDefault();
    if (!endorseTarget || comment.trim().length < 10) return;
    const res = await syncLiveMutation("/api/college", "POST", {
      action: "endorse_student",
      student_id: endorseTarget.id,
      skill_tags: [skillTag],
      comment: comment.trim(),
      rating: 5,
    });
    if (res.error) {
      onFlash(res.error);
      return;
    }
    const nowIso = new Date().toISOString();
    onUpdateStore((prev) => ({
      ...prev,
      students: prev.students.map((st) =>
        st.id === endorseTarget.id
          ? {
              ...st,
              endorsements: [
                {
                  id: `end-${Date.now()}`,
                  student_id: st.id,
                  endorser_name: "Dr. Meenakshi Sundaram",
                  endorser_role: "Placement & Capstone Chair",
                  endorser_org: college.institution_name,
                  endorser_type: "college",
                  skill_tags: [skillTag],
                  comment: comment.trim(),
                  rating: 5,
                  visibility: "public",
                  created_at: nowIso,
                },
                ...st.endorsements,
              ],
            }
          : st
      ),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actor_email: "placement@nittrichy-pilot.edu.in",
          actor_role: "college",
          action: "COLLEGE_ENDORSEMENT_ISSUED",
          target_type: "student_profile",
          target_id: endorseTarget.id,
          details: `Endorsed ${endorseTarget.full_name} for ${skillTag}.`,
          ip_address: "10.0.12.9",
          created_at: nowIso,
        },
        ...prev.auditLogs,
      ],
    }));
    onFlash(`Issued institutional endorsement for ${endorseTarget.full_name}.`);
    setEndorseTarget(null);
    setComment("");
  };

  return (
    <SectionCard
      title="Student Cohort Management & Endorsements"
      subtitle="Verify campus eligibility and attach institutional endorsements to student Work Proof Passports"
      action={
        <select
          aria-label="Filter students by department"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="ce-input-ctrl w-auto text-xs"
        >
          {deptNames.map((d) => (
            <option key={d} value={d}>
              {d === "all" ? "All Departments" : d}
            </option>
          ))}
        </select>
      }
    >
      {students.length === 0 ? (
        <EmptyState
          title="No students match current filter"
          description="Clear search filters or change department selection."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-current/12 text-xs uppercase opacity-60">
                <th className="py-2.5 pr-4">Student</th>
                <th className="py-2.5 pr-4">Department & Batch</th>
                <th className="py-2.5 pr-4">Readiness</th>
                <th className="py-2.5 pr-4">Endorsements</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-current/8">
              {students.map((st) => (
                <tr key={st.id}>
                  <td className="py-3 pr-4">
                    <div className="font-semibold">{st.full_name}</div>
                    <div className="text-[11px] opacity-65">{st.email}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <div>{st.department_name}</div>
                    <div className="text-[11px] opacity-65">
                      {st.programme} · {st.graduation_year}
                    </div>
                  </td>
                  <td className="py-3 pr-4 font-mono font-semibold text-[#0d7480]">
                    {st.readiness_score}%
                  </td>
                  <td className="py-3 pr-4">
                    {st.endorsements.length} endorsed
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex gap-2">
                      <Link
                        href={`/passport?slug=${st.passport_slug}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2.5 py-1 text-xs"
                      >
                        Passport <ExternalLink className="h-3 w-3" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setEndorseTarget(st)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#0d7480] px-3 py-1 text-xs font-semibold text-white"
                      >
                        <ShieldCheck className="h-3 w-3" /> Endorse
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ModalDialog
        open={Boolean(endorseTarget)}
        title={`College Endorsement: ${endorseTarget?.full_name || ""}`}
        subtitle={college.institution_name}
        onClose={() => setEndorseTarget(null)}
      >
        <form onSubmit={issueEndorsement} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Primary Skill</label>
            <select
              className="ce-input-ctrl"
              value={skillTag}
              onChange={(e) => setSkillTag(e.target.value)}
            >
              {store.skillsCatalog.map((sk) => (
                <option key={sk.id} value={sk.name}>
                  {sk.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Faculty / Placement Endorsement Note (min 10 chars)
            </label>
            <textarea
              className="ce-input-ctrl min-h-24"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Summarize verified capstone quality, leadership, or lab benchmark..."
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEndorseTarget(null)}
              className="rounded-lg border border-current/20 px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#0d7480] px-5 py-2 text-xs font-semibold text-white"
            >
              Publish Endorsement
            </button>
          </div>
        </form>
      </ModalDialog>
    </SectionCard>
  );
}

export function CollegeFacultyAndDepartmentsPanel({
  college,
  store,
  searchQuery,
  mode,
  onUpdateStore,
  onFlash,
}: CollegePanelProps & { mode: "faculty" | "departments" }) {
  const [showAdd, setShowAdd] = useState(false);

  // Faculty fields
  const [facName, setFacName] = useState("");
  const [facEmail, setFacEmail] = useState("");
  const [facDept, setFacDept] = useState("Computer Science & Engineering");
  const [facDesig, setFacDesig] = useState("Assistant Professor");

  // Dept fields
  const [deptName, setDeptName] = useState("");
  const [deptCode, setDeptCode] = useState("");
  const [deptHead, setDeptHead] = useState("");
  const [deptLevel, setDeptLevel] =
    useState<Department["programme_level"]>("Undergraduate");
  const [studentCount, setStudentCount] = useState("180");

  if (mode === "faculty") {
    const list = store.faculty.filter(
      (f) =>
        f.college_id === college.id &&
        (!searchQuery ||
          f.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          f.department.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const addFaculty = (e: FormEvent) => {
      e.preventDefault();
      if (!facName.trim() || !facEmail.includes("@")) return;
      const item: FacultyMember = {
        id: `fac-${Date.now()}`,
        college_id: college.id,
        full_name: facName.trim(),
        email: facEmail.trim(),
        department: facDept,
        designation: facDesig,
        endorsements_issued: 0,
        active: true,
      };
      onUpdateStore((prev) => ({
        ...prev,
        faculty: [item, ...prev.faculty],
      }));
      setFacName("");
      setFacEmail("");
      setShowAdd(false);
      onFlash(`Added faculty coordinator "${item.full_name}".`);
    };

    const toggleFaculty = (id: string) => {
      onUpdateStore((prev) => ({
        ...prev,
        faculty: prev.faculty.map((f) =>
          f.id === id ? { ...f, active: !f.active } : f
        ),
      }));
    };

    return (
      <SectionCard
        title="Faculty & Placement Coordinators"
        subtitle="Manage department faculty authorized to verify student capstones and issue endorsements"
        action={
          <button
            type="button"
            onClick={() => setShowAdd((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add Faculty Member
          </button>
        }
      >
        {showAdd && (
          <form
            onSubmit={addFaculty}
            className="mb-5 grid gap-3 rounded-xl border border-[#0d7480]/30 bg-[#0d7480]/5 p-4 sm:grid-cols-5"
          >
            <input
              className="ce-input-ctrl"
              placeholder="Faculty name"
              value={facName}
              onChange={(e) => setFacName(e.target.value)}
              required
            />
            <input
              type="email"
              className="ce-input-ctrl"
              placeholder="Institutional email"
              value={facEmail}
              onChange={(e) => setFacEmail(e.target.value)}
              required
            />
            <input
              className="ce-input-ctrl"
              placeholder="Department"
              value={facDept}
              onChange={(e) => setFacDept(e.target.value)}
            />
            <input
              className="ce-input-ctrl"
              placeholder="Designation"
              value={facDesig}
              onChange={(e) => setFacDesig(e.target.value)}
            />
            <button
              type="submit"
              className="rounded-lg bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
            >
              Add Faculty
            </button>
          </form>
        )}

        <div className="space-y-3">
          {list.map((f) => (
            <div
              key={f.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-current/12 p-4"
            >
              <div>
                <div className="text-sm font-semibold">{f.full_name}</div>
                <div className="text-xs opacity-65">
                  {f.designation} · {f.department} · {f.email}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-[#0d7480]">
                  {f.endorsements_issued} endorsements
                </span>
                <StatusBadge status={f.active ? "active" : "paused"} />
                <button
                  type="button"
                  onClick={() => toggleFaculty(f.id)}
                  className="rounded-lg border border-current/20 px-2.5 py-1 text-xs"
                >
                  {f.active ? "Disable" : "Enable"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    );
  }

  const depts = store.departments.filter(
    (d) =>
      d.college_id === college.id &&
      (!searchQuery ||
        d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.code.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const addDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (deptName.trim().length < 2 || deptCode.trim().length < 2) return;
    const count = Math.max(10, Number(studentCount) || 120);
    const res = await syncLiveMutation<{ department: Department }>(
      "/api/college",
      "POST",
      {
        action: "add_department",
        name: deptName.trim(),
        code: deptCode.trim().toUpperCase(),
        head_name: deptHead.trim() || "Faculty Coordinator",
        student_count: count,
      }
    );
    if (res.error) {
      onFlash(res.error);
      return;
    }
    const created: Department = res.data?.department || {
      id: `dep-${Date.now()}`,
      college_id: college.id,
      name: deptName.trim(),
      code: deptCode.trim().toUpperCase(),
      head_name: deptHead.trim() || "Faculty Coordinator",
      programme_level: deptLevel,
      student_count: count,
      placed_count: 0,
    };
    onUpdateStore((prev) => ({
      ...prev,
      departments: [...prev.departments, created],
    }));
    setDeptName("");
    setDeptCode("");
    setDeptHead("");
    setShowAdd(false);
    onFlash(`Added department "${created.name}".`);
  };

  return (
    <SectionCard
      title="Department & Programme Management"
      subtitle="Track academic departments, programme levels, student cohorts, and placement counts"
      action={
        <button
          type="button"
          onClick={() => setShowAdd((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Add Department
        </button>
      }
    >
      {showAdd && (
        <form
          onSubmit={addDepartment}
          className="mb-5 grid gap-3 rounded-xl border border-[#0d7480]/30 bg-[#0d7480]/5 p-4 sm:grid-cols-6"
        >
          <input
            className="ce-input-ctrl"
            placeholder="Department name"
            value={deptName}
            onChange={(e) => setDeptName(e.target.value)}
            required
          />
          <input
            className="ce-input-ctrl"
            placeholder="Code (e.g. AI-DS)"
            value={deptCode}
            onChange={(e) => setDeptCode(e.target.value)}
            required
          />
          <input
            className="ce-input-ctrl"
            placeholder="Department head"
            value={deptHead}
            onChange={(e) => setDeptHead(e.target.value)}
          />
          <select
            className="ce-input-ctrl"
            value={deptLevel}
            onChange={(e) =>
              setDeptLevel(e.target.value as Department["programme_level"])
            }
          >
            <option value="Undergraduate">Undergraduate</option>
            <option value="Postgraduate">Postgraduate</option>
            <option value="Diploma">Diploma</option>
            <option value="Integrated">Integrated</option>
          </select>
          <input
            type="number"
            min={10}
            className="ce-input-ctrl"
            placeholder="Intake size"
            aria-label="Cohort size"
            value={studentCount}
            onChange={(e) => setStudentCount(e.target.value)}
          />
          <button
            type="submit"
            className="rounded-lg bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
          >
            Create Dept
          </button>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {depts.map((d) => {
          const rate =
            d.student_count > 0
              ? Math.round((d.placed_count / d.student_count) * 100)
              : 0;
          return (
            <div key={d.id} className="rounded-xl border border-current/12 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[#0d7480]" />
                    <h3 className="text-sm font-semibold">{d.name}</h3>
                  </div>
                  <p className="mt-1 text-xs opacity-65">
                    {d.code} · {d.programme_level} · Head: {d.head_name}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#0d7480]">
                  {rate}% placed
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs opacity-75">
                <span>Cohort size: {d.student_count}</span>
                <span>Placed: {d.placed_count}</span>
              </div>
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}
