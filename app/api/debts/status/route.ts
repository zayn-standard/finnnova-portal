import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";

const schema = z.object({
  debtId: z.string().uuid(),
  status: z.enum(["not_contacted", "in_negotiation", "offer_received", "settled", "lawsuit"]),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "negotiator"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "A debt status is required." }, { status: 400 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: false, error: "Debt status needs the live database." }, { status: 400 });
  }
  const admin = createAdminClient();
  const { data: debt } = await admin
    .from("merchant_debts")
    .select("id, merchant_id")
    .eq("id", parsed.data.debtId)
    .maybeSingle();
  if (!debt) {
    return NextResponse.json({ ok: false, error: "Debt not found." }, { status: 404 });
  }
  if (session.role === "negotiator") {
    const { data: merchant } = await admin
      .from("merchants")
      .select("assigned_negotiator_id")
      .eq("id", debt.merchant_id)
      .maybeSingle();
    if (merchant?.assigned_negotiator_id !== session.userId) {
      return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
    }
  }
  const { error } = await admin
    .from("merchant_debts")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.debtId);
  if (error) {
    return NextResponse.json({ ok: false, error: "Debt status could not be saved." }, { status: 400 });
  }
  await admin.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: session.role,
    action: "debt.status",
    table_name: "merchant_debts",
    record_id: parsed.data.debtId,
    metadata: { status: parsed.data.status },
  });
  return NextResponse.json({ ok: true });
}
