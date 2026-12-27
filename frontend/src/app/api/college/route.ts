import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog, requireRole } from "@/lib/server/auth";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { EndorsementSchema } from "@/lib/server/validation";

export async function GET(req: Request) {
  const auth = await requireRole(req, ["college", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const college =
    db.colleges.find((c) => c.user_id === auth.user.id) || db.colleges[0];
  if (!college) {
    return NextResponse.json({ error: "College profile not found." }, { status: 404 });
  }

  const depts = db.departments.filter((d) => d.college_id === college.id);
  const { searchParams } = new URL(req.url);
  if (searchParams.get("format") === "csv") {
    const header = "Department,Code,Programme,Students,Placed,RatePct";
    const rows = depts.map(
      (d) =>
        `"${d.name}",${d.code},${d.programme_level},${d.student_count},${d.placed_count},${
          d.student_count > 0
            ? Math.round((d.placed_count / d.student_count) * 100)
            : 0
        }`
    );
    return new NextResponse([header, ...rows].join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${college.aishe_or_code}-placements.csv"`,
      },
    });
  }

  return NextResponse.json({
    college,
    departments: depts,
    faculty: db.faculty.filter((f) => f.college_id === college.id),
    partnerships: db.partnerships.filter((p) => p.college_id === college.id),
    students: db.students,
  });
}

export async function POST(req: Request) {
  const auth = await requireRole(req, ["college"]);
  if (!auth.ok) return auth.response;

  let body: { action?: string } & Record<string, unknown>;
  try {
    body = (await req.json()) as { action?: string } & Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const db = loadServerDb();
  const college = db.colleges.find((c) => c.user_id === auth.user.id);
  if (!college) {
    return NextResponse.json({ error: "College profile not found." }, { status: 404 });
  }

  if (body.action === "endorse_student") {
    const parsed = EndorsementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid endorsement." },
        { status: 422 }
      );
    }
    const targetStu = db.students.find(
      (s) => s.id === parsed.data.student_id
    );
    if (!targetStu) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }
    const end = {
      id: `end-${Date.now()}`,
      student_id: targetStu.id,
      endorser_name: auth.user.full_name,
      endorser_role: "Placement & Academic Chair",
      endorser_org: college.institution_name,
      endorser_type: "college" as const,
      skill_tags: parsed.data.skill_tags,
      comment: parsed.data.comment,
      rating: parsed.data.rating,
      visibility: "public" as const,
      created_at: new Date().toISOString(),
    };
    persistServerDb({
      ...db,
      students: db.students.map((s) =>
        s.id === targetStu.id
          ? { ...s, endorsements: [end, ...s.endorsements] }
          : s
      ),
      notifications: [
        {
          id: `not-end-${Date.now()}`,
          user_id: targetStu.user_id,
          title: `College endorsement issued`,
          message: `${college.institution_name} endorsed you for ${parsed.data.skill_tags.join(", ")}.`,
          category: "verification" as const,
          is_read: false,
          created_at: end.created_at,
        },
        ...db.notifications,
      ],
    });
    appendAuditLog(
      req,
      auth.user,
      "COLLEGE_ENDORSEMENT_GRANTED",
      "student_profile",
      targetStu.id,
      `Endorsed ${targetStu.full_name} for ${parsed.data.skill_tags.join(", ")}.`
    );
    metric("college.endorsement_granted", 1, { outcome: "success" });
    return NextResponse.json({ endorsement: end }, { status: 201 });
  }

  if (body.action === "add_department") {
    const name = String(body.name || "").trim();
    const code = String(body.code || "").trim().toUpperCase();
    if (name.length < 2 || code.length < 2) {
      return NextResponse.json(
        { error: "Department name and code are required." },
        { status: 422 }
      );
    }
    if (
      db.departments.some(
        (d) => d.college_id === college.id && d.code.toUpperCase() === code
      )
    ) {
      return NextResponse.json(
        { error: `Department code "${code}" already exists for your institution.` },
        { status: 409 }
      );
    }
    const dept = {
      id: `dep-${Date.now()}`,
      college_id: college.id,
      name,
      code,
      head_name: String(body.head_name || "Faculty Lead"),
      programme_level: "Undergraduate" as const,
      student_count: Math.max(10, Number(body.student_count || 120)),
      placed_count: 0,
    };
    persistServerDb({
      ...db,
      departments: [...db.departments, dept],
    });
    return NextResponse.json({ department: dept }, { status: 201 });
  }

  if (body.action === "submit_verification") {
    const code = String(body.aishe_or_code || college.aishe_or_code || "").trim();
    if (code.length < 3) {
      return NextResponse.json(
        { error: "Valid AISHE or institutional code is required." },
        { status: 422 }
      );
    }
    const verId = `ver-${Date.now()}`;
    persistServerDb({
      ...db,
      verifications: [
        {
          id: verId,
          org_id: college.id,
          org_name: college.institution_name,
          org_type: "college",
          registration_number: code,
          domain: college.website.replace(/^https?:\/\//, "") || "pending.edu.in",
          document_url: String(body.document_url || "/files/institutional-verification.pdf"),
          status: "pending",
          notes: "Submitted institutional accreditation verification packet.",
          submitted_at: new Date().toISOString(),
        },
        ...db.verifications.filter((v) => v.org_id !== college.id),
      ],
    });
    return NextResponse.json({ ok: true, verification_id: verId }, { status: 201 });
  }

  return NextResponse.json({ error: "Unsupported college action." }, { status: 400 });
}
