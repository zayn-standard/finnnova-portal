/**
 * The partner's debt schedule: one line per funder, typed in by the partner
 * on their own deal. Pure helpers only. Nothing here reads or writes data.
 *
 * These rows never feed enrolled debt or fee math. Staff promote a row into
 * the negotiator's debt table on the first call, and that copy is the one
 * the program runs on.
 */

export const PAYMENT_FREQUENCIES = ["daily", "weekly", "biweekly", "monthly"] as const;
export type PaymentFrequency = (typeof PAYMENT_FREQUENCIES)[number];

export const FREQUENCY_LABELS: Record<PaymentFrequency, string> = {
  daily: "Daily",
  weekly: "Weekly",
  biweekly: "Every two weeks",
  monthly: "Monthly",
};

export function isPaymentFrequency(value: unknown): value is PaymentFrequency {
  return typeof value === "string" && (PAYMENT_FREQUENCIES as ReadonlyArray<string>).includes(value);
}

export type PartnerDebtEntry = {
  id: string;
  merchantId: string;
  isoId: string;
  funderName: string;
  originalAmount: number | null;
  payoffAmount: number;
  paymentAmount: number;
  paymentFrequency: PaymentFrequency;
  secured: boolean;
  zeroBalanceLetter: boolean;
  createdAt: string;
  /** Set once staff copied the row into the file. The partner can no longer remove it. */
  promotedAt: string | null;
};

export type PartnerDebtInput = {
  funderName: string;
  originalAmount: number | null;
  payoffAmount: number;
  paymentAmount: number;
  paymentFrequency: PaymentFrequency;
  secured: boolean;
  zeroBalanceLetter: boolean;
};

/**
 * A payment on any schedule, as a weekly figure. Daily means five business
 * days. Monthly is twelve payments spread over fifty-two weeks.
 */
export function weeklyPaymentFrom(amount: number, frequency: PaymentFrequency): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const weekly =
    frequency === "daily" ? amount * 5 : frequency === "weekly" ? amount : frequency === "biweekly" ? amount / 2 : (amount * 12) / 52;
  return Math.round(weekly * 100) / 100;
}

/** merchant_debts.debt_type for a promoted row. Staff can change it afterwards. */
export function promotedDebtType(entry: Pick<PartnerDebtEntry, "secured">): "secured" | "working_capital" {
  return entry.secured ? "secured" : "working_capital";
}

export function scheduleTotals(entries: ReadonlyArray<Pick<PartnerDebtEntry, "payoffAmount" | "paymentAmount" | "paymentFrequency">>) {
  return entries.reduce(
    (totals, entry) => ({
      payoff: Math.round((totals.payoff + entry.payoffAmount) * 100) / 100,
      weekly: Math.round((totals.weekly + weeklyPaymentFrom(entry.paymentAmount, entry.paymentFrequency)) * 100) / 100,
    }),
    { payoff: 0, weekly: 0 },
  );
}

/** One line for the schedule table. */
export function paymentLine(entry: Pick<PartnerDebtEntry, "paymentAmount" | "paymentFrequency">, formatUsd: (n: number) => string): string {
  if (entry.paymentAmount <= 0) return "No payment";
  return `${formatUsd(entry.paymentAmount)} ${FREQUENCY_LABELS[entry.paymentFrequency].toLowerCase()}`;
}
