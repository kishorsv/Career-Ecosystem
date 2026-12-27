import crypto from "node:crypto";
import { z } from "zod";
import { computeSkillGap } from "@/components/dashboard/SkillGapHelper";
import {
  buildUsageRecord,
  callStructuredAiProvider,
  getAiProviderHealth,
  resolveAiProviderConfig,
} from "@/lib/server/ai-provider";
import { getCareerTwinUsageSummary } from "@/lib/server/career-twin-db";
import { getExternalIntegrationsStatus } from "@/lib/server/external-adapters";
import { paginateArray } from "@/lib/server/security";
import type {
  Assessment,
  AssessmentResult,
  CareerAiUsageRecord,
  CareerPathway,
  CareerPathwayGraphNode,
  CareerPathwayMilestone,
  CareerPathwayStageKey,
  CareerRecommendation,
  CareerSimulationPathwayComparison,
  CareerSimulationRecord,
  CareerSkillGapRecord,
  CareerTwinChatMessage,
  CareerTwinProfile,
  CareerTwinSkillNode,
  CareerTwinSkillStatus,
  CareerTwinSnapshot,
  CareerTwinTimelineEvent,
  GitHubSyncSummary,
  Opportunity,
  ProjectItem,
  StudentProfile,
} from "@/lib/types";
import type { ServerDatabaseState } from "@/lib/server/store";

export interface PathwayBlueprint {
  id: string;
  title: string;
  keywords: string[];
  requiredSkills: string[];
  learningFocus: string;
  suggestedProjects: Array<{ title: string; difficulty: string; outcome: string }>;
  milestones: Array<{
    title: string;
    category: "learning" | "project" | "assessment" | "goal";
    skill_focus: string;
    description: string;
  }>;
}

export const PATHWAY_BLUEPRINTS: PathwayBlueprint[] = [
  {
    id: "software-development",
    title: "Software Development",
    keywords: ["backend", "frontend", "full-stack", "api", "software", "web", "fintech", "systems", "distributed"],
    requiredSkills: [
      "Python & FastAPI",
      "TypeScript & React",
      "PostgreSQL & SQL",
      "REST API Security",
      "Docker & CI/CD",
      "System Architecture",
    ],
    learningFocus: "Production API contracts, relational schema design, automated testing, and deployment reliability.",
    suggestedProjects: [
      {
        title: "Multi-tenant REST API with Role-Based Access & Integration Tests",
        difficulty: "Intermediate",
        outcome: "Demonstrates schema modeling, auth boundaries, and CI-verified test suites.",
      },
      {
        title: "Event-Driven Background Worker with Retry & Audit Logs",
        difficulty: "Industry Live",
        outcome: "Proves practical fault handling, observability, and transactional integrity.",
      },
    ],
    milestones: [
      {
        title: "Verify relational SQL modeling & indexing fundamentals",
        category: "assessment",
        skill_focus: "PostgreSQL & SQL",
        description: "Complete a timed SQL check and publish annotated query plans.",
      },
      {
        title: "Ship a containerised backend service with automated tests",
        category: "project",
        skill_focus: "Docker & CI/CD",
        description: "Provide a Dockerfile, reproducible README, and passing integration tests.",
      },
      {
        title: "Harden authentication, validation, and rate limits",
        category: "learning",
        skill_focus: "REST API Security",
        description: "Document OWASP checks and server-side schema validation.",
      },
      {
        title: "Request an authorised reviewer rubric on a Problem Exchange repo",
        category: "goal",
        skill_focus: "System Architecture",
        description: "Earn external evidence backed by code review feedback.",
      },
    ],
  },
  {
    id: "data-analytics",
    title: "Data Analytics",
    keywords: ["data", "analytics", "bi", "sql", "reporting", "dashboard", "metrics"],
    requiredSkills: [
      "PostgreSQL & SQL",
      "Data Analytics & BI",
      "Python & FastAPI",
      "Data Modeling & ETL",
      "Statistical Experimentation",
    ],
    learningFocus: "Clean warehouse transformations, metric governance, Cohort/funnel analysis, and executive storytelling.",
    suggestedProjects: [
      {
        title: "Campus Placement Cohort Analytics Warehouse & Dashboard",
        difficulty: "Intermediate",
        outcome: "Turns messy CSV records into governed KPIs with documented SQL views.",
      },
      {
        title: "Automated Data Quality Pipeline with Anomaly Alerts",
        difficulty: "Industry Live",
        outcome: "Demonstrates validation checks, schema tests, and reproducible reports.",
      },
    ],
    milestones: [
      {
        title: "Master window functions, CTEs, and query optimisation",
        category: "learning",
        skill_focus: "PostgreSQL & SQL",
        description: "Publish benchmarked SQL queries covering retention and segmentation.",
      },
      {
        title: "Deliver a KPI dashboard backed by clean metric definitions",
        category: "project",
        skill_focus: "Data Analytics & BI",
        description: "Pair visual charts with a data dictionary noting edge cases.",
      },
      {
        title: "Document an A/B or cohort hypothesis study",
        category: "assessment",
        skill_focus: "Statistical Experimentation",
        description: "Separate correlation from causation and state sample assumptions.",
      },
      {
        title: "Build an automated ETL validation notebook",
        category: "goal",
        skill_focus: "Data Modeling & ETL",
        description: "Catch null/duplicate anomalies before dashboard publication.",
      },
    ],
  },
  {
    id: "ai-ml",
    title: "AI and Machine Learning",
    keywords: ["ai", "ml", "machine learning", "llm", "nlp", "model", "deep learning", "intelligence"],
    requiredSkills: [
      "Python & FastAPI",
      "Data Analytics & BI",
      "Machine Learning Fundamentals",
      "Model Evaluation & Evals",
      "PostgreSQL & SQL",
      "Docker & CI/CD",
    ],
    learningFocus: "Reproducible data splits, baseline modeling, rigorous evaluation harnesses, and safe API serving.",
    suggestedProjects: [
      {
        title: "Domain Evaluation Harness Comparing Baseline vs. Tuned Model",
        difficulty: "Intermediate",
        outcome: "Documents precision/recall trade-offs, failure slices, and reproducible metrics.",
      },
      {
        title: "Document Retrieval Assistant with Citation Verification",
        difficulty: "Industry Live",
        outcome: "Shows safe grounding, fallback handling, and latency monitoring.",
      },
    ],
    milestones: [
      {
        title: "Establish a clean Python feature-engineering baseline",
        category: "learning",
        skill_focus: "Machine Learning Fundamentals",
        description: "Avoid leakage with explicit train/validation/test splits.",
      },
      {
        title: "Publish a model evaluation & error-analysis report",
        category: "assessment",
        skill_focus: "Model Evaluation & Evals",
        description: "Break down accuracy and hallucination failure modes transparently.",
      },
      {
        title: "Wrap inference behind a validated FastAPI service",
        category: "project",
        skill_focus: "Python & FastAPI",
        description: "Include rate limits, timeout fallbacks, and structured JSON schemas.",
      },
      {
        title: "Containerise reproducible experiments",
        category: "goal",
        skill_focus: "Docker & CI/CD",
        description: "Ensure another engineer can rerun evaluation metrics in one command.",
      },
    ],
  },
  {
    id: "cybersecurity",
    title: "Cybersecurity",
    keywords: ["security", "cyber", "owasp", "appsec", "soc", "iam", "auth", "cloud security"],
    requiredSkills: [
      "REST API Security",
      "Network & Cloud Security",
      "Identity & Access Management",
      "Threat Modeling & OWASP",
      "Docker & CI/CD",
      "Python & FastAPI",
    ],
    learningFocus: "Least-privilege architecture, authentication hardening, threat modeling, and automated security checks.",
    suggestedProjects: [
      {
        title: "OWASP API Top-10 Audit Harness & Remediation Report",
        difficulty: "Intermediate",
        outcome: "Documents real test cases for RBAC bypass, SSRF, injection, and rate limits.",
      },
      {
        title: "Zero-Trust Secrets & Container Hardening Pipeline",
        difficulty: "Industry Live",
        outcome: "Demonstrates signed builds, dependency scanning, and least-privilege policies.",
      },
    ],
    milestones: [
      {
        title: "Complete structured threat model for a web platform",
        category: "learning",
        skill_focus: "Threat Modeling & OWASP",
        description: "Map trust boundaries, attacker paths, and concrete mitigations.",
      },
      {
        title: "Verify session, RBAC, and CSRF controls",
        category: "assessment",
        skill_focus: "REST API Security",
        description: "Write automated negative tests proving cross-role rejection.",
      },
      {
        title: "Design least-privilege IAM & Row Level Security policies",
        category: "project",
        skill_focus: "Identity & Access Management",
        description: "Verify private records cannot be enumerated across accounts.",
      },
      {
        title: "Publish a reproducible security remediation write-up",
        category: "goal",
        skill_focus: "Network & Cloud Security",
        description: "Attach sanitised logs and verification diffs to your Work Proof Passport.",
      },
    ],
  },
  {
    id: "product-management",
    title: "Product Management",
    keywords: ["product", "pm", "strategy", "roadmap", "ux", "discovery", "growth", "analytics"],
    requiredSkills: [
      "Product Discovery & Interviews",
      "Data Analytics & BI",
      "PRD & Technical Scoping",
      "Experimentation & Metrics",
      "Stakeholder Communication",
    ],
    learningFocus: "User discovery evidence, clear problem framing, outcome metrics, and cross-functional prioritisation.",
    suggestedProjects: [
      {
        title: "Pilot Discovery Dossier & Prioritised Roadmap Case Study",
        difficulty: "Intermediate",
        outcome: "Connects real user pain points to scoped milestones and success metrics.",
      },
      {
        title: "SQL Funnel Diagnosis & Retention Experiment Spec",
        difficulty: "Industry Live",
        outcome: "Pairs quantitative analytics with testable hypotheses and risk notes.",
      },
    ],
    milestones: [
      {
        title: "Synthesise structured user interviews without leading questions",
        category: "learning",
        skill_focus: "Product Discovery & Interviews",
        description: "Publish an anonymised insight matrix ranking core friction points.",
      },
      {
        title: "Write a scoped PRD with explicit non-goals & acceptance criteria",
        category: "project",
        skill_focus: "PRD & Technical Scoping",
        description: "Include rollout stages, edge cases, and failure handling.",
      },
      {
        title: "Instrument activation and retention funnel metrics",
        category: "assessment",
        skill_focus: "Experimentation & Metrics",
        description: "Define clear denominators so progress cannot be overstated.",
      },
      {
        title: "Lead a cross-functional pilot retrospective",
        category: "goal",
        skill_focus: "Stakeholder Communication",
        description: "Request peer rubric feedback on clarity and trade-off decisions.",
      },
    ],
  },
];

