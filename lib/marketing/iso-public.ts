/**
 * Public ISO ladder. Only the rates and active-file counts below are approved
 * for the marketing site.
 *
 * TODO(Zayn): confirm monthly enrolled-debt thresholds before any dollar
 * amount is shown on /iso. Leave these null until then.
 */
export const ISO_MONTHLY_ENROLLED_DEBT_THRESHOLDS = {
  levelUp25: null,
  levelUpMax30: null,
} as const;

export const ISO_PUBLIC_TIERS = [
  {
    rate: "15%",
    name: "Starting rate",
    unlock: "Starts when the ISO agreement is in place.",
  },
  {
    rate: "Up to 20%",
    name: "Starting offer",
    unlock: "A starting offer can go up to 20%. The rate for a shop is confirmed on the partner call.",
  },
  {
    rate: "25%",
    name: "Level up",
    unlock: "25% at 10 active files.",
  },
  {
    rate: "30%",
    name: "Cap",
    unlock: "30% at 20 active files. That is the cap.",
  },
] as const;

export const ISO_COMMISSION_LINE =
  "Commissions are paid only on cleared merchant payments. Terms are in the ISO agreement.";
