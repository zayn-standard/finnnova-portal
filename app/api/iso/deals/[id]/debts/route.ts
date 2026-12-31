import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { isoOwnsMerchant } from "@/lib/data/iso-deals";
import { addPartnerDebt, removePartnerDebt } from "@/lib/data/partner-debts";
import { writeIsoAudit } from "@/lib/data/iso-onboarding";
import { PAYMENT_FREQUENCIES } from "@/lib/partners/debt-schedule";
import { getRequestAuditMeta } from "@/lib/request-meta";

const MAX_AMOUNT = 50_000_000;

const addSchema = z.object({
  funderName: z.string().trim().min(1, "Name the funder.").max(120),
  originalAmount: z.union([z.null(), z.number().min(0).max(MAX_AMOUNT)]),
  payoffAmount: z.number().positive("The payoff amount must be above zero.").max(MAX_AMOUNT),
  paymentAmount: z.number().min(0).max(MAX_AMOUNT),
  paymentFrequency: z.enum(PAYMENT_FREQUENCIES),
  secured: z.boolean(),
  zeroBalanceLetter: z.boolean(),
});

const removeSchema = z.object({ entryId: z.string().uuid() });

async function ownedDeal(request: Request, params: Promise<{ id: string }>) {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return { error: NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 }) };
  }
  const { id } = await params;
  // The admin client bypasses RLS, so the ownership check happens here, explicitly.
  if (!id || !(await isoOwnsMerchant(session.isoId, id))) {
    return { error: NextResponse.json({ ok: false, error: "That deal was not found." }, { status: 404 }) };
  }
  const body = await request.json().catch(() => null);
  return { session, id, isoId: session.isoId, body };
}

/** A partner lists one funder on their own deal. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const deal = await ownedDeal(request, params);
  if ("error" in deal) return deal.error;
  const parsed = addSchema.safeParse(deal.body);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.message;
    return NextResponse.json(
      { ok: false, error: first && !first.startsWith("Invalid") ? first : "Check the funder name and amounts." },
      { status: 400 },
    );
  }
  const result = await addPartnerDebt({ merchantId: deal.id, isoId: deal.isoId, createdBy: deal.session.userId, input: parsed.data });
  if (!result.ok) return NextResponse.json(result, { status: 400 });
  const meta = await getRequestAuditMeta();
  await writeIsoAudit({
    actorId: deal.session.userId,
    actorRole: "iso",
    action: "iso.debt_entry.added",
    recordId: deal.isoId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { merchantId: deal.id, entryId: result.id },
  });
  return NextResponse.json({ ok: true, id: result.id });
}

/** A partner removes a funder they listed, while FinNova has not taken it. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const deal = await ownedDeal(request, params);
  if ("error" in deal) return deal.error;
  const parsed = removeSchema.safeParse(deal.body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "That funder was not found." }, { status: 400 });
  }
  const result = await removePartnerDebt({ entryId: parsed.data.entryId, merchantId: deal.id, isoId: deal.isoId });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  const meta = await getRequestAuditMeta();
  await writeIsoAudit({
    actorId: deal.session.userId,
    actorRole: "iso",
    action: "iso.debt_entry.removed",
    recordId: deal.isoId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { merchantId: deal.id, entryId: parsed.data.entryId },
  });
  return NextResponse.json({ ok: true });
}
