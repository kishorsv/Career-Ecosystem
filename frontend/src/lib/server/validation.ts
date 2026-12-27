import { z } from "zod";
import { isSafeExternalUrl } from "@/lib/server/security";

const safeUrlField = (maxLen = 400) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .refine((v) => isSafeExternalUrl(v), {
      message: "URL must use http://, https://, or a relative / path.",
    });

export const SELF_REGISTER_ROLES = ["student", "company", "college"] as const;
export const ALL_ROLES = ["student", "company", "college", "admin"] as const;

export const RegisterSchema = z.object({
  full_name: z.string().trim().min(2, "Full name must be at least 2 characters").max(160),
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  role: z.string().trim().toLowerCase(),
  organisation_name: z.string().trim().max(200).optional(),
  city: z.string().trim().max(120).optional().default("Bengaluru"),
  career_interests: z.array(z.string().trim().max(80)).max(8).optional().default([]),
  is_adult_verified: z.boolean().refine((v) => v === true, {
    message: "Initial pilot requires confirmation that you are aged 18 or older.",
  }),
  consent_accepted: z.boolean().refine((v) => v === true, {
    message: "Privacy and work-evidence consent must be accepted.",
  }),
});

export const LoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
});

export const PasswordResetRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid account email").toLowerCase(),
});

export const ProfileUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(160).optional(),
  headline: z.string().trim().max(240).optional(),
  bio: z.string().trim().max(2000).optional(),
  college_name: z.string().trim().max(200).optional(),
  department_name: z.string().trim().max(160).optional(),
  programme: z.string().trim().max(160).optional(),
  graduation_year: z.number().int().min(2000).max(2045).optional(),
  cgpa: z.number().min(0).max(10).optional(),
  city: z.string().trim().max(120).optional(),
  country: z.string().trim().max(80).optional(),
  github_url: safeUrlField(400).optional(),
  linkedin_url: safeUrlField(400).optional(),
  resume_url: safeUrlField(400).optional(),
  career_interests: z.array(z.string().trim().max(80)).max(10).optional(),
  company_name: z.string().trim().min(2).max(200).optional(),
  industry: z.string().trim().max(160).optional(),
  website: z.string().trim().max(255).optional(),
  size_band: z.string().trim().max(60).optional(),
  description: z.string().trim().max(3000).optional(),
  institution_name: z.string().trim().min(2).max(200).optional(),
  aishe_or_code: z.string().trim().max(80).optional(),
  state: z.string().trim().max(120).optional(),
  accreditation: z.string().trim().max(160).optional(),
});

export const SkillAddSchema = z.object({
  skill_name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(100),
  proficiency_level: z.enum(["beginner", "intermediate", "advanced"]).default("intermediate"),
});

export const OpportunityCreateSchema = z.object({
  title: z.string().trim().min(4).max(200),
  opportunity_type: z.enum(["internship", "job", "project"]),
  location: z.string().trim().min(2).max(140),
  work_mode: z.enum(["Remote", "Hybrid", "On-site"]),
  stipend_or_ctc: z.string().trim().min(2).max(120),
  duration: z.string().trim().min(2).max(80),
  required_skills: z.array(z.string().trim().min(1)).min(1).max(12),
  description: z.string().trim().min(15).max(4000),
  problem_statement: z.string().trim().max(4000).optional(),
  deadline: z.string().trim().min(4).max(32),
});

export const ProblemProposalSchema = z.object({
  problem_id: z.string().trim().min(2),
  title: z.string().trim().min(4).max(200),
  summary: z.string().trim().min(15).max(3000),
  repo_url: safeUrlField(400).optional().default(""),
  demo_url: safeUrlField(400).optional().default(""),
  team_id: z.string().trim().optional(),
  deliverables: z.array(z.string().trim().min(2)).max(12).optional().default(["Repository submission"]),
  tech_stack: z.array(z.string().trim().min(1)).max(10).optional().default([]),
});

export const ApplicationCreateSchema = z.object({
  opportunity_id: z.string().trim().min(2),
  cover_note: z.string().trim().min(15).max(3000),
});

export const ApplicationUpdateSchema = z.object({
  application_id: z.string().trim().min(2),
  status: z.enum([
    "submitted",
    "under_review",
    "shortlisted",
    "assessment_assigned",
    "interview_scheduled",
    "offered",
    "rejected",
    "withdrawn",
  ]),
  reviewer_notes: z.string().trim().max(2000).optional(),
  interview_at: z.string().trim().max(64).optional(),
  interview_link: z.string().trim().max(400).optional(),
});

