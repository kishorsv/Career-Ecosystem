import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_BILLING_ADDONS,
  DEFAULT_PRICING_PLANS,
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
} from "@/lib/demo-data";
import type {
  Application,
  Assessment,
  AssessmentResult,
  AuditLog,
  BillingAddon,
  BillingSubscription,
  CareerAiJob,
  CareerAiUsageRecord,
  CareerLearningActivity,
  CareerPathway,
  CareerProgressEvent,
  CareerRecommendation,
  CareerSimulationRecord,
  CareerSkillGapRecord,
  CareerTwinChatMessage,
  CareerTwinProfile,
  CertificateItem,
  ExternalDataCacheRecord,
  CollegePartnership,
  CollegeProfile,
  CompanyProfile,
  CompanyTeamMember,
  Department,
  FacultyMember,
  InvoiceRecord,
  ModerationReport,
  NotificationItem,
  Opportunity,
  OrganisationVerification,
  PartnershipEnquiry,
  PaymentOrder,
  PlatformConfig,
  PricingPlan,
  ProjectItem,
  RefundRecord,
  Skill,
  StudentProfile,
  SubscriptionPlan,
  Team,
  User,
  UserActivityEvent,
  WebhookEventRecord,
} from "@/lib/types";

export interface StoredAuthRecord extends User {
  password_hash: string;
  email_verified: boolean;
}

