import { describe, expect, it } from "vitest";
import {
  badgeUnlocked,
  consecutiveWeekStreak,
  newlyUnlockedBadges,
  pickPerkIndex,
  weekStartMonday,
  DEFAULT_ISO_BADGES,
} from "@/lib/iso/game";
import { isoLevelName } from "@/lib/iso/tiers";

describe("ISO game rules", () => {
  it("names the default levels without changing commission math", () => {
    expect(isoLevelName("standard")).toBe("Rookie");
    expect(isoLevelName("starting_offer")).toBe("Partner");
    expect(isoLevelName("level_up")).toBe("Elite");
    expect(isoLevelName("level_up_max")).toBe("Legend");
  });

  it("unlocks badges from configured thresholds", () => {
    const stats = {
      referralCount: 1,
      enrollmentCount: 1,
      enrolledDebt: 80000,
      activeEnrollmentCount: 1,
      trainingCompleted: false,
      cancellationsInWindow: 0,
      weeklyStreak: 1,
    };
    expect(badgeUnlocked(DEFAULT_ISO_BADGES[0], stats)).toBe(true);
    expect(badgeUnlocked(DEFAULT_ISO_BADGES[2], stats)).toBe(false);
    expect(newlyUnlockedBadges(DEFAULT_ISO_BADGES, stats, ["first_referral"]).map((badge) => badge.code)).toContain(
      "first_enrollment",
    );
  });

  it("counts a Monday-start weekly streak and picks a perk without paying cash", () => {
    expect(weekStartMonday(new Date("2026-12-29T12:00:00.000Z"))).toBe("2026-12-28");
    expect(consecutiveWeekStreak(["2026-12-28", "2026-12-21"], "2026-12-28")).toBe(2);
    expect(pickPerkIndex(3, 0.99)).toBe(2);
  });
});
