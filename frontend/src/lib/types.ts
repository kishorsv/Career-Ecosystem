export type UserRole = "student" | "company" | "college" | "admin";

export type VerificationStatus = "pending" | "verified" | "rejected" | "under_review";

export type OpportunityType = "internship" | "job" | "project";

export type ApplicationStatus =
  | "submitted"
  | "under_review"
  | "shortlisted"
  | "assessment_assigned"
  | "interview_scheduled"
  | "offered"
  | "rejected"
  | "withdrawn";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  is_adult_verified: boolean;
  consent_accepted: boolean;
  verification_status: VerificationStatus;
  created_at: string;
}

export interface AuthSession {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Skill {
  id: string;
  name: string;
  category: string;
  description?: string;
}

export interface StudentSkill {
  id: string;
  student_id: string;
  skill_id: string;
  skill_name: string;
  category: string;
  proficiency_level: "beginner" | "intermediate" | "advanced" | "verified";
  verified_score: number;
  evidence_count: number;
  is_verified: boolean;
}

export interface WorkEvidence {
  id: string;
  student_id: string;
  title: string;
  evidence_type: "project" | "assessment" | "achievement" | "review" | "endorsement" | "file";
  summary: string;
  artifact_url?: string;
  repo_url?: string;
  skills_demonstrated: string[];
  reviewer_name?: string;
  reviewer_role?: string;
  reviewer_org?: string;
  rating?: number;
  verified: boolean;
  visibility: "public" | "employers_and_colleges" | "private";
  created_at: string;
}

export interface Endorsement {
  id: string;
  student_id: string;
  endorser_name: string;
  endorser_role: string;
  endorser_org: string;
  endorser_type: "company" | "college" | "faculty";
  skill_tags: string[];
  comment: string;
  rating: number;
  visibility: "public" | "private";
  created_at: string;
}

export interface StudentProfile {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  headline: string;
  bio: string;
  college_id?: string;
  college_name: string;
  department_name: string;
  programme: string;
  graduation_year: number;
  cgpa?: number;
  city: string;
  country: string;
  passport_slug: string;
  resume_url?: string;
  github_url?: string;
  linkedin_url?: string;
  readiness_score: number;
  passport_public: boolean;
  career_interests?: string[];
  privacy_settings: {
    show_email: boolean;
    show_cgpa: boolean;
    show_assessments: boolean;
    show_reviews: boolean;
    show_endorsements: boolean;
  };
  skills: StudentSkill[];
  evidence: WorkEvidence[];
  endorsements: Endorsement[];
}

export interface CompanyProfile {
  id: string;
  user_id: string;
  company_name: string;
  industry: string;
  city: string;
  country: string;
  website: string;
  size_band: string;
  description: string;
  verification_status: VerificationStatus;
  verified_badge: boolean;
  active_opportunities_count: number;
}

export interface CollegeProfile {
  id: string;
  user_id: string;
  institution_name: string;
  aishe_or_code: string;
  city: string;
  state: string;
  country: string;
  website: string;
  accreditation: string;
  verification_status: VerificationStatus;
  total_students: number;
  placement_rate: number;
}

export interface Department {
  id: string;
  college_id: string;
  name: string;
  code: string;
  head_name: string;
  programme_level: "Undergraduate" | "Postgraduate" | "Diploma" | "Integrated";
  student_count: number;
  placed_count: number;
}

export interface Opportunity {
  id: string;
  company_id: string;
  company_name: string;
  company_verified: boolean;
  title: string;
  opportunity_type: OpportunityType;
  location: string;
  work_mode: "Remote" | "Hybrid" | "On-site";
  stipend_or_ctc: string;
  duration: string;
  required_skills: string[];
  description: string;
  problem_statement?: string;
  status: "open" | "paused" | "closed" | "flagged";
  moderation_status: "approved" | "pending" | "flagged";
  applicants_count: number;
  deadline: string;
  created_at: string;
  is_featured?: boolean;
  is_sponsored?: boolean;
  sponsorship_label?: string;
  listing_fee_inr?: number;
  boost_expires_at?: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  owner_id: string;
  owner_name: string;
  company_name?: string;
  category: string;
  difficulty: "Starter" | "Intermediate" | "Industry Live";
  status: "open" | "in_progress" | "submitted" | "verified";
  tech_stack: string[];
  description: string;
  deliverables: string[];
  repo_url?: string;
  demo_url?: string;
  review_score?: number;
  review_feedback?: string;
  created_at: string;
}

export interface Application {
  id: string;
  opportunity_id: string;
  opportunity_title: string;
  opportunity_type: OpportunityType;
  company_name: string;
  student_id: string;
  student_name: string;
  student_college: string;
  status: ApplicationStatus;
  skill_match_pct: number;
  cover_note: string;
  interview_at?: string;
  interview_link?: string;
  reviewer_notes?: string;
  created_at: string;
}

export interface AssessmentQuestion {
  id: string;
  prompt: string;
  options: string[];
  correct_index: number;
}

export interface Assessment {
  id: string;
  title: string;
  skill_category: string;
  difficulty: "Foundation" | "Intermediate" | "Advanced";
  duration_minutes: number;
  company_name?: string;
  pass_score: number;
  questions: AssessmentQuestion[];
}

export interface AssessmentResult {
  id: string;
  assessment_id: string;
  assessment_title: string;
  student_id: string;
  score: number;
  passed: boolean;
  submitted_at: string;
}

export interface Team {
  id: string;
  name: string;
  project_id?: string;
  project_title: string;
  focus_area: string;
  max_members: number;
  members: Array<{
    user_id: string;
    name: string;
    role_in_team: string;
  }>;
  tasks: Array<{
    id: string;
    title: string;
    done: boolean;
    assignee: string;
  }>;
  peer_feedback?: Array<{
    id: string;
    author_name: string;
    recipient_name: string;
    rubric_dimension: string;
    comment: string;
    created_at: string;
  }>;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  category: "application" | "verification" | "assessment" | "review" | "system";
  is_read: boolean;
  created_at: string;
}

export interface SubscriptionPlan {
  id: string;
  org_name: string;
  org_type: "student" | "company" | "college";
  plan_tier: string;
  billing_cycle: "monthly" | "annual";
  amount_inr: number;
  status: "active" | "trialing" | "past_due" | "cancelled";
  renewal_date: string;
}

export type PlanAudience = "student" | "company" | "college";

export interface PricingPlan {
  id: string;
  slug: string;
  audience: PlanAudience;
  tier_name: string;
  tagline: string;
  monthly_price_inr: number;
  annual_price_inr: number;
  currency: "INR";
  trial_days: number;
  is_featured: boolean;
  is_active: boolean;
  sort_order: number;
  limits: {
    ai_mentor_hourly?: number;
    max_listings?: number;
    featured_slots?: number;
    sponsored_challenges?: number;
    team_seats?: number;
    max_students?: number;
    max_campuses?: number;
    custom_themes?: boolean;
    export_pdf?: boolean;
    custom_integrations?: boolean;
  };
  features: string[];
  updated_at: string;
}

export interface BillingAddon {
  key: "featured_listing" | "sponsored_challenge" | "college_analytics_pack";
  audience: "company" | "college";
  title: string;
  description: string;
  price_inr: number;
  currency: "INR";
  duration_days: number;
  sponsorship_label?: string;
  is_active: boolean;
}

export interface BillingSubscription {
  id: string;
  user_id: string;
  org_id?: string;
  org_name: string;
  customer_type: PlanAudience;
  plan_slug: string;
  plan_tier: string;
  billing_cycle: "monthly" | "annual";
  amount_inr: number;
  status: "active" | "trialing" | "past_due" | "cancelled" | "expired";
  cancel_at_period_end: boolean;
  trial_ends_at?: string;
  current_period_start: string;
  current_period_end: string;
  renewal_date: string;
  provider: "razorpay" | "razorpay_sandbox";
  provider_subscription_id?: string;
  is_demo_record: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaymentOrder {
  id: string;
  order_id: string;
  idempotency_key: string;
  subscription_id?: string;
  user_id: string;
  customer_name: string;
  customer_type: PlanAudience;
  purpose: "subscription" | "featured_listing" | "sponsored_challenge" | "analytics_addon";
  plan_slug?: string;
  addon_key?: BillingAddon["key"];
  opportunity_id?: string;
  billing_cycle?: "monthly" | "annual";
  description: string;
  subtotal_inr: number;
  gst_rate_pct: number;
  gst_inr: number;
  total_inr: number;
  amount_paise: number;
  currency: "INR";
  status: "created" | "paid" | "failed" | "refunded" | "cancelled";
  provider: "razorpay" | "razorpay_sandbox";
  provider_payment_id?: string;
  provider_signature_verified: boolean;
  failure_reason?: string;
  is_sandbox: boolean;
  created_at: string;
  paid_at?: string;
}

export interface InvoiceRecord {
  id: string;
  invoice_number: string;
  order_id: string;
  user_id: string;
  customer_name: string;
  customer_type: PlanAudience;
  line_item: string;
  subtotal_inr: number;
  gst_rate_pct: number;
  gst_inr: number;
  total_inr: number;
  currency: "INR";
  status: "paid" | "refunded" | "void";
  is_sandbox: boolean;
  issued_at: string;
}

export interface RefundRecord {
  id: string;
  refund_id: string;
  order_id: string;
  payment_id?: string;
  amount_inr: number;
  reason: string;
  status: "initiated" | "processed" | "failed";
  requested_by: string;
  is_sandbox: boolean;
  created_at: string;
}

export interface WebhookEventRecord {
  event_id: string;
  event_type: string;
  provider: "razorpay";
  signature_valid: boolean;
  payload_summary: string;
  processed_at: string;
}

export interface AdminRevenueMetrics {
  verified_live_revenue_inr: number;
  sandbox_revenue_inr: number;
  refunded_amount_inr: number;
  net_verified_inr: number;
  mrr_inr: number;
  active_subscriptions: number;
  trialing_subscriptions: number;
  cancelled_subscriptions: number;
  past_due_subscriptions: number;
  paid_orders_count: number;
  failed_payments_count: number;
  refund_count: number;
  demo_seed_subscriptions_count: number;
  plan_distribution: Array<{ plan: string; audience: PlanAudience; count: number; mrr_inr: number }>;
  customer_growth: Array<{ month: string; customers: number; verified_orders: number }>;
  live_payments_enabled: boolean;
  provider_mode: "razorpay_live" | "razorpay_test" | "razorpay_sandbox_local";
}

export type PartnershipType =
  | "college"
  | "startup"
  | "company"
  | "mentor"
  | "sponsor"
  | "demo"
  | "contact";

export type PartnershipStage =
  | "new"
  | "contacted"
  | "discovery_call"
  | "pilot_proposed"
  | "active_partner"
  | "declined";

export interface PartnershipEnquiry {
  id: string;
  reference_id: string;
  enquiry_type: PartnershipType;
  stage: PartnershipStage;
  full_name: string;
  email: string;
  organisation_name: string;
  city: string;
  role_title: string;
  cohort_or_team_size: string;
  target_timeline: string;
  source_channel: string;
  message: string;
  owner_email: string;
  crm_notes: string;
  consent_accepted: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserActivityEvent {
  user_id: string;
  event_type: string;
  occurred_at: string;
}

export interface GrowthAnalyticsMetrics {
  registered_users: number;
  verified_users: number;
  active_students: number;
  active_companies: number;
  published_opportunities: number;
  applications_count: number;
  projects_started: number;
  projects_completed: number;
  returning_users: number;
  paid_conversions: number;
  customer_retention_pct: number;
  seeded_baseline_users: number;
  non_seeded_users: number;
  partnerships_total: number;
  partnerships_by_type: Array<{ type: PartnershipType; count: number }>;
  partnerships_by_stage: Array<{ stage: PartnershipStage; count: number }>;
  definitions: Record<string, string>;
}

export interface OrganisationVerification {
  id: string;
  org_id: string;
  org_name: string;
  org_type: "company" | "college" | "student";
  registration_number: string;
  domain: string;
  document_url: string;
  status: VerificationStatus;
  notes?: string;
  submitted_at: string;
}

export interface AuditLog {
  id: string;
  actor_email: string;
  actor_role: UserRole;
  action: string;
  target_type: string;
  target_id: string;
  details: string;
  ip_address: string;
  created_at: string;
}

export interface CertificateItem {
  id: string;
  student_id: string;
  title: string;
  issuer: string;
  category: "technical" | "capstone" | "hackathon" | "certification";
  credential_url: string;
  issued_date: string;
  verified: boolean;
}

export interface CompanyTeamMember {
  id: string;
  company_id: string;
  full_name: string;
  email: string;
  title: string;
  permission: "owner" | "recruiter" | "reviewer";
  active: boolean;
}

export interface FacultyMember {
  id: string;
  college_id: string;
  full_name: string;
  email: string;
  department: string;
  designation: string;
  endorsements_issued: number;
  active: boolean;
}

export interface CollegePartnership {
  id: string;
  college_id: string;
  company_name: string;
  industry: string;
  mou_status: "active" | "in_discussion" | "pending";
  open_roles_count: number;
  students_hired: number;
  coordinator: string;
  updated_at: string;
}

export interface ModerationReport {
  id: string;
  reporter_email: string;
  target_type: "opportunity" | "project" | "user" | "review";
  target_id: string;
  target_label: string;
  reason: string;
  severity: "low" | "medium" | "high";
  status: "open" | "resolved" | "dismissed";
  resolution_note?: string;
  created_at: string;
}

export interface PlatformConfig {
  pilot_region: string;
  min_age_years: number;
  max_upload_mb: number;
  rate_limit_rpm: number;
  require_org_verification: boolean;
  allow_public_passports: boolean;
  maintenance_notice: string;
}

export interface ReadinessDimension {
  key: string;
  label: string;
  score: number;
  weightPct: number;
  evidenceSummary: string;
  formulaNote: string;
}

export interface IndustryReadinessBreakdown {
  overallScore: number;
  jobReadyClaimed: boolean;
  readinessLabel: string;
  transparencyNote: string;
  dimensions: ReadinessDimension[];
}

export interface AiMentorResult {
  mode: string;
  targetRole: string;
  source: "ai_model" | "deterministic_fallback";
  aiGeneratedLabel: string;
  disclaimer: string;
  verifiedPassportFacts: string[];
  recommendations: Array<{
    category: "Career Path" | "Learning Resource" | "Project Build" | "Interview Prep" | "Skill Requirement";
    title: string;
    detail: string;
    aiGenerated: true;
  }>;
  nextAction: string;
}

export type CareerRecommendationType =
  | "pathway"
  | "skill_gap"
  | "learning"
  | "project"
  | "development";

export type CareerRecommendationConfidence =
  | "evidence_backed"
  | "high_alignment"
  | "moderate_alignment"
  | "exploratory";

export type CareerRecommendationStatus =
  | "active"
  | "saved"
  | "completed"
  | "dismissed";

export interface CareerTwinProfile {
  id: string;
  user_id: string;
  career_interests: string[];
  career_goals: string[];
  current_profile_summary: string;
  last_generated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CareerRecommendation {
  id: string;
  user_id: string;
  recommendation_type: CareerRecommendationType;
  title: string;
  description: string;
  reasoning: string;
  supporting_evidence: string[];
  next_action?: string;
  limitations?: string;
  confidence_label: CareerRecommendationConfidence;
  status: CareerRecommendationStatus;
  source: "ai_model" | "deterministic_fallback";
  created_at: string;
}

export interface CareerPathwayMilestone {
  id: string;
  title: string;
  category: "learning" | "project" | "assessment" | "goal";
  skill_focus: string;
  description: string;
  completed: boolean;
  completed_at?: string | null;
}

export interface CareerPathway {
  id: string;
  user_id: string;
  career_title: string;
  required_skills: string[];
  recommended_projects: Array<{
    title: string;
    difficulty: string;
    outcome: string;
  }>;
  milestones: CareerPathwayMilestone[];
  pathway_status: "explored" | "active" | "paused" | "archived";
  alignment_pct: number;
  source: "ai_model" | "deterministic_fallback";
  created_at: string;
  updated_at: string;
}

export interface CareerSimulationPathwayComparison {
  pathway_id: string;
  pathway_title: string;
  coverage_pct: number;
  verified_coverage_pct: number;
  matched_skills: string[];
  missing_skills: string[];
  suggested_milestones: string[];
  suggested_projects: string[];
  learning_focus: string;
  disclaimer: string;
}

export interface CareerSimulationRecord {
  id: string;
  user_id: string;
  simulation_name: string;
  selected_pathway: string;
  input_snapshot: {
    skills_count: number;
    verified_skills_count: number;
    verified_evidence_count: number;
    career_interests: string[];
    career_goals: string[];
    compared_pathways: string[];
  };
  generated_result: {
    comparisons: CareerSimulationPathwayComparison[];
    summary: string;
    source: "ai_model" | "deterministic_fallback";
    disclaimer: string;
  };
  created_at: string;
}

export interface CareerTwinChatMessage {
  id: string;
  user_id: string;
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  citations?: string[];
  source?: "ai_model" | "deterministic_fallback";
  created_at: string;
}

export type CareerTwinSkillStatus =
  | "verified"
  | "assessed"
  | "self_reported"
  | "developing"
  | "recommended";

export interface CareerTwinSkillNode {
  id: string;
  name: string;
  category: string;
  status: CareerTwinSkillStatus;
  score: number | null;
  evidence_count: number;
  explanation: string;
  next_step: string;
  linked_artifacts: string[];
}

export type CareerPathwayStageKey =
  | "current_profile"
  | "required_skills"
  | "learning_activities"
  | "practical_projects"
  | "career_milestones"
  | "career_opportunities";

export interface CareerPathwayGraphNode {
  id: string;
  stage: CareerPathwayStageKey;
  stage_label: string;
  title: string;
  subtitle: string;
  status: "verified" | "in_progress" | "recommended" | "missing_data";
  explanation: string;
  evidence_refs: string[];
  milestone_id?: string;
  pathway_id?: string;
  completed?: boolean;
}

export interface CareerTwinTimelineEvent {
  id: string;
  stage: "profile" | "learning" | "project" | "assessment" | "goal";
  title: string;
  detail: string;
  date_label: string;
  status: "completed" | "in_progress" | "upcoming";
  evidence_backed: boolean;
}

export interface CareerSkillGapRecord {
  id: string;
  user_id: string;
  pathway_title: string;
  skill_name: string;
  current_score: number | null;
  evidence_status: "verified" | "assessed" | "self_reported" | "missing";
  priority: "high" | "medium" | "low";
  gap_reason: string;
  next_action: string;
  limitations: string;
  source: "ai_model" | "deterministic_fallback";
  updated_at: string;
}

export interface CareerLearningActivity {
  id: string;
  user_id: string;
  pathway_id?: string | null;
  title: string;
  skill_focus: string;
  activity_type: "course" | "reading" | "practice" | "project" | "assessment";
  provider_name: string;
  resource_url?: string;
  status: "planned" | "in_progress" | "completed";
  verification_state: "self_reported" | "pending_review" | "verified";
  evidence_note?: string;
  source_name?: string;
  retrieved_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CareerProgressEvent {
  id: string;
  user_id: string;
  event_type:
    | "profile_updated"
    | "goals_updated"
    | "twin_generated"
    | "learning_completed"
    | "evidence_submitted"
    | "milestone_completed"
    | "assessment_submitted"
    | "github_synced"
    | "simulation_saved";
  title: string;
  detail: string;
  evidence_verified: boolean;
  source_table?: string;
  source_id?: string;
  occurred_at: string;
}

export interface CareerAiUsageRecord {
  id: string;
  user_id: string;
  operation: "generate" | "chat" | "simulate" | "pathway" | "skill_gap";
  provider: string;
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  estimated_cost_usd: number;
  latency_ms: number;
  status: "success" | "provider_error" | "timeout" | "rate_limited" | "validation_error";
  error_code?: string;
  idempotency_key?: string;
  created_at: string;
}

export interface CareerAiJob {
  id: string;
  user_id: string;
  job_type: "generate_twin" | "refresh_pathways" | "github_sync";
  idempotency_key: string;
  status: "queued" | "processing" | "completed" | "failed_retryable" | "dead_letter";
  payload: Record<string, unknown>;
  result_summary?: Record<string, unknown> | null;
  attempts: number;
  max_attempts: number;
  last_error?: string;
  next_retry_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExternalDataCacheRecord {
  cache_key: string;
  provider: string;
  source_name: string;
  source_url: string;
  payload: Record<string, unknown>;
  http_status: number;
  retrieved_at: string;
  expires_at: string;
}

export interface ExternalIntegrationStatus {
  id: string;
  name: string;
  category: "code_portfolio" | "learning" | "jobs" | "skills_taxonomy" | "labour_market";
  status: "active_public" | "active_authenticated" | "not_configured";
  requires_env: string[];
  documentation_url: string;
  note: string;
}

export interface GitHubSyncSummary {
  username: string;
  profile_url: string;
  public_repos_count: number;
  followers_count: number;
  top_languages: Array<{ language: string; repo_count: number }>;
  repositories: Array<{
    name: string;
    html_url: string;
    description: string;
    language: string;
    stars: number;
    updated_at: string;
  }>;
  source_name: string;
  retrieved_at: string;
  expires_at: string;
  from_cache: boolean;
  disclaimer: string;
}

export interface CareerTwinSnapshot {
  profile: CareerTwinProfile;
  source_student: {
    id: string;
    full_name: string;
    headline: string;
    college_name: string;
    department_name: string;
    readiness_score: number;
    has_bio: boolean;
    has_github: boolean;
    has_resume: boolean;
    github_url?: string;
  };
  ai_disclosure: {
    label: string;
    disclaimer: string;
    provider_mode: "ai_model" | "deterministic_fallback";
    provider_health: "healthy" | "degraded" | "open_circuit" | "unconfigured";
  };
  needs_refresh?: boolean;
  missing_profile_prompts: string[];
  overview: {
    strengths: Array<{ label: string; basis: string; evidence_backed: boolean }>;
    development_areas: Array<{ label: string; reason: string; priority: "high" | "medium" }>;
    recommended_directions: Array<{
      title: string;
      alignment_pct: number;
      rationale: string;
    }>;
    evidence_achievements: Array<{
      id: string;
      title: string;
      type: string;
      reviewer?: string;
      verified: boolean;
      date: string;
    }>;
  };
  recommendations: CareerRecommendation[];
  pathways: CareerPathway[];
  pathway_graph: {
    active_pathway_title: string;
    nodes: CareerPathwayGraphNode[];
    stages: Array<{ key: CareerPathwayStageKey; label: string }>;
  };
  skills_network: CareerTwinSkillNode[];
  skill_gaps?: CareerSkillGapRecord[];
  learning_activities?: CareerLearningActivity[];
  progress_events?: CareerProgressEvent[];
  timeline: CareerTwinTimelineEvent[];
  simulations: CareerSimulationRecord[];
  chat_history: CareerTwinChatMessage[];
  ai_usage_summary?: {
    total_calls: number;
    total_tokens: number;
    estimated_cost_usd: number;
    failed_calls: number;
  };
  pending_jobs?: CareerAiJob[];
  external_integrations?: ExternalIntegrationStatus[];
  github_sync?: GitHubSyncSummary | null;
  pagination?: {
    recommendations: { page: number; limit: number; total: number; total_pages: number };
    simulations: { page: number; limit: number; total: number; total_pages: number };
    chat_history: { page: number; limit: number; total: number; total_pages: number };
  };
  usage: {
    remaining: number;
    limit_per_hour: number;
  };
}
