"use client";

import { useMemo, useState } from "react";
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  FolderGit2,
  LayoutDashboard,
  Lightbulb,
  Search,
  Settings,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/DashboardShell";
import {
  DemoDataBanner,
  ErrorBanner,
  LoadingState,
} from "@/components/dashboard/DashboardPrimitives";
import {
  CompanyOverviewPanel,
  CompanyPostOpportunitiesPanel,
  CompanyProfilePanel,
} from "@/components/company/CompanyOpportunityPanels";
import {
  CompanyAnalyticsPanel,
  CompanyApplicationsPanel,
  CompanyAssessmentsAndInterviewsPanel,
  CompanyNotificationsAndSettings,
  CompanyProjectCollaborationPanel,
  CompanyTalentSearchPanel,
} from "@/components/company/CompanyTalentAndHiringPanels";
import { BillingDashboardPanel } from "@/components/billing/BillingDashboardPanel";
import { useLiveWorkspaceSync } from "@/components/dashboard/useLiveWorkspaceSync";
import { apiRequest } from "@/lib/api";
import {
  loadWorkspaceStore,
  resetWorkspaceStore,
  saveWorkspaceStore,
  type WorkspaceStore,
} from "@/lib/local-store";
import type { CompanyProfile } from "@/lib/types";

export default function CompanyDashboardPage() {
  const [tab, setTab] = useState("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const { store, setStore, liveSynced } = useLiveWorkspaceSync("company");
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

  const company: CompanyProfile | undefined = useMemo(
    () => store?.companies[0],
    [store]
  );

  const updateCompany = (updater: (prev: CompanyProfile) => CompanyProfile) => {
    updateStore((prev) => ({
      ...prev,
      companies: prev.companies.map((c, idx) => (idx === 0 ? updater(c) : c)),
    }));
  };

  const notifs = useMemo(
    () =>
      store && company
        ? store.notifications.filter((n) => n.user_id === company.user_id)
        : [],
    [store, company]
  );

  const navItems: NavItem[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "profile", label: "Organisation Profile", icon: <Building2 className="h-4 w-4" /> },
    { id: "opportunities", label: "Internships & Jobs", icon: <Briefcase className="h-4 w-4" /> },
    { id: "problems", label: "Problem Statements", icon: <Lightbulb className="h-4 w-4" /> },
    { id: "talent", label: "Browse & Search Talent", icon: <Search className="h-4 w-4" /> },
    { id: "applications", label: "Manage Applications", icon: <FileCheck2 className="h-4 w-4" /> },
    { id: "collaboration", label: "Project Collaboration", icon: <FolderGit2 className="h-4 w-4" /> },
    { id: "assessments", label: "Assessments & Interviews", icon: <ClipboardCheck className="h-4 w-4" /> },
    { id: "analytics", label: "Hiring Analytics", icon: <BarChart3 className="h-4 w-4" /> },
    { id: "billing", label: "Billing & Plans", icon: <CreditCard className="h-4 w-4" /> },
    {
      id: "notifications",
      label: "Notifications",
      icon: <Bell className="h-4 w-4" />,
      badge: notifs.filter((n) => !n.is_read).length,
    },
    { id: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
  ];

  const handleReset = () => {
    const clean = resetWorkspaceStore();
    setStore(clean);
    showFlash("Restored default Company demo workspace records.");
  };

  return (
    <DashboardShell
      role="company"
      title="Company Workspace"
      subtitle="Verified talent discovery, problem briefs, and project reviews"
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search candidates, skills, applications, briefs..."
      notifications={notifs}
      onMarkAllRead={() => {
        if (!company) return;
        updateStore((prev) => ({
          ...prev,
          notifications: prev.notifications.map((n) =>
            n.user_id === company.user_id ? { ...n, is_read: true } : n
          ),
        }));
      }}
    >
      <div className="space-y-6">
        <DemoDataBanner
          roleLabel={liveSynced ? "Company · Server API Connected" : "Company Role"}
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

        {!store || !company ? (
          <LoadingState label="Loading Company Dashboard workspace..." />
        ) : (
          <>
            {tab === "overview" && (
              <CompanyOverviewPanel
                company={company}
                store={store}
                searchQuery={searchQuery}
                onUpdateCompany={updateCompany}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "profile" && (
              <CompanyProfilePanel
                company={company}
                store={store}
                searchQuery={searchQuery}
                onUpdateCompany={updateCompany}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "opportunities" && (
              <CompanyPostOpportunitiesPanel
                company={company}
                store={store}
                searchQuery={searchQuery}
                mode="roles"
                onUpdateCompany={updateCompany}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "problems" && (
              <CompanyPostOpportunitiesPanel
                company={company}
                store={store}
                searchQuery={searchQuery}
                mode="problems"
                onUpdateCompany={updateCompany}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "talent" && (
              <CompanyTalentSearchPanel
                company={company}
                store={store}
                searchQuery={searchQuery}
                onUpdateCompany={updateCompany}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "applications" && (
              <CompanyApplicationsPanel
                company={company}
                store={store}
                searchQuery={searchQuery}
                onUpdateCompany={updateCompany}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "collaboration" && (
              <CompanyProjectCollaborationPanel
                company={company}
                store={store}
                searchQuery={searchQuery}
                onUpdateCompany={updateCompany}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "assessments" && (
              <CompanyAssessmentsAndInterviewsPanel
                company={company}
                store={store}
                searchQuery={searchQuery}
                onUpdateCompany={updateCompany}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "analytics" && (
              <CompanyAnalyticsPanel
                company={company}
                store={store}
                searchQuery={searchQuery}
                onUpdateCompany={updateCompany}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "billing" && (
              <BillingDashboardPanel
                role="company"
                opportunities={store.opportunities.filter(
                  (o) => o.company_id === company.id
                )}
                onFlash={showFlash}
                onOpportunitiesChanged={() => {
                  void apiRequest<{ opportunities: typeof store.opportunities }>(
                    "/api/opportunities"
                  ).then((res) => {
                    if (res.data?.opportunities) {
                      updateStore((prev) => ({
                        ...prev,
                        opportunities: res.data!.opportunities,
                      }));
                    }
                  });
                }}
              />
            )}
            {(tab === "notifications" || tab === "settings") && (
              <CompanyNotificationsAndSettings
                company={company}
                store={store}
                searchQuery={searchQuery}
                section={tab}
                onUpdateCompany={updateCompany}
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
                    "Simulated employer API sync failure. Click Retry to recover workspace data."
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
