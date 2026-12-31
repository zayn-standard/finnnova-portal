import type { Phase2Commission } from "@/lib/data/phase2-store";

/** The shape of a deal as the earnings table and statements need it. */
export type EarningsFile = {
  id: string;
  name: string;
  stage: string;
  programFee: number | null;
};

export type EarningsRow = {
  merchantId: string;
  name: string;
  stage: string;
  /** Program fees FinNova collected on this deal, net of returned payments. */
  feesCollected: number;
  /** The partner's share of those fees, net of reversals and adjustments. */
  share: number;
  /** Share that has already gone out in a payout. */
  paid: number;
  /** Share earned and not yet paid, never below zero. */
  owed: number;
  /** Share on the rest of the program fee if the plan runs to completion. Null when the fee or rate is unknown. */
  upcomingEstimate: number | null;
  /** Rate on the latest ledger entry for the deal, or the partner's current rate when nothing has posted. */
  rate: number;
};

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Fee collected, signed the way the ledger amount is: a reversal takes the fee back out. */
export function signedFee(entry: Pick<Phase2Commission, "feeCollected" | "entryType">): number {
  return entry.entryType === "reversal" ? -Math.abs(entry.feeCollected) : entry.feeCollected;
}

/**
 * One row per deal from the commission ledger, sorted by share (highest first).
 * `rate` is the partner's current commission rate; it drives the estimate and is
 * the fallback rate on a row. Pass null when the rate is unknown and the estimate stays null.
 */
export function buildEarningsRows(
  entries: readonly Phase2Commission[],
  files: readonly EarningsFile[],
  rate: number | null,
): EarningsRow[] {
  const fileById = new Map(files.map((file) => [file.id, file]));
  const totals = new Map<string, { fees: number; share: number; paid: number; rate: number | null; latest: string }>();
  for (const entry of entries) {
    const current = totals.get(entry.merchantId) ?? { fees: 0, share: 0, paid: 0, rate: null, latest: "" };
    current.fees += signedFee(entry);
    current.share += entry.amount;
    if (entry.status === "paid") current.paid += entry.amount;
    if (entry.occurredAt >= current.latest) {
      current.latest = entry.occurredAt;
      current.rate = entry.rate;
    }
    totals.set(entry.merchantId, current);
  }
  const rows = [...totals.entries()].map(([merchantId, sums]) => {
    const file = fileById.get(merchantId);
    const fees = roundMoney(sums.fees);
    const share = roundMoney(sums.share);
    const paid = roundMoney(sums.paid);
    const programFee = file?.programFee ?? null;
    return {
      merchantId,
      name: file?.name ?? "Deal",
      stage: file?.stage ?? "unknown",
      feesCollected: fees,
      share,
      paid,
      owed: roundMoney(Math.max(0, share - paid)),
      upcomingEstimate:
        programFee == null || rate == null ? null : roundMoney(Math.max(0, programFee - fees) * rate),
      rate: sums.rate ?? rate ?? 0,
    };
  });
  return rows.sort((a, b) => b.share - a.share || a.name.localeCompare(b.name));
}

/** Every month (YYYY-MM) with a ledger entry, newest first. */
export function monthsWithActivity(entries: readonly Phase2Commission[]): string[] {
  const months = new Set<string>();
  for (const entry of entries) {
    const month = entry.occurredAt.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(month)) months.add(month);
  }
  return [...months].sort((a, b) => b.localeCompare(a));
}

/** Ledger entries that posted inside one month (YYYY-MM). */
export function entriesForMonth(entries: readonly Phase2Commission[], month: string): Phase2Commission[] {
  return entries.filter((entry) => entry.occurredAt.slice(0, 7) === month);
}

export const MONTH_PATTERN = /^\d{4}-\d{2}$/;

/** "2026-12" becomes "December 2026". Anything else comes back unchanged. */
export function earningsMonthLabel(month: string): string {
  if (!MONTH_PATTERN.test(month)) return month;
  const [year, monthIndex] = month.split("-").map(Number);
  if (monthIndex < 1 || monthIndex > 12) return month;
  return new Date(Date.UTC(year, monthIndex - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Sum of the partner's share across rows. */
export function totalShare(rows: readonly EarningsRow[]): number {
  return roundMoney(rows.reduce((sum, row) => sum + row.share, 0));
}
