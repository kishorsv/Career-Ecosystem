import { NextResponse } from "next/server";
import { DEMO_PLATFORM_USERS } from "@/lib/demo-data";
import { requireRole } from "@/lib/server/auth";
import { loadServerDb } from "@/lib/server/store";
import type { GrowthAnalyticsMetrics, PartnershipStage, PartnershipType } from "@/lib/types";

export async function GET(req: Request) {
  const auth = await requireRole(req, ["admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const seedUserIds = new Set(DEMO_PLATFORM_USERS.map((u) => u.id));

  const registeredUsers = db.users.length;
  const verifiedUsers = db.users.filter((u) => u.verification_status === "verified").length;
  const activeStudents = db.users.filter((u) => u.role === "student" && u.is_active).length;
  const activeCompanies = db.users.filter((u) => u.role === "company" && u.is_active).length;
  const publishedOpportunities = db.opportunities.filter(
    (o) => o.status === "open" && o.moderation_status === "approved"
  ).length;
  const applicationsCount = db.applications.length;
  const projectsStarted = db.projects.length;
  const projectsCompleted = db.projects.filter(
    (p) => p.status === "submitted" || p.status === "verified"
  ).length;

  // Returning users = distinct accounts with >= 2 recorded activity/login events
  const eventCountByUser = new Map<string, number>();
  for (const ev of db.activityEvents) {
    eventCountByUser.set(ev.user_id, (eventCountByUser.get(ev.user_id) || 0) + 1);
  }
  const returningUsers = Array.from(eventCountByUser.values()).filter((c) => c >= 2).length;

  // Paid conversions = distinct accounts with >= 1 non-demo paid order or non-demo active paid subscription
  const paidUserIds = new Set<string>();
  for (const o of db.paymentOrders) {
    if (!o.is_sandbox && o.status === "paid") paidUserIds.add(o.user_id);
  }
  for (const s of db.billingSubscriptions) {
    if (!s.is_demo_record && s.amount_inr > 0 && s.status === "active") {
      paidUserIds.add(s.user_id);
    }
  }
  const paidConversions = paidUserIds.size;

  // Customer retention = % of active/trialing non-demo subscriptions vs total non-demo subscriptions (or returning / active)
  const nonDemoSubs = db.billingSubscriptions.filter((s) => !s.is_demo_record);
  const retainedNonDemoSubs = nonDemoSubs.filter(
    (s) => s.status === "active" || s.status === "trialing"
  ).length;
  const customerRetentionPct =
    nonDemoSubs.length > 0
      ? Math.round((retainedNonDemoSubs / nonDemoSubs.length) * 100)
      : returningUsers > 0 && registeredUsers > 0
        ? Math.round((returningUsers / registeredUsers) * 100)
        : 0;

  const byTypeMap = new Map<PartnershipType, number>();
  const byStageMap = new Map<PartnershipStage, number>();
  for (const enq of db.partnershipEnquiries) {
    byTypeMap.set(enq.enquiry_type, (byTypeMap.get(enq.enquiry_type) || 0) + 1);
    byStageMap.set(enq.stage, (byStageMap.get(enq.stage) || 0) + 1);
  }

  const metrics: GrowthAnalyticsMetrics = {
    registered_users: registeredUsers,
    verified_users: verifiedUsers,
    active_students: activeStudents,
    active_companies: activeCompanies,
    published_opportunities: publishedOpportunities,
    applications_count: applicationsCount,
    projects_started: projectsStarted,
    projects_completed: projectsCompleted,
    returning_users: returningUsers,
    paid_conversions: paidConversions,
    customer_retention_pct: customerRetentionPct,
    seeded_baseline_users: db.users.filter((u) => seedUserIds.has(u.id)).length,
    non_seeded_users: db.users.filter((u) => !seedUserIds.has(u.id)).length,
    partnerships_total: db.partnershipEnquiries.length,
    partnerships_by_type: Array.from(byTypeMap.entries()).map(([type, count]) => ({
      type,
      count,
    })),
    partnerships_by_stage: Array.from(byStageMap.entries()).map(([stage, count]) => ({
      stage,
      count,
    })),
    definitions: {
      registered_users: "Total user records stored in the database (seeded pilot baseline separated below).",
      verified_users: "Users with verification_status = 'verified'.",
      active_students: "Users with role = 'student' and is_active = true.",
      active_companies: "Users with role = 'company' and is_active = true.",
      published_opportunities: "Open, moderation-approved internships, jobs, and Problem Exchange briefs.",
      applications_count: "Total submitted opportunity applications recorded in applications table.",
      projects_started: "Total project/challenge rows started in projects table.",
      projects_completed: "Projects with status = 'submitted' or 'verified'.",
      returning_users: "Distinct user accounts with 2 or more recorded sign-in/activity events in user_activity_events.",
      paid_conversions: "Distinct accounts with a verified non-demo paid subscription or live paid order (excludes demo seed rows).",
      customer_retention_pct: "Percentage of non-demo subscriptions still active/trialing; falls back to returning_users / registered_users when no paid subs exist.",
    },
  };

  return NextResponse.json({ metrics });
}
