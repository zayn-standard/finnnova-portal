import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: false, error: "Connect Supabase to record a fee-gate approval." }, { status: 400 });
  }

  const form = await request.formData();
  const stateCode = String(form.get("stateCode") || "").trim().toUpperCase();
  const attorneyName = String(form.get("attorneyName") || "").trim();
  const approvedOn = String(form.get("approvedOn") || "").trim();
  const file = form.get("document");
  if (stateCode.length !== 2 || !attorneyName || !approvedOn || !(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { ok: false, error: "Attorney name, approval date, and an approval document are required." },
      { status: 400 },
    );
  }
  if (["WA", "NJ", "PA"].includes(stateCode)) {
    return NextResponse.json({ ok: false, error: "WA, NJ, and PA cannot be overridden." }, { status: 400 });
  }

  const supabase = createAdminClient();
  const path = `${stateCode}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const uploaded = await supabase.storage.from("fee-approvals").upload(path, file, {
    contentType: file.type || "application/pdf",
    upsert: false,
  });
  if (uploaded.error) {
    return NextResponse.json({ ok: false, error: "The approval document could not be stored." }, { status: 400 });
  }

  const { error } = await supabase.from("fee_gate_approvals").insert({
    state_code: stateCode,
    attorney_name: attorneyName,
    approved_on: approvedOn,
    document_path: path,
    recorded_by: session.userId,
  });
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true, documentPath: path });
}
