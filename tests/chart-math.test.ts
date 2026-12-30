import { describe, expect, it } from "vitest";
import { PROGRAM_FACTS, STACKING_EXAMPLE, stackingSteps, weeklyDebit, weeklySplitSeries } from "@/lib/marketing/chart-math";
import { minimumWeeklyPayment } from "@/lib/cost-sheet/program-payment";

describe("weeklySplitSeries", () => {
  it("matches the cost sheet math for $100,000 enrolled", () => {
    const series = weeklySplitSeries(100000);
    expect(series.programFee).toBe(22000);
    expect(series.weeklyPayment).toBe(minimumWeeklyPayment(100000));
    expect(series.weeksToCollectFee).toBe(26);
    expect(series.points).toHaveLength(52);
    const week26 = series.points[25];
    expect(week26.cumulativeFee).toBe(22000);
    expect(series.points[26].toFee).toBe(0);
    expect(series.points[26].toSavings).toBe(series.weeklyPayment);
  });

  it("never sets aside more than was paid and never over-collects the fee", () => {
    for (const debt of [50000, 73000, 250000, 1000000]) {
      const series = weeklySplitSeries(debt);
      const paid = series.points.reduce((sum, p) => sum + p.payment, 0);
      const last = series.points.at(-1)!;
      expect(last.cumulativeFee).toBeLessThanOrEqual(series.programFee + 0.005);
      expect(Math.abs(last.cumulativeFee + last.cumulativeSavings - paid)).toBeLessThan(0.05);
      for (const p of series.points) expect(p.toFee + p.toSavings).toBeCloseTo(p.payment, 2);
    }
  });
});

describe("stacking example", () => {
  it("derives weekly debits from factor-rate arithmetic", () => {
    expect(weeklyDebit(STACKING_EXAMPLE.advances[0])).toBe(2025);
    const steps = stackingSteps();
    expect(steps).toHaveLength(3);
    expect(steps[0].total).toBe(2025);
    expect(steps[2].total).toBeGreaterThan(steps[1].total);
    expect(steps[2].leftForBusiness).toBe(STACKING_EXAMPLE.weeklyDeposits - steps[2].total);
    expect(steps[2].shareOfDeposits).toBeLessThan(1);
  });
});

describe("program facts", () => {
  it("only states numbers that are program terms", () => {
    expect(PROGRAM_FACTS.map((f) => f.value)).toEqual([22, 33, 26, 5]);
  });
});
