import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/supabase/env";
import { uploadPrivateDocument } from "@/lib/data/supabase-writes";
import { writeDemoDocument } from "@/lib/data/portal-writes";

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "merchant", "iso"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const form = await request.formData();
  const file = form.get("file");
  const documentType = String(form.get("documentType") || "client_document");
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "A file is required." }, { status: 400 });
  }

  if (isDemoMode()) {
    await writeDemoDocument({
      merchantId: session.role === "iso" ? null : session.merchantId,
      isoId: session.role === "iso" ? session.isoId : null,
      documentType,
      fileName: file.name,
      uploadedBy: session.fullName,
    });
    return NextResponse.json({ ok: true, demo: true });
  }

  const result = await uploadPrivateDocument({
    merchantId: session.role === "iso" ? null : session.merchantId,
    isoId: session.role === "iso" ? session.isoId : null,
    documentType,
    file,
    uploadedBy: session.userId,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
