import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { computeUnbiasedTalentMatches } from "@/lib/server/intelligence";
import { paginateArray, parsePaginationParams } from "@/lib/server/security";
import { loadServerDb, persistServerDb } from "@/lib/server/store";

export async function GET(req: Request) {
  const auth = await requireRole(req, ["company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const skillsParam = searchParams.get("skills") || "";
  const interest = searchParams.get("interest") || "";
  const minReadiness = Number(searchParams.get("min_readiness") || 0);
  const requiredSkills = skillsParam
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const db = loadServerDb();
  const matches = computeUnbiasedTalentMatches(
    db.students,
    requiredSkills,
    interest
  )
    .filter((m) => m.student.readiness_score >= minReadiness)
    .map((m) => ({
      ...m,
      student: {
        ...m.student,
        email: m.student.privacy_settings.show_email
          ? m.student.email
          : "Hidden until shortlist",
        cgpa: m.student.privacy_settings.show_cgpa
          ? m.student.cgpa
          : undefined,
        evidence: m.student.evidence.filter((e) => e.visibility !== "private"),
      },
    }));

  const { page, limit } = parsePaginationParams(req, 25, 100);
  const paged = paginateArray(matches, page, limit);

  metric("company.talent_search", 1, { count: String(matches.length) });
  return NextResponse.json({
    candidates: paged.items,
    pagination: paged.pagination,
    matching_policy:
      "Matching considers only verified project artifacts, demonstrated skills, and student-selected career interests. Demographic fields are excluded.",
  });
}

export async function POST(req: Request) {
  const auth = await requireRole(req, ["company"]);
  if (!auth.ok) return auth.response;

  let body: {
    action?: string;
    registration_number?: string;
    document_url?: string;
  };
  try {
    body = (await req.json()) as {
      action?: string;
      registration_number?: string;
      document_url?: string;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const db = loadServerDb();
  const comp = db.companies.find((c) => c.user_id === auth.user.id);
  if (!comp) {
    return NextResponse.json({ error: "Company profile not found." }, { status: 404 });
  }

  if (body.action === "submit_verification") {
    const regNo = (body.registration_number || "").trim();
    if (regNo.length < 4) {
      return NextResponse.json(
        { error: "Enter valid CIN/GST or company registration identifier." },
        { status: 422 }
      );
    }
    const verId = `ver-${Date.now()}`;
    persistServerDb({
      ...db,
      verifications: [
        {
          id: verId,
          org_id: comp.id,
          org_name: comp.company_name,
          org_type: "company",
          registration_number: regNo,
          domain: comp.website.replace(/^https?:\/\//, "") || "pending.example",
          document_url: body.document_url || "/files/company-verification.pdf",
          status: "pending",
          notes: "Submitted corporate verification documents.",
          submitted_at: new Date().toISOString(),
        },
        ...db.verifications.filter((v) => v.org_id !== comp.id),
      ],
    });
    return NextResponse.json({ ok: true, verification_id: verId }, { status: 201 });
  }

  return NextResponse.json({ error: "Unsupported company action." }, { status: 400 });
}
