import { z } from "zod";
import { computeSkillGap } from "@/components/dashboard/SkillGapHelper";
import type {
  AiMentorResult,
  IndustryReadinessBreakdown,
  Opportunity,
  StudentProfile,
  Team,
} from "@/lib/types";

const AiResponseSchema = z.object({
  recommendations: z
    .array(
      z.object({
        category: z.enum([
          "Career Path",
          "Learning Resource",
          "Project Build",
          "Interview Prep",
          "Skill Requirement",
        ]),
        title: z.string().min(3).max(160),
        detail: z.string().min(10).max(600),
      })
    )
    .min(1)
    .max(6),
  nextAction: z.string().min(5).max(300),
});

/**
 * Computes multi-dimensional Industry Readiness across 6 transparent axes.
 * Explicitly enforces that quiz scores alone NEVER claim job-readiness without
 * verified project and reviewer evidence.
 */
export function computeIndustryReadinessBreakdown(
  student: StudentProfile,
  teams: Team[]
): IndustryReadinessBreakdown {
  const verifiedSkills = student.skills.filter((s) => s.is_verified);
  const avgSkill =
    student.skills.length > 0
      ? student.skills.reduce((a, b) => a + b.verified_score, 0) /
        student.skills.length
      : 0;
  const technicalScore = Math.min(
    100,
    Math.round(avgSkill * 0.65 + Math.min(35, verifiedSkills.length * 10))
  );

  const projectArtifacts = student.evidence.filter(
    (e) => e.evidence_type === "project" || e.evidence_type === "review"
  );
  const verifiedProjects = projectArtifacts.filter((e) => e.verified);
  const practicalScore = Math.min(
    100,
    verifiedProjects.length * 35 + Math.min(30, projectArtifacts.length * 15)
  );

  const hasBioAndDocs =
    (student.bio.length >= 40 ? 30 : 10) +
    (student.github_url ? 25 : 0) +
    (student.resume_url ? 25 : 0) +
    Math.min(20, student.endorsements.length * 10);
  const portfolioScore = Math.min(100, hasBioAndDocs);

  const myTeams = teams.filter((t) =>
    t.members.some((m) => m.user_id === student.user_id)
  );
  const completedTasks = myTeams.flatMap((t) =>
    t.tasks.filter((tk) => tk.done)
  ).length;
  const peerReviews = myTeams.flatMap((t) => t.peer_feedback || []).length;
  const collaborationScore = Math.min(
    100,
    myTeams.length * 30 + Math.min(40, peerReviews * 20) + Math.min(30, completedTasks * 10)
  );

  const communicationScore = Math.min(
    100,
    (student.headline.length >= 25 ? 25 : 10) +
      Math.min(45, projectArtifacts.filter((p) => p.summary.length >= 40).length * 22) +
      Math.min(30, student.endorsements.length * 15)
  );

  const problemSolvingScore = Math.min(
    100,
    Math.min(40, verifiedSkills.length * 12) +
      Math.min(60, verifiedProjects.length * 30)
  );

  const rawOverall = Math.round(
    technicalScore * 0.22 +
      practicalScore * 0.24 +
      problemSolvingScore * 0.18 +
      collaborationScore * 0.14 +
      communicationScore * 0.11 +
      portfolioScore * 0.11
  );

  // Enforce non-quiz sufficiency rule: quiz-only profile capped below "Industry Verified Ready"
  const hasRealProjectProof = verifiedProjects.length >= 1;
  const overallScore = hasRealProjectProof
    ? rawOverall
    : Math.min(rawOverall, 58);

  const readinessLabel = !hasRealProjectProof
    ? "Assessment-Only (Requires Verified Project Proof)"
    : overallScore >= 80
      ? "Industry Verified Builder"
      : overallScore >= 60
        ? "Progressing Toward Readiness"
        : "Foundation Stage";

  return {
    overallScore,
    jobReadyClaimed: false,
    readinessLabel,
    transparencyNote:
      "Scores aggregate verified skill benchmarks (22%), practical verified projects (24%), problem-solving evidence (18%), collaboration quality & peer feedback (14%), communication artifacts (11%), and portfolio completeness (11%). Passing an MCQ quiz alone caps readiness below verified status until project deliverables are reviewed.",
    dimensions: [
      {
        key: "technical",
        label: "Technical Skills",
        score: technicalScore,
        weightPct: 22,
        evidenceSummary: `${verifiedSkills.length} verified / ${student.skills.length} total tracked skills`,
        formulaNote: "Average benchmark score (65%) + verified skill count (35%)",
      },
      {
        key: "practical",
        label: "Practical Project Experience",
        score: practicalScore,
        weightPct: 24,
        evidenceSummary: `${verifiedProjects.length} verified project reviews / ${projectArtifacts.length} total projects`,
        formulaNote: "Verified deliverables (35 pts each) + submitted project repos (15 pts each)",
      },
      {
        key: "problem_solving",
        label: "Problem-Solving",
        score: problemSolvingScore,
        weightPct: 18,
        evidenceSummary: `${verifiedProjects.length} reviewed solutions across real briefs`,
        formulaNote: "Verified project reviews (30 pts each) + verified technical benchmarks",
      },
      {
        key: "collaboration",
        label: "Collaboration",
        score: collaborationScore,
        weightPct: 14,
        evidenceSummary: `${myTeams.length} squad(s), ${peerReviews} structured peer rubric review(s)`,
        formulaNote: "Squad participation + quality-reviewed peer feedback (never activity count alone)",
      },
      {
        key: "communication",
        label: "Communication",
        score: communicationScore,
        weightPct: 11,
        evidenceSummary: `${projectArtifacts.filter((p) => p.summary.length >= 40).length} documented artifacts`,
        formulaNote: "Clear project architecture summaries, endorsements, and headline clarity",
      },
      {
        key: "portfolio",
        label: "Professional Portfolio",
        score: portfolioScore,
        weightPct: 11,
        evidenceSummary: `${student.github_url ? "GitHub linked" : "No GitHub"} · ${student.endorsements.length} endorsements`,
        formulaNote: "Bio completeness, repository links, resume attachment, and endorsements",
      },
    ],
  };
}

