import { NextResponse } from "next/server";
import { getAiProviderHealth } from "@/lib/server/ai-provider";
import {
  getJobQueueCounts,
  probeDatabaseHealth,
} from "@/lib/server/career-twin-db";
import { getRateLimitBackendMode } from "@/lib/server/rate-limit";
import { loadServerDb } from "@/lib/server/store";

export async function GET() {
  const db = loadServerDb();
  const dbHealth = await probeDatabaseHealth();
  const aiHealth = getAiProviderHealth();
  const queue = getJobQueueCounts(db);

  const healthy = dbHealth.reachable;

  return NextResponse.json(
    {
      ok: healthy,
      database_mode: dbHealth.mode,
      database_health: dbHealth,
      supabase_configured: dbHealth.supabase_configured,
      supabase_admin_configured: dbHealth.supabase_admin_configured,
      rate_limit_backend: getRateLimitBackendMode(),
      storage_buckets: [
        "profile-images",
        "project-documents",
        "certificates",
        "portfolio-attachments",
        "verification-documents",
      ],
      ai_provider: aiHealth.provider,
      ai_health: aiHealth,
      career_ai_job_queue: queue,
      pilot_policy: {
        min_age_years: db.platformConfig.min_age_years,
        pilot_region: db.platformConfig.pilot_region,
      },
      counts: {
        skills: db.skillsCatalog.length,
        opportunities: db.opportunities.length,
      },
    },
    { status: healthy ? 200 : 503 }
  );
}
