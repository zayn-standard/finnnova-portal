import { DEFAULT_RESTRICTED_STATE_CODES } from "@/config/program";
import { normalizeStateCode } from "@/config/us-states";

export const ISO_ONBOARDING_STEPS = [
  "company",
  "book",
  "agreement",
  "w9",
  "payout",
  "paid",
  "done",
] as const;

export type IsoOnboardingStep = (typeof ISO_ONBOARDING_STEPS)[number];

/** The steps a partner must finish before Home opens, in order. */
export const ISO_REQUIRED_ONBOARDING_STEPS = ["company", "book", "agreement", "done"] as const satisfies readonly IsoOnboardingStep[];

/**
 * Pages a partner can open at any time once the agreement is signed. They
 * gate payouts only (enforced in the payout code), never Home or deals.
 */
export const ISO_LATER_ONBOARDING_STEPS = ["w9", "payout", "paid"] as const satisfies readonly IsoOnboardingStep[];

export function isLaterIsoOnboardingStep(step: string): step is (typeof ISO_LATER_ONBOARDING_STEPS)[number] {
  return (ISO_LATER_ONBOARDING_STEPS as readonly string[]).includes(step);
}

export const ISO_ONBOARDING_LABELS: Record<IsoOnboardingStep, string> = {
  company: "Company",
  book: "Your book",
  agreement: "Agreement",
  w9: "W-9",
  payout: "Payout",
  paid: "How you get paid",
  done: "Done",
};

export type IsoOnboardingRecord = {
  companyLegalName: string | null;
  companyState: string | null;
  bookProfile: Record<string, unknown> | null;
  agreementOnFile: boolean;
  w9OnFile: boolean;
  achOnFile: boolean;
  paidExplainerAckedAt: string | null;
  onboardingCompletedAt: string | null;
  status: string;
};

export function isRestrictedIsoState(state: string | null | undefined): boolean {
  if (!state) return false;
  return (DEFAULT_RESTRICTED_STATE_CODES as readonly string[]).includes(normalizeStateCode(state));
}

/**
 * Where a partner goes next. Company, book and the signed agreement are the
 * only gates; W-9 and payout details are to-dos on Home until the first
 * payout, and the pay explainer lives in the first-sign-in tour.
 */
export function nextIsoOnboardingStep(iso: IsoOnboardingRecord): IsoOnboardingStep {
  if (iso.onboardingCompletedAt) return "done";
  if (!iso.companyLegalName || !iso.companyState) return "company";
  if (!iso.bookProfile || Object.keys(iso.bookProfile).length === 0) return "book";
  if (!iso.agreementOnFile) return "agreement";
  return "done";
}

/** What is still missing before the first payout can go out. */
export function isoPayoutTodos(iso: Pick<IsoOnboardingRecord, "w9OnFile" | "achOnFile">): Array<{ key: "w9" | "payout"; label: string; href: string }> {
  const todos: Array<{ key: "w9" | "payout"; label: string; href: string }> = [];
  if (!iso.w9OnFile) todos.push({ key: "w9", label: "Add your W-9", href: "/iso/onboarding/w9" });
  if (!iso.achOnFile) todos.push({ key: "payout", label: "Add payout details", href: "/iso/onboarding/payout" });
  return todos;
}

export function isoOnboardingPath(step: IsoOnboardingStep): string {
  return step === "done" ? "/iso/onboarding/done" : `/iso/onboarding/${step}`;
}

export function isoNeedsOnboarding(iso: IsoOnboardingRecord | null): boolean {
  if (!iso) return false;
  return nextIsoOnboardingStep(iso) !== "done";
}

export const ISO_PRODUCTS = [
  "Short-term working capital",
  "Equipment financing",
  "SBA",
  "Lines of credit",
  "HELOC",
  "Real estate (DSCR, fix and flip)",
  "Merchant services",
  "Insurance",
  "Other",
] as const;

export const ISO_SOURCE_OPTIONS = [
  "Cold call",
  "Referrals",
  "Ads",
  "Existing book",
] as const;
