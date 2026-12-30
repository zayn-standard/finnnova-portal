import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { writeClearPayment, writeReturnPayment } from "@/lib/data/portal-writes";
import { sendPortalEmail } from "@/lib/email/send";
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
    await sendPortalEmail({
      to: "merchant@example.com",
      template: "missed_payment",
      body: "A weekly payment was returned. Staff will follow up on the next debit.",
    });
  }
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
