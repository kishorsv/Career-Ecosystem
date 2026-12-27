import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { getUserHourlyAiLimit } from "@/lib/server/billing";
import { buildCareerTwinSnapshot } from "@/lib/server/career-twin";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { CareerTwinRecommendationPatchSchema } from "@/lib/server/validation";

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

  const parsed = CareerTwinRecommendationPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid recommendation update." },
      { status: 422 }
    );
  }

  const target = db.careerRecommendations.find(
    (r) => r.id === parsed.data.recommendation_id && r.user_id === auth.user.id
  );
  if (!target) {
    return NextResponse.json(
      { error: "Recommendation not found for your account." },
      { status: 404 }
    );
  }

  const nextDb = {
    ...db,
    careerRecommendations: db.careerRecommendations.map((r) =>
      r.id === target.id ? { ...r, status: parsed.data.status } : r
    ),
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
