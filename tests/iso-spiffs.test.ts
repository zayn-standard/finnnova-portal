import { describe, expect, it } from "vitest";
import {
  DEFAULT_SPIFF_RULES,
  buildIsoNudge,
  buildIsoWeeklySummary,
  buildSpiffEarnedEmail,
  countEnrolledInMonth,
  monthKey,
  newlyEarnedSpiffs,
  parseNudgeDays,
  parseNudgeHour,
  scheduledIsoMail,
  spiffProgress,
  spiffStatusLabel,
} from "@/lib/iso/spiffs";
import { AUTOMATIONS } from "@/lib/email/automations";
import { automationCopyIsCompliant } from "@/lib/email/automation-templates";

const rule = DEFAULT_SPIFF_RULES[0];

function files(count: number, month: string, status = "active") {
  return Array.from({ length: count }, (_, index) => ({
    enrollmentStatus: status,
    enrolledAt: `${month}-${String(index + 1).padStart(2, "0")}T15:00:00.000Z`,
  }));
}

describe("ISO spiff rules", () => {
  it("ships one rule: ten enrolled files in a month pays $1,000, and nothing for twenty", () => {
    expect(DEFAULT_SPIFF_RULES).toHaveLength(1);
    expect(rule).toMatchObject({ code: "monthly_10", threshold: 10, amount: 1000, isActive: true });
  });

  it("counts only files that enrolled inside the month and are still active", () => {
    const month = monthKey(new Date("2026-12-30T12:00:00.000Z"));
    expect(month).toBe("2026-12-01");
    const mixed = [
      ...files(4, "2026-12"),
      ...files(2, "2026-11"),
      ...files(1, "2026-12", "cancelled"),
      { enrollmentStatus: "active", enrolledAt: null },
    ];
    expect(countEnrolledInMonth(mixed, month)).toBe(4);
  });

  it("earns the spiff once per month and tracks progress", () => {
    expect(spiffProgress(rule, 7)).toEqual({ remaining: 3, reached: false, percent: 70 });
    expect(newlyEarnedSpiffs(DEFAULT_SPIFF_RULES, 9, [])).toHaveLength(0);
    expect(newlyEarnedSpiffs(DEFAULT_SPIFF_RULES, 10, [])).toHaveLength(1);
    expect(newlyEarnedSpiffs(DEFAULT_SPIFF_RULES, 14, ["monthly_10"])).toHaveLength(0);
    expect(newlyEarnedSpiffs([{ ...rule, isActive: false }], 14, [])).toHaveLength(0);
  });

  it("never calls an unreviewed spiff paid", () => {
    expect(spiffStatusLabel("earned")).toContain("Under review");
    expect(spiffStatusLabel("approved")).toContain("next statement");
    expect(spiffStatusLabel("paid")).toBe("Paid");
  });
});

describe("partner mail schedule", () => {
  const settings = { days: parseNudgeDays(["mon", "wed", "fri", "sat", "sun"]), hourUtc: parseNudgeHour(14) };

  it("sends the weekly summary on Monday and the reminder on the other listed days, only at the set hour", () => {
    expect(scheduledIsoMail(new Date("2026-12-28T14:10:00.000Z"), settings)).toBe("weekly_summary"); // Monday
    expect(scheduledIsoMail(new Date("2026-12-30T14:10:00.000Z"), settings)).toBe("nudge"); // Wednesday
    expect(scheduledIsoMail(new Date("2026-12-31T14:10:00.000Z"), settings)).toBeNull(); // Thursday
    expect(scheduledIsoMail(new Date("2027-01-02T14:10:00.000Z"), settings)).toBe("nudge"); // Saturday
    expect(scheduledIsoMail(new Date("2027-01-03T14:10:00.000Z"), settings)).toBe("nudge"); // Sunday
    expect(scheduledIsoMail(new Date("2026-12-30T13:10:00.000Z"), settings)).toBeNull();
  });

  it("falls back to safe defaults for bad settings", () => {
    expect(parseNudgeDays("nope")).toEqual(["mon", "wed", "fri", "sat", "sun"]);
    expect(parseNudgeDays(["xyz"])).toEqual(["mon", "wed", "fri", "sat", "sun"]);
    expect(parseNudgeHour(99)).toBe(14);
    expect(parseNudgeHour(9)).toBe(9);
  });
});

describe("partner mail copy", () => {
  const facts = {
    displayName: "TK Capital",
    enrolledThisMonth: 7,
    spiffRule: rule,
    spiffEarnedThisMonth: false,
    activeFiles: 8,
    nextTierThreshold: 10,
    nextTierName: "Elite",
    openFiles: 3,
    referralUrl: "https://finnnovarelief.com/r/ABCD2345",
    dashboardUrl: "https://finnnovarelief.com/iso/dashboard",
  };

  it("writes the reminder from live numbers and varies the opener by day", () => {
    const wed = buildIsoNudge(facts, "wed");
    const sat = buildIsoNudge(facts, "sat");
    expect(wed.subject).toBe("7 of 10 toward this month's spiff");
    expect(wed.lines.join(" ")).toContain("3 more pay the $1,000 spiff");
    expect(wed.lines.join(" ")).toContain("2 more move you to Elite");
    expect(wed.lines.join(" ")).toContain("3 submitted files are not enrolled yet");
    expect(wed.lines[0]).not.toBe(sat.lines[0]);
    expect(wed.ctaUrl).toBe(facts.dashboardUrl);
  });

  it("says the spiff is under review once earned, and never promises payment", () => {
    const earned = buildIsoNudge({ ...facts, enrolledThisMonth: 11, spiffEarnedThisMonth: true }, "fri");
    expect(earned.subject).toBe("Where your month stands");
    expect(earned.lines.join(" ")).toContain("earned and under review");
    expect(earned.lines.join(" ").toLowerCase()).not.toContain("guaranteed");
  });

  it("summarizes the closed week with the cleared-payments rule", () => {
    const summary = buildIsoWeeklySummary({
      ...facts,
      weekLabel: "December 21",
      submittedLastWeek: 4,
      enrolledLastWeek: 2,
      commissionPostedLastWeek: 1234,
      leaderboardRank: 2,
    });
    expect(summary.subject).toBe("Your week with FinNova: 4 submitted, 2 enrolled");
    expect(summary.lines[0]).toContain("$1,234 in commission posted");
    expect(summary.lines.join(" ")).toContain("number 2 on the partner leaderboard");
    expect(summary.lines.join(" ")).toContain("paid only on cleared merchant payments");
  });

  it("announces an earned spiff with the review step", () => {
    const mail = buildSpiffEarnedEmail({ displayName: "TK Capital", rule, periodMonth: "2026-12-01", qualifyingCount: 10, dashboardUrl: facts.dashboardUrl });
    expect(mail.subject).toBe("You earned the $1,000 spiff for December 2026");
    expect(mail.lines.join(" ")).toContain("An admin reviews each spiff");
  });

  it("registers the three partner automations with compliant default copy", () => {
    expect(AUTOMATIONS["iso.nudge"].commercial).toBe(true);
    expect(AUTOMATIONS["iso.weekly_summary"].commercial).toBe(true);
    expect(AUTOMATIONS["iso.spiff_earned"].commercial).toBe(false);
    for (const id of ["iso_nudge", "iso_weekly_summary", "iso_spiff_earned"] as const) {
      expect(automationCopyIsCompliant(id)).toBe(true);
    }
  });
});
