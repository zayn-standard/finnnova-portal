import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  loadQualificationDraft,
  markQualificationDraftCompleted,
  submitQualification,
} from "@/lib/data/qualification";
import { logError } from "@/lib/logging";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { merchantIsoEmail } from "@/lib/email/contacts";
import { emitEmailEvent } from "@/lib/email/dispatch";
import {
  QUALIFICATION_COOKIE,
  REFERRAL_COOKIE,
  cookieBase,
} from "@/lib/session-cookie";
import { qualificationFormSchema } from "@/lib/validation/qualification";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = qualificationFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? "Please review the form.",
        },
        { status: 400 },
      );
    }

    const cookieStore = await cookies();
    const referralFromCookie = cookieStore.get(REFERRAL_COOKIE)?.value ?? null;
    let referralCode =
      parsed.data.referralCode?.trim() || referralFromCookie || null;

    // A form resumed on another device has no referral cookie; the saved
    // draft remembers which partner it came from.
    const resumeCode = parsed.data.resumeCode?.trim() || null;
    const draft = resumeCode ? await loadQualificationDraft(resumeCode) : null;
    if (!referralCode && draft?.referralCode) {
      referralCode = draft.referralCode;
    }
    const meta = await getRequestAuditMeta();

    const session = await submitQualification({
      form: parsed.data,
      referralCode,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (draft && !session.reusedExisting) {
      await markQualificationDraftCompleted(draft.resumeCode, session.merchantId);
    }

    const currentSessionId = cookieStore.get(QUALIFICATION_COOKIE)?.value ?? null;
    const sameVisitor = currentSessionId === session.id;
    if (!session.reusedExisting || sameVisitor) {
      cookieStore.set(QUALIFICATION_COOKIE, session.id, {
        ...cookieBase,
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    if (!session.reusedExisting) {
      await emitEmailEvent({
        event: "merchant.qualification_received",
        recipient: session.form.businessEmail || session.form.ownerEmail,
        relatedId: session.merchantId,
      });
      const isoEmail = await merchantIsoEmail(session.merchantId);
      if (isoEmail) {
        await emitEmailEvent({
          event: "iso.merchant_stage",
          recipient: isoEmail,
          relatedId: session.merchantId,
        });
      }
    }

    return NextResponse.json({
      ok: true,
      qualified: session.qualified,
      existingFile: Boolean(session.reusedExisting && !sameVisitor),
    });
  } catch {
    logError("qualify_route_failed");
    return NextResponse.json(
      { ok: false, error: "The form could not be submitted." },
      { status: 500 },
    );
  }
}
