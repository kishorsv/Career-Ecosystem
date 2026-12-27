"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Bell,
  Bot,
  Briefcase,
  ClipboardCheck,
  Compass,
  CreditCard,
  FileCheck2,
  FolderGit2,
  Gauge,
  LayoutDashboard,
  Lightbulb,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Users,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/DashboardShell";
import {
  DemoDataBanner,
  ErrorBanner,
  LoadingState,
} from "@/components/dashboard/DashboardPrimitives";
import { computeReadinessScore } from "@/components/dashboard/SkillGapHelper";
import {
  StudentOverviewPanel,
  StudentPassportPanel,
  StudentPortfolioPanel,
  StudentProfilePanel,
  StudentSkillsAndAssessmentsPanel,
} from "@/components/student/StudentSkillsAndPassportPanels";
import {
  StudentAiMentorPanel,
  StudentReadinessTrackerPanel,
} from "@/components/student/CareerIntelligencePanels";
import {
  StudentAchievementsPanel,
  StudentApplicationsPanel,
  StudentDiscoveryPanel,
  StudentNotificationsPanel,
  StudentProblemsPanel,
  StudentRoadmapPanel,
  StudentSettingsPanel,
  StudentTeamsPanel,
} from "@/components/student/StudentDiscoveryAndGrowthPanels";
import { BillingDashboardPanel } from "@/components/billing/BillingDashboardPanel";
import { useLiveWorkspaceSync } from "@/components/dashboard/useLiveWorkspaceSync";
import {
  loadWorkspaceStore,
  resetWorkspaceStore,
  saveWorkspaceStore,
  type WorkspaceStore,
} from "@/lib/local-store";
import type { StudentProfile } from "@/lib/types";

