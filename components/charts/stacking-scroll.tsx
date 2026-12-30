"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "framer-motion";
import { formatUsd } from "@/lib/format";
import { STACKING_EXAMPLE, stackingSteps, weeklyDebit } from "@/lib/marketing/chart-math";

// Ordinal ramp on the deep-green surface, validated with the dataviz checks.
const RAMP = ["#e3f4ee", "#8fd4bf", "#3fae8f"];
const STEPS = stackingSteps();
const DEPOSITS = STACKING_EXAMPLE.weeklyDeposits;

const STAGES = [
  {
    heading: "A business bringing in $20,000 a week.",
    body: "Deposits land Monday through Friday. Payroll, rent, inventory, and vendors are paid out of the same account.",
  },
  {
    heading: "One advance.",
    body: `${formatUsd(STACKING_EXAMPLE.advances[0].advance)} at a ${STACKING_EXAMPLE.advances[0].factor.toFixed(2)} factor over ${STACKING_EXAMPLE.advances[0].termWeeks} weeks. ${formatUsd(weeklyDebit(STACKING_EXAMPLE.advances[0]))} a week comes out before anything else can be paid.`,
  },
  {
    heading: "A second advance to keep up with the first.",
    body: `${formatUsd(STACKING_EXAMPLE.advances[1].advance)} at ${STACKING_EXAMPLE.advances[1].factor.toFixed(2)} over ${STACKING_EXAMPLE.advances[1].termWeeks} weeks. The weekly drain is now ${formatUsd(STEPS[1].total)}, from the same deposits.`,
  },
  {
    heading: "A third to cover the gap.",
    body: `${formatUsd(STACKING_EXAMPLE.advances[2].advance)} at ${STACKING_EXAMPLE.advances[2].factor.toFixed(2)} over ${STACKING_EXAMPLE.advances[2].termWeeks} weeks. ${formatUsd(STEPS[2].total)} a week, ${Math.round(STEPS[2].shareOfDeposits * 100)}% of deposits, before payroll, rent, or vendors.`,
  },
];

export function StackingScroll() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [stage, setStage] = useState(0);
  const [pinned, setPinned] = useState(false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setPinned(media.matches && !reduced);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [reduced]);

  useMotionValueEvent(scrollYProgress, "change", (value) => {
    if (!pinned) return;
    setStage(Math.min(3, Math.floor(value * 3.6)));
  });

  const active = pinned ? stage : 3;
  const debits = active === 0 ? [] : STEPS[active - 1].debits;
  const total = active === 0 ? 0 : STEPS[active - 1].total;
  const left = DEPOSITS - total;

  return (
    <div ref={ref} className={pinned ? "min-h-[320vh]" : ""}>
      <div className={pinned ? "sticky top-0 flex min-h-screen items-center" : ""}>
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 md:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:py-20">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-[#8fd4bf] uppercase">How stacking works</p>
            <h2 className="mt-3 text-3xl font-semibold text-white md:text-4xl">Each new advance lands on the same deposits</h2>
            <ol className="mt-8 space-y-4">
              {STAGES.map((item, index) => {
                const on = pinned ? index === active : true;
                return (
                  <li key={item.heading} className={`transition-opacity duration-300 ${pinned && !on ? "opacity-35" : "opacity-100"}`}>
                    <div className="flex gap-4">
                      <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${index === 0 ? "bg-white/60" : ""}`} style={index > 0 ? { background: RAMP[index - 1] } : undefined} aria-hidden />
                      <div>
                        <p className="font-semibold text-white">{item.heading}</p>
                        <p className="mt-1 text-sm leading-6 text-white/75">{item.body}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            <p className="mt-8 border-t border-white/15 pt-5 text-sm leading-6 text-white/80">
              One scheduled weekly payment into an account the merchant owns replaces that stack while FinNova Relief negotiates with the funders. It is not a loan, and no result is promised.
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm md:p-7">
            <div className="flex items-baseline justify-between">
              <p className="text-sm font-medium text-white/80">Weekly cash, example business</p>
              <p className="text-xs text-white/75">Example terms. Not a client’s numbers.</p>
            </div>

            <div className="mt-6 space-y-6" aria-live="polite">
              <div>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-white/80">Weekly deposits</span>
                  <span className="font-semibold text-white" style={{ fontVariantNumeric: "tabular-nums" }}>{formatUsd(DEPOSITS)}</span>
                </div>
                <div className="mt-2 h-6 w-full rounded-md bg-white/15" />
              </div>

              <div>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-white/80">Weekly advance debits</span>
                  <motion.span key={total} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} className="font-semibold text-white" style={{ fontVariantNumeric: "tabular-nums" }}>
                    {formatUsd(total)}
                  </motion.span>
                </div>
                <div className="mt-2 flex h-6 w-full gap-[2px] overflow-hidden rounded-md">
                  {STACKING_EXAMPLE.advances.map((advance, index) => {
                    const value = debits[index] ?? 0;
                    return (
                      <motion.div
                        key={advance.label}
                        className="h-full rounded-sm"
                        style={{ background: RAMP[index] }}
                        initial={false}
                        animate={{ width: `${(value / DEPOSITS) * 100}%` }}
                        transition={{ type: "spring", stiffness: 90, damping: 18, duration: reduced ? 0 : undefined }}
                        title={`${advance.label}: ${formatUsd(weeklyDebit(advance))} a week`}
                      />
                    );
                  })}
                </div>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-white/75">
                  {STACKING_EXAMPLE.advances.map((advance, index) => (
                    <li key={advance.label} className={`flex items-center gap-2 transition-opacity ${index < debits.length ? "opacity-100" : "opacity-35"}`}>
                      <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: RAMP[index] }} aria-hidden />
                      {advance.label} · {formatUsd(weeklyDebit(advance))}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl bg-white/[0.06] px-5 py-4">
                <p className="text-sm text-white/80">Left for payroll, rent, inventory, and vendors</p>
                <motion.p key={left} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-1 text-4xl font-semibold text-white">
                  {formatUsd(left)}
                </motion.p>
                <p className="mt-1 text-sm text-white/70">
                  {active === 0 ? "Before any advance debits." : `${Math.round((total / DEPOSITS) * 100)}% of deposits now go to advance debits.`}
                </p>
              </div>
            </div>

            <details className="mt-5 text-sm text-white/80">
              <summary className="cursor-pointer text-[#8fd4bf] underline-offset-2 hover:underline">Table view</summary>
              <table className="mt-2 w-full text-xs" style={{ fontVariantNumeric: "tabular-nums" }}>
                <thead className="text-left text-white/75"><tr><th className="py-1">Advance</th><th className="py-1">Amount</th><th className="py-1">Factor</th><th className="py-1">Term</th><th className="py-1">Weekly debit</th></tr></thead>
                <tbody>
                  {STACKING_EXAMPLE.advances.map((a) => (
                    <tr key={a.label} className="border-t border-white/10"><td className="py-1">{a.label}</td><td className="py-1">{formatUsd(a.advance)}</td><td className="py-1">{a.factor.toFixed(2)}</td><td className="py-1">{a.termWeeks} weeks</td><td className="py-1">{formatUsd(weeklyDebit(a))}</td></tr>
                  ))}
                  <tr className="border-t border-white/10 font-semibold"><td className="py-1">All three</td><td /><td /><td /><td className="py-1">{formatUsd(STEPS[2].total)}</td></tr>
                </tbody>
              </table>
            </details>
          </div>
        </div>
      </div>
    </div>
  );
}
