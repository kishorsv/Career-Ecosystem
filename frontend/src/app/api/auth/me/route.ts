import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { loadServerDb, sanitizeUser } from "@/lib/server/store";

export async function GET(req: Request) {
  const actor = await getAuthenticatedUser(req);
  if (!actor) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }
  const db = loadServerDb();
  const profile =
    actor.role === "student"
      ? db.students.find((s) => s.user_id === actor.id) || null
      : actor.role === "company"
        ? db.companies.find((c) => c.user_id === actor.id) || null
        : actor.role === "college"
          ? db.colleges.find((col) => col.user_id === actor.id) || null
          : null;

  return NextResponse.json({
    authenticated: true,
    user: sanitizeUser(actor),
    profile,
  });
}
