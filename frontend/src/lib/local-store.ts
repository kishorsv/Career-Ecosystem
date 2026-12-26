import {
  DEMO_APPLICATIONS,
  DEMO_ASSESSMENTS,
  DEMO_ASSESSMENT_RESULTS,
  DEMO_AUDIT_LOGS,
  DEMO_COLLEGES,
  DEMO_COMPANIES,
  DEMO_DEPARTMENTS,
  DEMO_NOTIFICATIONS,
  DEMO_OPPORTUNITIES,
  DEMO_PROJECTS,
  DEMO_STUDENTS,
  DEMO_SUBSCRIPTIONS,
  DEMO_TEAMS,
  DEMO_VERIFICATIONS,
} from "./demo-data";
import type {
  Application,
  Assessment,
  AssessmentResult,
  AuditLog,
  CollegeProfile,
  CompanyProfile,
  Department,
  NotificationItem,
  Opportunity,
  OrganisationVerification,
  ProjectItem,
  StudentProfile,
  SubscriptionPlan,
  Team,
} from "./types";

const STORE_KEY = "ce_workspace_store_v1";

export interface WorkspaceStore {
  students: StudentProfile[];
  companies: CompanyProfile[];
  colleges: CollegeProfile[];
  departments: Department[];
  opportunities: Opportunity[];
  projects: ProjectItem[];
  applications: Application[];
  assessments: Assessment[];
  assessmentResults: AssessmentResult[];
  teams: Team[];
  notifications: NotificationItem[];
  subscriptions: SubscriptionPlan[];
  verifications: OrganisationVerification[];
  auditLogs: AuditLog[];
}

export function getInitialStore(): WorkspaceStore {
  return {
    students: DEMO_STUDENTS,
    companies: DEMO_COMPANIES,
    colleges: DEMO_COLLEGES,
    departments: DEMO_DEPARTMENTS,
    opportunities: DEMO_OPPORTUNITIES,
    projects: DEMO_PROJECTS,
    applications: DEMO_APPLICATIONS,
    assessments: DEMO_ASSESSMENTS,
    assessmentResults: DEMO_ASSESSMENT_RESULTS,
    teams: DEMO_TEAMS,
    notifications: DEMO_NOTIFICATIONS,
    subscriptions: DEMO_SUBSCRIPTIONS,
    verifications: DEMO_VERIFICATIONS,
    auditLogs: DEMO_AUDIT_LOGS,
  };
}

export function loadWorkspaceStore(): WorkspaceStore {
  if (typeof window === "undefined") return getInitialStore();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return getInitialStore();
    return { ...getInitialStore(), ...JSON.parse(raw) } as WorkspaceStore;
  } catch {
    return getInitialStore();
  }
}

export function saveWorkspaceStore(store: WorkspaceStore): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage limits
  }
}

export function resetWorkspaceStore(): WorkspaceStore {
  const initial = getInitialStore();
  saveWorkspaceStore(initial);
  return initial;
}
