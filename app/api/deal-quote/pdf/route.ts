import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { loadDealCalculatorContext } from "@/lib/deal-calculator/load";
import { calculateDealQuote } from "@/lib/deal-calculator/calculate";
import { renderDealQuotePdf } from "@/lib/deal-calculator/pdf";

const pdfSchema = z.object({
  debts: z.array(z.object({ funder: z.string().max(200), balance: z.number().nonnegative() })).min(1),
  state: z.string().trim().min(2).max(2),
  weeklyPayment: z.number().positive().nullable().optional(),
  termWeeks: z.number().positive().nullable().optional(),
  isoCommissionRate: z.number().min(0).max(0.3),
  addOnTierCode: z.string().max(50).nullable().optional(),
  audience: z.enum(["staff", "merchant"]).optional(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "team_lead"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = pdfSchema.safeParse(await request.json());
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
  const bytes = await renderDealQuotePdf(quote, parsed.data.audience ?? "staff");
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="finnova-cost-sheet.pdf"',
    },
  });
}
