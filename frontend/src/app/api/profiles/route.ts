import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { computeIndustryReadinessBreakdown } from "@/lib/server/intelligence";
import { requireRole } from "@/lib/server/auth";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { ProfileUpdateSchema } from "@/lib/server/validation";

export async function GET(req: Request) {
  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const { user } = auth;

  if (user.role === "student") {
    const profile = db.students.find((s) => s.user_id === user.id);
    if (!profile) {
      return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
    }
    const readiness = computeIndustryReadinessBreakdown(profile, db.teams);
    return NextResponse.json({
      role: "student",
      profile: { ...profile, readiness_score: readiness.overallScore },
      readiness,
    });
  }

  if (user.role === "company") {
    const profile = db.companies.find((c) => c.user_id === user.id);
    if (!profile) {
      return NextResponse.json({ error: "Company profile not found." }, { status: 404 });
    }
    return NextResponse.json({ role: "company", profile });
  }

  if (user.role === "college") {
    const profile = db.colleges.find((col) => col.user_id === user.id);
    if (!profile) {
      return NextResponse.json({ error: "College profile not found." }, { status: 404 });
    }
    return NextResponse.json({ role: "college", profile });
  }

  return NextResponse.json({ role: "admin", user, config: db.platformConfig });
}

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = ProfileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile fields." },
      { status: 422 }
    );
  }

  const data = parsed.data;
  const db = loadServerDb();
  const { user } = auth;

  if (user.role === "student") {
    const existing = db.students.find((s) => s.user_id === user.id);
    if (!existing) {
      return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
    }
    const updated = {
      ...existing,
      full_name: data.full_name ?? existing.full_name,
      headline: data.headline ?? existing.headline,
      bio: data.bio ?? existing.bio,
      college_name: data.college_name ?? existing.college_name,
      department_name: data.department_name ?? existing.department_name,
      programme: data.programme ?? existing.programme,
      graduation_year: data.graduation_year ?? existing.graduation_year,
      cgpa: data.cgpa ?? existing.cgpa,
      city: data.city ?? existing.city,
      country: data.country ?? existing.country,
      github_url: data.github_url ?? existing.github_url,
      linkedin_url: data.linkedin_url ?? existing.linkedin_url,
      resume_url: data.resume_url ?? existing.resume_url,
      career_interests: data.career_interests ?? existing.career_interests,
    };
    const readiness = computeIndustryReadinessBreakdown(updated, db.teams);
    updated.readiness_score = readiness.overallScore;
    persistServerDb({
      ...db,
      users: db.users.map((u) =>
        u.id === user.id ? { ...u, full_name: updated.full_name } : u
      ),
      students: db.students.map((s) => (s.id === existing.id ? updated : s)),
    });
    metric("profiles.updated", 1, { role: "student" });
    return NextResponse.json({ profile: updated, readiness });
  }

  if (user.role === "company") {
    const existing = db.companies.find((c) => c.user_id === user.id);
    if (!existing) {
      return NextResponse.json({ error: "Company profile not found." }, { status: 404 });
    }
    const updated = {
      ...existing,
      company_name: data.company_name ?? existing.company_name,
      industry: data.industry ?? existing.industry,
      city: data.city ?? existing.city,
      country: data.country ?? existing.country,
      website: data.website ?? existing.website,
      size_band: data.size_band ?? existing.size_band,
      description: data.description ?? existing.description,
    };
    persistServerDb({
      ...db,
      companies: db.companies.map((c) => (c.id === existing.id ? updated : c)),
    });
    metric("profiles.updated", 1, { role: "company" });
    return NextResponse.json({ profile: updated });
  }

  if (user.role === "college") {
    const existing = db.colleges.find((col) => col.user_id === user.id);
    if (!existing) {
      return NextResponse.json({ error: "College profile not found." }, { status: 404 });
    }
    const updated = {
      ...existing,
      institution_name: data.institution_name ?? existing.institution_name,
      aishe_or_code: data.aishe_or_code ?? existing.aishe_or_code,
      city: data.city ?? existing.city,
      state: data.state ?? existing.state,
      country: data.country ?? existing.country,
      website: data.website ?? existing.website,
      accreditation: data.accreditation ?? existing.accreditation,
    };
    persistServerDb({
      ...db,
      colleges: db.colleges.map((col) => (col.id === existing.id ? updated : col)),
    });
    metric("profiles.updated", 1, { role: "college" });
    return NextResponse.json({ profile: updated });
  }

  return NextResponse.json({ ok: true });
}