export const CAREER_TWIN_DISCLAIMER =
  "AI-generated career predictions and suggestions are advisory guidance based strictly on your currently recorded profile and evidence. They do not guarantee employment, issue certifications, or predict exact future salaries.";

export function isAiProviderConfigured(): boolean {
  const provider = (process.env.AI_PROVIDER || "deterministic_fallback").toLowerCase();
  if (provider === "deterministic_fallback") return false;
  return Boolean(
    process.env.AI_API_KEY ||
      process.env.OPENAI_API_KEY ||
      process.env.GEMINI_API_KEY
  );
}

function normalizeSkillMatch(studentSkillName: string, targetSkill: string): boolean {
  const a = studentSkillName.toLowerCase();
  const b = targetSkill.toLowerCase();
  const aHead = a.split("&")[0].trim();
  const bHead = b.split("&")[0].trim();
  return a === b || a.includes(bHead) || b.includes(aHead);
}

function findBlueprint(nameOrId: string): PathwayBlueprint {
  const q = nameOrId.toLowerCase();
  return (
    PATHWAY_BLUEPRINTS.find(
      (bp) => bp.id === q || bp.title.toLowerCase() === q || bp.title.toLowerCase().includes(q)
    ) || PATHWAY_BLUEPRINTS[0]
  );
}

export function getOrBuildBaseTwinProfile(
  student: StudentProfile,
  existing?: CareerTwinProfile
): CareerTwinProfile {
  if (existing) return existing;
  const now = new Date().toISOString();
  return {
    id: `ctp-${student.user_id}`,
    user_id: student.user_id,
    career_interests: student.career_interests ? [...student.career_interests] : [],
    career_goals: [],
    current_profile_summary: "",
    last_generated_at: null,
    created_at: now,
    updated_at: now,
  };
}

export function collectMissingProfilePrompts(
  student: StudentProfile,
  twinProfile: CareerTwinProfile
): string[] {
  const prompts: string[] = [];
  if (!student.headline || student.headline.trim().length < 15) {
    prompts.push("Add a concise professional headline in your Personal Profile to sharpen pathway targeting.");
  }
  if (!student.bio || student.bio.trim().length < 40) {
    prompts.push("Complete your profile bio (40+ characters) describing what you want to build.");
  }
  if (twinProfile.career_interests.length === 0) {
    prompts.push("Select or enter at least 1 career interest below so recommendations align with your direction.");
  }
  if (twinProfile.career_goals.length === 0) {
    prompts.push("Save at least 1 concrete career goal (for example, 'Ship 2 verified backend projects before placements').");
  }
  if (student.skills.length === 0) {
    prompts.push("Add your current skills in Skills & Assessments so Career Twin AI can separate verified vs. missing areas.");
  }
  if (student.evidence.filter((e) => e.verified).length === 0) {
    prompts.push("Submit at least 1 practical project or Problem Exchange brief for verified review — assessments alone cannot verify readiness.");
  }
  if (!student.github_url) {
    prompts.push("Link a GitHub profile or code portfolio URL to strengthen evidence citations.");
  }
  if (!student.resume_url) {
    prompts.push("Attach a resume link/file in Personal Profile for complete career readiness tracking.");
  }
  return prompts;
}

function scoreBlueprintAlignment(
  blueprint: PathwayBlueprint,
  student: StudentProfile,
  interests: string[],
  goals: string[]
): { alignmentPct: number; matchedSkills: string[]; verifiedMatched: string[]; missingSkills: string[]; interestHits: string[] } {
  const matchedSkills: string[] = [];
  const verifiedMatched: string[] = [];
  const missingSkills: string[] = [];

  for (const req of blueprint.requiredSkills) {
    const match = student.skills.find((sk) => normalizeSkillMatch(sk.skill_name, req));
    if (match && match.verified_score >= 60) {
      matchedSkills.push(req);
      if (match.is_verified || match.evidence_count > 0) {
        verifiedMatched.push(req);
      }
    } else {
      missingSkills.push(req);
    }
  }

  const combinedText = [...interests, ...goals, student.headline, student.bio]
    .join(" ")
    .toLowerCase();
  const interestHits = blueprint.keywords.filter((kw) => combinedText.includes(kw));

  const skillRatio = blueprint.requiredSkills.length > 0 ? matchedSkills.length / blueprint.requiredSkills.length : 0;
  const verifiedRatio = blueprint.requiredSkills.length > 0 ? verifiedMatched.length / blueprint.requiredSkills.length : 0;
  const interestBonus = Math.min(20, interestHits.length * 7);
  const alignmentPct = Math.min(
    98,
    Math.round(skillRatio * 55 + verifiedRatio * 25 + interestBonus)
  );

  return { alignmentPct, matchedSkills, verifiedMatched, missingSkills, interestHits };
}

