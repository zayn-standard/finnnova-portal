import { describe, expect, it } from "vitest";
import { isValidAbaRouting } from "@/lib/iso/aba";
import { illustrateIsoEarnings } from "@/lib/iso/earnings";
import {
  isRestrictedIsoState,
  isoPayoutTodos,
  nextIsoOnboardingStep,
  type IsoOnboardingRecord,
} from "@/lib/iso/onboarding";

const base: IsoOnboardingRecord = {
  companyLegalName: "Acme ISO LLC",
  companyState: "FL",
  bookProfile: { products: ["Short-term working capital"] },
  agreementOnFile: true,
  w9OnFile: true,
  achOnFile: true,
  paidExplainerAckedAt: "2026-12-30T00:00:00.000Z",
  onboardingCompletedAt: null,
  status: "active",
};

describe("ISO onboarding", () => {
  it("sends a new partner to the first unfinished step", () => {
    expect(nextIsoOnboardingStep({ ...base, companyState: null })).toBe("company");
    expect(nextIsoOnboardingStep({ ...base, bookProfile: {} })).toBe("book");
    expect(nextIsoOnboardingStep({ ...base, agreementOnFile: false })).toBe("agreement");
    // W-9, payout details and the pay explainer no longer gate Home: they block payouts only.
    expect(nextIsoOnboardingStep({ ...base, w9OnFile: false })).toBe("done");
    expect(nextIsoOnboardingStep({ ...base, achOnFile: false })).toBe("done");
    expect(nextIsoOnboardingStep({ ...base, paidExplainerAckedAt: null })).toBe("done");
    expect(nextIsoOnboardingStep(base)).toBe("done");
  });

  it("lists what is still missing before the first payout", () => {
    expect(isoPayoutTodos({ w9OnFile: true, achOnFile: true })).toEqual([]);
    expect(isoPayoutTodos({ w9OnFile: false, achOnFile: false }).map((todo) => todo.key)).toEqual(["w9", "payout"]);
  });

  it("blocks Washington, New Jersey, and Pennsylvania partners", () => {
    expect(isRestrictedIsoState("WA")).toBe(true);
    expect(isRestrictedIsoState("nj")).toBe(true);
    expect(isRestrictedIsoState("PA")).toBe(true);
    expect(isRestrictedIsoState("FL")).toBe(false);
  });

  it("accepts a valid ABA routing number", () => {
    expect(isValidAbaRouting("021000021")).toBe(true);
    expect(isValidAbaRouting("123456789")).toBe(false);
  });

  it("matches the agreement $100,000 founding and standard examples", () => {
    const founding = illustrateIsoEarnings({ enrolledDebt: 100000, weeklyPayment: 2600, isoRate: 0.2 });
    const standard = illustrateIsoEarnings({ enrolledDebt: 100000, weeklyPayment: 2600, isoRate: 0.15 });
    expect(founding.weeklyCommission).toBe(171.6);
    expect(founding.totalCommission).toBe(4400);
    expect(standard.weeklyCommission).toBe(128.7);
    expect(standard.totalCommission).toBe(3300);
  });
});
