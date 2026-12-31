import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { loadIsoOnboarding, writeIsoAudit } from "@/lib/data/iso-onboarding";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { logError } from "@/lib/logging";

const schema = z.object({
  displayName: z.string().trim().max(80),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a phone number.")
    .max(25)
    .refine((value) => value.replace(/\D/g, "").length >= 10, "Enter a 10-digit phone number."),
});

/** A partner updates the two things they own on their profile: display name and phone. */
export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: false, error: "Profile changes need the live database." }, { status: 400 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Check the display name and phone." },
      { status: 400 },
    );
  }
  const iso = await loadIsoOnboarding(session.isoId);
  if (!iso || iso.status === "suspended") {
    return NextResponse.json({ ok: false, error: "This partner account is not available." }, { status: 403 });
  }
  try {
    const admin = createAdminClient();
    const { error } = await admin
      .from("isos")
      .update({
        display_name: parsed.data.displayName || null,
        phone: parsed.data.phone,
      })
      .eq("id", iso.id);
    if (error) throw error;
    const meta = await getRequestAuditMeta();
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "iso",
      action: "iso.profile_updated",
      recordId: iso.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { fields: ["display_name", "phone"] },
    });
    return NextResponse.json({ ok: true });
  } catch {
    logError("iso_profile_update_failed");
    return NextResponse.json({ ok: false, error: "The profile could not be saved." }, { status: 500 });
  }
}
