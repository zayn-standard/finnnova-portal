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

export function nextIsoOnboardingStep(iso: IsoOnboardingRecord): IsoOnboardingStep {
  if (iso.onboardingCompletedAt) return "done";
  if (!iso.companyLegalName || !iso.companyState) return "company";
  if (!iso.bookProfile || Object.keys(iso.bookProfile).length === 0) return "book";
  if (!iso.agreementOnFile) return "agreement";
  if (!iso.w9OnFile) return "w9";
  if (!iso.achOnFile) return "payout";
  if (!iso.paidExplainerAckedAt) return "paid";
  return "done";
}

export function isoOnboardingPath(step: IsoOnboardingStep): string {
  return step === "done" ? "/iso/onboarding/done" : `/iso/onboarding/${step}`;
}

export function isoNeedsOnboarding(iso: IsoOnboardingRecord | null): boolean {
  if (!iso) return false;
  return nextIsoOnboardingStep(iso) !== "done";
}

export const ISO_PRODUCTS = [
  "MCA / short-term working capital",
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
