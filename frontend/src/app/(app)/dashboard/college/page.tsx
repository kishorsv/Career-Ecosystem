"use client";

import { useMemo, useState } from "react";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ClipboardCheck,
  CreditCard,
  FolderGit2,
  GraduationCap,
  Handshake,
  LayoutDashboard,
  Settings,
  Users,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/DashboardShell";
import {
  DemoDataBanner,
  ErrorBanner,
  LoadingState,
} from "@/components/dashboard/DashboardPrimitives";
import {
  CollegeFacultyAndDepartmentsPanel,
  CollegeOverviewPanel,
  CollegeProfilePanel,
  CollegeStudentManagementPanel,
} from "@/components/college/CollegeAcademicPanels";
import {
  CollegeNotificationsAndSettingsPanel,
  CollegePartnershipsPanel,
  CollegePlacementsAndReportsPanel,
  CollegeProjectManagementPanel,
  CollegeSkillTrackingPanel,
} from "@/components/college/CollegePartnershipsAndReportsPanels";
import { BillingDashboardPanel } from "@/components/billing/BillingDashboardPanel";
import { useLiveWorkspaceSync } from "@/components/dashboard/useLiveWorkspaceSync";
import {
  loadWorkspaceStore,
  resetWorkspaceStore,
  saveWorkspaceStore,
  type WorkspaceStore,
} from "@/lib/local-store";
import type { CollegeProfile } from "@/lib/types";

export default function CollegeDashboardPage() {
  const [tab, setTab] = useState("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const { store, setStore, liveSynced } = useLiveWorkspaceSync("college");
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

  const college: CollegeProfile | undefined = useMemo(
    () => store?.colleges[0],
    [store]
  );

  const updateCollege = (updater: (prev: CollegeProfile) => CollegeProfile) => {
    updateStore((prev) => ({
      ...prev,
      colleges: prev.colleges.map((c, idx) => (idx === 0 ? updater(c) : c)),
    }));
  };

  const notifs = useMemo(
    () =>
      store && college
        ? store.notifications.filter((n) => n.user_id === college.user_id)
        : [],
    [store, college]
  );

  const navItems: NavItem[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "profile", label: "Institution Profile", icon: <Building2 className="h-4 w-4" /> },
    { id: "students", label: "Student Management", icon: <GraduationCap className="h-4 w-4" /> },
    { id: "faculty", label: "Faculty Management", icon: <Users className="h-4 w-4" /> },
    { id: "departments", label: "Departments", icon: <BookOpen className="h-4 w-4" /> },
    { id: "skills", label: "Skill Tracking", icon: <ClipboardCheck className="h-4 w-4" /> },
    { id: "projects", label: "Project Coordination", icon: <FolderGit2 className="h-4 w-4" /> },
    { id: "partnerships", label: "Company Partnerships", icon: <Handshake className="h-4 w-4" /> },
    { id: "placements", label: "Internships & Placements", icon: <Award className="h-4 w-4" /> },
    { id: "reports", label: "Reports & Analytics", icon: <BarChart3 className="h-4 w-4" /> },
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
    showFlash("Restored default College demo workspace records.");
  };

  return (
    <DashboardShell
      role="college"
      title="College Workspace"
      subtitle="Departments, faculty endorsements, placements, and company bridge"
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search students, faculty, departments, partners..."
      notifications={notifs}
      onMarkAllRead={() => {
        if (!college) return;
        updateStore((prev) => ({
          ...prev,
          notifications: prev.notifications.map((n) =>
            n.user_id === college.user_id ? { ...n, is_read: true } : n
          ),
        }));
      }}
    >
      <div className="space-y-6">
        <DemoDataBanner
          roleLabel={liveSynced ? "College · Server API Connected" : "College Role"}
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

        {!store || !college ? (
          <LoadingState label="Loading College Dashboard workspace..." />
        ) : (
          <>
            {tab === "overview" && (
              <CollegeOverviewPanel
                college={college}
                store={store}
                searchQuery={searchQuery}
                onUpdateCollege={updateCollege}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "profile" && (
              <CollegeProfilePanel
                college={college}
                store={store}
                searchQuery={searchQuery}
                onUpdateCollege={updateCollege}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "students" && (
              <CollegeStudentManagementPanel
                college={college}
                store={store}
                searchQuery={searchQuery}
                onUpdateCollege={updateCollege}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {(tab === "faculty" || tab === "departments") && (
              <CollegeFacultyAndDepartmentsPanel
                college={college}
                store={store}
                searchQuery={searchQuery}
                mode={tab}
                onUpdateCollege={updateCollege}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "skills" && (
              <CollegeSkillTrackingPanel
                college={college}
                store={store}
                searchQuery={searchQuery}
                onUpdateCollege={updateCollege}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "projects" && (
              <CollegeProjectManagementPanel
                college={college}
                store={store}
                searchQuery={searchQuery}
                onUpdateCollege={updateCollege}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "partnerships" && (
              <CollegePartnershipsPanel
                college={college}
                store={store}
                searchQuery={searchQuery}
                onUpdateCollege={updateCollege}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {(tab === "placements" || tab === "reports") && (
              <CollegePlacementsAndReportsPanel
                college={college}
                store={store}
                searchQuery={searchQuery}
                section={tab}
                onUpdateCollege={updateCollege}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "billing" && (
              <BillingDashboardPanel role="college" onFlash={showFlash} />
            )}
            {(tab === "notifications" || tab === "settings") && (
              <CollegeNotificationsAndSettingsPanel
                college={college}
                store={store}
                searchQuery={searchQuery}
                section={tab}
                onUpdateCollege={updateCollege}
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
                    "Simulated institutional roster sync timeout. Click Retry to reload data."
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