export const PassportPrivacySchema = z.object({
  passport_public: z.boolean().optional(),
  show_email: z.boolean().optional(),
  show_cgpa: z.boolean().optional(),
  show_assessments: z.boolean().optional(),
  show_reviews: z.boolean().optional(),
  show_endorsements: z.boolean().optional(),
});

export const EvidenceCreateSchema = z.object({
  title: z.string().trim().min(3).max(200),
  evidence_type: z.enum(["project", "assessment", "achievement", "file"]).default("project"),
  summary: z.string().trim().min(10).max(3000),
  repo_url: safeUrlField(400).optional(),
  artifact_url: safeUrlField(400).optional(),
  skills_demonstrated: z.array(z.string().trim().min(1)).min(1).max(10),
  visibility: z.enum(["public", "employers_and_colleges", "private"]).default("public"),
});

export const ReviewSubmitSchema = z.object({
  project_id: z.string().trim().min(2),
  rating: z.number().min(1).max(5),
  feedback: z.string().trim().min(10).max(2000),
  recognised: z.boolean().optional().default(true),
});

export const EndorsementSchema = z.object({
  student_id: z.string().trim().min(2),
  skill_tags: z.array(z.string().trim().min(1)).min(1).max(8),
  comment: z.string().trim().min(10).max(2000),
  rating: z.number().int().min(1).max(5).default(5),
});

export const AssessmentCreateSchema = z.object({
  title: z.string().trim().min(4).max(200),
  skill_category: z.string().trim().min(2).max(120),
  difficulty: z.enum(["Foundation", "Intermediate", "Advanced"]).default("Intermediate"),
  duration_minutes: z.number().int().min(5).max(180).default(20),
  pass_score: z.number().int().min(1).max(100).default(70),
  questions: z
    .array(
      z.object({
        prompt: z.string().trim().min(8).max(1000),
        options: z.array(z.string().trim().min(1)).min(2).max(6),
        correct_index: z.number().int().min(0).max(5),
      })
    )
    .min(1)
    .max(30),
});

export const AssessmentSubmitSchema = z.object({
  assessment_id: z.string().trim().min(2),
  answers: z.record(z.string(), z.number().int().min(0).max(5)),
});

export const TeamCreateSchema = z.object({
  name: z.string().trim().min(3).max(160),
  project_title: z.string().trim().min(3).max(200),
  focus_area: z.string().trim().min(2).max(160),
  max_members: z.number().int().min(2).max(12).default(4),
});

export const TeamActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("toggle_join"), team_id: z.string().min(2) }),
  z.object({
    action: z.literal("add_task"),
    team_id: z.string().min(2),
    title: z.string().trim().min(3).max(240),
  }),
  z.object({
    action: z.literal("toggle_task"),
    team_id: z.string().min(2),
    task_id: z.string().min(2),
  }),
  z.object({
    action: z.literal("peer_feedback"),
    team_id: z.string().min(2),
    recipient_name: z.string().trim().min(2).max(160),
    rubric_dimension: z.enum([
      "Code & Architecture Quality",
      "Communication & Documentation",
      "Reliability & Testing",
      "Problem Solving",
    ]),
    comment: z.string().trim().min(10).max(1000),
  }),
]);

export const AiMentorRequestSchema = z.object({
  mode: z.enum([
    "career_paths",
    "learning_resources",
    "project_suggestions",
    "interview_prep",
    "role_breakdown",
    "chat",
  ]),
  target_role: z.string().trim().min(2).max(120).default("Backend Systems Engineer"),
  interests: z.array(z.string().trim().max(80)).max(8).optional().default([]),
  prompt: z.string().trim().min(3).max(1500),
});

export const ALLOWED_BUCKETS = [
  "profile-images",
  "project-documents",
  "certificates",
  "portfolio-attachments",
  "verification-documents",
] as const;

export type StorageBucket = (typeof ALLOWED_BUCKETS)[number];

const IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const DOC_MIMES = new Set([
  "application/pdf",
  "text/plain",
  "text/markdown",
  "application/zip",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const VERIFY_MIMES = new Set(["application/pdf", "image/jpeg", "image/png"]);

const BLOCKED_EXTENSIONS = new Set([
  ".exe",
  ".bat",
  ".cmd",
  ".ps1",
  ".sh",
  ".js",
  ".mjs",
  ".ts",
  ".html",
  ".htm",
  ".svg",
  ".php",
  ".dll",
]);

export function validateUploadFile(
  bucket: string,
  filename: string,
  mimeType: string,
  sizeBytes: number
): { valid: boolean; error?: string; safeFilename?: string } {
  if (!ALLOWED_BUCKETS.includes(bucket as StorageBucket)) {
    return { valid: false, error: `Unsupported storage bucket "${bucket}".` };
  }
  const cleanName = filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  const dotIdx = cleanName.lastIndexOf(".");
  const ext = dotIdx >= 0 ? cleanName.slice(dotIdx).toLowerCase() : "";
  if (!ext || BLOCKED_EXTENSIONS.has(ext)) {
    return { valid: false, error: `File extension "${ext || "unknown"}" is not permitted.` };
  }

  const maxBytes =
    bucket === "profile-images"
      ? 5 * 1024 * 1024
      : Number(process.env.UPLOAD_MAX_BYTES || 10 * 1024 * 1024);
  if (sizeBytes <= 0 || sizeBytes > maxBytes) {
    return {
      valid: false,
      error: `File size must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    };
  }

  const allowedSet =
    bucket === "profile-images"
      ? IMAGE_MIMES
      : bucket === "verification-documents"
        ? VERIFY_MIMES
        : DOC_MIMES;
  if (!allowedSet.has(mimeType.toLowerCase())) {
    return {
      valid: false,
      error: `MIME type "${mimeType}" is not allowed in bucket "${bucket}".`,
    };
  }

  return { valid: true, safeFilename: cleanName };
}

export const PricingPlanUpdateSchema = z.object({
  slug: z.string().trim().min(3).max(64),
  tier_name: z.string().trim().min(2).max(80).optional(),
  tagline: z.string().trim().min(4).max(220).optional(),
  monthly_price_inr: z.number().int().min(0).max(10_000_000).optional(),
  annual_price_inr: z.number().int().min(0).max(100_000_000).optional(),
  trial_days: z.number().int().min(0).max(90).optional(),
  is_featured: z.boolean().optional(),
  is_active: z.boolean().optional(),
  features: z.array(z.string().trim().min(2).max(200)).min(1).max(12).optional(),
});

export const BillingOrderCreateSchema = z.object({
  purpose: z.enum([
    "subscription",
    "featured_listing",
    "sponsored_challenge",
    "analytics_addon",
  ]),
  plan_slug: z.string().trim().min(3).max(64).optional(),
  billing_cycle: z.enum(["monthly", "annual"]).optional().default("monthly"),
  opportunity_id: z.string().trim().min(2).max(120).optional(),
  idempotency_key: z.string().trim().min(4).max(160).optional(),
});

export const BillingVerifySchema = z.object({
  order_id: z.string().trim().min(4).max(120),
  razorpay_payment_id: z.string().trim().min(4).max(120),
  razorpay_signature: z.string().trim().min(8).max(256),
});

export const BillingFailSchema = z.object({
  order_id: z.string().trim().min(4).max(120),
  failure_reason: z.string().trim().min(3).max(300).default("Payment declined by issuing bank."),
});

export const BillingCancelSchema = z.object({
  subscription_id: z.string().trim().min(3).max(120),
  immediate: z.boolean().optional().default(false),
});

export const BillingRenewSchema = z.object({
  subscription_id: z.string().trim().min(3).max(120),
  simulate_outcome: z.enum(["paid", "failed"]).optional().default("paid"),
});

export const BillingRefundSchema = z.object({
  order_id: z.string().trim().min(4).max(120),
  reason: z.string().trim().min(5).max(300),
  amount_inr: z.number().int().min(1).optional(),
});

export const PARTNERSHIP_TYPES = [
  "college",
  "startup",
  "company",
  "mentor",
  "sponsor",
  "demo",
  "contact",
] as const;

export const PARTNERSHIP_STAGES = [
  "new",
  "contacted",
  "discovery_call",
  "pilot_proposed",
  "active_partner",
  "declined",
] as const;

export const PartnershipEnquirySchema = z.object({
  enquiry_type: z.enum(PARTNERSHIP_TYPES),
  full_name: z.string().trim().min(2, "Full name must be at least 2 characters.").max(160),
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  organisation_name: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().max(120).optional().default("Bengaluru"),
  role_title: z.string().trim().max(140).optional().default(""),
  cohort_or_team_size: z.string().trim().max(80).optional().default(""),
  target_timeline: z.string().trim().max(80).optional().default(""),
  source_channel: z.string().trim().max(80).optional().default("website"),
  message: z.string().trim().min(12, "Please share at least 12 characters.").max(3000),
  consent_accepted: z.boolean().refine((v) => v === true, {
    message: "Please consent to Career Ecosystem contacting you about this enquiry.",
  }),
});

export const ContactEnquirySchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(160),
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  organisation: z.string().trim().max(200).optional().default(""),
  topic: z.string().trim().max(60).optional().default("general"),
  city: z.string().trim().max(120).optional().default("Bengaluru"),
  message: z.string().trim().min(12, "Share at least 12 characters.").max(3000),
});

export const PartnershipUpdateSchema = z.object({
  id: z.string().trim().min(2).max(120),
  stage: z.enum(PARTNERSHIP_STAGES).optional(),
  owner_email: z.string().trim().max(200).optional(),
  crm_notes: z.string().trim().max(3000).optional(),
});

export const CareerTwinProfileUpdateSchema = z.object({
  career_interests: z
    .array(z.string().trim().min(2).max(80))
    .max(12)
    .optional(),
  career_goals: z
    .array(z.string().trim().min(3).max(200))
    .max(10)
    .optional(),
});

export const CareerTwinGenerateSchema = z.object({
  focus_pathway: z.string().trim().min(2).max(120).optional(),
  career_interests: z.array(z.string().trim().min(2).max(80)).max(12).optional(),
  career_goals: z.array(z.string().trim().min(3).max(200)).max(10).optional(),
});

export const CareerTwinRecommendationPatchSchema = z.object({
  recommendation_id: z.string().trim().min(2).max(120),
  status: z.enum(["active", "saved", "completed", "dismissed"]),
});

export const CareerTwinMilestonePatchSchema = z.object({
  pathway_id: z.string().trim().min(2).max(120),
  milestone_id: z.string().trim().min(2).max(120).optional(),
  completed: z.boolean().optional(),
  pathway_status: z.enum(["explored", "active", "paused", "archived"]).optional(),
});

export const CAREER_SIMULATION_PATHWAYS = [
  "Software Development",
  "Data Analytics",
  "AI and Machine Learning",
  "Cybersecurity",
  "Product Management",
] as const;

export const CareerTwinSimulationSchema = z.object({
  simulation_name: z.string().trim().min(2).max(160).optional(),
  selected_pathway: z.string().trim().min(2).max(120),
  compare_pathways: z.array(z.string().trim().min(2).max(120)).min(1).max(5),
});

export const CareerTwinChatSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, "Please enter a question of at least 3 characters.")
    .max(1000),
  idempotency_key: z.string().trim().min(4).max(160).optional(),
});

export const CareerLearningActivityCreateSchema = z.object({
  pathway_id: z.string().trim().max(120).optional(),
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(200),
  skill_focus: z.string().trim().min(2).max(140),
  activity_type: z
    .enum(["course", "reading", "practice", "project", "assessment"])
    .default("course"),
  provider_name: z.string().trim().min(2).max(140).default("Self-Directed"),
  resource_url: safeUrlField(400).optional().default(""),
  evidence_note: z.string().trim().max(1000).optional().default(""),
});

export const CareerLearningActivityPatchSchema = z.object({
  activity_id: z.string().trim().min(2).max(120),
  status: z.enum(["planned", "in_progress", "completed"]),
  evidence_note: z.string().trim().max(1000).optional(),
});

export const CareerEvidenceSubmitSchema = z.object({
  title: z.string().trim().min(4, "Project title must be at least 4 characters.").max(200),
  summary: z.string().trim().min(15, "Provide at least 15 characters describing your deliverable.").max(3000),
  repo_url: safeUrlField(400).optional().default(""),
  artifact_url: safeUrlField(400).optional().default(""),
  skills_demonstrated: z.array(z.string().trim().min(1).max(100)).min(1).max(10),
  visibility: z
    .enum(["public", "employers_and_colleges", "private"])
    .default("employers_and_colleges"),
});

export const CareerTwinJobCreateSchema = z.object({
  job_type: z.enum(["generate_twin", "refresh_pathways", "github_sync"]).default("generate_twin"),
  idempotency_key: z.string().trim().min(4).max(160).optional(),
  focus_pathway: z.string().trim().min(2).max(120).optional(),
  github_username: z.string().trim().max(200).optional(),
});

export const GitHubSyncSchema = z.object({
  username_or_url: z.string().trim().min(1, "GitHub username or URL is required.").max(250),
  force_refresh: z.boolean().optional().default(false),
});
