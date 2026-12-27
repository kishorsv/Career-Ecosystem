import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { TeamActionSchema, TeamCreateSchema } from "@/lib/server/validation";
import type { Team } from "@/lib/types";

export async function GET(req: Request) {
  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const me = db.students.find((s) => s.user_id === auth.user.id);

  // Skill-based teammate recommendations without bias factors
  const recommendedPeers = db.students
    .filter((s) => s.user_id !== auth.user.id)
    .map((s) => ({
      student_id: s.id,
      full_name: s.full_name,
      college_name: s.college_name,
      top_skills: s.skills.slice(0, 3).map((sk) => sk.skill_name),
      complementary_reason: me
        ? `Adds verified strength in ${
            s.skills.find(
              (sk) =>
                !me.skills.some((mine) => mine.skill_name === sk.skill_name)
            )?.skill_name || s.skills[0]?.skill_name || "full-stack workflows"
          }`
        : "Complementary verified engineering track",
    }));

  return NextResponse.json({
    teams: db.teams,
    recommended_teammates: recommendedPeers,
    quality_policy:
      "Contribution quality combines deliverable milestone completion and structured peer rubric feedback, never commit/task volume alone.",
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

  const parsed = TeamCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid team details." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const team: Team = {
    id: `team-${Date.now()}`,
    name: parsed.data.name,
    project_title: parsed.data.project_title,
    focus_area: parsed.data.focus_area,
    max_members: parsed.data.max_members,
    members: [
      {
        user_id: auth.user.id,
        name: auth.user.full_name,
        role_in_team: "Squad Lead",
      },
    ],
    tasks: [
      {
        id: `t-${Date.now()}`,
        title: "Define architecture milestones and repository checks",
        done: false,
        assignee: auth.user.full_name,
      },
    ],
    peer_feedback: [],
  };

  persistServerDb({
    ...db,
    teams: [team, ...db.teams],
  });

  metric("teams.created", 1, { outcome: "success" });
  return NextResponse.json({ team }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ["student"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = TeamActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid team action." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const act = parsed.data;
  const target = db.teams.find((t) => t.id === act.team_id);
  if (!target) {
    return NextResponse.json({ error: "Team not found." }, { status: 404 });
  }

  let updated = target;
  if (act.action === "toggle_join") {
    const isMember = target.members.some((m) => m.user_id === auth.user.id);
    if (!isMember && target.members.length >= target.max_members) {
      return NextResponse.json({ error: "Team has reached max capacity." }, { status: 400 });
    }
    updated = {
      ...target,
      members: isMember
        ? target.members.filter((m) => m.user_id !== auth.user.id)
        : [
            ...target.members,
            {
              user_id: auth.user.id,
              name: auth.user.full_name,
              role_in_team: "Contributor",
            },
          ],
    };
  } else if (act.action === "add_task") {
    updated = {
      ...target,
      tasks: [
        ...target.tasks,
        {
          id: `t-${Date.now()}`,
          title: act.title,
          done: false,
          assignee: auth.user.full_name,
        },
      ],
    };
  } else if (act.action === "toggle_task") {
    updated = {
      ...target,
      tasks: target.tasks.map((tk) =>
        tk.id === act.task_id ? { ...tk, done: !tk.done } : tk
      ),
    };
  } else if (act.action === "peer_feedback") {
    const existingFeedback = target.peer_feedback || [];
    updated = {
      ...target,
      peer_feedback: [
        {
          id: `pf-${Date.now()}`,
          author_name: auth.user.full_name,
          recipient_name: act.recipient_name,
          rubric_dimension: act.rubric_dimension,
          comment: act.comment,
          created_at: new Date().toISOString(),
        },
        ...existingFeedback,
      ],
    };
  }

  persistServerDb({
    ...db,
    teams: db.teams.map((t) => (t.id === updated.id ? updated : t)),
  });

  metric("teams.updated", 1, { action: act.action });
  return NextResponse.json({ team: updated });
}
