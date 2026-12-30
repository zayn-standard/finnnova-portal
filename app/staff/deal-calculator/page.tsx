import { redirect } from "next/navigation";
import { DealCalculator } from "@/components/deal-calculator";
import { PortalShell } from "@/components/portal-shell";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { loadDealCalculatorContext } from "@/lib/deal-calculator/load";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";

export const metadata = { title: "Deal calculator" };

export default async function StaffDealCalculatorPage() {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "team_lead"].includes(session.role)) {
    redirect("/login");
  }
  const [context, store] = await Promise.all([loadDealCalculatorContext(), getPhase2Store()]);
  return (
    <PortalShell
      eyebrow="Staff"
      title="Deal calculator"
      description="Price a file from the current program settings. The schedule is the source of truth for weeks and the final partial fee payment."
      nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}
    >
      <DealCalculator
        audience="staff"
        settings={context.settings}
        stateRules={context.stateRules}
        addOnTiers={context.addOnTiers}
        merchants={store.merchants.map((merchant) => ({
          id: merchant.id,
          legalName: merchant.legalName,
        }))}
      />
    </PortalShell>
  );
}
