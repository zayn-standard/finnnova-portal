"use client";

import { useId, useMemo, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { formatUsd } from "@/lib/format";
import {
  WEEKLY_DEBITS_MAX,
  WEEKLY_DEBITS_MIN,
  WEEKLY_DEBITS_STEP,
  WEEKLY_SPLIT_MAX_DEBT,
  WEEKLY_SPLIT_MIN_DEBT,
  WEEKLY_SPLIT_STEP,
  paymentComparison,
} from "@/lib/marketing/chart-math";

function whole(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

function compact(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M`;
  if (value >= 1_000) return `$${Math.round(value / 1_000)}K`;
  return `$${Math.round(value)}`;
}

/**
 * Two bars: what the visitor's debits pull in a week, and one program weekly
 * payment for the debt they pick. The debit figure is theirs; the program
 * figure is the cost-sheet minimum. No savings or settlement claim is made.
 */
export function PaymentReliefChart({
  programFeeRate,
  weeklyFeeCollectionRate,
  defaultDebt = 100_000,
  defaultWeeklyDebits = 6_000,
}: {
  programFeeRate?: number;
  weeklyFeeCollectionRate?: number;
  defaultDebt?: number;
  defaultWeeklyDebits?: number;
}) {
  const [enrolledDebt, setEnrolledDebt] = useState(defaultDebt);
  const [weeklyDebits, setWeeklyDebits] = useState(defaultWeeklyDebits);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const reduced = useReducedMotion();
  const id = useId();

  const result = useMemo(
    () => paymentComparison(enrolledDebt, weeklyDebits, { programFeeRate, weeklyFeeCollectionRate }),
    [enrolledDebt, weeklyDebits, programFeeRate, weeklyFeeCollectionRate],
  );
  const max = Math.max(result.weeklyDebits, result.weeklyPayment, 1);
  const bars = [
    { key: "now", label: "What the debits pull now", value: result.weeklyDebits, tone: "bg-[#9aa5b1]", note: "Your number. Add up a week of daily and weekly pulls." },
    { key: "program", label: "One program payment", value: result.weeklyPayment, tone: "bg-emerald", note: "The weekly minimum for the debt you pick, from the cost sheet." },
  ];
  const lower = result.difference > 0;

  return (
    <div ref={ref} className="rounded-3xl border border-line bg-white p-5 shadow-[0_30px_60px_-40px_rgba(16,32,51,0.45)] md:p-6">
      <p className="text-xs font-semibold tracking-[0.14em] text-emerald uppercase">Your week, before and after</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
        <div className="rounded-2xl bg-cream px-4 py-3">
          <p className="text-xs text-muted">Was</p>
          <p className="text-2xl font-semibold tracking-tight text-muted line-through decoration-2 tabular-nums md:text-3xl">{whole(weeklyDebits)}</p>
          <p className="text-xs text-muted">a week in daily and weekly pulls</p>
        </div>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="hidden h-6 w-6 text-emerald sm:block" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14m-6-6 6 6-6 6" />
        </svg>
        <div className="rounded-2xl bg-emerald px-4 py-3 text-white">
          <p className="text-xs text-white">Now</p>
          <motion.p
            key={result.weeklyPayment}
            initial={reduced ? false : { scale: 0.92, opacity: 0.6 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className="text-2xl font-semibold tracking-tight tabular-nums md:text-3xl"
          >
            {whole(result.weeklyPayment)}
          </motion.p>
          <p className="text-xs text-white">one weekly payment, {compact(enrolledDebt)} enrolled</p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="flex justify-between text-muted">
            <span>Debits pulled each week now</span>
            <span className="font-semibold text-ink tabular-nums">{formatUsd(weeklyDebits)}</span>
          </span>
          <input
            id={`${id}-debits`}
            type="range"
            min={WEEKLY_DEBITS_MIN}
            max={WEEKLY_DEBITS_MAX}
            step={WEEKLY_DEBITS_STEP}
            value={weeklyDebits}
            onChange={(event) => setWeeklyDebits(Number(event.target.value))}
            className="mt-2 w-full accent-emerald"
            aria-label="Debits pulled each week now"
          />
        </label>
        <label className="block text-sm">
          <span className="flex justify-between text-muted">
            <span>Business debt to enroll</span>
            <span className="font-semibold text-ink tabular-nums">{compact(enrolledDebt)}</span>
          </span>
          <input
            id={`${id}-debt`}
            type="range"
            min={WEEKLY_SPLIT_MIN_DEBT}
            max={WEEKLY_SPLIT_MAX_DEBT}
            step={WEEKLY_SPLIT_STEP}
            value={enrolledDebt}
            onChange={(event) => setEnrolledDebt(Number(event.target.value))}
            className="mt-2 w-full accent-emerald"
            aria-label="Business debt to enroll"
          />
        </label>
      </div>

      <ul className="mt-6 space-y-4" aria-label="Weekly comparison">
        {bars.map((bar, index) => (
          <li key={bar.key}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold text-ink">{bar.label}</span>
              <span className="text-lg font-semibold text-ink tabular-nums">{formatUsd(bar.value)}</span>
            </div>
            <div className="mt-1.5 h-4 overflow-hidden rounded-full bg-cream">
              <motion.div
                className={`h-full rounded-full ${bar.tone}`}
                initial={{ width: reduced ? `${(bar.value / max) * 100}%` : "0%" }}
                animate={{ width: inView ? `${(bar.value / max) * 100}%` : "0%" }}
                transition={{ duration: reduced ? 0 : 0.9, delay: reduced ? 0 : 0.15 * index, ease: [0.2, 0.8, 0.2, 1] }}
              />
            </div>
            <p className="mt-1 text-xs text-muted">{bar.note}</p>
          </li>
        ))}
      </ul>

      <div className={`mt-5 rounded-2xl px-4 py-3 text-sm ${lower ? "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200" : "bg-cream text-ink"}`}>
        {lower ? (
          <>
            <span className="font-semibold">{whole(result.difference)} a week</span> stays in the operating account at these numbers. That is payroll, rent, and room to breathe.
          </>
        ) : (
          <>At these numbers the program payment is not lower than the debits. Move the sliders, or book a call and we will look at the real file.</>
        )}
      </div>

      <details className="mt-3 text-xs text-muted">
        <summary className="cursor-pointer font-semibold text-ink">Table view</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr>
              <th className="p-2">Line</th>
              <th className="p-2 text-right">Per week</th>
            </tr>
          </thead>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.key} className="border-t border-line">
                <td className="p-2">{bar.label}</td>
                <td className="p-2 text-right tabular-nums">{formatUsd(bar.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>

      <p className="mt-3 text-xs leading-5 text-muted">
        Example. The “was” figure is whatever you enter. The “now” figure is the program weekly minimum for that debt, paid into a Reliant account you own. Whether you keep paying creditors is your decision. Fees and terms are on your cost sheet before you sign. Results vary.
      </p>
    </div>
  );
}
