import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { writeIsoAudit } from "@/lib/data/iso-onboarding";
import { sendPortalEmail } from "@/lib/email/send";
import { getRequestAuditMeta } from "@/lib/request-meta";

const schema = z.object({
  isoId: z.string().uuid(),
  action: z.enum(["set_tier", "suspend", "unsuspend", "resend_agreement"]),
  tier: z.enum(["standard", "founding"]).optional(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Choose a valid ISO action." }, { status: 400 });
  }
  const admin = createAdminClient();
  const meta = await getRequestAuditMeta();
  if (parsed.data.action === "set_tier") {
    const founding = parsed.data.tier === "founding";
    await admin
      .from("isos")
      .update({
        tier_code: founding ? "founding" : "standard",
        commission_rate: founding ? 0.2 : 0.15,
        founding_iso: founding,
        negotiated_starting_rate: founding ? 0.2 : 0.15,
      })
      .eq("id", parsed.data.isoId);
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "admin",
      action: "iso.tier_changed",
      recordId: parsed.data.isoId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { tier: parsed.data.tier ?? "standard" },
    });
  } else if (parsed.data.action === "suspend") {
    await admin
      .from("isos")
      .update({ status: "suspended", suspended_at: new Date().toISOString() })
      .eq("id", parsed.data.isoId);
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "admin",
      action: "iso.suspended",
      recordId: parsed.data.isoId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  } else if (parsed.data.action === "resend_agreement") {
    const { data: iso } = await admin.from("isos").select("email, legal_name, agreement_on_file").eq("id", parsed.data.isoId).maybeSingle();
    if (iso?.email) {
      await sendPortalEmail({
        to: iso.email,
        template: "iso_agreement_copy",
        body: iso.agreement_on_file
          ? "Your signed FinNova ISO agreement is on file. Log in to download a copy."
          : "Log in to review and sign the FinNova ISO Referral Partner Agreement.",
      });
    }
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "admin",
      action: "iso.agreement_resent",
      recordId: parsed.data.isoId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  } else {
    await admin.from("isos").update({ status: "active", suspended_at: null }).eq("id", parsed.data.isoId);
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "admin",
      action: "iso.unsuspended",
      recordId: parsed.data.isoId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
  return NextResponse.json({ ok: true });
}
