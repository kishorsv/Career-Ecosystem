import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { loadServerDb, persistServerDb } from "@/lib/server/store";

export async function GET(req: Request) {
  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const mine = db.notifications.filter((n) => n.user_id === auth.user.id);
  return NextResponse.json({ notifications: mine });
}

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  let body: { notification_id?: string; mark_all?: boolean };
  try {
    body = (await req.json()) as { notification_id?: string; mark_all?: boolean };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const db = loadServerDb();
  const next = db.notifications.map((n) => {
    if (n.user_id !== auth.user.id) return n;
    if (body.mark_all || n.id === body.notification_id) {
      return { ...n, is_read: true };
    }
    return n;
  });

  persistServerDb({ ...db, notifications: next });
  return NextResponse.json({
    notifications: next.filter((n) => n.user_id === auth.user.id),
  });
}
