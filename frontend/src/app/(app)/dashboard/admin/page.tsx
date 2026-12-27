"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  Building2,
  CreditCard,
  FileSearch,
  Handshake,
  LayoutDashboard,
  LineChart,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/DashboardShell";
import {
  DemoDataBanner,
  ErrorBanner,
  LoadingState,
} from "@/components/dashboard/DashboardPrimitives";
import {
  AdminOrganisationsPanel,
  AdminOverviewPanel,
  AdminUsersPanel,
  AdminVerificationsPanel,
} from "@/components/admin/AdminCorePanels";
import {
  AdminAuditLogsAndSettingsPanel,
  AdminModerationAndOpportunitiesPanel,
  AdminReportsAndBillingPanel,
} from "@/components/admin/AdminGovernancePanels";
import {
  AdminGrowthAnalyticsPanel,
  AdminPartnershipsCrmPanel,
} from "@/components/admin/AdminGrowthAndCrmPanel";
import { AdminRevenueAndPricingPanel } from "@/components/admin/AdminRevenueAndPricingPanel";
import { useLiveWorkspaceSync } from "@/components/dashboard/useLiveWorkspaceSync";
import {
  loadWorkspaceStore,
  resetWorkspaceStore,
  saveWorkspaceStore,
  type WorkspaceStore,
} from "@/lib/local-store";

export default function AdminDashboardPage() {
  const [tab, setTab] = useState("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const { store, setStore, liveSynced } = useLiveWorkspaceSync("admin");
  const [simulatedError, setSimulatedError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const showFlash = (msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash(null), 3500);
  };

  const updateStore = (updater: (prev: WorkspaceStore) => WorkspaceStore) => {
    setStore((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveWorkspaceStore(next);
      return next;
    });
  };

  const adminNotifs = useMemo(
    () =>
      store
        ? store.notifications.filter((n) => n.user_id === "usr-admin-1")
        : [],
    [store]
  );

  const pendingVerificationCount = useMemo(
    () =>
      store
        ? store.verifications.filter(
            (v) => v.status === "pending" || v.status === "under_review"
          ).length
        : 0,
    [store]
  );

  const openReportCount = useMemo(
    () =>
      store
        ? store.moderationReports.filter((r) => r.status === "open").length
        : 0,
    [store]
  );

  const navItems: NavItem[] = [
    { id: "overview", label: "Platform Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "users", label: "User Management", icon: <Users className="h-4 w-4" /> },
    {
      id: "verifications",
      label: "Verification Queue",
      icon: <ShieldCheck className="h-4 w-4" />,
      badge: pendingVerificationCount,
    },
    { id: "organisations", label: "Organisation Directory", icon: <Building2 className="h-4 w-4" /> },
    {
      id: "moderation",
      label: "Content Moderation",
      icon: <AlertTriangle className="h-4 w-4" />,
      badge: openReportCount,
    },
    { id: "opportunities", label: "Opportunity Oversight", icon: <Briefcase className="h-4 w-4" /> },
    { id: "reports", label: "Reports & Analytics", icon: <BarChart3 className="h-4 w-4" /> },
    { id: "subscriptions", label: "Subscriptions", icon: <CreditCard className="h-4 w-4" /> },
    { id: "revenue", label: "Revenue & Pricing", icon: <TrendingUp className="h-4 w-4" /> },
    { id: "partnerships", label: "Partnerships CRM", icon: <Handshake className="h-4 w-4" /> },
    { id: "growth", label: "Growth Analytics", icon: <LineChart className="h-4 w-4" /> },
    { id: "logs", label: "Audit Logs", icon: <FileSearch className="h-4 w-4" /> },
    { id: "settings", label: "Platform Settings", icon: <Settings className="h-4 w-4" /> },
  ];

  const handleReset = () => {
    const clean = resetWorkspaceStore();
    setStore(clean);
    showFlash("Restored default Admin demo governance records.");
  };

  return (
    <DashboardShell
      role="admin"
      title="Admin Console"
      subtitle="Platform governance, verification queues, moderation, and audit logs"
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search users, verification IDs, audit logs..."
      notifications={adminNotifs}
      onMarkAllRead={() => {
        updateStore((prev) => ({
          ...prev,
          notifications: prev.notifications.map((n) =>
            n.user_id === "usr-admin-1" ? { ...n, is_read: true } : n
          ),
        }));
      }}
      profileTabId="overview"
      notificationsTabId="verifications"
    >
      <div className="space-y-6">
        <DemoDataBanner
          roleLabel={liveSynced ? "Admin · Server API Connected" : "Admin Role"}
          onReset={handleReset}
        />

        {flash && (
          <div
            role="status"
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200"
          >
            {flash}
          </div>
        )}

        {simulatedError && (
          <ErrorBanner
            message={simulatedError}
            onRetry={() => {
              setSimulatedError(null);
              setStore(loadWorkspaceStore());
            }}
          />
        )}

        {!store ? (
          <LoadingState label="Loading Platform Admin Console..." />
        ) : (
          <>
            {tab === "overview" && (
              <AdminOverviewPanel
                store={store}
                searchQuery={searchQuery}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "users" && (
              <AdminUsersPanel
                store={store}
                searchQuery={searchQuery}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "verifications" && (
              <AdminVerificationsPanel
                store={store}
                searchQuery={searchQuery}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "organisations" && (
              <AdminOrganisationsPanel
                store={store}
                searchQuery={searchQuery}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {(tab === "moderation" || tab === "opportunities") && (
              <AdminModerationAndOpportunitiesPanel
                store={store}
                searchQuery={searchQuery}
                mode={tab}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {(tab === "reports" || tab === "subscriptions") && (
              <AdminReportsAndBillingPanel
                store={store}
                searchQuery={searchQuery}
                mode={tab}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "revenue" && (
              <AdminRevenueAndPricingPanel onFlash={showFlash} />
            )}
            {tab === "partnerships" && (
              <AdminPartnershipsCrmPanel onFlash={showFlash} />
            )}
            {tab === "growth" && <AdminGrowthAnalyticsPanel />}
            {(tab === "logs" || tab === "settings") && (
              <AdminAuditLogsAndSettingsPanel
                store={store}
                searchQuery={searchQuery}
                mode={tab}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
                onResetStore={handleReset}
                onTriggerLoadingTest={() => {
                  setStore(null);
                  window.setTimeout(() => setStore(loadWorkspaceStore()), 900);
                }}
                onTriggerErrorTest={() =>
                  setSimulatedError(
                    "Simulated audit trail fetch failure. Click Retry to recover workspace data."
                  )
                }
              />
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