export default function StudentDashboardPage() {
  const [tab, setTab] = useState("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const { store, setStore, liveSynced } = useLiveWorkspaceSync("student");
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

  const student: StudentProfile | undefined = useMemo(
    () => store?.students[0],
    [store]
  );

  const updateStudent = (updater: (prev: StudentProfile) => StudentProfile) => {
    updateStore((prev) => ({
      ...prev,
      students: prev.students.map((s, idx) => {
        if (idx !== 0) return s;
        const updated = updater(s);
        return {
          ...updated,
          readiness_score: computeReadinessScore(updated),
        };
      }),
    }));
  };

  const studentNotifs = useMemo(
    () =>
      store && student
        ? store.notifications.filter((n) => n.user_id === student.user_id)
        : [],
    [store, student]
  );

  const navItems: NavItem[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: "career-twin",
      label: "Career Twin AI",
      icon: <Sparkles className="h-4 w-4" />,
      href: "/career-twin",
    },
    { id: "mentor", label: "AI Career Mentor", icon: <Bot className="h-4 w-4" /> },
    { id: "readiness", label: "Readiness Tracker", icon: <Gauge className="h-4 w-4" /> },
    { id: "profile", label: "Personal Profile", icon: <UserCircle2 className="h-4 w-4" /> },
    { id: "skills", label: "Skills & Assessments", icon: <ClipboardCheck className="h-4 w-4" /> },
    { id: "passport", label: "Work Proof Passport", icon: <ShieldCheck className="h-4 w-4" /> },
    { id: "portfolio", label: "Project Portfolio", icon: <FolderGit2 className="h-4 w-4" /> },
    { id: "discover", label: "Internships & Jobs", icon: <Briefcase className="h-4 w-4" /> },
    { id: "problems", label: "Problem Statements", icon: <Lightbulb className="h-4 w-4" /> },
    { id: "teams", label: "Teams & Collaboration", icon: <Users className="h-4 w-4" /> },
    { id: "applications", label: "Applications Tracker", icon: <FileCheck2 className="h-4 w-4" /> },
    { id: "roadmap", label: "Career Roadmap", icon: <Compass className="h-4 w-4" /> },
    { id: "achievements", label: "Achievements & Certs", icon: <Award className="h-4 w-4" /> },
    { id: "billing", label: "Billing & Plans", icon: <CreditCard className="h-4 w-4" /> },
    {
      id: "notifications",
      label: "Notifications",
      icon: <Bell className="h-4 w-4" />,
      badge: studentNotifs.filter((n) => !n.is_read).length,
    },
    { id: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
  ];

  const handleReset = () => {
    const clean = resetWorkspaceStore();
    setStore(clean);
    showFlash("Restored default Student demo workspace records.");
  };

  return (
    <DashboardShell
      role="student"
      title="Student Workspace"
      subtitle="Work Proof Passport, skills, opportunities, and roadmap"
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search skills, internships, projects, certs..."
      notifications={studentNotifs}
      onMarkAllRead={() => {
        if (!student) return;
        updateStore((prev) => ({
          ...prev,
          notifications: prev.notifications.map((n) =>
            n.user_id === student.user_id ? { ...n, is_read: true } : n
          ),
        }));
      }}
    >
      <div className="space-y-5">
        <DemoDataBanner
          roleLabel={liveSynced ? "Student · Server API Connected" : "Student Role"}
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

        {!store || !student ? (
          <LoadingState label="Loading Student Dashboard workspace..." />
        ) : (
          <>
            {tab === "overview" && (
              <StudentOverviewPanel
                student={student}
                store={store}
                searchQuery={searchQuery}
                onUpdateStudent={updateStudent}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "mentor" && (
              <StudentAiMentorPanel
                student={student}
                store={store}
                onNavigateTab={setTab}
              />
            )}
            {tab === "readiness" && (
              <StudentReadinessTrackerPanel student={student} store={store} />
            )}
            {tab === "profile" && (
              <StudentProfilePanel
                student={student}
                store={store}
                searchQuery={searchQuery}
                onUpdateStudent={updateStudent}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "skills" && (
              <StudentSkillsAndAssessmentsPanel
                student={student}
                store={store}
                searchQuery={searchQuery}
                onUpdateStudent={updateStudent}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "passport" && (
              <StudentPassportPanel
                student={student}
                store={store}
                searchQuery={searchQuery}
                onUpdateStudent={updateStudent}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "portfolio" && (
              <StudentPortfolioPanel
                student={student}
                store={store}
                searchQuery={searchQuery}
                onUpdateStudent={updateStudent}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "discover" && (
              <StudentDiscoveryPanel
                student={student}
                store={store}
                searchQuery={searchQuery}
                onUpdateStudent={updateStudent}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "problems" && (
              <StudentProblemsPanel
                student={student}
                store={store}
                searchQuery={searchQuery}
                onUpdateStudent={updateStudent}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "teams" && (
              <StudentTeamsPanel
                student={student}
                store={store}
                searchQuery={searchQuery}
                onUpdateStudent={updateStudent}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "applications" && (
              <StudentApplicationsPanel
                student={student}
                store={store}
                searchQuery={searchQuery}
                onUpdateStudent={updateStudent}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "roadmap" && (
              <StudentRoadmapPanel
                student={student}
                store={store}
                searchQuery={searchQuery}
                onUpdateStudent={updateStudent}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "achievements" && (
              <StudentAchievementsPanel
                student={student}
                store={store}
                searchQuery={searchQuery}
                onUpdateStudent={updateStudent}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "billing" && (
              <BillingDashboardPanel role="student" onFlash={showFlash} />
            )}
            {tab === "notifications" && (
              <StudentNotificationsPanel
                student={student}
                store={store}
                searchQuery={searchQuery}
                onUpdateStudent={updateStudent}
                onUpdateStore={updateStore}
                onNavigateTab={setTab}
                onFlash={showFlash}
              />
            )}
            {tab === "settings" && (
              <StudentSettingsPanel
                student={student}
                onResetStore={handleReset}
                onTriggerLoadingTest={() => {
                  setStore(null);
                  window.setTimeout(() => setStore(loadWorkspaceStore()), 900);
                }}
                onTriggerErrorTest={() =>
                  setSimulatedError(
                    "Simulated network timeout while syncing student artifacts. Click Retry to reload local workspace state."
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
