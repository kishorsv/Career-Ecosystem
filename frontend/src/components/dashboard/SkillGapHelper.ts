import type { Opportunity, StudentProfile, StudentSkill } from "@/lib/types";

export interface SkillGapReport {
  matchPct: number;
  matchedSkills: Array<{ name: string; score: number; verified: boolean }>;
  missingSkills: string[];
  recommendedAction: string;
}

/**
 * Deterministic Skill Gap Intelligence calculator comparing a student's
 * demonstrated skills against an opportunity's required skills.
 */
export function computeSkillGap(
  studentSkills: StudentSkill[],
  requiredSkills: string[]
): SkillGapReport {
  if (requiredSkills.length === 0) {
    return {
      matchPct: 100,
      matchedSkills: [],
      missingSkills: [],
      recommendedAction: "All baseline criteria covered.",
    };
  }

  const matchedSkills: Array<{ name: string; score: number; verified: boolean }> = [];
  const missingSkills: string[] = [];

  for (const req of requiredSkills) {
    const reqNorm = req.toLowerCase();
    const match = studentSkills.find(
      (s) =>
        s.skill_name.toLowerCase() === reqNorm ||
        s.skill_name.toLowerCase().includes(reqNorm.split("&")[0].trim()) ||
        reqNorm.includes(s.skill_name.toLowerCase().split("&")[0].trim())
    );
    if (match && match.verified_score >= 60) {
      matchedSkills.push({
        name: req,
        score: match.verified_score,
        verified: match.is_verified,
      });
    } else {
      missingSkills.push(req);
    }
  }

  const coverageWeight = (matchedSkills.length / requiredSkills.length) * 70;
  const verifiedBonus =
    matchedSkills.length > 0
      ? (matchedSkills.filter((m) => m.verified).length / requiredSkills.length) * 30
      : 0;
  const matchPct = Math.min(100, Math.round(coverageWeight + verifiedBonus));

  const recommendedAction =
    missingSkills.length > 0
      ? `Complete a brief or assessment demonstrating ${missingSkills[0]} to improve match.`
      : matchedSkills.some((m) => !m.verified)
        ? "Get remaining self-reported skills verified via an assessment or project review."
        : "Strong verified alignment — ready to apply directly with your Work Proof Passport.";

  return { matchPct, matchedSkills, missingSkills, recommendedAction };
}

/**
 * Computes deterministic Industry Readiness Index (0-100) from verified skills,
 * work proof artifacts, and endorsements.
 */
export function computeReadinessScore(profile: StudentProfile): number {
  const verifiedSkills = profile.skills.filter((s) => s.is_verified).length;
  const avgSkill =
    profile.skills.length > 0
      ? profile.skills.reduce((acc, s) => acc + s.verified_score, 0) /
        profile.skills.length
      : 0;
  const verifiedArtifacts = profile.evidence.filter((e) => e.verified).length;
  const endorsementScore = Math.min(20, profile.endorsements.length * 8);
  const score = Math.round(
    Math.min(40, verifiedSkills * 9 + avgSkill * 0.15) +
      Math.min(40, verifiedArtifacts * 13) +
      endorsementScore
  );
  return Math.max(25, Math.min(99, score));
}

export interface RoadmapMilestone {
  id: string;
  title: string;
  skill: string;
  type: "skill" | "project" | "assessment" | "endorsement";
  completed: boolean;
  detail: string;
}

export interface CareerTrackSpec {
  id: string;
  label: string;
  targetSkills: string[];
  recommendedOpportunities: (opps: Opportunity[]) => Opportunity[];
}

export const CAREER_TRACKS: CareerTrackSpec[] = [
  {
    id: "backend",
    label: "Backend Systems & API Engineer",
    targetSkills: [
      "Python & FastAPI",
      "PostgreSQL & SQL",
      "REST API Security",
      "Docker & CI/CD",
      "System Architecture",
    ],
    recommendedOpportunities: (opps) =>
      opps.filter((o) =>
        o.required_skills.some(
          (s) => s.includes("FastAPI") || s.includes("Security") || s.includes("PostgreSQL")
        )
      ),
  },
  {
    id: "fullstack",
    label: "Full-Stack Product Engineer",
    targetSkills: [
      "TypeScript & React",
      "Next.js App Router",
      "PostgreSQL & SQL",
      "Python & FastAPI",
      "REST API Security",
    ],
    recommendedOpportunities: (opps) =>
      opps.filter((o) =>
        o.required_skills.some(
          (s) => s.includes("React") || s.includes("Next.js") || s.includes("PostgreSQL")
        )
      ),
  },
  {
    id: "data",
    label: "Data Engineering & Analytics",
    targetSkills: [
      "PostgreSQL & SQL",
      "Data Analytics & BI",
      "Python & FastAPI",
      "Docker & CI/CD",
    ],
    recommendedOpportunities: (opps) =>
      opps.filter((o) =>
        o.required_skills.some(
          (s) => s.includes("Data") || s.includes("PostgreSQL")
        )
      ),
  },
];

export function buildTrackMilestones(
  track: CareerTrackSpec,
  profile: StudentProfile
): RoadmapMilestone[] {
  const milestones: RoadmapMilestone[] = track.targetSkills.map((skill, idx) => {
    const found = profile.skills.find(
      (s) => s.skill_name.toLowerCase() === skill.toLowerCase()
    );
    const completed = Boolean(found && (found.is_verified || found.verified_score >= 75));
    return {
      id: `ms-skill-${idx}`,
      title: completed
        ? `Verified proficiency in ${skill}`
        : `Complete brief or assessment in ${skill}`,
      skill,
      type: found ? "assessment" : "skill",
      completed,
      detail: found
        ? `Current benchmark score: ${found.verified_score}/100 (${found.evidence_count} artifact${found.evidence_count === 1 ? "" : "s"})`
        : "Not yet added to Work Proof Passport — pass a timed check or attach a project repo.",
    };
  });

  const hasCompanyReview = profile.evidence.some(
    (e) => e.verified && Boolean(e.reviewer_org) && e.reviewer_org !== "Career Ecosystem"
  );
  milestones.push({
    id: "ms-review",
    title: "Earn 1 verified industry project review",
    skill: "Verified Work Proof",
    type: "project",
    completed: hasCompanyReview,
    detail: hasCompanyReview
      ? "At least one company-reviewed deliverable is published on your passport."
      : "Submit a Problem Exchange deliverable to earn an employer-signed rubric review.",
  });

  const hasCollegeEndorsement = profile.endorsements.some(
    (e) => e.endorser_type === "college" || e.endorser_type === "faculty"
  );
  milestones.push({
    id: "ms-endorse",
    title: "Obtain faculty / college placement endorsement",
    skill: "Campus Verification",
    type: "endorsement",
    completed: hasCollegeEndorsement,
    detail: hasCollegeEndorsement
      ? "Institution endorsement confirmed on Work Proof Passport."
      : "Request capstone verification from your department placement coordinator.",
  });

  return milestones;
}
