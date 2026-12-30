import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { formatUsd } from "@/lib/format";
import { PayoutForm } from "@/components/payout-form";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV } from "@/lib/portal-nav";

export const metadata = { title: "Admin commissions" };

export default async function AdminCommissionsPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }
  const store = await getPhase2Store();
  const earned = store.commissions.reduce((sum, entry) => sum + entry.amount, 0);

  return (
    <PortalShell
      eyebrow="Admin"
      title="Commission ledger"
      description="Commissions accrue when FinNova Relief fees are collected from cleared payments and reverse when a payment is returned."
      nav={ADMIN_NAV}
    >
      <p className="mt-6 text-2xl text-navy">{formatUsd(earned)} earned</p>
      <ul className="mt-6 space-y-2 text-sm">
        {store.commissions.map((entry) => (
          <li key={entry.id} className="rounded-2xl border border-line bg-card p-3">
            {entry.occurredAt.slice(0, 10)} · {entry.entryType} · {formatUsd(entry.amount)}
          </li>
        ))}
      </ul>
      <PayoutForm />
      <ul className="mt-6 space-y-2 text-sm">
        {store.payouts.map((payout) => (
          <li key={payout.id}>
            Paid {formatUsd(payout.amount)} on {payout.paidAt} · {payout.reference}
          </li>
        ))}
      </ul>
    </PortalShell>
  );
}
