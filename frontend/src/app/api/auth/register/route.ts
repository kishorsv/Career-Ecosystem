import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog, attachSessionCookie } from "@/lib/server/auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rate-limit";
import {
  hashPassword,
  loadServerDb,
  persistServerDb,
  sanitizeUser,
  type StoredAuthRecord,
} from "@/lib/server/store";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/server/supabase";
import { RegisterSchema, SELF_REGISTER_ROLES } from "@/lib/server/validation";
import type { CollegeProfile, CompanyProfile, StudentProfile, UserRole } from "@/lib/types";

export async function POST(req: Request) {
  const startedAt = performance.now();
  const ip = getClientIdentifier(req);
  const rl = checkRateLimit(`register:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    metric("auth.register", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      { error: "Too many registration attempts. Please retry later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    metric("auth.register", 1, { outcome: "validation_error" });
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid registration details.",
        issues: parsed.error.issues,
      },
      { status: 422 }
    );
  }

  const data = parsed.data;

  // Hard security rule: never allow users to select or self-grant admin role
  if (data.role === "admin") {
    metric("auth.register", 1, { outcome: "admin_escalation_blocked" });
    appendAuditLog(
      req,
      { email: data.email, role: "student" },
      "ADMIN_SELF_REGISTER_BLOCKED",
      "user",
      data.email,
      "Blocked attempt to self-register with admin privileges."
    );
    return NextResponse.json(
      {
        error:
          "Forbidden: administrator privileges cannot be requested via public registration.",
      },
      { status: 403 }
    );
  }

  if (
    !SELF_REGISTER_ROLES.includes(
      data.role as (typeof SELF_REGISTER_ROLES)[number]
    )
  ) {
    return NextResponse.json(
      { error: "Role must be one of: student, company, college." },
      { status: 422 }
    );
  }

  const role = data.role as Exclude<UserRole, "admin">;
  const db = loadServerDb();

  if (db.users.some((u) => u.email.toLowerCase() === data.email)) {
    metric("auth.register", 1, { outcome: "duplicate_email" });
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  let supabaseVerificationPending = false;
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const { error: sbErr } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          emailRedirectTo: `${origin}/auth/callback?next=/dashboard/${role}`,
          data: {
            full_name: data.full_name,
            role,
            is_adult_verified: true,
          },
        },
      });
      if (sbErr) {
        metric("auth.register", 1, { outcome: "supabase_error" });
        return NextResponse.json({ error: sbErr.message }, { status: 400 });
      }
      supabaseVerificationPending = true;
    }
  }

  const nowIso = new Date().toISOString();
  const userId = `usr-${role}-${Date.now()}`;
  const newUser: StoredAuthRecord = {
    id: userId,
    email: data.email,
    full_name: data.full_name,
    role,
    is_active: true,
    is_adult_verified: true,
    consent_accepted: true,
    verification_status: role === "student" ? "verified" : "pending",
    created_at: nowIso,
    password_hash: hashPassword(data.password),
    email_verified: !supabaseVerificationPending,
  };

  let nextStudents = db.students;
  let nextCompanies = db.companies;
  let nextColleges = db.colleges;
  let nextVerifications = db.verifications;

  if (role === "student") {
    const baseSlug = data.full_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const stu: StudentProfile = {
      id: `stu-${Date.now()}`,
      user_id: userId,
      full_name: data.full_name,
      email: data.email,
      headline: `Builder in ${data.city || "India"} focused on verified practical projects`,
      bio: "",
      college_name: data.organisation_name || "Independent / Campus Pilot",
      department_name: "Engineering",
      programme: "B.Tech",
      graduation_year: 2027,
      city: data.city || "Bengaluru",
      country: "India",
      passport_slug: `${baseSlug || "student"}-${String(Date.now()).slice(-4)}`,
      readiness_score: 30,
      passport_public: true,
      career_interests: data.career_interests,
      privacy_settings: {
        show_email: false,
        show_cgpa: true,
        show_assessments: true,
        show_reviews: true,
        show_endorsements: true,
      },
      skills: [],
      evidence: [],
      endorsements: [],
    };
    nextStudents = [stu, ...db.students];
  } else if (role === "company") {
    const compId = `comp-${Date.now()}`;
    const orgName = data.organisation_name?.trim() || `${data.full_name} Org`;
    const comp: CompanyProfile = {
      id: compId,
      user_id: userId,
      company_name: orgName,
      industry: "Technology",
      city: data.city || "Bengaluru",
      country: "India",
      website: "",
      size_band: "10-50 employees",
      description: "",
      verification_status: "pending",
      verified_badge: false,
      active_opportunities_count: 0,
    };
    nextCompanies = [comp, ...db.companies];
    nextVerifications = [
      {
        id: `ver-${Date.now()}`,
        org_id: compId,
        org_name: orgName,
        org_type: "company",
        registration_number: "PENDING-SUBMISSION",
        domain: data.email.split("@")[1] || "",
        document_url: "",
        status: "pending",
        notes: "New employer registration queued for domain verification.",
        submitted_at: nowIso,
      },
      ...db.verifications,
    ];
  } else if (role === "college") {
    const colId = `col-${Date.now()}`;
    const instName = data.organisation_name?.trim() || `${data.full_name} Institute`;
    const col: CollegeProfile = {
      id: colId,
      user_id: userId,
      institution_name: instName,
      aishe_or_code: `PILOT-${String(Date.now()).slice(-5)}`,
      city: data.city || "Bengaluru",
      state: "",
      country: "India",
      website: "",
      accreditation: "Pending verification",
      verification_status: "pending",
      total_students: 0,
      placement_rate: 0,
    };
    nextColleges = [col, ...db.colleges];
    nextVerifications = [
      {
        id: `ver-${Date.now()}`,
        org_id: colId,
        org_name: instName,
        org_type: "college",
        registration_number: col.aishe_or_code,
        domain: data.email.split("@")[1] || "",
        document_url: "",
        status: "pending",
        notes: "New institution awaiting accreditation verification.",
        submitted_at: nowIso,
      },
      ...db.verifications,
    ];
  }

  persistServerDb({
    ...db,
    users: [newUser, ...db.users],
    students: nextStudents,
    companies: nextCompanies,
    colleges: nextColleges,
    verifications: nextVerifications,
  });

  appendAuditLog(
    req,
    { email: newUser.email, role: newUser.role },
    "USER_REGISTERED",
    "user",
    newUser.id,
    `Registered ${role} account (${newUser.email}) with 18+ consent verified.`
  );

  metric("auth.register", 1, { outcome: "success", role });
  metric("auth.register.duration_ms", Math.round(performance.now() - startedAt), {
    role,
  });

  const safeUser = sanitizeUser(newUser);
  const res = NextResponse.json(
    {
      access_token: "cookie-session",
      token_type: "bearer",
      user: safeUser,
      email_verification_sent: supabaseVerificationPending,
    },
    { status: 201 }
  );
  return attachSessionCookie(res, safeUser);
}
