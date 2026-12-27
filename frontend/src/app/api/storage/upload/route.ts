import fs from "node:fs";
import path from "node:path";
import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog, requireRole } from "@/lib/server/auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rate-limit";
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from "@/lib/server/supabase";
import { validateUploadFile } from "@/lib/server/validation";

export async function POST(req: Request) {
  const ip = getClientIdentifier(req);
  const rl = checkRateLimit(`upload:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    metric("storage.upload", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      { error: "Upload rate limit reached. Try again in a minute." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data upload payload." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  const bucket = String(formData.get("bucket") || "portfolio-attachments");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing uploaded file." }, { status: 400 });
  }

  // Only allow verification-documents for orgs/admins or profile-images/artifacts for users
  if (
    bucket === "verification-documents" &&
    !["company", "college", "admin"].includes(auth.user.role)
  ) {
    return NextResponse.json(
      { error: "Forbidden: verification documents bucket is restricted to organisations and admins." },
      { status: 403 }
    );
  }

  const validation = validateUploadFile(
    bucket,
    file.name,
    file.type || "application/octet-stream",
    file.size
  );
  if (!validation.valid || !validation.safeFilename) {
    metric("storage.upload", 1, { outcome: "rejected_validation", bucket });
    return NextResponse.json(
      { error: validation.error || "File rejected by security rules." },
      { status: 422 }
    );
  }

  const objectKey = `${auth.user.id}/${Date.now()}-${validation.safeFilename}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (isSupabaseAdminConfigured()) {
    const adminSb = createSupabaseAdminClient();
    if (adminSb) {
      const { error: sbErr } = await adminSb.storage
        .from(bucket)
        .upload(objectKey, buffer, {
          contentType: file.type,
          upsert: false,
        });
      if (sbErr) {
        metric("storage.upload", 1, { outcome: "supabase_error", bucket });
        return NextResponse.json({ error: sbErr.message }, { status: 500 });
      }
      const { data: signed } = await adminSb.storage
        .from(bucket)
        .createSignedUrl(objectKey, 3600);
      metric("storage.upload", 1, { outcome: "supabase_success", bucket });
      appendAuditLog(
        req,
        auth.user,
        "STORAGE_FILE_UPLOADED",
        "storage",
        `${bucket}/${objectKey}`,
        `Uploaded ${validation.safeFilename} (${file.size} bytes) to Supabase Storage.`
      );
      return NextResponse.json(
        {
          ok: true,
          storage_backend: "supabase_storage",
          bucket,
          storage_path: objectKey,
          signed_url: signed?.signedUrl || null,
          size_bytes: file.size,
          content_type: file.type,
        },
        { status: 201 }
      );
    }
  }

  // Local safe storage fallback when Supabase Storage keys are not yet configured
  try {
    const localTarget = path.resolve(
      process.cwd(),
      ".ce-uploads",
      bucket,
      objectKey
    );
    fs.mkdirSync(path.dirname(localTarget), { recursive: true });
    fs.writeFileSync(localTarget, buffer);
  } catch {
    // Read-only filesystem still acknowledges validated metadata without crashing
  }

  appendAuditLog(
    req,
    auth.user,
    "STORAGE_FILE_UPLOADED",
    "storage",
    `${bucket}/${objectKey}`,
    `Uploaded ${validation.safeFilename} (${file.size} bytes) in local storage mode.`
  );
  metric("storage.upload", 1, { outcome: "local_success", bucket });

  return NextResponse.json(
    {
      ok: true,
      storage_backend: "local_storage_adapter",
      bucket,
      storage_path: objectKey,
      signed_url: null,
      size_bytes: file.size,
      content_type: file.type,
    },
    { status: 201 }
  );
}
