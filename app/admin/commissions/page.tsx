import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { formatPercent, formatUsd } from "@/lib/format";
import { PayoutForm } from "@/components/payout-form";
import { PortalShell } from "@/components/portal-shell";
import { DeskMeters } from "@/components/desk-meters";
import { ADMIN_NAV } from "@/lib/portal-nav";

export const metadata = { title: "Commissions" };

export default async function AdminCommissionsPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }
  const store = await getPhase2Store();
  const earned = store.commissions.reduce((sum, entry) => sum + entry.amount, 0);
  const paid = store.payouts.reduce((sum, payout) => sum + payout.amount, 0);
  const ledger = [...store.commissions].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const isoName = (isoId: string) => store.isoProfiles.find((iso) => iso.id === isoId)?.legalName ?? isoId.slice(0, 8);
  const merchantName = (merchantId: string) => store.merchants.find((merchant) => merchant.id === merchantId)?.legalName ?? "File";

  return (
    <PortalShell
      eyebrow="Admin"
      brand="Admin desk"
      title="ISO commissions"
      description="Commission accrues when a FinNova Relief fee is collected from a cleared payment and reverses when a payment is returned. Payouts are recorded here."
      nav={ADMIN_NAV}
      badge={{ label: "Owed to partners", value: formatUsd(Math.max(0, earned - paid)), note: "Earned minus paid" }}
      action={null}
      idleMinutes={30}
    >
      <DeskMeters
        columns={3}
        meters={[
          { label: "Earned by partners", value: earned, lead: true, note: "All ISOs, all time" },
          { label: "Waiting to pay", value: Math.max(0, earned - paid), note: "Goes out with the next batch" },
          { label: "Paid out", value: paid, note: "Recorded payouts" },
        ]}
      />
      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="min-w-0 rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Ledger</h2>
          {ledger.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Nothing has posted yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead>
                  <tr className="text-xs tracking-[0.12em] text-muted uppercase">
                    <th className="py-2 font-semibold">Date</th>
                    <th className="font-semibold">Partner</th>
                    <th className="font-semibold">Merchant</th>
                    <th className="font-semibold">Type</th>
                    <th className="text-right font-semibold">Rate</th>
                    <th className="text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.map((entry) => (
                    <tr key={entry.id} className="border-t border-line">
                      <td className="py-2.5 tabular-nums">{entry.occurredAt.slice(0, 10)}</td>
                      <td className="font-semibold text-ink">{isoName(entry.isoId)}</td>
                      <td className="text-muted">{merchantName(entry.merchantId)}</td>
                      <td>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${entry.entryType === "accrual" ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-amber-200"}`}>{entry.entryType}</span>
                      </td>
                      <td className="text-right tabular-nums">{formatPercent(entry.rate)}</td>
                      <td className={`text-right font-semibold tabular-nums ${entry.amount < 0 ? "text-danger" : "text-ink"}`}>{formatUsd(entry.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <div className="space-y-5">
          <section className="rounded-3xl border border-line bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Record a payout</h2>
            <p className="mt-1 text-sm text-muted">Only after the money has moved. Every entry is audit-logged.</p>
            <PayoutForm partners={store.isoProfiles.map((iso) => ({ id: iso.id, name: iso.legalName }))} />
          </section>
          <section className="rounded-3xl border border-line bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Paid out</h2>
            {store.payouts.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No payout recorded yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line text-sm">
                {store.payouts.map((payout) => (
                  <li key={payout.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="font-semibold text-ink">{isoName(payout.isoId)}</p>
                      <p className="text-xs text-muted">
                        {payout.paidAt ? payout.paidAt.slice(0, 10) : "Scheduled"}
                        {payout.reference ? ` · ref ${payout.reference}` : ""}
                      </p>
                    </div>
                    <span className="coin-text text-lg font-semibold">{formatUsd(payout.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </PortalShell>
  );
}
