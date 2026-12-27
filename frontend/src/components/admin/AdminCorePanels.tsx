"use client";

import { useState } from "react";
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
  AlertTriangle,
  Building2,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  ChartMount,
  EmptyState,
  SectionCard,
  StatCard,
  StatusBadge,
} from "@/components/dashboard/DashboardPrimitives";
import { syncLiveMutation } from "@/components/dashboard/useLiveWorkspaceSync";
import type { WorkspaceStore } from "@/lib/local-store";
import type { OrganisationVerification, UserRole } from "@/lib/types";

export interface AdminPanelProps {
  store: WorkspaceStore;
  searchQuery: string;
  onUpdateStore: (updater: (prev: WorkspaceStore) => WorkspaceStore) => void;
  onNavigateTab: (tabId: string) => void;
  onFlash: (msg: string) => void;
}

export function AdminOverviewPanel({
  store,
  onNavigateTab,
}: AdminPanelProps) {
  const pendingVerifications = store.verifications.filter(
    (v) => v.status === "pending" || v.status === "under_review"
  ).length;
  const openReports = store.moderationReports.filter(
    (r) => r.status === "open"
  ).length;
  const activeOrgs =
    store.companies.filter((c) => c.verified_badge).length +
    store.colleges.filter((c) => c.verification_status === "verified").length;

  const roleDist = [
    { name: "Students", value: store.users.filter((u) => u.role === "student").length },
    { name: "Companies", value: store.users.filter((u) => u.role === "company").length },
    { name: "Colleges", value: store.users.filter((u) => u.role === "college").length },
    { name: "Admins", value: store.users.filter((u) => u.role === "admin").length },
  ];
  const pieColors = ["#0d7480", "#0284c7", "#059669", "#475569"];

  const queueChart = [
    {
      queue: "Verified Orgs",
      count: store.verifications.filter((v) => v.status === "verified").length,
    },
    {
      queue: "Pending Review",
      count: pendingVerifications,
    },
    {
      queue: "Approved Opps",
      count: store.opportunities.filter((o) => o.moderation_status === "approved").length,
    },
    {
      queue: "Moderation Alerts",
      count: openReports,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Sample Pilot Accounts"
          value={store.users.length}
          badge="18+ Verified Flagged"
          helper={`${store.users.filter((u) => u.is_active).length} active accounts`}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Verified Organisations"
          value={activeOrgs}
          helper={`${pendingVerifications} pending verification review`}
          icon={<ShieldCheck className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard
          label="Open Moderation Reports"
          value={openReports}
          helper={`${store.opportunities.length} opportunities monitored`}
          icon={<AlertTriangle className="h-4 w-4" />}
          tone="amber"
        />
        <StatCard
          label="Audit Trail Events"
          value={store.auditLogs.length}
          helper="All verification & RBAC actions logged"
          icon={<ShieldAlert className="h-4 w-4" />}
          tone="indigo"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="Governance & Verification Throughput (Demo)"
          subtitle="Live sample counts across verification and moderation queues"
          action={
            <button
              type="button"
              onClick={() => onNavigateTab("verifications")}
              className="text-xs font-medium text-[#0d7480] hover:underline"
            >
              Open Verification Queue &rarr;
            </button>
          }
        >
          <ChartMount height={235}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={queueChart}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="queue" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0d7480" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartMount>
        </SectionCard>

        <SectionCard
          title="Registered Role Mix (Demo Sample)"
          subtitle="Distribution across Student, Company, College, and Admin workspaces"
        >
          <ChartMount height={235}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={roleDist}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={82}
                  label
                >
                  {roleDist.map((_, idx) => (
                    <Cell key={idx} fill={pieColors[idx % pieColors.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </ChartMount>
        </SectionCard>
      </div>
    </div>
  );
}

export function AdminUsersPanel({
  store,
  searchQuery,
  onUpdateStore,
  onFlash,
}: AdminPanelProps) {
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const filtered = store.users.filter((u) => {
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    const matchQ =
      !searchQuery ||
      u.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase());
    return matchRole && matchQ;
  });

  const toggleActive = async (id: string) => {
    const target = store.users.find((u) => u.id === id);
    if (!target || target.role === "admin") {
      onFlash("Primary admin account cannot be suspended.");
      return;
    }
    const res = await syncLiveMutation<{ ok: boolean; is_active: boolean }>(
      "/api/admin",
      "PATCH",
      { action: "toggle_user_active", user_id: id }
    );
    if (res.error) {
      onFlash(res.error);
      return;
    }
    const nextState = res.data?.is_active ?? !target.is_active;
    onUpdateStore((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === id ? { ...u, is_active: nextState } : u
      ),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actor_email: "ops@careerecosystem.in",
          actor_role: "admin",
          action: nextState ? "USER_ACTIVATED" : "USER_SUSPENDED",
          target_type: "user",
          target_id: id,
          details: `${nextState ? "Activated" : "Suspended"} account ${target.email}.`,
          ip_address: "10.0.4.12",
          created_at: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ],
    }));
    onFlash(`${nextState ? "Activated" : "Suspended"} ${target.full_name}.`);
  };

  const updateUserRole = (id: string, role: UserRole) => {
    onUpdateStore((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === id ? { ...u, role } : u)),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actor_email: "ops@careerecosystem.in",
          actor_role: "admin",
          action: "USER_ROLE_UPDATED",
          target_type: "user",
          target_id: id,
          details: `Assigned role "${role}" to user ${id}.`,
          ip_address: "10.0.4.12",
          created_at: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ],
    }));
    onFlash(`Updated user role to ${role}.`);
  };

  return (
    <SectionCard
      title="User Management & 18+ Compliance"
      subtitle="Inspect role assignments, adult verification confirmation, and account activation"
      action={
        <select
          aria-label="Filter users by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="ce-input-ctrl w-auto text-xs"
        >
          <option value="all">All Roles</option>
          <option value="student">Students</option>
          <option value="company">Companies</option>
          <option value="college">Colleges</option>
          <option value="admin">Admins</option>
        </select>
      }
    >
      {filtered.length === 0 ? (
        <EmptyState
          title="No users match filter"
          description="Clear search filters or select All Roles."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-current/12 text-xs uppercase opacity-60">
                <th className="py-2 pr-4">User</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">18+ & Consent</th>
                <th className="py-2 pr-4">Verification</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-current/8">
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-4">
                    <div className="font-semibold">{u.full_name}</div>
                    <div className="text-[11px] opacity-65">{u.email}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <select
                      aria-label={`Role for ${u.email}`}
                      value={u.role}
                      disabled={u.role === "admin"}
                      onChange={(e) =>
                        updateUserRole(u.id, e.target.value as UserRole)
                      }
                      className="ce-input-ctrl w-auto text-xs capitalize"
                    >
                      <option value="student">student</option>
                      <option value="company">company</option>
                      <option value="college">college</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="py-3 pr-4 text-xs">
                    {u.is_adult_verified && u.consent_accepted
                      ? "18+ Confirmed"
                      : "Pending"}
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={u.verification_status} />
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={u.is_active ? "active" : "paused"} />
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleActive(u.id)}
                      className="rounded-lg border border-current/20 px-3 py-1 text-xs font-medium"
                    >
                      {u.is_active ? "Suspend" : "Activate"}
                    </button>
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

export function AdminVerificationsPanel({
  store,
  searchQuery,
  onUpdateStore,
  onFlash,
}: AdminPanelProps) {
  const [typeFilter, setTypeFilter] = useState("all");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const queue = store.verifications.filter((v) => {
    const matchType = typeFilter === "all" || v.org_type === typeFilter;
    const matchQ =
      !searchQuery ||
      v.org_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.registration_number.toLowerCase().includes(searchQuery.toLowerCase());
    return matchType && matchQ;
  });

  const decideVerification = async (
    v: OrganisationVerification,
    decision: "verified" | "rejected" | "under_review"
  ) => {
    const note = reviewNotes[v.id]?.trim() || `Marked ${decision} by Platform Admin.`;
    const res = await syncLiveMutation("/api/admin", "PATCH", {
      action: "decide_verification",
      verification_id: v.id,
      status: decision,
      notes: note,
    });
    if (res.error) {
      onFlash(res.error);
      return;
    }
    const nowIso = new Date().toISOString();
    onUpdateStore((prev) => ({
      ...prev,
      verifications: prev.verifications.map((item) =>
        item.id === v.id ? { ...item, status: decision, notes: note } : item
      ),
      companies: prev.companies.map((c) =>
        c.id === v.org_id
          ? {
              ...c,
              verification_status: decision,
              verified_badge: decision === "verified",
            }
          : c
      ),
      colleges: prev.colleges.map((col) =>
        col.id === v.org_id
          ? { ...col, verification_status: decision }
          : col
      ),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actor_email: "ops@careerecosystem.in",
          actor_role: "admin",
          action: `VERIFICATION_${decision.toUpperCase()}`,
          target_type: `${v.org_type}_profile`,
          target_id: v.org_id,
          details: `${v.org_name}: ${note}`,
          ip_address: "10.0.4.12",
          created_at: nowIso,
        },
        ...prev.auditLogs,
      ],
    }));
    onFlash(`Updated "${v.org_name}" verification status to ${decision}.`);
  };

  return (
    <SectionCard
      title="Student, Company & College Verification Queue"
      subtitle="Verify legal entity registration IDs, AISHE institutional codes, and campus credentials"
      action={
        <select
          aria-label="Filter verification queue by entity type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="ce-input-ctrl w-auto text-xs"
        >
          <option value="all">All Entity Types</option>
          <option value="company">Companies</option>
          <option value="college">Colleges</option>
          <option value="student">Students</option>
        </select>
      }
    >
      <div className="space-y-4">
        {queue.map((v) => (
          <div key={v.id} className="rounded-xl border border-current/12 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold">{v.org_name}</h3>
                  <span className="rounded-full bg-current/10 px-2 py-0.5 text-[10px] font-semibold uppercase">
                    {v.org_type}
                  </span>
                  <StatusBadge status={v.status} />
                </div>
                <p className="mt-1 text-xs opacity-65">
                  Reg/AISHE ID: <code>{v.registration_number}</code> · Domain:{" "}
                  <code>{v.domain}</code> · Document: <code>{v.document_url}</code>
                </p>
              </div>
            </div>
            {v.notes && (
              <p className="mt-2 text-xs opacity-80">Current notes: {v.notes}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-current/10 pt-3">
              <input
                aria-label={`Review notes for ${v.org_name}`}
                className="ce-input-ctrl max-w-sm text-xs"
                placeholder="Verification decision reason..."
                value={reviewNotes[v.id] ?? ""}
                onChange={(e) =>
                  setReviewNotes((prev) => ({ ...prev, [v.id]: e.target.value }))
                }
              />
              <button
                type="button"
                onClick={() => decideVerification(v, "verified")}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve
              </button>
              <button
                type="button"
                onClick={() => decideVerification(v, "under_review")}
                className="rounded-full border border-current/20 px-3.5 py-1.5 text-xs font-medium"
              >
                Hold for Info
              </button>
              <button
                type="button"
                onClick={() => decideVerification(v, "rejected")}
                className="rounded-full border border-rose-500/35 px-3.5 py-1.5 text-xs font-medium text-rose-600"
              >
                Reject
              </button>
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

export function AdminOrganisationsPanel({
  store,
  onUpdateStore,
  onFlash,
}: AdminPanelProps) {
  const toggleCompanyBadge = (id: string) => {
    onUpdateStore((prev) => ({
      ...prev,
      companies: prev.companies.map((c) =>
        c.id === id
          ? {
              ...c,
              verified_badge: !c.verified_badge,
              verification_status: !c.verified_badge ? "verified" : "pending",
            }
          : c
      ),
    }));
    onFlash("Updated company verification badge.");
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Registered Companies"
        subtitle="Manage verified employer badges and active listings oversight"
      >
        <div className="grid gap-4 md:grid-cols-2">
          {store.companies.map((c) => (
            <div key={c.id} className="rounded-xl border border-current/12 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <Building2 className="mt-0.5 h-4 w-4 text-[#0d7480]" />
                  <div>
                    <h3 className="text-sm font-semibold">{c.company_name}</h3>
                    <p className="text-xs opacity-65">
                      {c.industry} · {c.city} · {c.website}
                    </p>
                  </div>
                </div>
                <StatusBadge status={c.verification_status} />
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-current/10 pt-3 text-xs">
                <span>{c.active_opportunities_count} listed opportunities</span>
                <button
                  type="button"
                  onClick={() => toggleCompanyBadge(c.id)}
                  className="rounded-lg border border-current/20 px-3 py-1 font-medium"
                >
                  {c.verified_badge ? "Revoke Badge" : "Grant Verified Badge"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Registered Colleges & Universities"
        subtitle="Institutional accounts participating in the Career Ecosystem pilot"
      >
        <div className="grid gap-4 md:grid-cols-2">
          {store.colleges.map((col) => (
            <div key={col.id} className="rounded-xl border border-current/12 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">{col.institution_name}</h3>
                  <p className="text-xs opacity-65">
                    {col.aishe_or_code} · {col.city}, {col.state} ·{" "}
                    {col.accreditation}
                  </p>
                </div>
                <StatusBadge status={col.verification_status} />
              </div>
              <div className="mt-2.5 text-xs opacity-75">
                Cohort size: {col.total_students} · Placement rate (sample):{" "}
                {col.placement_rate}%
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
