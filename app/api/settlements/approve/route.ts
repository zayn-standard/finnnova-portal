import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import {
  writeAcceptOffer,
  writeComplianceOfferApproval,
  writeMerchantOfferDecision,
  writeOffer,
  writePresentOffer,
} from "@/lib/data/portal-writes";

const schema = z.object({
  action: z.enum(["create", "present", "merchant_decide", "compliance_approve", "accept"]),
  merchantId: z.string().uuid(),
  debtId: z.string().min(1).optional(),
  offerId: z.string().min(1).optional(),
  offeredAmount: z.number().positive().optional(),
  scheduleText: z.string().trim().optional(),
  approved: z.boolean().optional(),
  note: z.string().trim().optional(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid settlement action." }, { status: 400 });
  }

  if (parsed.data.action === "create") {
    if (!["admin", "negotiator"].includes(session.role) || !parsed.data.debtId || !parsed.data.offeredAmount) {
      return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
    }
    const result = await writeOffer({
      merchantId: parsed.data.merchantId,
      debtId: parsed.data.debtId,
      offeredAmount: parsed.data.offeredAmount,
      scheduleText: parsed.data.scheduleText ?? null,
      actorRole: session.role,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }

  if (!parsed.data.offerId) {
    return NextResponse.json({ ok: false, error: "An offer is required." }, { status: 400 });
  }

  if (parsed.data.action === "present") {
    if (!["admin", "staff", "negotiator"].includes(session.role)) {
      return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
    }
    const result = await writePresentOffer({
      merchantId: parsed.data.merchantId,
      offerId: parsed.data.offerId,
      actorRole: session.role,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }

  if (parsed.data.action === "merchant_decide") {
    if (session.role !== "merchant" || session.merchantId !== parsed.data.merchantId) {
      return NextResponse.json({ ok: false, error: "Only the merchant can approve an offer." }, { status: 403 });
    }
    const result = await writeMerchantOfferDecision({
      merchantId: parsed.data.merchantId,
      offerId: parsed.data.offerId,
      approved: Boolean(parsed.data.approved),
      note: parsed.data.note ?? null,
      actorRole: session.role,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }

  if (parsed.data.action === "compliance_approve") {
    if (!["admin", "compliance"].includes(session.role)) {
      return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
    }
    const result = await writeComplianceOfferApproval({
      merchantId: parsed.data.merchantId,
      offerId: parsed.data.offerId,
      actorId: session.userId,
      actorRole: session.role,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }

  if (!["admin", "compliance"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const result = await writeAcceptOffer({
    merchantId: parsed.data.merchantId,
    offerId: parsed.data.offerId,
    actorRole: session.role,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
