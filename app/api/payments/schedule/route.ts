import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";

const schema = z.object({
  merchantId: z.string().uuid(),
  amount: z.number().positive(),
  scheduledFor: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Amount and scheduled date are required." }, { status: 400 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: false, error: "Scheduling needs the live database." }, { status: 400 });
  }
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("weekly_payments")
    .insert({
      merchant_id: parsed.data.merchantId,
      amount: parsed.data.amount,
      scheduled_for: parsed.data.scheduledFor,
      status: "scheduled",
    })
    .select("id")
    .single();
  if (error || !data) {
    return NextResponse.json({ ok: false, error: "Weekly payment could not be scheduled." }, { status: 400 });
  }
  await admin.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: session.role,
    action: "payment.scheduled",
    table_name: "weekly_payments",
    record_id: data.id,
    metadata: { merchantId: parsed.data.merchantId, amount: parsed.data.amount },
  });
  return NextResponse.json({ ok: true, paymentId: data.id });
}
