import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { getUserHourlyAiLimit } from "@/lib/server/billing";
import { buildCareerTwinSnapshot } from "@/lib/server/career-twin";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { CareerTwinMilestonePatchSchema } from "@/lib/server/validation";

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ["student", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const student = db.students.find((s) => s.user_id === auth.user.id);
  if (!student) {
    return NextResponse.json({ error: "Student profile required." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CareerTwinMilestonePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid pathway update." },
      { status: 422 }
    );
  }

  const target = db.careerPathways.find(
    (p) => p.id === parsed.data.pathway_id && p.user_id === auth.user.id
  );
  if (!target) {
    return NextResponse.json(
      { error: "Career pathway not found for your account." },
      { status: 404 }
    );
  }

  const now = new Date().toISOString();
  const nextDb = {
    ...db,
    careerPathways: db.careerPathways.map((p) => {
      if (p.user_id !== auth.user.id) return p;
      if (parsed.data.pathway_status === "active" && p.id !== target.id && p.pathway_status === "active") {
        return { ...p, pathway_status: "explored" as const, updated_at: now };
      }
      if (p.id !== target.id) return p;
      return {
        ...p,
        pathway_status: parsed.data.pathway_status ?? p.pathway_status,
        milestones: parsed.data.milestone_id
          ? p.milestones.map((m) =>
              m.id === parsed.data.milestone_id
                ? {
                    ...m,
                    completed: parsed.data.completed ?? !m.completed,
                    completed_at: (parsed.data.completed ?? !m.completed) ? now : null,
                  }
                : m
            )
          : p.milestones,
        updated_at: now,
      };
    }),
  };
  persistServerDb(nextDb);

  const limit = getUserHourlyAiLimit(nextDb, auth.user.id);
  return NextResponse.json({
    twin: buildCareerTwinSnapshot({
      db: nextDb,
      student,
      usage: { remaining: limit, limit_per_hour: limit },
    }),
  });
}
