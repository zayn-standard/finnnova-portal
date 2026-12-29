import { describe, expect, it } from "vitest";
import {
  buildCostSheet,
  calculateProgramFee,
  calculateWeeklyFeeCollection,
} from "@/lib/cost-sheet/calculate";

describe("plan and cost sheet math", () => {
  it("sets the program fee at 22% of enrolled debt", () => {
    expect(calculateProgramFee(100000)).toBe(22000);
    expect(calculateProgramFee(80000)).toBe(17600);
  });

  it("collects 33% of each cleared weekly payment toward the fee", () => {
    expect(calculateWeeklyFeeCollection(1000)).toBe(330);
  });

  it("builds a sheet with fee, weekly split, and no savings fields", () => {
    const sheet = buildCostSheet([
      { currentBalance: 50000, weeklyPayment: 800 },
      { currentBalance: 30000, weeklyPayment: 200 },
    ]);
    expect(sheet.enrolledDebt).toBe(80000);
    expect(sheet.programFeeAmount).toBe(17600);
    expect(sheet.weeklyPaymentTotal).toBe(1000);
    expect(sheet.weeklyFeeCollection).toBe(330);
    expect(sheet.weeklyRemainder).toBe(670);
    expect(sheet.citadelSelected).toBe(false);
    expect(sheet).not.toHaveProperty("projectedSavings");
    expect(sheet).not.toHaveProperty("settlementPercent");
  });

  it("quotes Citadel standard and pending-lawsuit prices", () => {
    const standard = buildCostSheet(
      [{ currentBalance: 80000, weeklyPayment: 1000 }],
      { selected: true, tierCode: "standard" },
    );
    expect(standard.citadelEnrollmentFee).toBe(1200);
    expect(standard.citadelMonthlyFee).toBe(250);

    const tier3 = buildCostSheet(
      [{ currentBalance: 80000, weeklyPayment: 1000 }],
      { selected: true, tierCode: "pending_lawsuit_3" },
    );
    expect(tier3.citadelEnrollmentFee).toBe(3000);
    expect(tier3.citadelMonthlyFee).toBe(300);
  });
});
