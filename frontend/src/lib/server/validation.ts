import { z } from "zod";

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
  github_url: z.string().trim().max(400).optional(),
  linkedin_url: z.string().trim().max(400).optional(),
  resume_url: z.string().trim().max(400).optional(),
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
  repo_url: z.string().trim().max(400).optional().default(""),
  demo_url: z.string().trim().max(400).optional().default(""),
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
  repo_url: z.string().trim().max(400).optional(),
  artifact_url: z.string().trim().max(400).optional(),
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
