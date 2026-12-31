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
    const buttonRate = founding ? 0.2 : 0.15;
    // A tier button never lowers a partner below their negotiated starting rate,
    // and never undoes a climb they earned on the ladder.
    const { data: current } = await admin
      .from("isos")
      .select("commission_rate, negotiated_starting_rate")
      .eq("id", parsed.data.isoId)
      .maybeSingle();
    if (!current) {
      return NextResponse.json({ ok: false, error: "That partner was not found." }, { status: 404 });
    }
    const currentRate = Number(current.commission_rate ?? 0);
    const negotiatedRate = Number(current.negotiated_starting_rate ?? 0);
    const nextNegotiatedRate = Math.max(buttonRate, negotiatedRate);
    const nextRate = Math.max(buttonRate, negotiatedRate, currentRate);
    const { error } = await admin
      .from("isos")
      .update({
        tier_code: founding ? "founding" : "standard",
        commission_rate: nextRate,
        founding_iso: founding,
        negotiated_starting_rate: nextNegotiatedRate,
      })
      .eq("id", parsed.data.isoId);
    if (error) {
      return NextResponse.json({ ok: false, error: "The tier could not be saved." }, { status: 500 });
    }
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "admin",
      action: "iso.tier_changed",
      recordId: parsed.data.isoId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        tier: parsed.data.tier ?? "standard",
        buttonRate,
        commissionRateBefore: currentRate,
        commissionRateAfter: nextRate,
        negotiatedStartingRateBefore: negotiatedRate,
        negotiatedStartingRateAfter: nextNegotiatedRate,
      },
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
