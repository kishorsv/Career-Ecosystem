import { NextResponse } from "next/server";
import { loadServerDb } from "@/lib/server/store";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/server/supabase";

export async function GET() {
  const db = loadServerDb();
  const hasAiKey = Boolean(
    process.env.AI_API_KEY ||
      process.env.OPENAI_API_KEY ||
      process.env.GEMINI_API_KEY
  );

  return NextResponse.json({
    ok: true,
    database_mode: isSupabaseConfigured()
      ? "supabase_postgresql"
      : "local_file_store",
    supabase_configured: isSupabaseConfigured(),
    supabase_admin_configured: isSupabaseAdminConfigured(),
    storage_buckets: [
      "profile-images",
      "project-documents",
      "certificates",
      "portfolio-attachments",
      "verification-documents",
    ],
    ai_provider: hasAiKey
      ? process.env.AI_PROVIDER || "openai"
      : "deterministic_fallback",
    pilot_policy: {
      min_age_years: db.platformConfig.min_age_years,
      pilot_region: db.platformConfig.pilot_region,
    },
    counts: {
      skills: db.skillsCatalog.length,
      opportunities: db.opportunities.length,
    },
  });
}
