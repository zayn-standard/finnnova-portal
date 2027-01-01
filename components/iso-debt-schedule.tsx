"use client";

import { useState, type FormEvent } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { formatUsd } from "@/lib/format";
import {
  FREQUENCY_LABELS,
  PAYMENT_FREQUENCIES,
  paymentLine,
  scheduleTotals,
  type PartnerDebtEntry,
} from "@/lib/partners/debt-schedule";
import { ActionButton, ActionMessage, fieldClass } from "@/components/ui";

const LONG_DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function shortDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : LONG_DATE.format(date);
}

function money(value: FormDataEntryValue | null): number | null {
  const raw = String(value ?? "").replace(/[$,\s]/g, "");
  if (!raw) return null;
  const number = Number(raw);
  return Number.isFinite(number) ? number : Number.NaN;
}

/**
 * The partner's debt schedule on one deal: the rows they listed, with an
 * add-a-funder form. Staff see the same rows on the file page and take each
 * one in with a button; a taken row is marked and can no longer be removed.
 */
export function IsoDebtSchedule({ dealId, entries, canEdit }: { dealId: string; entries: PartnerDebtEntry[]; canEdit: boolean }) {
  const addAction = usePortalAction();
  const removeAction = usePortalAction();
  const [removing, setRemoving] = useState<string | null>(null);
  const totals = scheduleTotals(entries);
  const endpoint = `/api/iso/deals/${encodeURIComponent(dealId)}/debts`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      funderName: String(data.get("funderName") ?? "").trim(),
      originalAmount: money(data.get("originalAmount")),
      payoffAmount: money(data.get("payoffAmount")) ?? 0,
      paymentAmount: money(data.get("paymentAmount")) ?? 0,
      paymentFrequency: String(data.get("paymentFrequency") ?? "weekly"),
      secured: data.get("secured") === "on",
      zeroBalanceLetter: data.get("zeroBalanceLetter") === "on",
    };
    const result = await addAction.run(() => postJson(endpoint, payload), {
      success: "Added. FinNova can see it now.",
      failure: "Check the funder name and amounts.",
    });
    if (result?.ok) form.reset();
  }

  async function remove(entryId: string) {
    setRemoving(entryId);
    await removeAction.run(() => fetch(endpoint, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entryId }) }), {
      success: "Removed.",
      failure: "That funder could not be removed.",
    });
  }

  return (
    <div className="min-w-0 space-y-4">
      {entries.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-4 py-5 text-center text-sm text-muted">
          No funders listed yet. Add each one below, or upload the schedule as a file under Your documents.
        </p>
      ) : (
        <div className="relative w-full overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">
                <th className="py-2 pr-3 font-semibold">Funder</th>
                <th className="py-2 pr-3 font-semibold">Original</th>
                <th className="py-2 pr-3 font-semibold">Payoff</th>
                <th className="py-2 pr-3 font-semibold">Payment</th>
                <th className="py-2 pr-3 font-semibold">Notes</th>
                <th className="py-2 font-semibold">
                  <span className="sr-only">Status</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {entries.map((entry) => (
                <tr key={entry.id} className="align-top">
                  <td className="py-3 pr-3 font-semibold text-ink">{entry.funderName}</td>
                  <td className="py-3 pr-3 tabular-nums text-ink">{entry.originalAmount == null ? "Not given" : formatUsd(entry.originalAmount)}</td>
                  <td className="py-3 pr-3 tabular-nums text-ink">{formatUsd(entry.payoffAmount)}</td>
                  <td className="py-3 pr-3 text-ink">{paymentLine(entry, formatUsd)}</td>
                  <td className="py-3 pr-3 text-muted">
                    {[entry.secured ? "Secured" : "Unsecured", entry.zeroBalanceLetter ? "Zero-balance letter" : null].filter(Boolean).join(" · ")}
                  </td>
                  <td className="py-3 text-right">
                    {entry.promotedAt ? (
                      <span className="rounded-full bg-emerald px-2 py-0.5 text-[11px] font-semibold text-white">In the file{shortDate(entry.promotedAt) ? ` · ${shortDate(entry.promotedAt)}` : ""}</span>
                    ) : canEdit ? (
                      <ActionButton
                        size="sm"
                        variant="ghost"
                        state={removing === entry.id ? removeAction.state : "idle"}
                        pendingLabel="Removing"
                        doneLabel="Removed"
                        disabled={removeAction.state === "pending" && removing !== entry.id}
                        onClick={() => void remove(entry.id)}
                        aria-label={`Remove ${entry.funderName}`}
                      >
                        Remove
                      </ActionButton>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-line text-sm font-semibold text-ink">
                <td className="py-3 pr-3">{entries.length === 1 ? "1 funder" : `${entries.length} funders`}</td>
                <td className="py-3 pr-3" />
                <td className="py-3 pr-3 tabular-nums">{formatUsd(totals.payoff)}</td>
                <td className="py-3 pr-3 tabular-nums">{formatUsd(totals.weekly)} a week</td>
                <td className="py-3 pr-3" />
                <td className="py-3" />
              </tr>
            </tfoot>
          </table>
          <ActionMessage state={removeAction.state} message={removeAction.message} />
        </div>
      )}

      {canEdit ? (
        <form onSubmit={(event) => void submit(event)} className="space-y-3 border-t border-line pt-4">
          <p className="text-sm font-semibold text-ink">Add a funder</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm sm:col-span-2">
              <span className="font-medium text-ink">Funder</span>
              <input name="funderName" required maxLength={120} className={fieldClass} placeholder="Name on the agreement" autoComplete="off" />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-ink">Original amount</span>
              <input name="originalAmount" inputMode="decimal" className={fieldClass} placeholder="Optional" />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-ink">Payoff amount</span>
              <input name="payoffAmount" inputMode="decimal" required className={fieldClass} placeholder="What they say is owed" />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-ink">Payment amount</span>
              <input name="paymentAmount" inputMode="decimal" required className={fieldClass} placeholder="0 if none" />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-ink">How often</span>
              <select name="paymentFrequency" defaultValue="daily" className={fieldClass}>
                {PAYMENT_FREQUENCIES.map((value) => (
                  <option key={value} value={value}>
                    {FREQUENCY_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="secured" className="h-4 w-4 rounded border-line" />
              Secured by collateral
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="zeroBalanceLetter" className="h-4 w-4 rounded border-line" />
              Zero-balance letter on hand
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ActionMessage state={addAction.state} message={addAction.message} />
            <ActionButton type="submit" state={addAction.state} pendingLabel="Adding" doneLabel="Added" className="ml-auto">
              Add funder
            </ActionButton>
          </div>
        </form>
      ) : null}
    </div>
  );
}
