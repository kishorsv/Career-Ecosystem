"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RefreshCw, Save } from "lucide-react";
import {
  ChartMount,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SectionCard,
  StatCard,
  StatusBadge,
} from "@/components/dashboard/DashboardPrimitives";
import { apiRequest, getStoredSession, hasLiveServerSession } from "@/lib/api";
import type {
  GrowthAnalyticsMetrics,
  PartnershipEnquiry,
  PartnershipStage,
} from "@/lib/types";

interface PartnershipsResponse {
  enquiries: PartnershipEnquiry[];
  totals: {
    total: number;
    new_count: number;
    active_partners: number;
    pilot_proposed: number;
  };
}

export function AdminPartnershipsCrmPanel({
  onFlash,
}: {
  onFlash: (msg: string) => void;
}) {
  const [data, setData] = useState<PartnershipsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [ownerDraft, setOwnerDraft] = useState<Record<string, string>>({});

  const isLive = hasLiveServerSession(getStoredSession());

  const loadCrm = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isLive) {
      setLoading(false);
      setError("Sign in as Platform Admin at /login to manage live partnership & demo enquiries.");
      return;
    }
    const res = await apiRequest<PartnershipsResponse>(
      `/api/admin/partnerships?type=${encodeURIComponent(typeFilter)}&stage=${encodeURIComponent(stageFilter)}`
    );
    setLoading(false);
    if (res.data) {
      setData(res.data);
    } else {
      setError(res.error || "Unable to load partnerships CRM.");
    }
  }, [isLive, stageFilter, typeFilter]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadCrm();
    });
  }, [loadCrm]);

  const updateEnquiry = async (
    enq: PartnershipEnquiry,
    nextStage?: PartnershipStage
  ) => {
    const res = await apiRequest<{ enquiry: PartnershipEnquiry }>(
      "/api/admin/partnerships",
      {
        method: "PATCH",
        body: JSON.stringify({
          id: enq.id,
          stage: nextStage ?? enq.stage,
          owner_email: ownerDraft[enq.id] ?? enq.owner_email,
          crm_notes: notesDraft[enq.id] ?? enq.crm_notes,
        }),
      }
    );
    if (res.error) {
      onFlash(res.error);
      return;
    }
    onFlash(`Updated ${enq.reference_id} CRM record.`);
    void loadCrm();
  };

  if (loading) return <LoadingState label="Loading partnership enquiries CRM..." />;
  if (error || !data) return <ErrorBanner message={error || "CRM unavailable."} onRetry={loadCrm} />;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Enquiries" value={data.totals.total} helper="Colleges, startups, mentors, demos" />
        <StatCard label="New (Unassigned)" value={data.totals.new_count} helper="Awaiting first outreach" />
        <StatCard label="Pilot Proposed" value={data.totals.pilot_proposed} helper="Active Karnataka pilot pipeline" />
        <StatCard label="Active Partners" value={data.totals.active_partners} helper="Converted verified partners" />
      </div>

      <SectionCard
        title="Partnership & Demo Enquiries CRM"
        subtitle="Track inbound college, startup, established company, mentor, sponsor, demo, and contact requests"
        action={
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter enquiries by type"
              className="ce-input-ctrl w-auto text-xs"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">All Types</option>
              <option value="college">College</option>
              <option value="startup">Startup</option>
              <option value="company">Company</option>
              <option value="mentor">Mentor</option>
              <option value="sponsor">Sponsor</option>
              <option value="demo">Demo Request</option>
              <option value="contact">Contact</option>
            </select>
            <select
              aria-label="Filter enquiries by CRM stage"
              className="ce-input-ctrl w-auto text-xs"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
            >
              <option value="all">All Stages</option>
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="discovery_call">Discovery Call</option>
              <option value="pilot_proposed">Pilot Proposed</option>
              <option value="active_partner">Active Partner</option>
              <option value="declined">Declined</option>
            </select>
            <button
              type="button"
              onClick={() => void loadCrm()}
              className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-medium"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>
        }
      >
        {data.enquiries.length === 0 ? (
          <EmptyState
            title="No partnership enquiries yet"
            description="Submissions from /demo, /partnerships, /for-colleges, /for-companies, and /contact appear here in real time."
          />
        ) : (
          <div className="space-y-4">
            {data.enquiries.map((enq) => (
              <div key={enq.id} className="rounded-xl border border-current/12 p-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-[#0d7480]">
                        {enq.reference_id}
                      </span>
                      <StatusBadge status={enq.enquiry_type} />
                      <StatusBadge status={enq.stage} />
                      <span className="rounded border border-current/15 px-2 py-0.5 text-[10px]">
                        {enq.city}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-semibold">
                      {enq.full_name}
                      {enq.organisation_name ? ` — ${enq.organisation_name}` : ""}
                    </div>
                    <div className="mt-0.5 opacity-70">
                      {enq.email}
                      {enq.role_title ? ` · ${enq.role_title}` : ""}
                      {enq.cohort_or_team_size ? ` · Size: ${enq.cohort_or_team_size}` : ""}
                      {enq.target_timeline ? ` · Timeline: ${enq.target_timeline}` : ""}
                    </div>
                  </div>
                  <select
                    aria-label={`Stage for ${enq.reference_id}`}
                    className="ce-input-ctrl w-auto text-xs"
                    value={enq.stage}
                    onChange={(e) =>
                      void updateEnquiry(enq, e.target.value as PartnershipStage)
                    }
                  >
                    <option value="new">new</option>
                    <option value="contacted">contacted</option>
                    <option value="discovery_call">discovery_call</option>
                    <option value="pilot_proposed">pilot_proposed</option>
                    <option value="active_partner">active_partner</option>
                    <option value="declined">declined</option>
                  </select>
                </div>

                <p className="mt-2 rounded-lg bg-black/[0.02] p-2.5 leading-relaxed dark:bg-white/[0.03]">
                  {enq.message}
                </p>

                <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                  <input
                    className="ce-input-ctrl text-xs"
                    placeholder="Owner email"
                    value={ownerDraft[enq.id] ?? enq.owner_email}
                    onChange={(e) =>
                      setOwnerDraft({ ...ownerDraft, [enq.id]: e.target.value })
                    }
                  />
                  <input
                    className="ce-input-ctrl text-xs"
                    placeholder="CRM call notes / next step"
                    value={notesDraft[enq.id] ?? enq.crm_notes}
                    onChange={(e) =>
                      setNotesDraft({ ...notesDraft, [enq.id]: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    onClick={() => void updateEnquiry(enq)}
                    className="inline-flex items-center justify-center gap-1 rounded-full bg-[#0d7480] px-4 py-1.5 font-semibold text-white"
                  >
                    <Save className="h-3.5 w-3.5" /> Save
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

export function AdminGrowthAnalyticsPanel() {
  const [metrics, setMetrics] = useState<GrowthAnalyticsMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isLive = hasLiveServerSession(getStoredSession());

  const loadGrowth = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isLive) {
      setLoading(false);
      setError("Sign in as Platform Admin at /login to inspect real database growth metrics.");
      return;
    }
    const res = await apiRequest<{ metrics: GrowthAnalyticsMetrics }>("/api/admin/growth");
    setLoading(false);
    if (res.data) {
      setMetrics(res.data.metrics);
    } else {
      setError(res.error || "Unable to load growth analytics.");
    }
  }, [isLive]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadGrowth();
    });
  }, [loadGrowth]);

  if (loading) return <LoadingState label="Computing real database growth metrics..." />;
  if (error || !metrics) return <ErrorBanner message={error || "Growth metrics unavailable."} onRetry={loadGrowth} />;

  const funnelData = [
    { stage: "Opportunities", count: metrics.published_opportunities },
    { stage: "Applications", count: metrics.applications_count },
    { stage: "Projects Started", count: metrics.projects_started },
    { stage: "Completed", count: metrics.projects_completed },
  ];

  const kpiItems: Array<{ key: string; label: string; value: string | number }> = [
    { key: "registered_users", label: "Registered Users", value: metrics.registered_users },
    { key: "verified_users", label: "Verified Users", value: metrics.verified_users },
    { key: "active_students", label: "Active Students", value: metrics.active_students },
    { key: "active_companies", label: "Active Companies", value: metrics.active_companies },
    { key: "published_opportunities", label: "Published Opportunities", value: metrics.published_opportunities },
    { key: "applications_count", label: "Applications", value: metrics.applications_count },
    { key: "projects_started", label: "Projects Started", value: metrics.projects_started },
    { key: "projects_completed", label: "Projects Completed", value: metrics.projects_completed },
    { key: "returning_users", label: "Returning Users", value: metrics.returning_users },
    { key: "paid_conversions", label: "Paid Conversions", value: metrics.paid_conversions },
    { key: "customer_retention_pct", label: "Customer Retention", value: `${metrics.customer_retention_pct}%` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-current/12 bg-[#0d7480]/[0.05] p-4 text-xs">
        <div>
          <strong>Live Database Growth Metrics (Zero Fabricated Counts)</strong>
          <p className="mt-0.5 opacity-75">
            Seeded baseline accounts: {metrics.seeded_baseline_users} · New organic
            registrations: {metrics.non_seeded_users} · Inbound partnership enquiries:{" "}
            {metrics.partnerships_total}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadGrowth()}
          className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 font-medium"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {kpiItems.map((k) => (
          <StatCard
            key={k.key}
            label={k.label}
            value={k.value}
            helper={metrics.definitions[k.key]}
          />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="Activity Funnel"
          subtitle="Published opportunities through completed projects"
        >
          <ChartMount height={240}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0d7480" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartMount>
        </SectionCard>

        <SectionCard
          title="Partnership Pipeline by Type"
          subtitle="Real inbound enquiries logged via public forms"
        >
          {metrics.partnerships_by_type.length === 0 ? (
            <EmptyState
              title="No inbound partnership leads yet"
              description="Submit an enquiry on /demo or /partnerships to populate pipeline tracking."
            />
          ) : (
            <ChartMount height={240}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.partnerships_by_type}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                  <XAxis dataKey="type" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#1f3038" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartMount>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
