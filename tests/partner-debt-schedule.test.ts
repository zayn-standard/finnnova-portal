import { describe, expect, it } from "vitest";
import {
  isPaymentFrequency,
  paymentLine,
  promotedDebtType,
  scheduleTotals,
  weeklyPaymentFrom,
} from "@/lib/partners/debt-schedule";
import { dealChecklist } from "@/lib/iso/deal-checklist";

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

describe("the partner debt schedule", () => {
  it("turns any payment schedule into a weekly figure", () => {
    expect(weeklyPaymentFrom(100, "daily")).toBe(500);
    expect(weeklyPaymentFrom(700, "weekly")).toBe(700);
    expect(weeklyPaymentFrom(1000, "biweekly")).toBe(500);
    expect(weeklyPaymentFrom(1300, "monthly")).toBe(300);
    expect(weeklyPaymentFrom(0, "daily")).toBe(0);
    expect(weeklyPaymentFrom(-50, "weekly")).toBe(0);
  });

  it("totals payoff and weekly payment across funders", () => {
    const totals = scheduleTotals([
      { payoffAmount: 42000, paymentAmount: 450, paymentFrequency: "daily" },
      { payoffAmount: 18000.5, paymentAmount: 1300, paymentFrequency: "monthly" },
    ]);
    expect(totals.payoff).toBe(60000.5);
    expect(totals.weekly).toBe(2550);
  });

  it("promotes secured rows as secured and the rest as working capital", () => {
    expect(promotedDebtType({ secured: true })).toBe("secured");
    expect(promotedDebtType({ secured: false })).toBe("working_capital");
  });

  it("writes the payment in plain words", () => {
    expect(paymentLine({ paymentAmount: 450, paymentFrequency: "daily" }, usd)).toBe("$450 daily");
    expect(paymentLine({ paymentAmount: 1000, paymentFrequency: "biweekly" }, usd)).toBe("$1,000 every two weeks");
    expect(paymentLine({ paymentAmount: 0, paymentFrequency: "weekly" }, usd)).toBe("No payment");
  });

  it("accepts only the four frequencies", () => {
    expect(isPaymentFrequency("daily")).toBe(true);
    expect(isPaymentFrequency("quarterly")).toBe(false);
    expect(isPaymentFrequency(3)).toBe(false);
  });

  it("counts the checklist item in when a funder is listed, even without a file", () => {
    const listed = dealChecklist({ merchantStatus: "qualified", documentTypes: [], debtEntryCount: 1 });
    expect(listed.find((item) => item.key === "debt_schedule")?.received).toBe(true);
    const none = dealChecklist({ merchantStatus: "qualified", documentTypes: [], debtEntryCount: 0 });
    expect(none.find((item) => item.key === "debt_schedule")?.received).toBe(false);
    const file = dealChecklist({ merchantStatus: "qualified", documentTypes: ["debt_schedule"] });
    expect(file.find((item) => item.key === "debt_schedule")?.received).toBe(true);
  });
});
