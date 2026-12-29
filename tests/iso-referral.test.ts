import { describe, expect, it } from "vitest";
import {
  assignIsoTier,
  countActiveEnrollments,
  evaluateIsoLevelUp,
  isReferralLinkActive,
} from "@/lib/iso/tiers";

describe("ISO tiers and referral activation", () => {
  it("starts a new ISO at the negotiated offer rate instead of founding slots", () => {
    expect(assignIsoTier()).toEqual({ tierCode: "starting_offer", commissionRate: 0.2 });
    expect(assignIsoTier(40, undefined, 0.18)).toEqual({
      tierCode: "starting_offer",
      commissionRate: 0.18,
    });
  });

  it("counts only active enrollments that are paying", () => {
    expect(
      countActiveEnrollments([
        { enrollmentStatus: "active", paying: true },
        { enrollmentStatus: "active", paying: false },
        { enrollmentStatus: "enrolling", paying: true },
      ]),
    ).toBe(1);
  });

  it("levels up at 10 and 20 active enrollments and shows progress", () => {
    const seven = evaluateIsoLevelUp({
      startingRate: 0.2,
      currentRate: 0.2,
      currentTier: "starting_offer",
      activeEnrollmentCount: 7,
      trainingCompleted: true,
      trainingGateEnabled: true,
      graceDays: 90,
      tierHeldUntil: null,
    });
    expect(seven.progressLabel).toBe("7 of 10 active to reach 25%");
    expect(seven.changed).toBe(false);

    const ten = evaluateIsoLevelUp({
      startingRate: 0.2,
      currentRate: 0.2,
      currentTier: "starting_offer",
      activeEnrollmentCount: 10,
      trainingCompleted: true,
      trainingGateEnabled: true,
      graceDays: 90,
      tierHeldUntil: null,
    });
    expect(ten.commissionRate).toBe(0.25);
    expect(ten.changed).toBe(true);

    const gated = evaluateIsoLevelUp({
      startingRate: 0.2,
      currentRate: 0.2,
      currentTier: "starting_offer",
      activeEnrollmentCount: 10,
      trainingCompleted: false,
      trainingGateEnabled: true,
      graceDays: 90,
      tierHeldUntil: null,
    });
    expect(gated.commissionRate).toBe(0.2);
  });

  it("holds a dropped tier for the grace period, then re-evaluates", () => {
    const now = new Date("2026-12-29T00:00:00.000Z");
    const held = evaluateIsoLevelUp({
      startingRate: 0.2,
      currentRate: 0.25,
      currentTier: "level_up",
      activeEnrollmentCount: 7,
      trainingCompleted: true,
      trainingGateEnabled: true,
      graceDays: 90,
      tierHeldUntil: null,
      now,
    });
    expect(held.held).toBe(true);
    expect(held.startHold).toBe(true);
    expect(held.commissionRate).toBe(0.25);

    const expired = evaluateIsoLevelUp({
      startingRate: 0.2,
      currentRate: 0.25,
      currentTier: "level_up",
      activeEnrollmentCount: 7,
      trainingCompleted: true,
      trainingGateEnabled: true,
      graceDays: 90,
      tierHeldUntil: "2026-12-01T00:00:00.000Z",
      now,
    });
    expect(expired.held).toBe(false);
    expect(expired.commissionRate).toBe(0.2);
    expect(expired.changed).toBe(true);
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
