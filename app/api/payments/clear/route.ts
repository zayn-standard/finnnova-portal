import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { writeClearPayment, writeReturnPayment } from "@/lib/data/portal-writes";
import { sendPortalEmail } from "@/lib/email/send";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { merchantEmail, merchantHasClearedPayment, paymentMerchantId } from "@/lib/email/contacts";
import { emitEmailEvent } from "@/lib/email/dispatch";

const schema = z.object({
  paymentId: z.string().min(1),
  action: z.enum(["clear", "return"]),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid payment action." }, { status: 400 });
  }
  const result =
    parsed.data.action === "clear"
      ? await writeClearPayment(parsed.data.paymentId, session.role)
      : await writeReturnPayment(parsed.data.paymentId, session.role);
  if (result.ok && parsed.data.action === "clear") {
    const merchantId = await paymentMerchantId(parsed.data.paymentId);
    if (merchantId && (await merchantHasClearedPayment(merchantId))) {
      const email = await merchantEmail(merchantId);
      if (email) {
        await emitEmailEvent({
          event: "merchant.first_deposit_cleared",
          recipient: email,
          relatedId: merchantId,
        });
      }
    }
  }
  if (result.ok && parsed.data.action === "return") {
    const email = await merchantEmailForPayment(parsed.data.paymentId);
    if (email) {
      await sendPortalEmail({
        to: email,
        template: "missed_payment",
        body: "A weekly payment was returned. Staff will follow up on the next debit.",
      });
    }
  }
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}

async function merchantEmailForPayment(paymentId: string): Promise<string | null> {
  if (isDemoMode()) {
    const { getPhase2Store } = await import("@/lib/data/phase2-store");
    const store = await getPhase2Store();
    const payment = store.payments.find((item) => item.id === paymentId);
    if (!payment) return null;
    return null;
  }
  const admin = createAdminClient();
  const { data: payment } = await admin
    .from("weekly_payments")
    .select("merchant_id")
    .eq("id", paymentId)
    .maybeSingle();
  if (!payment?.merchant_id) return null;
  const { data: merchant } = await admin
    .from("merchants")
    .select("business_email")
    .eq("id", payment.merchant_id)
    .maybeSingle();
  return merchant?.business_email ?? null;
}