/**
 * Unbiased transparent candidate matching combining verified project evidence,
 * demonstrated skills, and student-selected career interests.
 * Strictly ignores personal demographic traits.
 */
export function computeUnbiasedTalentMatches(
  students: StudentProfile[],
  requiredSkills: string[],
  interestQuery: string
) {
  return students
    .filter((s) => s.passport_public)
    .map((student) => {
      const gap =
        requiredSkills.length > 0
          ? computeSkillGap(student.skills, requiredSkills)
          : {
              matchPct: student.readiness_score,
              matchedSkills: student.skills
                .filter((sk) => sk.is_verified)
                .map((sk) => ({
                  name: sk.skill_name,
                  score: sk.verified_score,
                  verified: sk.is_verified,
                })),
              missingSkills: [] as string[],
              recommendedAction: "",
            };

      const verifiedProjectsCount = student.evidence.filter(
        (e) => e.verified && e.visibility !== "private"
      ).length;
      const interests = student.career_interests || [];
      const interestAligned =
        !interestQuery ||
        interests.some((i) =>
          i.toLowerCase().includes(interestQuery.toLowerCase())
        );

      const overallRankScore = Math.min(
        100,
        Math.round(
          gap.matchPct * 0.65 +
            Math.min(25, verifiedProjectsCount * 9) +
            (interestAligned ? 10 : 0)
        )
      );

      const explanation = [
        `${gap.matchedSkills.length} matching demonstrated skill(s)`,
        `${verifiedProjectsCount} verified public Work Proof artifact(s)`,
        interestQuery
          ? interestAligned
            ? `Aligned with student interest "${interestQuery}"`
            : "Included by skill match"
          : `${interests.slice(0, 2).join(", ") || "Open engineering tracks"}`,
      ];

      return {
        student,
        overallRankScore,
        skillMatchPct: gap.matchPct,
        verifiedProjectsCount,
        missingSkills: gap.missingSkills,
        matchedSkills: gap.matchedSkills,
        explanation,
      };
    })
    .sort((a, b) => b.overallRankScore - a.overallRankScore);
}

/**
 * Server-side AI Career Mentor.
 * Uses OpenAI or Gemini when AI_API_KEY / OPENAI_API_KEY / GEMINI_API_KEY is configured,
 * validates structured JSON output with Zod, and provides a clean deterministic fallback
 * when offline — always separating AI advice from verified Work Proof facts.
 */
