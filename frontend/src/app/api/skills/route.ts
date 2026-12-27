import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { getAuthenticatedUser, requireRole } from "@/lib/server/auth";
import { computeIndustryReadinessBreakdown } from "@/lib/server/intelligence";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { SkillAddSchema } from "@/lib/server/validation";

export async function GET(req: Request) {
  const actor = await getAuthenticatedUser(req);
  const db = loadServerDb();
  const student = actor?.role === "student"
    ? db.students.find((s) => s.user_id === actor.id) || null
    : null;
  return NextResponse.json({
    catalog: db.skillsCatalog,
    student_skills: student?.skills || [],
  });
}

export async function POST(req: Request) {
  const auth = await requireRole(req, ["student"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = SkillAddSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid skill input." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  if (!student) {
    return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
  }

  if (
    student.skills.some(
      (s) => s.skill_name.toLowerCase() === parsed.data.skill_name.toLowerCase()
    )
  ) {
    return NextResponse.json(
      { error: "Skill already exists in your profile." },
      { status: 409 }
    );
  }

  const score =
    parsed.data.proficiency_level === "advanced"
      ? 78
      : parsed.data.proficiency_level === "intermediate"
        ? 65
        : 52;

  const newSkill = {
    id: `ss-${Date.now()}`,
    student_id: student.id,
    skill_id: `sk-${Date.now()}`,
    skill_name: parsed.data.skill_name,
    category: parsed.data.category,
    proficiency_level: parsed.data.proficiency_level,
    verified_score: score,
    evidence_count: 0,
    is_verified: false,
  };

  const updatedStudent = {
    ...student,
    skills: [...student.skills, newSkill],
  };
  updatedStudent.readiness_score = computeIndustryReadinessBreakdown(
    updatedStudent,
    db.teams
  ).overallScore;

  persistServerDb({
    ...db,
    students: db.students.map((s) => (s.id === student.id ? updatedStudent : s)),
  });

  metric("skills.added", 1, { level: parsed.data.proficiency_level });
  return NextResponse.json({ skill: newSkill, skills: updatedStudent.skills }, { status: 201 });
}

export async function DELETE(req: Request) {
  const auth = await requireRole(req, ["student"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Skill id query parameter required." }, { status: 400 });
  }

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  if (!student) {
    return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
  }

  const target = student.skills.find((s) => s.id === id);
  if (!target) {
    return NextResponse.json({ error: "Skill not found." }, { status: 404 });
  }
  if (target.is_verified) {
    return NextResponse.json(
      { error: "Verified skills backed by passport evidence cannot be deleted directly." },
      { status: 400 }
    );
  }

  const updatedStudent = {
    ...student,
    skills: student.skills.filter((s) => s.id !== id),
  };
  persistServerDb({
    ...db,
    students: db.students.map((s) => (s.id === student.id ? updatedStudent : s)),
  });

  return NextResponse.json({ ok: true, skills: updatedStudent.skills });
}
