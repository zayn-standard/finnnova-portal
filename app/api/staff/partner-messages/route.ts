import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { MESSAGE_BODY_MAX, sendIsoMessage } from "@/lib/data/iso-messages";
import { writeIsoAudit } from "@/lib/data/iso-onboarding";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { logError } from "@/lib/logging";

const schema = z.object({
  isoId: z.string().trim().min(1).max(64),
  merchantId: z.string().trim().min(1).max(64).nullable().optional(),
  body: z.string().trim().min(1).max(MESSAGE_BODY_MAX),
});

const STAFF_ROLES = ["admin", "staff", "team_lead"];

/** Staff reply to a partner, on the general thread or on one of that partner's deals. */
export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !STAFF_ROLES.includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Pick a partner and write a message of up to 4,000 characters." }, { status: 400 });
  }
  try {
    const result = await sendIsoMessage({
      isoId: parsed.data.isoId,
      merchantId: parsed.data.merchantId ?? null,
      senderRole: "staff",
      senderProfileId: session.userId,
      body: parsed.data.body,
    });
    if (!result.ok) {
      return NextResponse.json(result, { status: 400 });
    }
    const meta = await getRequestAuditMeta();
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: session.role,
      action: "staff.partner_message.sent",
      recordId: parsed.data.isoId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { messageId: result.id, merchantId: parsed.data.merchantId ?? null },
    });
    // Phase 3: emit a partner/staff notification here; nothing sends in Phase 1.
    return NextResponse.json({ ok: true, id: result.id });
  } catch {
    logError("staff_partner_message_route_failed");
    return NextResponse.json({ ok: false, error: "The message could not be sent." }, { status: 500 });
  }
}
