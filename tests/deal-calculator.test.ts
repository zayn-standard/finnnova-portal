import { describe, expect, it } from "vitest";
import { calculateDealQuote, dollarsToCents } from "@/lib/deal-calculator/calculate";
import { weeksToCollectFee } from "@/lib/cost-sheet/program-payment";

const sample = {
  debts: [
    { funder: "Funder A", balance: 60000 },
    { funder: "Funder B", balance: 40000 },
  ],
  state: "FL",
  weeklyPayment: 2564,
  isoCommissionRate: 0.2,
};

describe("deal calculator", () => {
  it("prices a $100,000 file from the configured 22% fee and 33% weekly share", () => {
    const quote = calculateDealQuote(sample);
    expect(quote.enrolledDebt).toBe(100000);
    expect(quote.programFeeAmount).toBe(22000);
    expect(quote.weeklyFeeShare).toBe(846.12);
    expect(quote.weeklyRemainderAfterFee).toBe(1717.88);
    expect(quote.minimumWeeklyPayment).toBe(2564.11);
    expect(quote.isoCommissionPerPayment).toBe(169.22);
    expect(quote.finnovaNetPerPayment).toBe(676.9);
  });

  it("uses a final partial fee payment and never collects past 22%", () => {
    const quote = calculateDealQuote(sample);
    const collected = quote.schedule.reduce((total, row) => total + dollarsToCents(row.feeCollected), 0);
    expect(collected).toBe(dollarsToCents(quote.programFeeAmount));
    expect(quote.schedule.at(-1)?.partialFeePayment).toBe(true);
    expect(quote.schedule.at(-1)?.feeCollected).toBe(0.88);
    expect(quote.schedule.at(-1)?.feeRemaining).toBe(0);
    expect(quote.weeksToCollectFee).toBe(27);
    expect(weeksToCollectFee(100000, 2564)).toBe(27);
    expect(quote.flags.feeBeyond26Weeks).toBe(true);
    expect(quote.flags.belowWeeklyMinimum).toBe(true);
    expect(quote.within26Weeks).toBe(false);

    const cleared = calculateDealQuote({ ...sample, weeklyPayment: 2564.11 });
    expect(cleared.minimumWeeklyPayment).toBe(2564.11);
    expect(cleared.weeklyFeeShare).toBe(846.16);
    expect(cleared.weeksToCollectFee).toBe(26);
    expect(cleared.within26Weeks).toBe(true);
    expect(cleared.flags.feeBeyond26Weeks).toBe(false);
    expect(cleared.flags.belowWeeklyMinimum).toBe(false);
    const clearedCollected = cleared.schedule.reduce((total, row) => total + dollarsToCents(row.feeCollected), 0);
    expect(clearedCollected).toBe(dollarsToCents(22000));
    expect(cleared.schedule).toHaveLength(26);
  });

  it("rounds half-up to the cent and records the unrounded amount", () => {
    const quote = calculateDealQuote({
      ...sample,
      debts: [{ funder: "Funder A", balance: 50001 }],
      weeklyPayment: 1000,
    });
    const fee = quote.rounding.find((item) => item.label === "Program fee");
    expect(fee?.exact).toBe(11000.22);
    expect(fee?.rounded).toBe(11000.22);
    expect(quote.weeklyFeeShare).toBe(330);

    const odd = calculateDealQuote({
      ...sample,
      debts: [{ funder: "Funder A", balance: 100000.01 }],
      weeklyPayment: 10.01,
    });
    expect(odd.programFeeAmount).toBe(22000);
    expect(odd.rounding.find((item) => item.label === "Program fee")?.exact).toBeCloseTo(22000.0022, 4);
    expect(odd.weeklyFeeShare).toBe(3.3);
  });

  it("derives the weekly payment from a term and flags blocked or small files", () => {
    const quote = calculateDealQuote({
      debts: [{ funder: "Funder A", balance: 40000 }],
      state: "WA",
      termWeeks: 40,
      isoCommissionRate: 0.15,
      stateStatus: "blocked",
    });
    expect(quote.weeklyPaymentSource).toBe("term");
    expect(quote.weeklyPayment).toBe(1000);
    expect(quote.flags.belowMinimumDebt).toBe(true);
    expect(quote.flags.blockedState).toBe(true);
  });

  it("keeps add-on cost as a passthrough with zero FinNova earnings", () => {
    const quote = calculateDealQuote({
      ...sample,
      addOnTierCode: "standard",
    });
    expect(quote.addOnSelected).toBe(true);
    expect(quote.addOnEnrollmentFee).toBe(1200);
    expect(quote.addOnMonthlyFee).toBe(250);
    expect(quote.addOnFinNovaEarnings).toBe(0);
    expect(quote.programFeeAmount).toBe(22000);
  });

  it("pays ISO commission only on the fee collected, including the partial week", () => {
    const quote = calculateDealQuote(sample);
    const last = quote.schedule.at(-1);
    expect(last?.isoCommission).toBe(0.18);
    expect(last?.finnovaNet).toBe(0.7);
    const commission = quote.schedule.reduce((total, row) => total + dollarsToCents(row.isoCommission), 0);
    const net = quote.schedule.reduce((total, row) => total + dollarsToCents(row.finnovaNet), 0);
    expect(commission + net).toBe(dollarsToCents(22000));
  });
});
