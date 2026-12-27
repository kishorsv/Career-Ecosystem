import {
  DEMO_APPLICATIONS,
  DEMO_ASSESSMENTS,
  DEMO_ASSESSMENT_RESULTS,
  DEMO_AUDIT_LOGS,
  DEMO_CERTIFICATES,
  DEMO_COLLEGES,
  DEMO_COMPANIES,
  DEMO_COMPANY_MEMBERS,
  DEMO_DEPARTMENTS,
  DEMO_FACULTY,
  DEMO_MODERATION_REPORTS,
  DEMO_NOTIFICATIONS,
  DEMO_OPPORTUNITIES,
  DEMO_PARTNERSHIPS,
  DEMO_PLATFORM_CONFIG,
  DEMO_PLATFORM_USERS,
  DEMO_PROJECTS,
  DEMO_SKILLS,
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
  CertificateItem,
  CollegePartnership,
  CollegeProfile,
  CompanyProfile,
  CompanyTeamMember,
  Department,
  FacultyMember,
  ModerationReport,
  NotificationItem,
  Opportunity,
  OrganisationVerification,
  PlatformConfig,
  ProjectItem,
  Skill,
  StudentProfile,
  SubscriptionPlan,
  Team,
  User,
} from "./types";

const STORE_KEY = "ce_workspace_store_v2";

export interface WorkspaceStore {
  users: User[];
  skillsCatalog: Skill[];
  students: StudentProfile[];
  companies: CompanyProfile[];
  colleges: CollegeProfile[];
  departments: Department[];
  faculty: FacultyMember[];
  partnerships: CollegePartnership[];
  companyMembers: CompanyTeamMember[];
  opportunities: Opportunity[];
  projects: ProjectItem[];
  applications: Application[];
  assessments: Assessment[];
  assessmentResults: AssessmentResult[];
  certificates: CertificateItem[];
  teams: Team[];
  notifications: NotificationItem[];
  subscriptions: SubscriptionPlan[];
  verifications: OrganisationVerification[];
  moderationReports: ModerationReport[];
  auditLogs: AuditLog[];
  platformConfig: PlatformConfig;
}

export function getInitialStore(): WorkspaceStore {
  return {
    users: DEMO_PLATFORM_USERS,
    skillsCatalog: DEMO_SKILLS,
    students: DEMO_STUDENTS,
    companies: DEMO_COMPANIES,
    colleges: DEMO_COLLEGES,
    departments: DEMO_DEPARTMENTS,
    faculty: DEMO_FACULTY,
    partnerships: DEMO_PARTNERSHIPS,
    companyMembers: DEMO_COMPANY_MEMBERS,
    opportunities: DEMO_OPPORTUNITIES,
    projects: DEMO_PROJECTS,
    applications: DEMO_APPLICATIONS,
    assessments: DEMO_ASSESSMENTS,
    assessmentResults: DEMO_ASSESSMENT_RESULTS,
    certificates: DEMO_CERTIFICATES,
    teams: DEMO_TEAMS,
    notifications: DEMO_NOTIFICATIONS,
    subscriptions: DEMO_SUBSCRIPTIONS,
    verifications: DEMO_VERIFICATIONS,
    moderationReports: DEMO_MODERATION_REPORTS,
    auditLogs: DEMO_AUDIT_LOGS,
    platformConfig: DEMO_PLATFORM_CONFIG,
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