export interface ServerDatabaseState {
  users: StoredAuthRecord[];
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
  pricingPlans: PricingPlan[];
  billingAddons: BillingAddon[];
  billingSubscriptions: BillingSubscription[];
  paymentOrders: PaymentOrder[];
  invoices: InvoiceRecord[];
  refunds: RefundRecord[];
  webhookEvents: WebhookEventRecord[];
  partnershipEnquiries: PartnershipEnquiry[];
  activityEvents: UserActivityEvent[];
  verifications: OrganisationVerification[];
  moderationReports: ModerationReport[];
  auditLogs: AuditLog[];
  platformConfig: PlatformConfig;
  careerTwinProfiles: CareerTwinProfile[];
  careerRecommendations: CareerRecommendation[];
  careerPathways: CareerPathway[];
  careerSimulationHistory: CareerSimulationRecord[];
  careerTwinChats: CareerTwinChatMessage[];
  careerSkillGaps: CareerSkillGapRecord[];
  careerLearningActivities: CareerLearningActivity[];
  careerProgressEvents: CareerProgressEvent[];
  careerAiUsage: CareerAiUsageRecord[];
  careerAiJobs: CareerAiJob[];
  externalDataCache: ExternalDataCacheRecord[];
  passwordResetRequests: Array<{
    token: string;
    email: string;
    expires_at: string;
  }>;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

const DEFAULT_DEMO_HASH = hashPassword("PilotDemo#2026");

function buildInitialServerDb(): ServerDatabaseState {
  return {
    users: DEMO_PLATFORM_USERS.map((u) => ({
      ...u,
      password_hash: DEFAULT_DEMO_HASH,
      email_verified: true,
    })),
    skillsCatalog: structuredClone(DEMO_SKILLS),
    students: structuredClone(DEMO_STUDENTS).map((st, idx) => ({
      ...st,
      career_interests:
        idx === 0
          ? ["Backend Systems", "Distributed APIs", "FinTech Infrastructure"]
          : idx === 1
            ? ["Data Engineering", "SQL Analytics"]
            : ["Full-Stack Web", "Developer Tooling"],
    })),
    companies: structuredClone(DEMO_COMPANIES),
    colleges: structuredClone(DEMO_COLLEGES),
    departments: structuredClone(DEMO_DEPARTMENTS),
    faculty: structuredClone(DEMO_FACULTY),
    partnerships: structuredClone(DEMO_PARTNERSHIPS),
    companyMembers: structuredClone(DEMO_COMPANY_MEMBERS),
    opportunities: structuredClone(DEMO_OPPORTUNITIES),
    projects: structuredClone(DEMO_PROJECTS),
    applications: structuredClone(DEMO_APPLICATIONS),
    assessments: structuredClone(DEMO_ASSESSMENTS),
    assessmentResults: structuredClone(DEMO_ASSESSMENT_RESULTS),
    certificates: structuredClone(DEMO_CERTIFICATES),
    teams: structuredClone(DEMO_TEAMS),
    notifications: structuredClone(DEMO_NOTIFICATIONS),
    subscriptions: structuredClone(DEMO_SUBSCRIPTIONS),
    pricingPlans: structuredClone(DEFAULT_PRICING_PLANS),
    billingAddons: structuredClone(DEFAULT_BILLING_ADDONS),
    billingSubscriptions: [
      {
        id: "bsub-stu-1",
        user_id: "usr-student-1",
        org_name: "Aarav Mehta",
        customer_type: "student",
        plan_slug: "student_free",
        plan_tier: "Free",
        billing_cycle: "monthly",
        amount_inr: 0,
        status: "active",
        cancel_at_period_end: false,
        current_period_start: "2026-12-01T00:00:00Z",
        current_period_end: "2027-01-01T00:00:00Z",
        renewal_date: "2027-01-01",
        provider: "razorpay_sandbox",
        is_demo_record: true,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
      },
      {
        id: "bsub-comp-1",
        user_id: "usr-company-1",
        org_id: "comp-1",
        org_name: "Aravind Mobility Labs (Sample)",
        customer_type: "company",
        plan_slug: "company_starter",
        plan_tier: "Starter",
        billing_cycle: "monthly",
        amount_inr: 4999,
        status: "trialing",
        cancel_at_period_end: false,
        trial_ends_at: "2027-01-10T00:00:00Z",
        current_period_start: "2026-12-27T00:00:00Z",
        current_period_end: "2027-01-10T00:00:00Z",
        renewal_date: "2027-01-10",
        provider: "razorpay_sandbox",
        is_demo_record: true,
        created_at: "2026-12-27T00:00:00Z",
        updated_at: "2026-12-27T00:00:00Z",
      },
      {
        id: "bsub-col-1",
        user_id: "usr-college-1",
        org_id: "col-1",
        org_name: "NIT Tiruchirappalli (Sample Pilot)",
        customer_type: "college",
        plan_slug: "college_campus",
        plan_tier: "Campus",
        billing_cycle: "annual",
        amount_inr: 120000,
        status: "active",
        cancel_at_period_end: false,
        current_period_start: "2026-07-10T00:00:00Z",
        current_period_end: "2027-07-10T00:00:00Z",
        renewal_date: "2027-07-10",
        provider: "razorpay_sandbox",
        is_demo_record: true,
        created_at: "2026-07-10T00:00:00Z",
        updated_at: "2026-07-10T00:00:00Z",
      },
    ],
    paymentOrders: [],
    invoices: [],
    refunds: [],
    webhookEvents: [],
    partnershipEnquiries: [],
    activityEvents: [],
    verifications: structuredClone(DEMO_VERIFICATIONS),
    moderationReports: structuredClone(DEMO_MODERATION_REPORTS),
    auditLogs: structuredClone(DEMO_AUDIT_LOGS),
    platformConfig: structuredClone(DEMO_PLATFORM_CONFIG),
    careerTwinProfiles: [],
    careerRecommendations: [],
    careerPathways: [],
    careerSimulationHistory: [],
    careerTwinChats: [],
    careerSkillGaps: [],
    careerLearningActivities: [],
    careerProgressEvents: [],
    careerAiUsage: [],
    careerAiJobs: [],
    externalDataCache: [],
    passwordResetRequests: [],
  };
}

let memoryStore: ServerDatabaseState | null = null;

function resolveDbFilePath(): string {
  if (process.env.CE_SERVER_DB_PATH) return process.env.CE_SERVER_DB_PATH;
  const dir = path.join(process.cwd(), ".ce-data");
  return path.join(dir, "server-db.json");
}

export function loadServerDb(): ServerDatabaseState {
  if (memoryStore) return memoryStore;
  const dbPath = resolveDbFilePath();
  try {
    if (fs.existsSync(/*turbopackIgnore: true*/ dbPath)) {
      const parsed = JSON.parse(
        fs.readFileSync(/*turbopackIgnore: true*/ dbPath, "utf8")
      ) as Partial<ServerDatabaseState>;
      memoryStore = { ...buildInitialServerDb(), ...parsed };
      return memoryStore;
    }
  } catch {
    // Re-seed if file unreadable or ephemeral fs unavailable
  }
  memoryStore = buildInitialServerDb();
  persistServerDb(memoryStore);
  return memoryStore;
}

export function persistServerDb(next: ServerDatabaseState): ServerDatabaseState {
  memoryStore = next;
  try {
    const dbPath = resolveDbFilePath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    fs.writeFileSync(dbPath, JSON.stringify(next, null, 2), "utf8");
  } catch {
    // Read-only serverless deployment uses in-memory/Supabase state
  }
  return next;
}

export function resetServerDb(): ServerDatabaseState {
  const fresh = buildInitialServerDb();
  return persistServerDb(fresh);
}

export function sanitizeUser(record: StoredAuthRecord): User {
  return {
    id: record.id,
    email: record.email,
    full_name: record.full_name,
    role: record.role,
    is_active: record.is_active,
    is_adult_verified: record.is_adult_verified,
    consent_accepted: record.consent_accepted,
    verification_status: record.verification_status,
    created_at: record.created_at,
  };
}
