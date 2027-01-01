"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui";
import {
  calculateDealQuote,
  ISO_CALCULATOR_RATES,
  PENDING_FEE_COLLECTION_RATE,
  type DealCalculatorSettings,
  type DealDebtLine,
} from "@/lib/deal-calculator/calculate";
import type { CitadelTier } from "@/lib/cost-sheet/calculate";
import { formatPercent, formatUsd } from "@/lib/format";

type StateRuleOption = {
  stateCode: string;
  status: string;
  feeCollectionEnabled: boolean;
};

type MerchantOption = {
  id: string;
  legalName: string;
};

const STARTING_DEBTS: DealDebtLine[] = [
  { funder: "", balance: 60000 },
  { funder: "", balance: 40000 },
];

export function DealCalculator({
  audience,
  settings,
  stateRules,
  addOnTiers,
  merchants = [],
  initialDebts,
  initialState = "FL",
  initialWeeklyPayment,
  merchantId,
}: {
  audience: "staff" | "merchant";
  settings: DealCalculatorSettings;
  stateRules: StateRuleOption[];
  addOnTiers: CitadelTier[];
  merchants?: MerchantOption[];
  initialDebts?: DealDebtLine[];
  initialState?: string;
  initialWeeklyPayment?: number;
  merchantId?: string;
}) {
  const startingDebts = initialDebts?.length ? initialDebts : STARTING_DEBTS;
  const [debts, setDebts] = useState<DealDebtLine[]>(startingDebts);
  const [state, setState] = useState(initialState);
  const [weeklyPayment, setWeeklyPayment] = useState(() => {
    if (initialWeeklyPayment && initialWeeklyPayment > 0) {
      return String(initialWeeklyPayment);
    }
    return String(
      calculateDealQuote(
        {
          debts: startingDebts,
          state: initialState,
          weeklyPayment: 1,
          isoCommissionRate: 0.2,
        },
        settings,
        addOnTiers,
      ).minimumWeeklyPayment,
    );
  });
  const [termWeeks, setTermWeeks] = useState("");
  const [isoRate, setIsoRate] = useState(0.2);
  const [addOnTierCode, setAddOnTierCode] = useState("");
  const [selectedMerchantId, setSelectedMerchantId] = useState(merchantId ?? "");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const stateRule = stateRules.find((rule) => rule.stateCode === state.trim().toUpperCase());
  const quote = useMemo(
    () =>
      calculateDealQuote(
        {
          debts,
          state,
          weeklyPayment: Number(weeklyPayment) || null,
          termWeeks: Number(termWeeks) || null,
          isoCommissionRate: isoRate,
          addOnTierCode: addOnTierCode || null,
          stateStatus:
            stateRule?.status === "approved" ||
            stateRule?.status === "blocked" ||
            stateRule?.status === "needs_review"
              ? stateRule.status
              : null,
        },
        settings,
        addOnTiers,
      ),
    [addOnTierCode, addOnTiers, debts, isoRate, settings, state, stateRule?.status, termWeeks, weeklyPayment],
  );

  function updateDebt(index: number, patch: Partial<DealDebtLine>) {
    setDebts((current) => current.map((debt, debtIndex) => (debtIndex === index ? { ...debt, ...patch } : debt)));
  }

  async function saveQuote() {
    if (!selectedMerchantId) {
      setSaveMessage("Choose a merchant file before saving.");
      return;
    }
    setBusy(true);
    setSaveMessage(null);
    const response = await fetch("/api/deal-quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        merchantId: selectedMerchantId,
        debts,
        state,
        weeklyPayment: Number(weeklyPayment) || null,
        termWeeks: Number(termWeeks) || null,
        isoCommissionRate: isoRate,
        addOnTierCode: addOnTierCode || null,
      }),
    });
    const payload = (await response.json()) as { ok?: boolean; error?: string };
    setBusy(false);
    setSaveMessage(payload.ok ? "Quote saved to the merchant file." : payload.error ?? "The quote could not be saved.");
  }

  async function downloadPdf() {
    setBusy(true);
    const response = await fetch("/api/deal-quote/pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        debts,
        state,
        weeklyPayment: Number(weeklyPayment) || null,
        termWeeks: Number(termWeeks) || null,
        isoCommissionRate: isoRate,
        addOnTierCode: addOnTierCode || null,
        audience,
      }),
    });
    setBusy(false);
    if (!response.ok) {
      setSaveMessage("The cost sheet PDF could not be created.");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "finnova-cost-sheet.pdf";
    link.click();
    URL.revokeObjectURL(url);
  }

  const flags = [
    quote.flags.belowMinimumDebt ? `Below the ${formatUsd(settings.minimumEnrolledDebt)} minimum.` : null,
    quote.flags.blockedState ? `${state.trim().toUpperCase()} is a blocked state.` : null,
    quote.flags.stateNeedsReview ? `${state.trim().toUpperCase()} still needs review before enrollment can continue.` : null,
    quote.flags.feeBeyond26Weeks ? "Fee collection takes more than 26 weeks at this payment." : null,
    quote.flags.belowWeeklyMinimum ? `Weekly payment is below the ${formatUsd(quote.minimumWeeklyPayment)} minimum.` : null,
    stateRule && !stateRule.feeCollectionEnabled ? "Fee collection is off for this state until attorney approval is recorded." : null,
  ].filter(Boolean);

  return (
    <div className="deal-calculator space-y-6">
      <section className="no-print border border-line bg-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-ink">Deal inputs</h2>
            <p className="mt-1 text-sm text-muted">
              Rates come from program settings: {formatPercent(settings.programFeeRate)} fee and{" "}
              {formatPercent(settings.weeklyFeeCollectionRate)} of each cleared payment.
            </p>
          </div>
          <p className="text-xs text-muted">Amounts round half-up to the cent.</p>
        </div>

        <div className="mt-5 space-y-3">
          {debts.map((debt, index) => (
            <div key={index} className="grid gap-3 sm:grid-cols-[1fr_10rem_auto]">
              <label className="text-sm">
                Funder
                <input
                  className="mt-1 w-full border border-line bg-white px-3 py-2"
                  value={debt.funder}
                  onChange={(event) => updateDebt(index, { funder: event.target.value })}
                />
              </label>
              <label className="text-sm">
                Balance
                <input
                  className="mt-1 w-full border border-line bg-white px-3 py-2"
                  inputMode="decimal"
                  value={debt.balance}
                  onChange={(event) => updateDebt(index, { balance: Number(event.target.value) || 0 })}
                />
              </label>
              <button
                type="button"
                className="self-end px-2 py-2 text-sm text-muted"
                onClick={() => setDebts((current) => current.filter((_, debtIndex) => debtIndex !== index))}
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            className="text-sm font-semibold text-emerald"
            onClick={() => setDebts((current) => [...current, { funder: "", balance: 0 }])}
          >
            Add debt line
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm">
            State
            <input
              className="mt-1 w-full border border-line bg-white px-3 py-2 uppercase"
              value={state}
              maxLength={2}
              onChange={(event) => setState(event.target.value.toUpperCase())}
            />
          </label>
          <label className="text-sm">
            Weekly payment
            <input
              className="mt-1 w-full border border-line bg-white px-3 py-2"
              inputMode="decimal"
              value={weeklyPayment}
              onChange={(event) => setWeeklyPayment(event.target.value)}
            />
          </label>
          <label className="text-sm">
            Or term in weeks
            <input
              className="mt-1 w-full border border-line bg-white px-3 py-2"
              inputMode="numeric"
              value={termWeeks}
              onChange={(event) => setTermWeeks(event.target.value)}
            />
          </label>
          <label className="text-sm">
            Optional add-on
            <select
              className="mt-1 w-full border border-line bg-white px-3 py-2"
              value={addOnTierCode}
              onChange={(event) => setAddOnTierCode(event.target.value)}
            >
              <option value="">None</option>
              {addOnTiers.map((tier) => (
                <option key={tier.code} value={tier.code}>
                  {tier.label.replace(/\bCitadel\b/gi, "Optional add-on")}
                </option>
              ))}
            </select>
          </label>
        </div>

        {audience === "staff" ? (
          <label className="mt-4 block text-sm">
            <span className="block">ISO tier</span>
            <select
              className="mt-1 w-full border border-line bg-white px-3 py-2 sm:max-w-xs"
              value={isoRate}
              onChange={(event) => setIsoRate(Number(event.target.value))}
            >
              {ISO_CALCULATOR_RATES.map((rate) => (
                <option key={rate} value={rate}>
                  {formatPercent(rate)} of fee collected
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <fieldset className="mt-5 border border-line px-4 py-3">
          <legend className="px-1 text-sm font-semibold text-ink">Fee collection rate</legend>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="radio" checked readOnly />
            {formatPercent(settings.weeklyFeeCollectionRate)} of each cleared payment
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm text-muted">
            <input type="radio" disabled />
            {formatPercent(PENDING_FEE_COLLECTION_RATE)} of each cleared payment is not available
          </label>
        </fieldset>
      </section>

      <section className="border border-line bg-card p-5" id="cost-sheet">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-emerald uppercase">Cost sheet</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
              {formatUsd(quote.enrolledDebt)} enrolled
            </h2>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => window.print()}>
              Print
            </Button>
            {audience === "staff" ? (
              <Button type="button" variant="secondary" disabled={busy} onClick={() => void downloadPdf()}>
                Download PDF
              </Button>
            ) : null}
          </div>
        </div>

        {flags.length > 0 ? (
          <ul className="mt-4 space-y-1 text-sm text-danger">
            {flags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-ok">This quote has no calculator flags.</p>
        )}

        <dl className="mt-5 divide-y divide-line border-y border-line text-sm">
          <Row label="Program fee" value={`${formatUsd(quote.programFeeAmount)} (${formatPercent(quote.programFeeRate)})`} />
          <Row
            label="Weekly payment"
            value={`${formatUsd(quote.weeklyPayment)}${quote.weeklyPaymentSource === "term" ? ` from ${quote.termWeeks} weeks` : ""}`}
          />
          <Row
            label="Fee collected each cleared payment"
            value={`${formatUsd(quote.weeklyFeeShare)} (${formatPercent(quote.weeklyFeeCollectionRate)})`}
          />
          <Row label="Amount to settlement savings each week after the fee" value={formatUsd(quote.weeklyRemainderAfterFee)} />
          <Row
            label="Weeks to collect the fee"
            value={
              quote.weeksToCollectFee == null
                ? "not available"
                : `${quote.weeksToCollectFee}${quote.within26Weeks ? " · within 26 weeks" : " · more than 26 weeks"}`
            }
          />
          <Row
            label="Minimum weekly payment for 26 weeks"
            value={`${formatUsd(quote.minimumWeeklyPayment)} · rounded up so the fee clears in 26 weeks`}
          />
          {audience === "staff" ? (
            <>
              <Row
                label="ISO commission per payment"
                value={`${formatUsd(quote.isoCommissionPerPayment)} at ${formatPercent(quote.isoCommissionRate)}`}
              />
              <Row label="ISO commission per month" value={`${formatUsd(quote.isoCommissionPerMonth)} across 4 cleared payments`} />
              <Row label="FinNova Relief net per payment" value={formatUsd(quote.finnovaNetPerPayment)} />
              <Row label="FinNova Relief net on the full fee" value={formatUsd(quote.finnovaNetTotal)} />
            </>
          ) : null}
          <Row
            label="Add-on cost pass-through"
            value={
              quote.addOnSelected
                ? `${formatUsd(quote.addOnEnrollmentFee)} enrollment + ${formatUsd(quote.addOnMonthlyFee)} monthly · FinNova Relief earns ${formatUsd(0)}`
                : "None selected"
            }
          />
        </dl>

        <div className="mt-5">
          <h3 className="text-sm font-semibold text-ink">Rounding</h3>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            {quote.rounding.map((item) => (
              <li key={item.label}>
                {item.label}: {item.exact.toFixed(4)} rounds to {item.rounded.toFixed(2)}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-ink">Week-by-week schedule</h3>
          <ol className="mt-3 divide-y divide-line border-y border-line text-sm md:hidden">
            {quote.schedule.map((row) => (
              <li key={row.week} className="py-3">
                <p className="font-medium text-ink">
                  Week {row.week}
                  {row.partialFeePayment ? " · partial fee payment" : ""}
                </p>
                <p className="mt-1 text-muted">
                  Payment {formatUsd(row.payment)} · fee {formatUsd(row.feeCollected)} · after fee{" "}
                  {formatUsd(row.remainderAfterFee)} · fee left {formatUsd(row.feeRemaining)}
                </p>
                {audience === "staff" ? (
                  <p className="mt-1 text-muted">
                    ISO {formatUsd(row.isoCommission)} · FinNova Relief {formatUsd(row.finnovaNet)}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
          <table className="mt-3 hidden w-full text-left text-sm md:table">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-2 font-medium">Week</th>
                <th className="font-medium">Payment</th>
                <th className="font-medium">Fee</th>
                <th className="font-medium">After fee</th>
                <th className="font-medium">Fee left</th>
                {audience === "staff" ? <th className="font-medium">ISO</th> : null}
                {audience === "staff" ? <th className="font-medium">FinNova Relief</th> : null}
              </tr>
            </thead>
            <tbody>
              {quote.schedule.map((row) => (
                <tr key={row.week} className="border-b border-line">
                  <td className="py-2">
                    {row.week}
                    {row.partialFeePayment ? " · partial" : ""}
                  </td>
                  <td>{formatUsd(row.payment)}</td>
                  <td>{formatUsd(row.feeCollected)}</td>
                  <td>{formatUsd(row.remainderAfterFee)}</td>
                  <td>{formatUsd(row.feeRemaining)}</td>
                  {audience === "staff" ? <td>{formatUsd(row.isoCommission)}</td> : null}
                  {audience === "staff" ? <td>{formatUsd(row.finnovaNet)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {audience === "staff" ? (
        <section className="no-print border border-line bg-card p-5">
          <h2 className="text-xl font-semibold text-ink">Save to a merchant file</h2>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <select
              className="w-full border border-line bg-white px-3 py-2 text-sm sm:max-w-md"
              value={selectedMerchantId}
              onChange={(event) => setSelectedMerchantId(event.target.value)}
            >
              <option value="">Choose a merchant</option>
              {merchants.map((merchant) => (
                <option key={merchant.id} value={merchant.id}>
                  {merchant.legalName}
                </option>
              ))}
            </select>
            <Button type="button" disabled={busy} onClick={() => void saveQuote()}>
              Save quote
            </Button>
          </div>
          {saveMessage ? <p className="mt-3 text-sm text-muted">{saveMessage}</p> : null}
        </section>
      ) : null}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </div>
  );
}
