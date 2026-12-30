import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { loadDealCalculatorContext } from "@/lib/deal-calculator/load";
import { calculateDealQuote } from "@/lib/deal-calculator/calculate";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/env";
import { getRequestAuditMeta } from "@/lib/request-meta";

const quoteSchema = z.object({
  merchantId: z.string().uuid(),
  debts: z.array(z.object({ funder: z.string().max(200), balance: z.number().nonnegative() })).min(1),
  state: z.string().trim().min(2).max(2),
  weeklyPayment: z.number().positive().nullable().optional(),
  termWeeks: z.number().positive().nullable().optional(),
  isoCommissionRate: z.number().min(0).max(0.3),
  addOnTierCode: z.string().max(50).nullable().optional(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }

  const parsed = quoteSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid quote." }, { status: 400 });
  }

  const context = await loadDealCalculatorContext();
  const stateRule = context.stateRules.find(
    (rule) => rule.stateCode === parsed.data.state.trim().toUpperCase(),
  );
  const quote = calculateDealQuote(
    {
      ...parsed.data,
      stateStatus:
        stateRule?.status === "approved" ||
        stateRule?.status === "blocked" ||
        stateRule?.status === "needs_review"
          ? stateRule.status
          : null,
    },
    context.settings,
    context.addOnTiers,
  );

  if (isDemoMode()) {
    return NextResponse.json({ ok: true, demo: true, quote });
  }

  const supabase = await createClient();
  const { data: merchant } = await supabase
    .from("merchants")
    .select("id")
    .eq("id", parsed.data.merchantId)
    .maybeSingle();
  if (!merchant) {
    return NextResponse.json({ ok: false, error: "Merchant file was not found." }, { status: 404 });
  }

  const { error } = await supabase.from("plan_cost_sheets").insert({
    merchant_id: parsed.data.merchantId,
    enrolled_debt: quote.enrolledDebt,
    program_fee_rate: quote.programFeeRate,
    program_fee_amount: quote.programFeeAmount,
    weekly_collection_rate: quote.weeklyFeeCollectionRate,
    weekly_payment_total: quote.weeklyPayment,
    weekly_fee_collection: quote.weeklyFeeShare,
    citadel_selected: quote.addOnSelected,
    citadel_tier: parsed.data.addOnTierCode || null,
    citadel_enrollment_fee: quote.addOnSelected ? quote.addOnEnrollmentFee : null,
    citadel_monthly_fee: quote.addOnSelected ? quote.addOnMonthlyFee : null,
  });
  if (error) {
    return NextResponse.json({ ok: false, error: "The quote could not be saved." }, { status: 400 });
  }

  const meta = await getRequestAuditMeta();
  await supabase.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: session.role,
    action: "deal_quote.saved",
    table_name: "plan_cost_sheets",
    record_id: parsed.data.merchantId,
    ip_address: meta.ipAddress,
    user_agent: meta.userAgent,
    metadata: {
      merchant_id: parsed.data.merchantId,
      enrolled_debt: quote.enrolledDebt,
      program_fee_amount: quote.programFeeAmount,
      weeks_to_collect_fee: quote.weeksToCollectFee,
    },
  });

  return NextResponse.json({ ok: true, quote });
}
