import { describe, expect, it } from "vitest";
import { assignIsoTier, isReferralLinkActive } from "@/lib/iso/tiers";

describe("ISO tiers and referral activation", () => {
  it("assigns founding 20% to the first 20 ISOs and standard 15% after", () => {
    expect(assignIsoTier(0)).toEqual({ tierCode: "founding", commissionRate: 0.2 });
    expect(assignIsoTier(19)).toEqual({ tierCode: "founding", commissionRate: 0.2 });
    expect(assignIsoTier(20)).toEqual({ tierCode: "standard", commissionRate: 0.15 });
  });

  it("keeps a referral link inactive until agreement, W-9, and ACH are on file", () => {
    expect(
      isReferralLinkActive({
        agreementOnFile: true,
        w9OnFile: true,
        achOnFile: true,
      }),
    ).toBe(true);
    expect(
      isReferralLinkActive({
        agreementOnFile: true,
        w9OnFile: false,
        achOnFile: true,
      }),
    ).toBe(false);
  });
});
