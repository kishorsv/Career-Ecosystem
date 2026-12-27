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
import { Download, ShieldAlert } from "lucide-react";
import {
  ChartMount,
  EmptyState,
  SectionCard,
  StatusBadge,
  downloadBlobFile,
} from "@/components/dashboard/DashboardPrimitives";
import { syncLiveMutation } from "@/components/dashboard/useLiveWorkspaceSync";
import type { AdminPanelProps } from "@/components/admin/AdminCorePanels";
import type { ModerationReport, Opportunity, SubscriptionPlan } from "@/lib/types";

export function AdminModerationAndOpportunitiesPanel({
  store,
  searchQuery,
  mode,
  onUpdateStore,
  onFlash,
}: AdminPanelProps & { mode: "moderation" | "opportunities" }) {
  const [statusFilter, setStatusFilter] = useState("all");

  if (mode === "moderation") {
    const reports = store.moderationReports.filter(
      (r) =>
        (statusFilter === "all" || r.status === statusFilter) &&
        (!searchQuery ||
          r.target_label.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.reason.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const resolveReport = (
      rep: ModerationReport,
      status: "resolved" | "dismissed"
    ) => {
      const nowIso = new Date().toISOString();
      onUpdateStore((prev) => ({
        ...prev,
        moderationReports: prev.moderationReports.map((r) =>
          r.id === rep.id
            ? {
                ...r,
                status,
                resolution_note: `Marked ${status} by Admin Moderation Review.`,
              }
            : r
        ),
        auditLogs: [
          {
            id: `aud-${Date.now()}`,
            actor_email: "ops@careerecosystem.in",
            actor_role: "admin",
            action: `MODERATION_${status.toUpperCase()}`,
            target_type: rep.target_type,
            target_id: rep.target_id,
            details: `${status} report on "${rep.target_label}".`,
            ip_address: "10.0.4.12",
            created_at: nowIso,
          },
          ...prev.auditLogs,
        ],
      }));
      onFlash(`Marked moderation item "${rep.target_label}" as ${status}.`);
    };

    return (
      <SectionCard
        title="Content & Policy Moderation Queue"
        subtitle="Inspect flagged listings, deliverables, and policy alerts"
        action={
          <select
            aria-label="Filter moderation reports"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="ce-input-ctrl w-auto text-xs"
          >
            <option value="all">All Reports</option>
            <option value="open">Open</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
          </select>
        }
      >
        {reports.length === 0 ? (
          <EmptyState
            title="Moderation queue is clear"
            description="No flagged content matches current filter criteria."
          />
        ) : (
          <div className="space-y-3">
            {reports.map((r) => (
              <div key={r.id} className="rounded-xl border border-current/12 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">
                        {r.target_label}
                      </span>
                      <StatusBadge status={r.severity} />
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="mt-1 text-xs opacity-75">
                      Reported by {r.reporter_email} · Reason: {r.reason}
                    </p>
                  </div>
                  {r.status === "open" && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => resolveReport(r, "resolved")}
                        className="rounded-full bg-[#0d7480] px-3.5 py-1.5 text-xs font-semibold text-white"
                      >
                        Resolve & Enforce
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveReport(r, "dismissed")}
                        className="rounded-full border border-current/20 px-3.5 py-1.5 text-xs"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    );
  }

  const opps = store.opportunities.filter(
    (o) =>
      !searchQuery ||
      o.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.company_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const setModeration = async (
    opp: Opportunity,
    moderation_status: Opportunity["moderation_status"],
    status: Opportunity["status"]
  ) => {
    if (moderation_status === "approved" || moderation_status === "flagged") {
      const res = await syncLiveMutation("/api/admin", "PATCH", {
        action: "moderate_opportunity",
        opportunity_id: opp.id,
        moderation_status,
      });
      if (res.error) {
        onFlash(res.error);
        return;
      }
    }
    onUpdateStore((prev) => ({
      ...prev,
      opportunities: prev.opportunities.map((o) =>
        o.id === opp.id ? { ...o, moderation_status, status } : o
      ),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actor_email: "ops@careerecosystem.in",
          actor_role: "admin",
          action: `OPPORTUNITY_${moderation_status.toUpperCase()}`,
          target_type: "opportunity",
          target_id: opp.id,
          details: `Set "${opp.title}" to moderation=${moderation_status}, status=${status}.`,
          ip_address: "10.0.4.12",
          created_at: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ],
    }));
    onFlash(`Updated moderation status on "${opp.title}".`);
  };

  return (
    <SectionCard
      title="Platform Opportunity Oversight"
      subtitle="Approve pending listings or flag non-compliant employer postings"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[740px] text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-current/12 text-xs uppercase opacity-60">
              <th className="py-2 pr-4">Listing</th>
              <th className="py-2 pr-4">Company</th>
              <th className="py-2 pr-4">Type</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4">Moderation</th>
              <th className="py-2 text-right">Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-current/8">
            {opps.map((o) => (
              <tr key={o.id}>
                <td className="py-3 pr-4 font-semibold">{o.title}</td>
                <td className="py-3 pr-4">{o.company_name}</td>
                <td className="py-3 pr-4">
                  <StatusBadge status={o.opportunity_type} />
                </td>
                <td className="py-3 pr-4">
                  <StatusBadge status={o.status} />
                </td>
                <td className="py-3 pr-4">
                  <StatusBadge status={o.moderation_status} />
                </td>
                <td className="py-3 text-right">
                  <div className="inline-flex gap-2">
                    <button
                      type="button"
                      onClick={() => setModeration(o, "approved", "open")}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => setModeration(o, "flagged", "paused")}
                      className="rounded-lg border border-rose-500/35 px-2.5 py-1 text-xs text-rose-600"
                    >
                      Flag & Hold
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

export function AdminReportsAndBillingPanel({
  store,
  mode,
  onUpdateStore,
  onFlash,
}: AdminPanelProps & { mode: "reports" | "subscriptions" }) {
  if (mode === "reports") {
    const oppBreakdown = [
      {
        type: "Internships",
        count: store.opportunities.filter(
          (o) => o.opportunity_type === "internship"
        ).length,
      },
      {
        type: "Full-Time Jobs",
        count: store.opportunities.filter((o) => o.opportunity_type === "job")
          .length,
      },
      {
        type: "Problem Briefs",
        count: store.opportunities.filter(
          (o) => o.opportunity_type === "project"
        ).length,
      },
    ];

    const exportGovernanceCsv = () => {
      const headers = ["Timestamp", "Actor", "Role", "Action", "Target", "Details"];
      const rows = store.auditLogs.map((l) =>
        [
          l.created_at,
          l.actor_email,
          l.actor_role,
          l.action,
          `${l.target_type}:${l.target_id}`,
          `"${l.details.replace(/"/g, '""')}"`,
        ].join(",")
      );
      downloadBlobFile(
        "career-ecosystem-governance-audit.csv",
        [headers.join(","), ...rows].join("\n"),
        "text/csv"
      );
      onFlash("Downloaded governance audit CSV.");
    };

    return (
      <div className="space-y-6">
        <SectionCard
          title="Platform Governance Reports & Analytics (Sample Data)"
          subtitle="Listings distribution, verification velocity, and downloadable audit CSV"
          action={
            <button
              type="button"
              onClick={exportGovernanceCsv}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white"
            >
              <Download className="h-3.5 w-3.5" /> Export Audit CSV
            </button>
          }
        >
          <ChartMount height={240}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={oppBreakdown}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="type" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0d7480" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartMount>
        </SectionCard>
      </div>
    );
  }

  const updateSubStatus = (
    id: string,
    status: SubscriptionPlan["status"]
  ) => {
    onUpdateStore((prev) => ({
      ...prev,
      subscriptions: prev.subscriptions.map((s) =>
        s.id === id ? { ...s, status } : s
      ),
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actor_email: "ops@careerecosystem.in",
          actor_role: "admin",
          action: "SUBSCRIPTION_UPDATED",
          target_type: "subscription",
          target_id: id,
          details: `Updated billing subscription status to ${status}.`,
          ip_address: "10.0.4.12",
          created_at: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ],
    }));
    onFlash(`Updated subscription status to ${status}.`);
  };

  return (
    <SectionCard
      title="Organisation Subscriptions (Demo Billing Data)"
      subtitle="INR & annual campus billing tiers across Company and College accounts"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-current/12 text-xs uppercase opacity-60">
              <th className="py-2 pr-4">Organisation</th>
              <th className="py-2 pr-4">Tier & Cycle</th>
              <th className="py-2 pr-4">Amount (INR)</th>
              <th className="py-2 pr-4">Renewal</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 text-right">Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-current/8">
            {store.subscriptions.map((sub) => (
              <tr key={sub.id}>
                <td className="py-3 pr-4">
                  <div className="font-semibold">{sub.org_name}</div>
                  <div className="text-[11px] capitalize opacity-65">
                    {sub.org_type}
                  </div>
                </td>
                <td className="py-3 pr-4">
                  {sub.plan_tier} ({sub.billing_cycle})
                </td>
                <td className="py-3 pr-4 font-mono font-semibold">
                  ₹{sub.amount_inr.toLocaleString("en-IN")}
                </td>
                <td className="py-3 pr-4">{sub.renewal_date}</td>
                <td className="py-3 pr-4">
                  <StatusBadge status={sub.status} />
                </td>
                <td className="py-3 text-right">
                  <select
                    aria-label={`Subscription status for ${sub.org_name}`}
                    value={sub.status}
                    onChange={(e) =>
                      updateSubStatus(
                        sub.id,
                        e.target.value as SubscriptionPlan["status"]
                      )
                    }
                    className="ce-input-ctrl w-auto text-xs"
                  >
                    <option value="active">active</option>
                    <option value="trialing">trialing</option>
                    <option value="past_due">past_due</option>
                    <option value="cancelled">cancelled</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

export function AdminAuditLogsAndSettingsPanel({
  store,
  searchQuery,
  mode,
  onUpdateStore,
  onFlash,
  onResetStore,
  onTriggerLoadingTest,
  onTriggerErrorTest,
}: AdminPanelProps & {
  mode: "logs" | "settings";
  onResetStore: () => void;
  onTriggerLoadingTest: () => void;
  onTriggerErrorTest: () => void;
}) {
  const [roleFilter, setRoleFilter] = useState("all");
  const [cfg, setCfg] = useState(store.platformConfig);

  if (mode === "logs") {
    const logs = store.auditLogs.filter(
      (l) =>
        (roleFilter === "all" || l.actor_role === roleFilter) &&
        (!searchQuery ||
          l.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
          l.details.toLowerCase().includes(searchQuery.toLowerCase()) ||
          l.actor_email.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    return (
      <SectionCard
        title="Security & Governance Audit Logs"
        subtitle="Immutable record of verification approvals, RBAC mutations, and moderation events"
        action={
          <select
            aria-label="Filter audit logs by actor role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="ce-input-ctrl w-auto text-xs"
          >
            <option value="all">All Actor Roles</option>
            <option value="admin">admin</option>
            <option value="company">company</option>
            <option value="college">college</option>
            <option value="student">student</option>
          </select>
        }
      >
        <div className="space-y-2.5">
          {logs.map((l) => (
            <div
              key={l.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-current/12 p-3.5 text-xs"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="rounded bg-[#0d7480]/12 px-2 py-0.5 font-semibold text-[#0d7480]">
                    {l.action}
                  </code>
                  <span className="font-medium">{l.actor_email}</span>
                  <span className="rounded-full bg-current/8 px-2 py-0.5 capitalize">
                    {l.actor_role}
                  </span>
                </div>
                <p className="mt-1 opacity-75">{l.details}</p>
              </div>
              <div className="text-right font-mono opacity-60">
                <div>{new Date(l.created_at).toLocaleString()}</div>
                <div>IP {l.ip_address}</div>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    );
  }

  const saveConfig = (e: FormEvent) => {
    e.preventDefault();
    onUpdateStore((prev) => ({
      ...prev,
      platformConfig: cfg,
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actor_email: "ops@careerecosystem.in",
          actor_role: "admin",
          action: "PLATFORM_CONFIG_UPDATED",
          target_type: "system_config",
          target_id: "global",
          details: `Updated upload cap (${cfg.max_upload_mb} MB) and rate limit (${cfg.rate_limit_rpm} req/min).`,
          ip_address: "10.0.4.12",
          created_at: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ],
    }));
    onFlash("Saved platform governance settings and appended Audit Log entry.");
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Platform Security & Pilot Configuration"
        subtitle="Control 18+ age policy, file upload limits, rate limiting, and verification gates"
      >
        <form onSubmit={saveConfig} className="space-y-4 text-xs sm:text-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">
                Active Pilot Region
              </label>
              <input
                className="ce-input-ctrl"
                value={cfg.pilot_region}
                onChange={(e) =>
                  setCfg({ ...cfg, pilot_region: e.target.value })
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                Minimum Age Requirement (Years)
              </label>
              <input
                type="number"
                min={18}
                className="ce-input-ctrl"
                value={cfg.min_age_years}
                onChange={(e) =>
                  setCfg({
                    ...cfg,
                    min_age_years: Math.max(18, Number(e.target.value) || 18),
                  })
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                Max Artifact Upload Size (MB)
              </label>
              <input
                type="number"
                min={1}
                max={50}
                className="ce-input-ctrl"
                value={cfg.max_upload_mb}
                onChange={(e) =>
                  setCfg({ ...cfg, max_upload_mb: Number(e.target.value) || 10 })
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                API Rate Limit (requests/min)
              </label>
              <input
                type="number"
                min={10}
                max={600}
                className="ce-input-ctrl"
                value={cfg.rate_limit_rpm}
                onChange={(e) =>
                  setCfg({ ...cfg, rate_limit_rpm: Number(e.target.value) || 60 })
                }
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center justify-between rounded-xl border border-current/12 px-4 py-3">
              <span>Require verified organisation status before publishing</span>
              <input
                type="checkbox"
                checked={cfg.require_org_verification}
                onChange={(e) =>
                  setCfg({ ...cfg, require_org_verification: e.target.checked })
                }
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-current/12 px-4 py-3">
              <span>Allow student-approved public Work Proof Passport URLs</span>
              <input
                type="checkbox"
                checked={cfg.allow_public_passports}
                onChange={(e) =>
                  setCfg({ ...cfg, allow_public_passports: e.target.checked })
                }
              />
            </label>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-5 py-2 text-xs font-semibold text-white"
          >
            <ShieldAlert className="h-3.5 w-3.5" /> Save Configuration
          </button>
        </form>
      </SectionCard>

      <SectionCard
        title="Admin Diagnostics & Demo Store Reset"
        subtitle="Preview async UI recovery states or reset local sample workspace"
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
