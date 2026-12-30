import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/env";

const KINDS = {
  recording: {
    bucket: "call-recordings",
    documentType: "call_recording",
    types: ["audio/mpeg", "audio/wav", "audio/webm", "audio/mp4", "video/mp4"],
    maxBytes: 524288000,
  },
  id: {
    bucket: "id-documents",
    documentType: "id",
    types: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
    maxBytes: 10485760,
  },
  signed_packet: {
    bucket: "signed-packets",
    documentType: "signed_packet",
    types: ["application/pdf"],
    maxBytes: 52428800,
  },
} as const;

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Staff must upload this file." }, { status: 403 });
  }
  const form = await request.formData();
  const merchantId = String(form.get("merchantId") || "");
  const kind = String(form.get("kind") || "") as keyof typeof KINDS;
  const file = form.get("file");
  const spec = KINDS[kind];
  if (!merchantId || !spec || !(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "A merchant, file kind, and file are required." }, { status: 400 });
  }
  if (!spec.types.includes(file.type as never) || file.size <= 0 || file.size > spec.maxBytes) {
    return NextResponse.json({ ok: false, error: "That file type or size is not accepted." }, { status: 400 });
  }
  const safeName = file.name.replace(/[/\\?%*:|"<>]/g, "-").slice(0, 180) || "upload";
  const storagePath = `${merchantId}/${Date.now()}-${safeName}`;

  if (isDemoMode()) {
    return NextResponse.json({ ok: true, storagePath });
  }

  const admin = createAdminClient();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const uploaded = await admin.storage.from(spec.bucket).upload(storagePath, bytes, {
    contentType: file.type,
    upsert: false,
  });
  if (uploaded.error) {
    return NextResponse.json({ ok: false, error: "Upload failed." }, { status: 400 });
  }
  const supabase = await createClient();
  const { error } = await supabase.from("documents").insert({
    merchant_id: merchantId,
    document_type: spec.documentType,
    bucket_id: spec.bucket,
    storage_path: storagePath,
    file_name: file.name,
    uploaded_by: session.userId,
    content_type: file.type,
    byte_size: file.size,
  });
  if (error) {
    return NextResponse.json({ ok: false, error: "The upload record could not be saved." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, storagePath });
}
