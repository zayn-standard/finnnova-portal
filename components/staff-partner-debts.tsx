"use client";

import { useState } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { formatUsd } from "@/lib/format";
import { paymentLine, weeklyPaymentFrom, type PartnerDebtEntry } from "@/lib/partners/debt-schedule";
import { ActionButton, ActionMessage } from "@/components/ui";

/**
 * The funders a partner listed on this file. One button per row copies it
 * into the debt table above; the row then shows as taken. Nothing here
 * changes enrolled debt until that button is pressed.
 */
export function StaffPartnerDebts({ entries }: { entries: PartnerDebtEntry[] }) {
  const action = usePortalAction();
  const [active, setActive] = useState<string | null>(null);

  async function promote(entryId: string) {
    setActive(entryId);
    await action.run(() => postJson("/api/staff/debts/promote", { entryId }), {
      success: "Added to the file. Check the type and status above.",
      failure: "The debt could not be added.",
    });
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold text-2xl text-navy">From the partner</h2>
        <p className="text-sm text-muted">{entries.length === 1 ? "1 funder listed" : `${entries.length} funders listed`}</p>
      </div>
      <p className="mt-1 text-sm text-muted">What the partner typed in. Confirm each against the funding contract, then add it to the file.</p>
      <ul className="mt-4 divide-y divide-line text-sm">
        {entries.map((entry) => (
          <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-semibold text-ink">
                {entry.funderName}
                <span className="ml-2 font-normal text-muted">{entry.secured ? "Secured" : "Unsecured"}</span>
              </p>
              <p className="text-muted">
                Payoff {formatUsd(entry.payoffAmount)}
                {entry.originalAmount != null ? ` · original ${formatUsd(entry.originalAmount)}` : ""} · {paymentLine(entry, formatUsd)}
                {entry.paymentAmount > 0 && entry.paymentFrequency !== "weekly" ? ` (${formatUsd(weeklyPaymentFrom(entry.paymentAmount, entry.paymentFrequency))} a week)` : ""}
                {entry.zeroBalanceLetter ? " · zero-balance letter" : ""}
              </p>
            </div>
            {entry.promotedAt ? (
              <span className="rounded-full bg-emerald px-2.5 py-0.5 text-[11px] font-semibold text-white">In the file</span>
            ) : (
              <ActionButton
                size="sm"
                variant="secondary"
                state={active === entry.id ? action.state : "idle"}
                pendingLabel="Adding"
                doneLabel="Added"
                disabled={action.state === "pending" && active !== entry.id}
                onClick={() => void promote(entry.id)}
              >
                Add to the file
              </ActionButton>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </section>
  );
}
