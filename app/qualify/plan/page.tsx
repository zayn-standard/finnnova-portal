import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PlanSelector } from "@/components/plan-selector";
import { loadCitadelTiers } from "@/lib/data/config";
import { DealCalculator } from "@/components/deal-calculator";
import { loadDealCalculatorContext } from "@/lib/deal-calculator/load";
import { getQualificationSession } from "@/lib/data/qualification";
import { QUALIFICATION_COOKIE } from "@/lib/session-cookie";
import { ComplianceNote } from "@/components/compliance-note";

export const metadata = {
  title: "Plan and cost sheet",
};

export default async function PlanPage() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(QUALIFICATION_COOKIE)?.value;
  if (!sessionId) {
    redirect("/qualify");
  }
  const session = await getQualificationSession(sessionId);
  if (!session) {
    redirect("/qualify");
  }
  if (!session.qualified || !session.costSheet) {
    redirect("/qualify/declined");
  }

  const tiers = await loadCitadelTiers();
  const calculator = await loadDealCalculatorContext();
  const weeklyFromDebts = session.form.debts.reduce(
    (total, debt) => total + Number(debt.weeklyPayment || 0),
    0,
  );

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 md:px-6 md:py-12">
      <p className="text-xs font-semibold tracking-[0.16em] text-emerald uppercase">Qualified file</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Review the plan and cost sheet</h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        After this review, enrollment continues with sales close, disclosures,
        recorded verbal yes, signer verification, Zoom onboarding, e-sign,
        Reliant account setup, optional add-ons, outstanding documents, and the
        weekly draw. The first payment is the first scheduled Reliant deposit
        after signing. This sheet shows the 22% program fee, the weekly split,
        and the optional add-on price. You may cancel within 5 business days of
        signing for a full refund.
      </p>
      <ComplianceNote className="mt-3" />
      {session.override ? (
        <p className="mt-4 rounded-2xl border border-line bg-card px-4 py-3 text-sm text-navy">
          This file proceeded after an admin override recorded on{" "}
          {new Date(session.override.createdAt).toLocaleString()}.
        </p>
      ) : null}
      <div className="mt-8">
        <PlanSelector initialSheet={session.costSheet} tiers={tiers} />
      </div>
      <div className="mt-8">
        <DealCalculator
          audience="merchant"
          settings={calculator.settings}
          stateRules={calculator.stateRules}
          addOnTiers={calculator.addOnTiers}
          initialDebts={session.form.debts.map((debt) => ({
            funder: debt.funderName,
            balance: debt.currentBalance,
          }))}
          initialState={session.form.businessAddress.state}
          initialWeeklyPayment={weeklyFromDebts || session.costSheet.weeklyPaymentTotal}
        />
      </div>
    </main>
  );
}
