import { redirect } from "next/navigation";
import Link from "next/link";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoOnboarding } from "@/lib/data/iso-onboarding";
import { loadIsoGame } from "@/lib/data/iso-game";
import { loadIsoMoney } from "@/lib/data/iso-files";
import { syncIsoSpiffs } from "@/lib/data/iso-spiffs";
import { statementRows } from "@/lib/statements/export";
import { formatPercent, formatUsd } from "@/lib/format";
import { monthLabel, spiffStatusLabel } from "@/lib/iso/spiffs";
import { IsoShell } from "@/components/iso-shell";
import { IsoPayoutMeters } from "@/components/iso-payouts";

export const metadata = { title: "Payouts" };

export default async function IsoCommissionsPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const [money, iso, game] = await Promise.all([
    loadIsoMoney(session.isoId),
    loadIsoOnboarding(session.isoId),
    loadIsoGame(session.isoId),
  ]);
  const spiffs = session.isoId ? await syncIsoSpiffs(session.isoId) : null;
  const rows = statementRows(money.entries, money.store.merchants);
  const ledger = [...money.entries].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const payouts = [...money.payouts].sort((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? ""));
  const ready = Boolean(iso?.w9OnFile && iso?.achOnFile);

  return (
    <IsoShell
      eyebrow="Payouts"
      title="Manage your payouts"
      description="Commission posts on each cleared merchant payment. Spiffs are separate cash bonuses, reviewed before they pay. Everything that has paid, and everything waiting, is on this page."
      level={game ? { name: game.levelName, rate: game.commissionRate } : null}
    >
      <IsoPayoutMeters earned={money.earned} pending={money.pending} paid={money.paid} />

      <div className="grid min-w-0 gap-5 lg:grid-cols-[1fr_0.8fr]">
        <section className="min-w-0 rounded-3xl border border-line bg-card p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Commission ledger</h2>
            <p className="text-xs text-muted">Newest first</p>
          </div>
          {ledger.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
              Nothing has posted yet. The first cleared merchant payment lands here.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[30rem] text-left text-sm">
                <thead>
                  <tr className="text-xs tracking-[0.12em] text-muted uppercase">
                    <th className="py-2 font-semibold">Date</th>
                    <th className="font-semibold">Type</th>
                    <th className="text-right font-semibold">Fee collected</th>
                    <th className="text-right font-semibold">Rate</th>
                    <th className="text-right font-semibold">Commission</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.map((entry) => (
                    <tr key={entry.id} className="border-t border-line">
                      <td className="py-2.5 tabular-nums">{entry.occurredAt.slice(0, 10)}</td>
                      <td>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${entry.entryType === "accrual" ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-amber-200"}`}>
                          {entry.entryType}
                        </span>
                      </td>
                      <td className="text-right tabular-nums">{formatUsd(entry.feeCollected)}</td>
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
          <section className={`rounded-3xl p-6 ${ready ? "border border-line bg-card" : "felt text-white"}`}>
            <h2 className="text-xl font-semibold tracking-tight">Payout readiness</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {[
                ["Partner agreement", iso?.agreementOnFile ?? false, "/iso/onboarding/agreement"],
                ["W-9", iso?.w9OnFile ?? false, "/iso/onboarding/payout"],
                ["ACH details", iso?.achOnFile ?? false, "/iso/onboarding/payout"],
              ].map(([label, on, href]) => (
                <li key={String(label)} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2">
                    <span className={`inline-block h-2.5 w-2.5 rounded-full ${on ? "bg-emerald-bright" : "bg-coin"}`} aria-hidden="true" />
                    {label}
                  </span>
                  {on ? (
                    <span className={ready ? "text-muted" : "text-white/60"}>On file</span>
                  ) : (
                    <Link href={String(href)} className="rounded-full bg-coin px-3 py-1 text-xs font-semibold text-felt">
                      Add now
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <p className={`mt-4 text-xs ${ready ? "text-muted" : "text-white/70"}`}>
              {ready ? "Payouts can run. Bank details are never shown here." : "Payouts stay blocked until the W-9 and ACH details are on file."}
            </p>
          </section>

          <section className="rounded-3xl border border-line bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Paid out</h2>
            {payouts.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No payout has run yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line text-sm">
                {payouts.map((payout) => (
                  <li key={payout.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="font-semibold text-ink">{formatUsd(payout.amount)}</p>
                      <p className="text-xs text-muted">
                        {payout.paidAt ? payout.paidAt.slice(0, 10) : "Scheduled"}
                        {payout.reference ? ` · ref ${payout.reference}` : ""}
                      </p>
                    </div>
                    <span className="rounded-full bg-cream px-2.5 py-1 text-xs font-semibold capitalize text-ink">{payout.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        <section className="min-w-0 overflow-x-auto rounded-3xl border border-line bg-card p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Statement by merchant</h2>
            <div className="flex gap-3 text-sm">
              <a href="/api/iso/statement?format=csv" className="font-semibold text-emerald hover:underline">
                CSV
              </a>
              <a href="/api/iso/statement?format=pdf" className="font-semibold text-emerald hover:underline">
                PDF
              </a>
            </div>
          </div>
          {rows.length === 0 ? (
            <p className="mt-3 text-sm text-muted">The statement fills in as fees are collected.</p>
          ) : (
            <table className="mt-4 w-full text-left text-sm">
              <thead>
                <tr className="text-xs tracking-[0.12em] text-muted uppercase">
                  <th className="py-2 font-semibold">Merchant</th>
                  <th className="text-right font-semibold">Fees</th>
                  <th className="text-right font-semibold">Rate</th>
                  <th className="text-right font-semibold">Commission</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.merchantLabel} className="border-t border-line">
                    <td className="py-2.5 font-semibold text-ink">{row.merchantLabel}</td>
                    <td className="text-right tabular-nums">{formatUsd(row.feesCollected)}</td>
                    <td className="text-right tabular-nums">{formatPercent(row.commissionRate)}</td>
                    <td className="text-right tabular-nums">{formatUsd(row.commissionAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Spiffs</h2>
          <p className="mt-1 text-sm text-muted">Cash bonuses for files enrolled in a calendar month. Separate from commission. Each one is reviewed before it pays.</p>
          {!spiffs || spiffs.awards.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
              No spiffs yet. The counter on the floor shows how close you are.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line text-sm">
              {spiffs.awards.map((award) => (
                <li key={award.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-semibold text-ink">{monthLabel(award.periodMonth)}</p>
                    <p className="text-xs text-muted">{award.qualifyingCount} files · {spiffStatusLabel(award.status)}</p>
                  </div>
                  <span className="coin-text text-lg font-semibold">{formatUsd(award.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </IsoShell>
  );
}
