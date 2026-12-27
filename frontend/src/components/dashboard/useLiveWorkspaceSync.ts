"use client";

import { useEffect, useState } from "react";
import { apiRequest, getStoredSession, hasLiveServerSession } from "@/lib/api";
import {
  loadWorkspaceStore,
  saveWorkspaceStore,
  type WorkspaceStore,
} from "@/lib/local-store";
import type {
  Application,
  Assessment,
  AuditLog,
  CollegePartnership,
  CollegeProfile,
  CompanyProfile,
  Department,
  FacultyMember,
  ModerationReport,
  NotificationItem,
  Opportunity,
  OrganisationVerification,
  PlatformConfig,
  StudentProfile,
  SubscriptionPlan,
  Team,
  User,
  UserRole,
} from "@/lib/types";

/**
 * Loads initial workspace state and synchronizes live records from Next.js Server APIs
 * when an authenticated server session is present, preserving offline demo fallback cleanly.
 */
export function useLiveWorkspaceSync(role: UserRole) {
  const [store, setStore] = useState<WorkspaceStore | null>(null);
  const [liveSynced, setLiveSynced] = useState(false);

  useEffect(() => {
    let active = true;
    const initial = loadWorkspaceStore();
    queueMicrotask(() => {
      if (active) setStore(initial);
    });

    const session = getStoredSession();
    if (!hasLiveServerSession(session)) {
      return () => {
        active = false;
      };
    }

    const syncFromBackend = async () => {
      try {
        const [
          profileRes,
          oppsRes,
          appsRes,
          notifsRes,
          teamsRes,
          asmtsRes,
        ] = await Promise.all([
          apiRequest<{
            role: UserRole;
            profile?: StudentProfile | CompanyProfile | CollegeProfile;
            config?: PlatformConfig;
          }>("/api/profiles"),
          apiRequest<{ opportunities: Opportunity[] }>("/api/opportunities"),
          apiRequest<{ applications: Application[] }>("/api/applications"),
          apiRequest<{ notifications: NotificationItem[] }>("/api/notifications"),
          apiRequest<{ teams: Team[] }>("/api/teams"),
          apiRequest<{ assessments: Assessment[] }>("/api/assessments"),
        ]);

        if (!active) return;
        let next: WorkspaceStore = { ...initial };

        if (oppsRes.data?.opportunities) {
          next.opportunities = oppsRes.data.opportunities;
        }
        if (appsRes.data?.applications) {
          next.applications = appsRes.data.applications;
        }
        if (notifsRes.data?.notifications) {
          next.notifications = [
            ...notifsRes.data.notifications,
            ...next.notifications.filter(
              (n) => !notifsRes.data!.notifications.some((x) => x.id === n.id)
            ),
          ];
        }
        if (teamsRes.data?.teams) {
          next.teams = teamsRes.data.teams;
        }
        if (asmtsRes.data?.assessments) {
          next.assessments = asmtsRes.data.assessments;
        }

        if (profileRes.data?.profile) {
          if (role === "student") {
            const sp = profileRes.data.profile as StudentProfile;
            next.students = [
              sp,
              ...next.students.filter((s) => s.id !== sp.id),
            ];
          } else if (role === "company") {
            const cp = profileRes.data.profile as CompanyProfile;
            next.companies = [
              cp,
              ...next.companies.filter((c) => c.id !== cp.id),
            ];
          } else if (role === "college") {
            const col = profileRes.data.profile as CollegeProfile;
            next.colleges = [
              col,
              ...next.colleges.filter((c) => c.id !== col.id),
            ];
          }
        }

        if (role === "college") {
          const colRes = await apiRequest<{
            college: CollegeProfile;
            departments: Department[];
            faculty: FacultyMember[];
            partnerships: CollegePartnership[];
            students: StudentProfile[];
          }>("/api/college");
          if (active && colRes.data) {
            next = {
              ...next,
              departments: colRes.data.departments,
              faculty: colRes.data.faculty,
              partnerships: colRes.data.partnerships,
              students: colRes.data.students,
            };
          }
        }

        if (role === "admin") {
          const adminRes = await apiRequest<{
            users: User[];
            verifications: OrganisationVerification[];
            companies: CompanyProfile[];
            colleges: CollegeProfile[];
            opportunities: Opportunity[];
            moderation_reports: ModerationReport[];
            subscriptions: SubscriptionPlan[];
            audit_logs: AuditLog[];
            platform_config: PlatformConfig;
          }>("/api/admin");
          if (active && adminRes.data) {
            next = {
              ...next,
              users: adminRes.data.users,
              verifications: adminRes.data.verifications,
              companies: adminRes.data.companies,
              colleges: adminRes.data.colleges,
              opportunities: adminRes.data.opportunities,
              moderationReports: adminRes.data.moderation_reports,
              subscriptions: adminRes.data.subscriptions,
              auditLogs: adminRes.data.audit_logs,
              platformConfig: adminRes.data.platform_config,
            };
          }
        }

        if (active) {
          saveWorkspaceStore(next);
          setStore(next);
          setLiveSynced(true);
        }
      } catch {
        // Keep demo fallback state on transient API errors
      }
    };

    syncFromBackend();
    return () => {
      active = false;
    };
  }, [role]);

  return { store, setStore, liveSynced };
}

/**
 * Persists a workspace mutation to the backend API when a verified server session is active,
 * leaving offline demo sessions strictly local without throwing UI errors.
 */
export async function syncLiveMutation<T = Record<string, unknown>>(
  path: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: unknown
): Promise<{ synced: boolean; data: T | null; error: string | null }> {
  const session = getStoredSession();
  if (!hasLiveServerSession(session)) {
    return { synced: false, data: null, error: null };
  }
  const res = await apiRequest<T>(path, {
    method,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return {
    synced: res.status >= 200 && res.status < 300,
    data: res.data,
    error: res.error,
  };
}
