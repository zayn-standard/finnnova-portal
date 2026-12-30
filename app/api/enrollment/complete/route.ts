import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/auth/session";
import { STAFF_ONLY_STEPS } from "@/lib/enrollment/disclosures";
import {
  enrollmentCompleteSchema,
  validateEnrollmentStepPayload,
} from "@/lib/enrollment/validate-step";
import { getMerchantFile } from "@/lib/data/phase2-store";
import { writeEnrollmentStep } from "@/lib/data/portal-writes";
import { sendPortalEmail } from "@/lib/email/send";
import { getRequestAuditMeta } from "@/lib/request-meta";
import {
  DISCLOSURE_ADDRESS_ERROR,
  configuredMailingAddress,
} from "@/lib/enrollment/disclosures";
import { merchantIsoEmail } from "@/lib/email/contacts";
import { emitEmailEvent, scheduleEsignReminders } from "@/lib/email/dispatch";

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "merchant"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = enrollmentCompleteSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid step." }, { status: 400 });
  }
  const validated = validateEnrollmentStepPayload(parsed.data);
  if (!validated.ok) {
    return NextResponse.json(validated, { status: 400 });
  }
  if (session.role === "merchant" && session.merchantId !== parsed.data.merchantId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  if (
    session.role === "merchant" &&
    (STAFF_ONLY_STEPS as readonly string[]).includes(parsed.data.step)
  ) {
    return NextResponse.json(
      { ok: false, error: "Staff must complete this step." },
      { status: 403 },
    );
  }
  if (parsed.data.step === "disclosures" && session.role !== "merchant") {
    return NextResponse.json(
      { ok: false, error: "Only the merchant can complete disclosures." },
      { status: 403 },
    );
  }
  if (parsed.data.step === "disclosures" && !configuredMailingAddress()) {
    return NextResponse.json({ ok: false, error: DISCLOSURE_ADDRESS_ERROR }, { status: 400 });
  }

  const meta = await getRequestAuditMeta();
  const before = await getMerchantFile(parsed.data.merchantId);
  const result = await writeEnrollmentStep({
    ...parsed.data,
    actorId: session.userId,
    actorRole: session.role,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });
  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }

  if (parsed.data.step === "disclosures") {
    await sendPortalEmail({
      to: session.email,
      template: "disclosure_copy",
      body: "A copy of the enrollment disclosure was recorded with the enrollment file.",
    });
    await emitEmailEvent({
      event: "merchant.disclosure_accepted",
      recipient: session.email,
      relatedId: parsed.data.merchantId,
    });
  }
  if (parsed.data.step === "esign") {
    await sendPortalEmail({
      to: session.email,
      template: "esign_ready",
      body: "The enrollment packet covering FinNova Relief, Reliant ACH, and the optional add-on if selected is ready.",
    });
    await emitEmailEvent({
      event: "merchant.esign_packet_sent",
      recipient: session.email,
      relatedId: parsed.data.merchantId,
    });
    await scheduleEsignReminders(session.email, parsed.data.merchantId);
  }
  const after = await getMerchantFile(parsed.data.merchantId);
  if (before?.enrollmentStatus !== "active" && after?.enrollmentStatus === "active") {
    await sendPortalEmail({
      to: session.email,
      template: "enrollment_confirmed",
      body: "Enrollment is confirmed. Weekly ACH servicing can begin.",
    });
    await emitEmailEvent({
      event: "merchant.enrollment_complete",
      recipient: session.email,
      relatedId: parsed.data.merchantId,
    });
    await emitEmailEvent({
      event: "merchant.cancellation_window_notice",
      recipient: session.email,
      relatedId: parsed.data.merchantId,
    });
  }
  if (before?.enrollmentStatus !== after?.enrollmentStatus) {
    const isoEmail = await merchantIsoEmail(parsed.data.merchantId);
    if (isoEmail) {
      await emitEmailEvent({
        event: "iso.merchant_stage",
        recipient: isoEmail,
        relatedId: parsed.data.merchantId,
      });
    }
  }

  return NextResponse.json({ ok: true });
}