function classifyStudentSkillsNetwork(
  student: StudentProfile,
  activePathway: CareerPathway | undefined,
  recommendedBlueprint: PathwayBlueprint,
  assessmentResults: AssessmentResult[],
  assessments: Assessment[]
): CareerTwinSkillNode[] {
  const nodes: CareerTwinSkillNode[] = [];
  const seen = new Set<string>();
  const myPassedAssessments = assessmentResults.filter(
    (r) => r.student_id === student.id && r.passed
  );

  const milestoneSkills = new Set(
    (activePathway?.milestones || [])
      .filter((m) => !m.completed)
      .map((m) => m.skill_focus.toLowerCase())
  );

  for (const sk of student.skills) {
    const key = sk.skill_name.toLowerCase();
    seen.add(key);

    const linkedEvidence = student.evidence.filter((ev) =>
      ev.skills_demonstrated.some((s) => normalizeSkillMatch(s, sk.skill_name))
    );
    const hasVerifiedArtifact = linkedEvidence.some((ev) => ev.verified);
    const matchedAssessment = myPassedAssessments.find((res) => {
      const asmt = assessments.find((a) => a.id === res.assessment_id);
      return (
        asmt &&
        (normalizeSkillMatch(asmt.skill_category, sk.skill_name) ||
          normalizeSkillMatch(asmt.title, sk.skill_name))
      );
    });

    let status: CareerTwinSkillStatus = "self_reported";
    let explanation = "Added by student without verified project evidence or a passed timed assessment yet.";
    let nextStep = "Pass a skill assessment or link this skill to a reviewed project deliverable.";

    if (hasVerifiedArtifact || (sk.is_verified && sk.evidence_count > 0 && linkedEvidence.length > 0)) {
      status = "verified";
      explanation = `Backed by ${linkedEvidence.filter((e) => e.verified).length || sk.evidence_count} verified Work Proof artifact(s) and score ${sk.verified_score}/100.`;
      nextStep = "Keep reinforcing with advanced architecture or peer-reviewed project work.";
    } else if (sk.is_verified || matchedAssessment) {
      status = "assessed";
      explanation = matchedAssessment
        ? `Verified via passed assessment "${matchedAssessment.assessment_title}" (${matchedAssessment.score}%). No reviewed project artifact linked yet.`
        : `Assessment-verified benchmark (${sk.verified_score}/100). Attach a reviewed project to upgrade to evidence-backed proof.`;
      nextStep = "Attach a reviewed project or Problem Exchange repo demonstrating this skill.";
    } else if (milestoneSkills.has(key)) {
      status = "developing";
      explanation = `Currently self-reported (${sk.verified_score}/100) and queued inside an active Career Twin pathway milestone.`;
      nextStep = "Complete the active pathway milestone to produce verifiable evidence.";
    }

    nodes.push({
      id: `skn-${sk.id}`,
      name: sk.skill_name,
      category: sk.category,
      status,
      score: sk.verified_score,
      evidence_count: linkedEvidence.length || sk.evidence_count,
      explanation,
      next_step: nextStep,
      linked_artifacts: linkedEvidence.map((e) => e.title),
    });
  }

  const reqPool = activePathway?.required_skills || recommendedBlueprint.requiredSkills;
  for (const reqSkill of reqPool) {
    const already = [...seen].some((s) => normalizeSkillMatch(s, reqSkill));
    if (already) continue;
    seen.add(reqSkill.toLowerCase());
    const inActiveMilestone = milestoneSkills.has(reqSkill.toLowerCase());
    nodes.push({
      id: `skn-rec-${reqSkill.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      name: reqSkill,
      category: "Pathway Gap",
      status: inActiveMilestone ? "developing" : "recommended",
      score: null,
      evidence_count: 0,
      explanation: inActiveMilestone
        ? `Missing from current profile and tracked as an active milestone for ${activePathway?.career_title || recommendedBlueprint.title}.`
        : `Recommended skill required for ${activePathway?.career_title || recommendedBlueprint.title} based on pathway benchmarks.`,
      next_step: "Start a focused learning activity and build one small repository artifact.",
      linked_artifacts: [],
    });
  }

  return nodes;
}

function buildPathwayGraph(
  student: StudentProfile,
  twinProfile: CareerTwinProfile,
  activePathway: CareerPathway | undefined,
  blueprint: PathwayBlueprint,
  opportunities: Opportunity[],
  skillsNetwork: CareerTwinSkillNode[]
): {
  active_pathway_title: string;
  stages: Array<{ key: CareerPathwayStageKey; label: string }>;
  nodes: CareerPathwayGraphNode[];
} {
  const pathwayTitle = activePathway?.career_title || blueprint.title;
  const stages: Array<{ key: CareerPathwayStageKey; label: string }> = [
    { key: "current_profile", label: "Current Profile" },
    { key: "required_skills", label: "Required Skills" },
    { key: "learning_activities", label: "Learning Activities" },
    { key: "practical_projects", label: "Practical Projects" },
    { key: "career_milestones", label: "Career Milestones" },
    { key: "career_opportunities", label: "Potential Career Opportunities" },
  ];

  const nodes: CareerPathwayGraphNode[] = [];
  const verifiedSkillsCount = student.skills.filter((s) => s.is_verified).length;
  const verifiedArtifacts = student.evidence.filter((e) => e.verified);

  // Stage 1: Current Profile
  nodes.push({
    id: "pg-profile-1",
    stage: "current_profile",
    stage_label: "Current Profile",
    title: student.full_name,
    subtitle: `${verifiedSkillsCount} verified skill(s) · ${verifiedArtifacts.length} verified artifact(s)`,
    status: verifiedArtifacts.length > 0 && twinProfile.career_interests.length > 0 ? "verified" : "missing_data",
    explanation:
      student.bio && student.bio.length >= 40
        ? `Baseline derived from your Work Proof Passport (${student.college_name || "Institution not set"}, readiness index ${student.readiness_score}%).`
        : "Profile bio or interests are incomplete. Complete your profile to improve pathway alignment.",
    evidence_refs: verifiedArtifacts.slice(0, 3).map((e) => e.title),
  });

  // Stage 2: Required Skills (up to 3 key nodes)
  const reqSkills = (activePathway?.required_skills || blueprint.requiredSkills).slice(0, 3);
  for (const rs of reqSkills) {
    const netNode = skillsNetwork.find((n) => normalizeSkillMatch(n.name, rs));
    const st =
      netNode?.status === "verified"
        ? "verified"
        : netNode?.status === "assessed" || netNode?.status === "developing"
          ? "in_progress"
          : "recommended";
    nodes.push({
      id: `pg-skill-${rs.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      stage: "required_skills",
      stage_label: "Required Skills",
      title: rs,
      subtitle:
        netNode?.status === "verified"
          ? `Verified (${netNode.score ?? 0}%)`
          : netNode?.status === "assessed"
            ? `Assessed (${netNode.score ?? 0}%)`
            : "Gap to build",
      status: st,
      explanation: netNode?.explanation || `Core skill expected along ${pathwayTitle}.`,
      evidence_refs: netNode?.linked_artifacts || [],
    });
  }

  // Stage 3: Learning Activities
  const milestones = activePathway?.milestones || [];
  const learningMs = milestones.filter((m) => m.category === "learning" || m.category === "assessment");
  if (learningMs.length > 0) {
    for (const m of learningMs.slice(0, 2)) {
      nodes.push({
        id: `pg-learn-${m.id}`,
        stage: "learning_activities",
        stage_label: "Learning Activities",
        title: m.title,
        subtitle: m.skill_focus,
        status: m.completed ? "verified" : "in_progress",
        explanation: m.description,
        evidence_refs: m.completed ? [`Completed ${m.completed_at ? m.completed_at.slice(0, 10) : "milestone"}`] : [],
        milestone_id: m.id,
        pathway_id: activePathway?.id,
        completed: m.completed,
      });
    }
  } else {
    nodes.push({
      id: "pg-learn-default",
      stage: "learning_activities",
      stage_label: "Learning Activities",
      title: `Study ${blueprint.requiredSkills[0]}`,
      subtitle: blueprint.learningFocus.slice(0, 56),
      status: "recommended",
      explanation: `Click "Generate Career Twin" to create trackable learning milestones for ${pathwayTitle}.`,
      evidence_refs: [],
    });
  }

  // Stage 4: Practical Projects
  const projItems = activePathway?.recommended_projects || blueprint.suggestedProjects;
  for (const [idx, proj] of projItems.slice(0, 2).entries()) {
    nodes.push({
      id: `pg-proj-${idx}`,
      stage: "practical_projects",
      stage_label: "Practical Projects",
      title: proj.title,
      subtitle: proj.difficulty,
      status: "recommended",
      explanation: proj.outcome,
      evidence_refs: verifiedArtifacts.slice(0, 2).map((e) => e.title),
    });
  }

  // Stage 5: Career Milestones
  const goalMs = milestones.filter((m) => m.category === "project" || m.category === "goal");
  if (goalMs.length > 0) {
    for (const m of goalMs.slice(0, 2)) {
      nodes.push({
        id: `pg-ms-${m.id}`,
        stage: "career_milestones",
        stage_label: "Career Milestones",
        title: m.title,
        subtitle: m.completed ? "Completed" : "Upcoming milestone",
        status: m.completed ? "verified" : "in_progress",
        explanation: m.description,
        evidence_refs: m.completed ? ["Marked complete by student"] : [],
        milestone_id: m.id,
        pathway_id: activePathway?.id,
        completed: m.completed,
      });
    }
  } else {
    nodes.push({
      id: "pg-ms-default",
      stage: "career_milestones",
      stage_label: "Career Milestones",
      title: "Earn 1 reviewed project artifact",
      subtitle: "Work Proof Passport checkpoint",
      status: verifiedArtifacts.length > 0 ? "verified" : "recommended",
      explanation: "Reviewed deliverables establish evidence beyond self-reported skills or quizzes.",
      evidence_refs: verifiedArtifacts.slice(0, 2).map((e) => e.title),
    });
  }

  // Stage 6: Potential Career Opportunities
  const matchedOpps = opportunities
    .filter((o) => o.status === "open")
    .map((o) => ({
      opp: o,
      gap: computeSkillGap(student.skills, o.required_skills),
    }))
    .sort((a, b) => b.gap.matchPct - a.gap.matchPct)
    .slice(0, 2);

  if (matchedOpps.length > 0) {
    for (const { opp, gap } of matchedOpps) {
      nodes.push({
        id: `pg-opp-${opp.id}`,
        stage: "career_opportunities",
        stage_label: "Potential Career Opportunities",
        title: opp.title,
        subtitle: `${opp.company_name} · ${gap.matchPct}% skill alignment`,
        status: gap.matchPct >= 75 ? "verified" : "in_progress",
        explanation: `Advisory match only (no employment guarantee). ${gap.recommendedAction}`,
        evidence_refs: gap.matchedSkills.map((s) => `${s.name} (${s.score}%)`),
      });
    }
  } else {
    nodes.push({
      id: "pg-opp-none",
      stage: "career_opportunities",
      stage_label: "Potential Career Opportunities",
      title: `${pathwayTitle} Roles`,
      subtitle: "No active matching openings posted yet",
      status: "recommended",
      explanation: "Keep strengthening verified evidence so your passport aligns as new pilot roles open.",
      evidence_refs: [],
    });
  }

  return { active_pathway_title: pathwayTitle, stages, nodes };
}

function buildReadinessTimeline(
  student: StudentProfile,
  twinProfile: CareerTwinProfile,
  pathways: CareerPathway[],
  assessmentResults: AssessmentResult[],
  projects: ProjectItem[]
): CareerTwinTimelineEvent[] {
  const events: CareerTwinTimelineEvent[] = [];

  events.push({
    id: "tl-profile",
    stage: "profile",
    title: "Current Profile Baseline",
    detail: student.headline || "Complete your profile headline and bio to personalise your Career Twin.",
    date_label: "Now",
    status: student.bio && student.bio.length >= 40 ? "completed" : "in_progress",
    evidence_backed: true,
  });

  // Assessment records
  for (const res of assessmentResults.filter((r) => r.student_id === student.id).slice(0, 4)) {
    events.push({
      id: `tl-asmt-${res.id}`,
      stage: "assessment",
      title: `Assessment: ${res.assessment_title}`,
      detail: `Scored ${res.score}% (${res.passed ? "Passed" : "Needs retry"}). Assessments alone do not substitute for reviewed projects.`,
      date_label: res.submitted_at.slice(0, 10),
      status: res.passed ? "completed" : "in_progress",
      evidence_backed: true,
    });
  }

  // Evidence / project milestones
  for (const ev of student.evidence.slice(0, 5)) {
    events.push({
      id: `tl-ev-${ev.id}`,
      stage: "project",
      title: ev.title,
      detail: `${ev.verified ? "Verified" : "Submitted"} ${ev.evidence_type}${ev.reviewer_org ? ` · Reviewer: ${ev.reviewer_org}` : ""}.`,
      date_label: ev.created_at.slice(0, 10),
      status: ev.verified ? "completed" : "in_progress",
      evidence_backed: ev.verified,
    });
  }

  // Projects owned by student
  for (const pr of projects.filter((p) => p.owner_id === student.user_id).slice(0, 3)) {
    if (student.evidence.some((e) => e.title.toLowerCase() === pr.title.toLowerCase())) continue;
    events.push({
      id: `tl-proj-${pr.id}`,
      stage: "project",
      title: `Project: ${pr.title}`,
      detail: `Status: ${pr.status.replaceAll("_", " ")} (${pr.tech_stack.slice(0, 3).join(", ")}).`,
      date_label: pr.created_at.slice(0, 10),
      status: pr.status === "verified" ? "completed" : "in_progress",
      evidence_backed: pr.status === "verified",
    });
  }

  // Completed & upcoming pathway milestones
  const activePathway = pathways.find((p) => p.pathway_status === "active") || pathways[0];
  if (activePathway) {
    for (const ms of activePathway.milestones) {
      events.push({
        id: `tl-ms-${ms.id}`,
        stage: ms.category === "learning" ? "learning" : ms.category === "assessment" ? "assessment" : ms.category === "project" ? "project" : "goal",
        title: ms.title,
        detail: ms.description,
        date_label: ms.completed && ms.completed_at ? ms.completed_at.slice(0, 10) : ms.completed ? "Done" : "Planned",
        status: ms.completed ? "completed" : "upcoming",
        evidence_backed: false,
      });
    }
  } else {
    for (const [idx, goal] of twinProfile.career_goals.slice(0, 3).entries()) {
      events.push({
        id: `tl-goal-${idx}`,
        stage: "goal",
        title: goal,
        detail: "Student-defined goal. Generate Career Twin to break into trackable milestones.",
        date_label: "Target",
        status: "upcoming",
        evidence_backed: false,
      });
    }
  }

  return events;
}

export function buildCareerTwinSnapshot(params: {
  db: ServerDatabaseState;
  student: StudentProfile;
  usage: { remaining: number; limit_per_hour: number };
  pagination?: {
    recPage?: number;
    recLimit?: number;
    simPage?: number;
    simLimit?: number;
    chatPage?: number;
    chatLimit?: number;
  };
}): CareerTwinSnapshot {
  const { db, student, usage, pagination } = params;
  const userId = student.user_id;

  const existingProfile = db.careerTwinProfiles.find((p) => p.user_id === userId);
  const profile = getOrBuildBaseTwinProfile(student, existingProfile);
  const allRecs = db.careerRecommendations.filter(
    (r) => r.user_id === userId && r.status !== "dismissed"
  );
  const pathways = db.careerPathways.filter((p) => p.user_id === userId);
  const allSims = db.careerSimulationHistory.filter((s) => s.user_id === userId);
  const allChats = db.careerTwinChats.filter((c) => c.user_id === userId);
  const skillGaps = (db.careerSkillGaps || []).filter((g) => g.user_id === userId);
  const learningActivities = (db.careerLearningActivities || []).filter(
    (a) => a.user_id === userId
  );
  const progressEvents = (db.careerProgressEvents || []).filter(
    (e) => e.user_id === userId
  );
  const pendingJobs = (db.careerAiJobs || [])
    .filter((j) => j.user_id === userId)
    .slice(0, 10);

  const recPaged = paginateArray(
    allRecs,
    pagination?.recPage ?? 1,
    pagination?.recLimit ?? 25
  );
  const simPaged = paginateArray(
    allSims,
    pagination?.simPage ?? 1,
    pagination?.simLimit ?? 15
  );
  const chatPaged = paginateArray(
    allChats,
    pagination?.chatPage ?? 1,
    pagination?.chatLimit ?? 40
  );

  // Detect whether profile/evidence/learning changed after last generation
  const lastGenMs = profile.last_generated_at
    ? Date.parse(profile.last_generated_at)
    : 0;
  const needsRefresh =
    !profile.last_generated_at ||
    progressEvents.some(
      (ev) =>
        ev.event_type !== "twin_generated" &&
        ev.event_type !== "simulation_saved" &&
        Date.parse(ev.occurred_at) > lastGenMs
    );

  // Attach cached GitHub sync if available for student's GitHub URL
  let githubSync: GitHubSyncSummary | null = null;
  if (student.github_url) {
    const ghSlug = student.github_url.split("/").filter(Boolean).pop()?.toLowerCase();
    if (ghSlug) {
      const ghCache = (db.externalDataCache || []).find(
        (c) => c.cache_key === `github:user:${ghSlug}`
      );
      if (ghCache) {
        githubSync = {
          ...(ghCache.payload as unknown as GitHubSyncSummary),
          from_cache: true,
        };
      }
    }
  }

  const missingProfilePrompts = collectMissingProfilePrompts(student, profile);

  const scoredBlueprints = PATHWAY_BLUEPRINTS.map((bp) => ({
    bp,
    score: scoreBlueprintAlignment(bp, student, profile.career_interests, profile.career_goals),
  })).sort((a, b) => b.score.alignmentPct - a.score.alignmentPct);

  const topBlueprint = scoredBlueprints[0].bp;
  const activePathway = pathways.find((p) => p.pathway_status === "active") || pathways[0];

  const strengths = student.skills
    .filter((s) => s.is_verified || s.verified_score >= 75)
    .map((s) => ({
      label: s.skill_name,
      basis: `${s.is_verified ? "Verified / assessed" : "High self-reported"} (${s.verified_score}/100, ${s.evidence_count} artifact${s.evidence_count === 1 ? "" : "s"})`,
      evidence_backed: s.is_verified && s.evidence_count > 0,
    }));

  const skillsNetwork = classifyStudentSkillsNetwork(
    student,
    activePathway,
    topBlueprint,
    db.assessmentResults,
    db.assessments
  );

  const developmentAreas = skillsNetwork
    .filter((n) => n.status === "recommended" || n.status === "developing" || n.status === "self_reported")
    .slice(0, 5)
    .map((n) => ({
      label: n.name,
      reason: n.explanation,
      priority: (n.status === "recommended" ? "high" : "medium") as "high" | "medium",
    }));

  const recommendedDirections = scoredBlueprints.slice(0, 3).map(({ bp, score }) => ({
    title: bp.title,
    alignment_pct: score.alignmentPct,
    rationale:
      score.matchedSkills.length > 0
        ? `Matches ${score.matchedSkills.length}/${bp.requiredSkills.length} pathway skills (${score.verifiedMatched.length} evidence-backed)${score.interestHits.length > 0 ? ` and aligns with stated interests (${score.interestHits.slice(0, 2).join(", ")})` : ""}.`
        : `Exploratory direction: add core skills like ${bp.requiredSkills.slice(0, 2).join(" and ")} to validate fit.`,
  }));

  const evidenceAchievements = [
    ...student.evidence.map((e) => ({
      id: e.id,
      title: e.title,
      type: e.evidence_type,
      reviewer: e.reviewer_org || e.reviewer_name,
      verified: e.verified,
      date: e.created_at.slice(0, 10),
    })),
    ...student.endorsements.map((en) => ({
      id: en.id,
      title: `Endorsement: ${en.skill_tags.join(", ")}`,
      type: "endorsement",
      reviewer: `${en.endorser_name} (${en.endorser_org})`,
      verified: true,
      date: en.created_at.slice(0, 10),
    })),
  ];

  const pathwayGraph = buildPathwayGraph(
    student,
    profile,
    activePathway,
    topBlueprint,
    db.opportunities,
    skillsNetwork
  );

  const timeline = buildReadinessTimeline(
    student,
    profile,
    pathways,
    db.assessmentResults,
    db.projects
  );

  const aiHealth = getAiProviderHealth();
  const providerMode: "ai_model" | "deterministic_fallback" = isAiProviderConfigured()
    ? "ai_model"
    : "deterministic_fallback";

  return {
    profile,
    source_student: {
      id: student.id,
      full_name: student.full_name,
      headline: student.headline,
      college_name: student.college_name,
      department_name: student.department_name,
      readiness_score: student.readiness_score,
      has_bio: Boolean(student.bio && student.bio.length >= 40),
      has_github: Boolean(student.github_url),
      has_resume: Boolean(student.resume_url),
      github_url: student.github_url || "",
    },
    ai_disclosure: {
      label:
        providerMode === "ai_model"
          ? `AI-Generated Predictions & Suggestions (${aiHealth.provider} · ${aiHealth.model})`
          : "AI Advisory Engine (Deterministic Local Fallback — No External LLM Key Configured)",
      disclaimer: CAREER_TWIN_DISCLAIMER,
      provider_mode: providerMode,
      provider_health: aiHealth.state,
    },
    needs_refresh: needsRefresh,
    missing_profile_prompts: missingProfilePrompts,
    overview: {
      strengths,
      development_areas: developmentAreas,
      recommended_directions: recommendedDirections,
      evidence_achievements: evidenceAchievements,
    },
    recommendations: recPaged.items,
    pathways,
    pathway_graph: pathwayGraph,
    skills_network: skillsNetwork,
    skill_gaps: skillGaps,
    learning_activities: learningActivities,
    progress_events: progressEvents.slice(0, 30),
    timeline,
    simulations: simPaged.items,
    chat_history: chatPaged.items,
    ai_usage_summary: getCareerTwinUsageSummary(db, userId),
    pending_jobs: pendingJobs,
    external_integrations: getExternalIntegrationsStatus(),
    github_sync: githubSync,
    pagination: {
      recommendations: recPaged.pagination,
      simulations: simPaged.pagination,
      chat_history: chatPaged.pagination,
    },
    usage,
  };
}

const LlmRecsSchema = z.object({
  summary: z.string().min(10).max(500),
  recommendations: z
    .array(
      z.object({
        recommendation_type: z.enum(["pathway", "skill_gap", "learning", "project", "development"]),
        title: z.string().min(3).max(180),
        description: z.string().min(10).max(600),
        reasoning: z.string().min(10).max(500),
        next_action: z.string().min(6).max(300).optional(),
        limitations: z.string().min(6).max(300).optional(),
        confidence_label: z.enum(["evidence_backed", "high_alignment", "moderate_alignment", "exploratory"]),
      })
    )
    .min(2)
    .max(6),
});

export type GenerateCareerTwinOutcome =
  | {
      ok: true;
      profile: CareerTwinProfile;
      recommendations: CareerRecommendation[];
      pathways: CareerPathway[];
      skillGaps: CareerSkillGapRecord[];
      usageRecord: CareerAiUsageRecord;
      source: "ai_model" | "deterministic_fallback";
    }
  | {
      ok: false;
      status: number;
      errorCode: string;
      message: string;
      retryable: boolean;
      usageRecord: CareerAiUsageRecord;
    };

export async function generateCareerTwinRecords(params: {
  db: ServerDatabaseState;
  student: StudentProfile;
  focusPathway?: string;
  careerInterests?: string[];
  careerGoals?: string[];
  idempotencyKey?: string;
}): Promise<GenerateCareerTwinOutcome> {
  const { db, student, focusPathway, careerInterests, careerGoals, idempotencyKey } = params;
  const now = new Date().toISOString();
  const cfg = resolveAiProviderConfig();
  const existing = db.careerTwinProfiles.find((p) => p.user_id === student.user_id);
  const interests =
    careerInterests && careerInterests.length > 0
      ? careerInterests
      : existing?.career_interests?.length
        ? existing.career_interests
        : student.career_interests || [];
  const goals =
    careerGoals && careerGoals.length > 0
      ? careerGoals
      : existing?.career_goals || [];

  const scored = PATHWAY_BLUEPRINTS.map((bp) => ({
    bp,
    score: scoreBlueprintAlignment(bp, student, interests, goals),
  })).sort((a, b) => b.score.alignmentPct - a.score.alignmentPct);

  const selectedEntry = focusPathway
    ? scored.find((s) => s.bp.title.toLowerCase() === focusPathway.toLowerCase() || s.bp.id === focusPathway.toLowerCase()) || scored[0]
    : scored[0];

  const verifiedSkills = student.skills.filter((s) => s.is_verified);
  const verifiedArtifacts = student.evidence.filter((e) => e.verified);

  let source: "ai_model" | "deterministic_fallback" = "deterministic_fallback";
  let profileSummary = `${student.full_name} currently records ${student.skills.length} tracked skill(s) (${verifiedSkills.length} verified/assessed), ${verifiedArtifacts.length} verified Work Proof artifact(s), and ${student.endorsements.length} endorsement(s). Strongest current alignment points toward ${selectedEntry.bp.title} (${selectedEntry.score.alignmentPct}% deterministic alignment).`;
  if (interests.length === 0 || goals.length === 0) {
    profileSummary += " Add career interests and goals to further personalise recommendations.";
  }

  let recItems: CareerRecommendation[] = [];
  let usageRecord = buildUsageRecord({
    userId: student.user_id,
    operation: "generate",
    provider: "deterministic_fallback",
    model: "deterministic-rules-v1",
    latencyMs: 0,
    status: "success",
    idempotencyKey,
  });

  const systemPrompt =
    "You are Career Twin AI for Career Ecosystem (18+ adults). Never invent student achievements, skills, scores, salaries, or job guarantees. Respond strictly as JSON: { summary, recommendations: [{ recommendation_type, title, description, reasoning, next_action, limitations, confidence_label }] }.";
  const userPrompt = `Student verified skills: ${verifiedSkills.map((s) => `${s.skill_name} (${s.verified_score}%)`).join(", ") || "None"}. Verified artifacts: ${verifiedArtifacts.map((e) => e.title).join(", ") || "None"}. Interests: ${interests.join(", ") || "Missing"}. Goals: ${goals.join(", ") || "Missing"}. Top pathway: ${selectedEntry.bp.title}. Missing skills: ${selectedEntry.score.missingSkills.join(", ") || "None"}.`;

  const startedAt = performance.now();
  const aiRes = await callStructuredAiProvider({ systemPrompt, userPrompt, maxOutputTokens: 1100 });

  if (aiRes.ok) {
    try {
      const parsed = LlmRecsSchema.safeParse(JSON.parse(aiRes.content));
      if (!parsed.success) {
        return {
          ok: false,
          status: 502,
          errorCode: "invalid_ai_output",
          message: "AI provider returned an unexpected response format. Existing Career Twin data was preserved.",
          retryable: true,
          usageRecord: buildUsageRecord({
            userId: student.user_id,
            operation: "generate",
            provider: aiRes.provider,
            model: aiRes.model,
            promptTokens: aiRes.promptTokens,
            completionTokens: aiRes.completionTokens,
            estimatedCostUsd: aiRes.estimatedCostUsd,
            latencyMs: aiRes.latencyMs,
            status: "validation_error",
            errorCode: "invalid_ai_output",
            idempotencyKey,
          }),
        };
      }
      source = "ai_model";
      profileSummary = parsed.data.summary;
      usageRecord = buildUsageRecord({
        userId: student.user_id,
        operation: "generate",
        provider: aiRes.provider,
        model: aiRes.model,
        promptTokens: aiRes.promptTokens,
        completionTokens: aiRes.completionTokens,
        estimatedCostUsd: aiRes.estimatedCostUsd,
        latencyMs: aiRes.latencyMs,
        status: "success",
        idempotencyKey,
      });
      recItems = parsed.data.recommendations.map((r, idx) => ({
        id: `crec-${crypto.randomUUID().slice(0, 8)}-${idx}`,
        user_id: student.user_id,
        recommendation_type: r.recommendation_type,
        title: r.title,
        description: r.description,
        reasoning: r.reasoning,
        supporting_evidence: verifiedArtifacts.slice(0, 2).map((e) => e.title),
        next_action: r.next_action || "Track this step inside your Career Twin milestones.",
        limitations: r.limitations || "AI-generated advisory suggestion; does not guarantee employment or verify unassessed skills.",
        confidence_label: r.confidence_label,
        status: "active",
        source: "ai_model",
        created_at: now,
      }));
    } catch {
      return {
        ok: false,
        status: 502,
        errorCode: "invalid_ai_json",
        message: "AI provider output could not be parsed safely. Existing data was preserved.",
        retryable: true,
        usageRecord: buildUsageRecord({
          userId: student.user_id,
          operation: "generate",
          provider: aiRes.provider,
          model: aiRes.model,
          promptTokens: aiRes.promptTokens,
          completionTokens: aiRes.completionTokens,
          estimatedCostUsd: aiRes.estimatedCostUsd,
          latencyMs: aiRes.latencyMs,
          status: "validation_error",
          errorCode: "invalid_ai_json",
          idempotencyKey,
        }),
      };
    }
  } else if (!aiRes.unconfigured || cfg.requireLive) {
    // Live AI provider is configured (or strictly required) and failed — do NOT show fake AI results!
    return {
      ok: false,
      status: 503,
      errorCode: aiRes.errorCode,
      message: aiRes.message,
      retryable: aiRes.retryable,
      usageRecord: buildUsageRecord({
        userId: student.user_id,
        operation: "generate",
        provider: cfg.provider,
        model: cfg.model,
        latencyMs: aiRes.latencyMs || Math.round(performance.now() - startedAt),
        status: aiRes.errorCode === "timeout" ? "timeout" : aiRes.errorCode === "rate_limited" ? "rate_limited" : "provider_error",
        errorCode: aiRes.errorCode,
        idempotencyKey,
      }),
    };
  }

  if (recItems.length === 0) {
    const primaryGap = selectedEntry.score.missingSkills[0];
    recItems = [
      {
        id: `crec-${crypto.randomUUID().slice(0, 8)}-pw`,
        user_id: student.user_id,
        recommendation_type: "pathway",
        title: `Focus Pathway: ${selectedEntry.bp.title}`,
        description: `Align your next 6–8 weeks around ${selectedEntry.bp.title}. ${selectedEntry.bp.learningFocus}`,
        reasoning: `Computed from ${selectedEntry.score.matchedSkills.length}/${selectedEntry.bp.requiredSkills.length} matching skills (${selectedEntry.score.verifiedMatched.length} verified/evidence-backed)${selectedEntry.score.interestHits.length ? ` plus stated interests (${selectedEntry.score.interestHits.join(", ")})` : ""}.`,
        supporting_evidence: [
          ...selectedEntry.score.verifiedMatched.slice(0, 2).map((s) => `Verified skill: ${s}`),
          ...verifiedArtifacts.slice(0, 1).map((e) => `Artifact: ${e.title}`),
        ],
        next_action: `Set ${selectedEntry.bp.title} as your active pathway and complete its first milestone.`,
        limitations: "Alignment is calculated from recorded skills and blueprint keywords; market hiring demand varies by company.",
        confidence_label:
          selectedEntry.score.verifiedMatched.length >= 2
            ? "high_alignment"
            : selectedEntry.score.matchedSkills.length >= 1
              ? "moderate_alignment"
              : "exploratory",
        status: "active",
        source: "deterministic_fallback",
        created_at: now,
      },
      {
        id: `crec-${crypto.randomUUID().slice(0, 8)}-gap`,
        user_id: student.user_id,
        recommendation_type: "skill_gap",
        title: primaryGap ? `Close Core Skill Gap: ${primaryGap}` : "Deepen Production Verification",
        description: primaryGap
          ? `Your profile does not yet show assessed or verified proficiency in ${primaryGap}, which is required for ${selectedEntry.bp.title}.`
          : `All baseline skills for ${selectedEntry.bp.title} are covered. Shift focus to peer-reviewed production reliability.`,
        reasoning: primaryGap
          ? `Missing against the ${selectedEntry.bp.title} skill blueprint (${selectedEntry.score.missingSkills.join(", ")}).`
          : "Based on full baseline skill coverage in your Work Proof Passport.",
        supporting_evidence: student.skills.map((s) => `${s.skill_name} (${s.verified_score}%)`).slice(0, 3),
        next_action: primaryGap
          ? `Log a learning activity for ${primaryGap} and ship a small tested deliverable.`
          : "Submit an advanced Problem Exchange brief for rubric review.",
        limitations: "Unrecorded offline knowledge is not visible until added and assessed/reviewed.",
        confidence_label: verifiedSkills.length > 0 ? "evidence_backed" : "exploratory",
        status: "active",
        source: "deterministic_fallback",
        created_at: now,
      },
      {
        id: `crec-${crypto.randomUUID().slice(0, 8)}-proj`,
        user_id: student.user_id,
        recommendation_type: "project",
        title: selectedEntry.bp.suggestedProjects[0].title,
        description: selectedEntry.bp.suggestedProjects[0].outcome,
        reasoning: `Practical project deliverables upgrade self-reported or quiz-only skills into verified Work Proof evidence.`,
        supporting_evidence: verifiedArtifacts.length > 0
          ? [`Existing verified proof: ${verifiedArtifacts[0].title}`]
          : ["No verified project proof recorded yet"],
        next_action: "Submit your repository link via Career Twin Evidence Submission once built.",
        limitations: "Project suggestions are deterministic templates until a live AI model is configured.",
        confidence_label: "high_alignment",
        status: "active",
        source: "deterministic_fallback",
        created_at: now,
      },
      {
        id: `crec-${crypto.randomUUID().slice(0, 8)}-learn`,
        user_id: student.user_id,
        recommendation_type: "learning",
        title: `Structured Practice: ${selectedEntry.bp.milestones[0].title}`,
        description: selectedEntry.bp.milestones[0].description,
        reasoning: `Paired with ${selectedEntry.bp.title} milestones to build measurable progress step by step.`,
        supporting_evidence: student.endorsements.slice(0, 1).map((e) => `Endorsement from ${e.endorser_org}`),
        next_action: "Add this milestone as a tracked learning activity below.",
        limitations: "Self-directed completion records remain marked self-reported until reviewed.",
        confidence_label: "moderate_alignment",
        status: "active",
        source: "deterministic_fallback",
        created_at: now,
      },
      {
        id: `crec-${crypto.randomUUID().slice(0, 8)}-dev`,
        user_id: student.user_id,
        recommendation_type: "development",
        title: !student.github_url || !student.resume_url
          ? "Complete Portfolio & Evidence Links"
          : "Request Structured Faculty or Company Endorsement",
        description: !student.github_url || !student.resume_url
          ? "Linking your GitHub repository and resume gives reviewers direct context alongside verified artifacts."
          : "Submit one completed project brief for formal rubric feedback to strengthen credibility.",
        reasoning:
          !student.github_url || !student.resume_url
            ? "Detected missing portfolio URL field(s) in your Student Profile."
            : `Currently records ${student.endorsements.length} endorsement(s) on your Work Proof Passport.`,
        supporting_evidence: [
          student.github_url ? "GitHub URL present" : "GitHub URL missing",
          student.resume_url ? "Resume link present" : "Resume link missing",
        ],
        next_action: !student.github_url
          ? "Add a valid GitHub profile URL and sync public repos."
          : "Request a structured rubric review from faculty or a company mentor.",
        limitations: "Completeness checks reflect profile fields only and do not evaluate code quality.",
        confidence_label: "evidence_backed",
        status: "active",
        source: "deterministic_fallback",
        created_at: now,
      },
    ];
  }

  // Persist structured skill gaps (career_skill_gaps table parity)
  const skillGaps: CareerSkillGapRecord[] = selectedEntry.bp.requiredSkills.map((reqSkill) => {
    const match = student.skills.find((sk) => normalizeSkillMatch(sk.skill_name, reqSkill));
    const evidenceStatus: CareerSkillGapRecord["evidence_status"] = match
      ? match.is_verified && match.evidence_count > 0
        ? "verified"
        : match.is_verified
          ? "assessed"
          : "self_reported"
      : "missing";
    return {
      id: `csg-${crypto.randomUUID().slice(0, 8)}`,
      user_id: student.user_id,
      pathway_title: selectedEntry.bp.title,
      skill_name: reqSkill,
      current_score: match ? match.verified_score : null,
      evidence_status: evidenceStatus,
      priority: evidenceStatus === "missing" ? "high" : evidenceStatus === "self_reported" ? "medium" : "low",
      gap_reason:
        evidenceStatus === "missing"
          ? `No recorded benchmark for ${reqSkill} against ${selectedEntry.bp.title}.`
          : evidenceStatus === "self_reported"
            ? `Self-reported (${match?.verified_score}/100) — needs verified assessment or reviewed project evidence.`
            : evidenceStatus === "assessed"
              ? `Assessment-verified (${match?.verified_score}/100) — attach a reviewed project artifact to strengthen proof.`
              : `Evidence-backed (${match?.verified_score}/100, ${match?.evidence_count} artifact(s)).`,
      next_action:
        evidenceStatus === "missing"
          ? `Start a practical learning activity and repository covering ${reqSkill}.`
          : evidenceStatus === "self_reported"
            ? `Take a timed assessment or submit project evidence for ${reqSkill}.`
            : `Maintain currency with production-grade ${reqSkill} projects.`,
      limitations: "Derived strictly from recorded profile skills and pathway blueprints.",
      source,
      updated_at: now,
    };
  });

  // Preserve saved/completed status on matching titles
  const existingRecs = db.careerRecommendations.filter((r) => r.user_id === student.user_id);
  const keptStatusRecs = existingRecs.filter((r) => r.status === "saved" || r.status === "completed");
  const finalRecs = [
    ...keptStatusRecs,
    ...recItems.filter(
      (n) => !keptStatusRecs.some((k) => k.title.toLowerCase() === n.title.toLowerCase())
    ),
  ];

  // Build / refresh pathways while preserving completed milestone state!
  const existingPathways = db.careerPathways.filter((p) => p.user_id === student.user_id);
  const pathways: CareerPathway[] = scored.slice(0, 3).map(({ bp, score }, idx) => {
    const prev = existingPathways.find(
      (p) => p.career_title.toLowerCase() === bp.title.toLowerCase()
    );
    const milestones: CareerPathwayMilestone[] = bp.milestones.map((m, mIdx) => {
      const prevMs = prev?.milestones.find(
        (pm) => pm.title.toLowerCase() === m.title.toLowerCase()
      );
      return {
        id: prevMs?.id || `ms-${bp.id}-${mIdx + 1}`,
        title: m.title,
        category: m.category,
        skill_focus: m.skill_focus,
        description: m.description,
        completed: prevMs?.completed ?? false,
        completed_at: prevMs?.completed_at ?? null,
      };
    });
    const isActive =
      selectedEntry.bp.id === bp.id || (!focusPathway && idx === 0);
    return {
      id: prev?.id || `cpw-${crypto.randomUUID().slice(0, 8)}`,
      user_id: student.user_id,
      career_title: bp.title,
      required_skills: bp.requiredSkills,
      recommended_projects: bp.suggestedProjects,
      milestones,
      pathway_status: isActive ? "active" : "explored",
      alignment_pct: score.alignmentPct,
      source,
      created_at: prev?.created_at || now,
      updated_at: now,
    };
  });

  const profile: CareerTwinProfile = {
    id: existing?.id || `ctp-${crypto.randomUUID().slice(0, 8)}`,
    user_id: student.user_id,
    career_interests: interests,
    career_goals: goals,
    current_profile_summary: profileSummary,
    last_generated_at: now,
    created_at: existing?.created_at || now,
    updated_at: now,
  };

  return { ok: true, profile, recommendations: finalRecs, pathways, skillGaps, usageRecord, source };
}

export function runCareerSimulation(params: {
  student: StudentProfile;
  twinProfile: CareerTwinProfile;
  simulationName?: string;
  selectedPathway: string;
  comparePathways: string[];
}): CareerSimulationRecord {
  const { student, twinProfile, simulationName, selectedPathway, comparePathways } = params;
  const uniqueNames = Array.from(
    new Set([selectedPathway, ...comparePathways].slice(0, 5))
  );

  const comparisons: CareerSimulationPathwayComparison[] = uniqueNames.map((name) => {
    const bp = findBlueprint(name);
    const sc = scoreBlueprintAlignment(
      bp,
      student,
      twinProfile.career_interests,
      twinProfile.career_goals
    );
    const coveragePct = Math.round(
      (sc.matchedSkills.length / Math.max(1, bp.requiredSkills.length)) * 100
    );
    const verifiedCoveragePct = Math.round(
      (sc.verifiedMatched.length / Math.max(1, bp.requiredSkills.length)) * 100
    );
    return {
      pathway_id: bp.id,
      pathway_title: bp.title,
      coverage_pct: coveragePct,
      verified_coverage_pct: verifiedCoveragePct,
      matched_skills: sc.matchedSkills,
      missing_skills: sc.missingSkills,
      suggested_milestones: bp.milestones.map((m) => m.title),
      suggested_projects: bp.suggestedProjects.map((p) => p.title),
      learning_focus: bp.learningFocus,
      disclaimer:
        "Advisory skill-gap comparison only. Does not guarantee employment outcomes or predict exact salaries.",
    };
  });

  const best = [...comparisons].sort((a, b) => b.coverage_pct - a.coverage_pct)[0];
  const now = new Date().toISOString();

  return {
    id: `csim-${crypto.randomUUID().slice(0, 8)}`,
    user_id: student.user_id,
    simulation_name:
      simulationName?.trim() ||
      `Comparison: ${comparisons.map((c) => c.pathway_title).join(" vs ")}`.slice(0, 160),
    selected_pathway: findBlueprint(selectedPathway).title,
    input_snapshot: {
      skills_count: student.skills.length,
      verified_skills_count: student.skills.filter((s) => s.is_verified).length,
      verified_evidence_count: student.evidence.filter((e) => e.verified).length,
      career_interests: twinProfile.career_interests,
      career_goals: twinProfile.career_goals,
      compared_pathways: comparisons.map((c) => c.pathway_title),
    },
    generated_result: {
      comparisons,
      summary: `Based on your current verified skills and artifacts, ${best.pathway_title} shows the highest skill overlap (${best.coverage_pct}% overall, ${best.verified_coverage_pct}% evidence-backed) among the ${comparisons.length} pathways compared.`,
      source: isAiProviderConfigured() ? "ai_model" : "deterministic_fallback",
      disclaimer: CAREER_TWIN_DISCLAIMER,
    },
    created_at: now,
  };
}

export type AnswerCareerTwinOutcome =
  | {
      ok: true;
      message: CareerTwinChatMessage;
      usageRecord: CareerAiUsageRecord;
    }
  | {
      ok: false;
      status: number;
      errorCode: string;
      message: string;
      retryable: boolean;
      usageRecord: CareerAiUsageRecord;
    };

export async function answerCareerTwinQuestion(params: {
  question: string;
  student: StudentProfile;
  twinProfile: CareerTwinProfile;
  pathways: CareerPathway[];
  opportunities: Opportunity[];
  idempotencyKey?: string;
}): Promise<AnswerCareerTwinOutcome> {
  const { question, student, twinProfile, pathways, opportunities, idempotencyKey } = params;
  const now = new Date().toISOString();
  const qLower = question.toLowerCase();
  const cfg = resolveAiProviderConfig();

  const verifiedSkills = student.skills.filter((s) => s.is_verified);
  const selfReportedSkills = student.skills.filter((s) => !s.is_verified);
  const verifiedEvidence = student.evidence.filter((e) => e.verified);
  const activePathway = pathways.find((p) => p.pathway_status === "active") || pathways[0];
  const scored = PATHWAY_BLUEPRINTS.map((bp) => ({
    bp,
    score: scoreBlueprintAlignment(bp, student, twinProfile.career_interests, twinProfile.career_goals),
  })).sort((a, b) => b.score.alignmentPct - a.score.alignmentPct);
  const targetBp = activePathway ? findBlueprint(activePathway.career_title) : scored[0].bp;
  const targetScore = scoreBlueprintAlignment(targetBp, student, twinProfile.career_interests, twinProfile.career_goals);

  const citations = [
    ...verifiedSkills.slice(0, 3).map((s) => `Verified skill: ${s.skill_name} (${s.verified_score}%)`),
    ...verifiedEvidence.slice(0, 2).map((e) => `Work Proof: ${e.title}`),
    ...(twinProfile.career_interests.length > 0
      ? [`Interests: ${twinProfile.career_interests.slice(0, 3).join(", ")}`]
      : []),
  ];

  const systemPrompt =
    "You are Career Twin AI, a grounded career advisor for adults (18+). Answer concisely in plain text referencing ONLY the student's actual verified skills, projects, interests, and gaps. Never invent achievements or guarantee jobs/salaries. Return JSON: { answer, reasoning }.";
  const userPrompt = `Question: ${question}\nVerified skills: ${verifiedSkills.map((s) => `${s.skill_name} (${s.verified_score}%)`).join(", ") || "None"}. Self-reported: ${selfReportedSkills.map((s) => s.skill_name).join(", ") || "None"}. Verified projects: ${verifiedEvidence.map((e) => e.title).join(", ") || "None"}. Interests: ${twinProfile.career_interests.join(", ") || "Not set"}. Active pathway: ${targetBp.title}. Missing skills: ${targetScore.missingSkills.join(", ") || "None"}.`;

  const aiRes = await callStructuredAiProvider({ systemPrompt, userPrompt, maxOutputTokens: 700 });
  if (aiRes.ok) {
    try {
      const parsed = z
        .object({ answer: z.string().min(10).max(1600), reasoning: z.string().min(5).max(500) })
        .safeParse(JSON.parse(aiRes.content));
      if (!parsed.success) {
        return {
          ok: false,
          status: 502,
          errorCode: "invalid_ai_output",
          message: "AI mentor returned an invalid response shape. Please ask again.",
          retryable: true,
          usageRecord: buildUsageRecord({
            userId: student.user_id,
            operation: "chat",
            provider: aiRes.provider,
            model: aiRes.model,
            promptTokens: aiRes.promptTokens,
            completionTokens: aiRes.completionTokens,
            estimatedCostUsd: aiRes.estimatedCostUsd,
            latencyMs: aiRes.latencyMs,
            status: "validation_error",
            errorCode: "invalid_ai_output",
            idempotencyKey,
          }),
        };
      }
      return {
        ok: true,
        message: {
          id: `cmsg-${crypto.randomUUID().slice(0, 8)}`,
          user_id: student.user_id,
          role: "assistant",
          content: parsed.data.answer,
          reasoning: parsed.data.reasoning,
          citations,
          source: "ai_model",
          created_at: now,
        },
        usageRecord: buildUsageRecord({
          userId: student.user_id,
          operation: "chat",
          provider: aiRes.provider,
          model: aiRes.model,
          promptTokens: aiRes.promptTokens,
          completionTokens: aiRes.completionTokens,
          estimatedCostUsd: aiRes.estimatedCostUsd,
          latencyMs: aiRes.latencyMs,
          status: "success",
          idempotencyKey,
        }),
      };
    } catch {
      return {
        ok: false,
        status: 502,
        errorCode: "invalid_ai_json",
        message: "AI mentor output could not be parsed safely.",
        retryable: true,
        usageRecord: buildUsageRecord({
          userId: student.user_id,
          operation: "chat",
          provider: aiRes.provider,
          model: aiRes.model,
          latencyMs: aiRes.latencyMs,
          status: "validation_error",
          errorCode: "invalid_ai_json",
          idempotencyKey,
        }),
      };
    }
  } else if (!aiRes.unconfigured || cfg.requireLive) {
    return {
      ok: false,
      status: 503,
      errorCode: aiRes.errorCode,
      message: aiRes.message,
      retryable: aiRes.retryable,
      usageRecord: buildUsageRecord({
        userId: student.user_id,
        operation: "chat",
        provider: cfg.provider,
        model: cfg.model,
        latencyMs: aiRes.latencyMs,
        status: aiRes.errorCode === "timeout" ? "timeout" : aiRes.errorCode === "rate_limited" ? "rate_limited" : "provider_error",
        errorCode: aiRes.errorCode,
        idempotencyKey,
      }),
    };
  }

  let content = "";
  let reasoning = "";

  if (qLower.includes("miss") || qLower.includes("gap")) {
    content =
      targetScore.missingSkills.length > 0
        ? `Compared against the ${targetBp.title} pathway, your current missing skills are: ${targetScore.missingSkills.join(", ")}.${selfReportedSkills.length > 0 ? ` Additionally, these self-reported skills need verified proof or assessments: ${selfReportedSkills.map((s) => s.skill_name).join(", ")}.` : ""}`
        : `You currently cover all baseline skills listed in the ${targetBp.title} blueprint. Next, strengthen proof depth by attaching peer-reviewed production deliverables.`;
    reasoning = `Compared ${student.skills.length} recorded skill(s) against the ${targetBp.title} skill requirements without assuming unrecorded expertise.`;
  } else if (qLower.includes("project") || qLower.includes("build")) {
    const openProj = opportunities.find((o) => o.status === "open" && o.opportunity_type === "project");
    content = `Recommended next projects for ${targetBp.title}: (1) ${targetBp.suggestedProjects[0].title} — ${targetBp.suggestedProjects[0].outcome} (2) ${targetBp.suggestedProjects[1].title} — ${targetBp.suggestedProjects[1].outcome}${openProj ? ` You can also explore the open Problem Exchange brief "${openProj.title}" from ${openProj.company_name}.` : ""}`;
    reasoning = `Selected based on ${targetBp.title} requirements and your current verified artifact count (${verifiedEvidence.length}).`;
  } else if (qLower.includes("path") || qLower.includes("match") || qLower.includes("interest")) {
    content = `Based on your recorded skills and stated interests (${twinProfile.career_interests.join(", ") || "none saved yet"}), your top three exploratory directions are: ${scored
      .slice(0, 3)
      .map((s, idx) => `${idx + 1}. ${s.bp.title} (${s.score.alignmentPct}% alignment)`)
      .join(" · ")}. These are advisory matches, not guaranteed job outcomes.`;
    reasoning = `Scored across 5 pathway blueprints using verified/assessed skill overlap and your saved career interests.`;
  } else if (qLower.includes("portfolio") || qLower.includes("improve") || qLower.includes("passport")) {
    const fixes: string[] = [];
    if (!student.github_url) fixes.push("add your GitHub profile URL");
    if (!student.resume_url) fixes.push("attach your current resume");
    if (!student.bio || student.bio.length < 40) fixes.push("expand your bio to explain what you build");
    if (verifiedEvidence.length < 2) fixes.push("submit another real-world project for verified reviewer feedback");
    if (selfReportedSkills.length > 0) fixes.push(`verify self-reported skills (${selfReportedSkills.map((s) => s.skill_name).join(", ")})`);
    content =
      fixes.length > 0
        ? `To strengthen your Work Proof Passport portfolio right now: ${fixes.map((f, i) => `${i + 1}) ${f}`).join("; ")}. Keep your strongest verified evidence (${verifiedEvidence[0]?.title || "submit your first reviewed project"}) set to public or employers-and-colleges visibility.`
        : `Your portfolio covers GitHub, resume, bio, and ${verifiedEvidence.length} verified artifacts. Next, add concise architecture trade-off notes and request one more department or company endorsement.`;
    reasoning = `Audited directly from your Work Proof Passport completeness fields and ${verifiedEvidence.length} verified artifact(s).`;
  } else {
    const nextSkill = targetScore.missingSkills[0] || selfReportedSkills[0]?.skill_name;
    content = nextSkill
      ? `The highest-leverage skill to develop next for ${targetBp.title} is ${nextSkill}. Start with "${targetBp.milestones[0].title}" and link a small tested repository back to your Work Proof Passport so employers see evidence rather than self-claims.`
      : `You already cover the baseline skills for ${targetBp.title}. Focus next on deeper system trade-offs, automated testing, and completing a reviewed Problem Exchange brief.`;
    reasoning = `Prioritised the top uncovered or unverified skill in your ${targetBp.title} pathway (${targetScore.alignmentPct}% current alignment).`;
  }

  return {
    ok: true,
    message: {
      id: `cmsg-${crypto.randomUUID().slice(0, 8)}`,
      user_id: student.user_id,
      role: "assistant",
      content,
      reasoning,
      citations,
      source: "deterministic_fallback",
      created_at: now,
    },
    usageRecord: buildUsageRecord({
      userId: student.user_id,
      operation: "chat",
      provider: "deterministic_fallback",
      model: "deterministic-rules-v1",
      latencyMs: 0,
      status: "success",
      idempotencyKey,
    }),
  };
}