export async function generateCareerMentorGuidance(params: {
  mode: string;
  targetRole: string;
  interests: string[];
  prompt: string;
  student: StudentProfile;
  opportunities: Opportunity[];
}): Promise<AiMentorResult> {
  const { mode, targetRole, interests, prompt, student, opportunities } = params;

  const verifiedFacts = [
    `Verified Readiness Index: ${student.readiness_score}% (computed from Work Proof Passport artifacts)`,
    `Verified Skills: ${
      student.skills
        .filter((s) => s.is_verified)
        .map((s) => `${s.skill_name} (${s.verified_score}%)`)
        .join(", ") || "None verified yet"
    }`,
    `Verified Project / Review Artifacts: ${student.evidence.filter((e) => e.verified).length}`,
    `Faculty / Company Endorsements: ${student.endorsements.length}`,
  ];

  const matchingOpp = opportunities.find(
    (o) =>
      o.title.toLowerCase().includes(targetRole.toLowerCase()) ||
      o.required_skills.some((s) =>
        targetRole.toLowerCase().includes(s.toLowerCase().split("&")[0].trim())
      )
  );
  const gap = computeSkillGap(
    student.skills,
    matchingOpp?.required_skills || ["Python & FastAPI", "PostgreSQL & SQL", "Docker & CI/CD"]
  );

  const deterministicFallback = (): AiMentorResult => ({
    mode,
    targetRole,
    source: "deterministic_fallback",
    aiGeneratedLabel: "Guidance Suggestion (Deterministic Fallback Engine — No External LLM Key Set)",
    disclaimer:
      "Advisory guidance only: suggestions below do not issue certifications, endorsements, or employment guarantees. Only Work Proof Passport records above reflect verified credentials.",
    verifiedPassportFacts: verifiedFacts,
    recommendations: [
      {
        category: "Skill Requirement",
        title: `Core Requirements for ${targetRole}`,
        detail:
          gap.missingSkills.length > 0
            ? `Your verified profile currently covers ${gap.matchPct}% of core stack criteria. Focus next on: ${gap.missingSkills.join(", ")}.`
            : `Strong core coverage (${gap.matchPct}%). Deepen production observability, testing, and system architecture artifacts.`,
        aiGenerated: true,
      },
      {
        category: "Project Build",
        title: matchingOpp
          ? `Suggested Brief: ${matchingOpp.title}`
          : `Build a Multi-User ${targetRole} Service with Automated Tests`,
        detail:
          matchingOpp?.description ||
          "Design an API with relational persistence, input validation, and an integration test suite to earn a verified review on your Work Proof Passport.",
        aiGenerated: true,
      },
      {
        category: "Learning Resource",
        title: "Targeted Engineering Curriculum",
        detail: `Prioritize hands-on SQL indexing, REST security boundaries, and ${interests[0] || "production deployment workflows"} before attempting advanced benchmarks.`,
        aiGenerated: true,
      },
      {
        category: "Interview Prep",
        title: `Technical Interview Prompt (${targetRole})`,
        detail: `Be ready to walk interviewers through trade-offs in your verified project "${student.evidence[0]?.title || "capstone repository"}", especially validation, schema constraints, and failure handling.`,
        aiGenerated: true,
      },
    ],
    nextAction: gap.recommendedAction,
  });

  const provider = (process.env.AI_PROVIDER || "deterministic_fallback").toLowerCase();
  const apiKey =
    process.env.AI_API_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.GEMINI_API_KEY;

  if (!apiKey || provider === "deterministic_fallback") {
    return deterministicFallback();
  }

  const systemPrompt = [
    "You are Career Ecosystem AI Mentor for adults (18+) preparing for software/data careers.",
    "Never fabricate verified scores, certificates, endorsements, or employment outcomes.",
    "Respond strictly as valid JSON matching { recommendations: [{ category, title, detail }], nextAction }.",
    `Categories allowed: "Career Path", "Learning Resource", "Project Build", "Interview Prep", "Skill Requirement".`,
  ].join(" ");

  const userContext = `Mode: ${mode}. Target role: ${targetRole}. Interests: ${interests.join(", ") || "General"}. Student verified facts: ${verifiedFacts.join(" | ")}. Gaps: ${gap.missingSkills.join(", ") || "None"}. Student prompt: ${prompt}`;

  try {
    if (provider === "openai" || process.env.OPENAI_API_KEY) {
      const model = process.env.AI_MODEL || "gpt-4o-mini";
      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userContext },
          ],
        }),
      });
      if (!resp.ok) return deterministicFallback();
      const json = (await resp.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawContent = json.choices?.[0]?.message?.content;
      if (!rawContent) return deterministicFallback();
      const parsed = AiResponseSchema.safeParse(JSON.parse(rawContent));
      if (!parsed.success) return deterministicFallback();
      return {
        mode,
        targetRole,
        source: "ai_model",
        aiGeneratedLabel: "AI-Generated Suggestion",
        disclaimer:
          "AI-generated career guidance. Verified credentials and scores shown separately reflect audited Work Proof Passport records.",
        verifiedPassportFacts: verifiedFacts,
        recommendations: parsed.data.recommendations.map((r) => ({
          ...r,
          aiGenerated: true as const,
        })),
        nextAction: parsed.data.nextAction,
      };
    }

    if (provider === "gemini" || process.env.GEMINI_API_KEY) {
      const model = process.env.AI_MODEL || "gemini-2.5-flash";
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\n${userContext}` }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );
      if (!resp.ok) return deterministicFallback();
      const json = (await resp.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return deterministicFallback();
      const parsed = AiResponseSchema.safeParse(JSON.parse(rawText));
      if (!parsed.success) return deterministicFallback();
      return {
        mode,
        targetRole,
        source: "ai_model",
        aiGeneratedLabel: "AI-Generated Suggestion",
        disclaimer:
          "AI-generated career guidance. Verified credentials and scores shown separately reflect audited Work Proof Passport records.",
        verifiedPassportFacts: verifiedFacts,
        recommendations: parsed.data.recommendations.map((r) => ({
          ...r,
          aiGenerated: true as const,
        })),
        nextAction: parsed.data.nextAction,
      };
    }
  } catch {
    return deterministicFallback();
  }

  return deterministicFallback();
}
