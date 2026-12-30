"use client";

import { useReducedMotion, motion } from "framer-motion";
import { Meter } from "@/components/iso-floor";
import { stageLabel } from "@/lib/iso/stages";

/** The top of the merchant file: how far the program has come, in one glance. */
export function MerchantHero({
  stage,
  enrolledDebt,
  programFee,
  feeCollected,
  weeklyPayment,
  settlementAvailable,
  nextPayment,
  stepsDone,
  stepsTotal,
}: {
  stage: string;
  enrolledDebt: number;
  programFee: number;
  feeCollected: number;
  weeklyPayment: number;
  settlementAvailable: number;
  nextPayment: { date: string; amount: number } | null;
  stepsDone: number;
  stepsTotal: number;
}) {
  const reduced = useReducedMotion() ?? false;
  const active = stage === "active";
  const pct = active ? (programFee > 0 ? Math.min(1, feeCollected / programFee) : 0) : stepsTotal > 0 ? stepsDone / stepsTotal : 0;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  return (
    <section className="felt overflow-hidden rounded-3xl p-6 text-white md:p-8">
      <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
        <div className="flex items-center gap-5">
          <svg viewBox="0 0 128 128" className="h-32 w-32 shrink-0" role="img" aria-label={`${Math.round(pct * 100)} percent ${active ? "of the program fee collected" : "of enrollment complete"}`}>
            <circle cx="64" cy="64" r={radius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="10" />
            <motion.circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              stroke="url(#merchant-coin)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: reduced ? circumference * (1 - pct) : circumference }}
              animate={{ strokeDashoffset: circumference * (1 - pct) }}
              transition={{ duration: reduced ? 0 : 1.4, ease: [0.2, 0.8, 0.2, 1] }}
              transform="rotate(-90 64 64)"
            />
            <defs>
              <linearGradient id="merchant-coin" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#f3d484" />
                <stop offset="100%" stopColor="#b8893a" />
              </linearGradient>
            </defs>
            <text x="64" y="60" textAnchor="middle" className="fill-white text-[24px] font-semibold">
              {Math.round(pct * 100)}%
            </text>
            <text x="64" y="80" textAnchor="middle" className="fill-white/60 text-[10px]">
              {active ? "fee collected" : "enrolled"}
            </text>
          </svg>
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-coin uppercase">Status</p>
            <p className="coin-text mt-1 text-3xl font-semibold tracking-tight">{stageLabel(stage)}</p>
            <p className="mt-1 max-w-xs text-sm text-white/70">
              {active
                ? "Each cleared weekly payment moves the ring. The program fee comes out first, then every dollar builds your settlement fund."
                : `${stepsDone} of ${stepsTotal} enrollment steps done. Finish them below and the program starts.`}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "Enrolled debt", value: enrolledDebt, lead: false },
            { label: "Weekly payment", value: weeklyPayment, lead: false },
            { label: "Fee remaining", value: Math.max(0, programFee - feeCollected), lead: false },
            { label: "Settlement fund", value: settlementAvailable, lead: true },
          ].map((tile) => (
            <div key={tile.label} className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
              <p className="text-[11px] tracking-[0.14em] text-white/55 uppercase">{tile.label}</p>
              <p className={`mt-1 text-xl font-semibold tracking-tight ${tile.lead ? "coin-text" : ""}`}>
                <Meter value={tile.value} reduced={reduced} />
              </p>
            </div>
          ))}
          {nextPayment ? (
            <p className="col-span-2 text-sm text-white/75 lg:col-span-4">
              Next payment <span className="font-semibold text-white">{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(nextPayment.amount)}</span> on{" "}
              <span className="font-semibold text-white">{nextPayment.date}</span>.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
