import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { isoOwnsMerchant } from "@/lib/data/iso-deals";
import { MESSAGE_BODY_MAX, sendIsoMessage } from "@/lib/data/iso-messages";
import { writeIsoAudit } from "@/lib/data/iso-onboarding";
import { rateLimitExceeded } from "@/lib/iso/rate-limit";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { logError } from "@/lib/logging";

const schema = z.object({
  merchantId: z.string().trim().min(1).max(64).nullable().optional(),
  body: z.string().trim().min(1).max(MESSAGE_BODY_MAX),
});

/** A partner writes to the FinNova team, on the general thread or on one of their deals. */
export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Write a message of up to 4,000 characters." }, { status: 400 });
  }
  if (rateLimitExceeded(`iso-message:${session.isoId}`, 60, 15 * 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many messages at once. Try again in a few minutes." }, { status: 429 });
  }
  const merchantId = parsed.data.merchantId ?? null;
  // The admin client bypasses RLS, so the ownership check happens here, explicitly.
  if (merchantId && !(await isoOwnsMerchant(session.isoId, merchantId))) {
    return NextResponse.json({ ok: false, error: "That deal was not found." }, { status: 404 });
  }

  try {
    const result = await sendIsoMessage({
      isoId: session.isoId,
      merchantId,
      senderRole: "iso",
      senderProfileId: session.userId,
      body: parsed.data.body,
    });
    if (!result.ok) {
      return NextResponse.json(result, { status: 400 });
    }
    const meta = await getRequestAuditMeta();
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "iso",
      action: "iso.message.sent",
      recordId: session.isoId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { messageId: result.id, merchantId },
    });
    // Phase 3: emit a partner/staff notification here; nothing sends in Phase 1.
    return NextResponse.json({ ok: true, id: result.id });
  } catch {
    logError("iso_message_route_failed");
    return NextResponse.json({ ok: false, error: "The message could not be sent." }, { status: 500 });
  }
}
