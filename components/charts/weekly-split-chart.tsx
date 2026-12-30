"use client";

import { useId, useMemo, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { formatUsd } from "@/lib/format";
import {
  WEEKLY_SPLIT_MAX_DEBT,
  WEEKLY_SPLIT_MIN_DEBT,
  WEEKLY_SPLIT_STEP,
  weeklySplitSeries,
} from "@/lib/marketing/chart-math";

const W = 760;
const H = 340;
const PAD = { top: 28, right: 28, bottom: 40, left: 64 };

function compact(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M`;
  if (value >= 1_000) return `$${Math.round(value / 1_000)}K`;
  return `$${Math.round(value)}`;
}

function niceMax(value: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const unit = magnitude / 2;
  return Math.ceil(value / unit) * unit;
}

export function WeeklySplitChart({
  programFeeRate,
  weeklyFeeCollectionRate,
  defaultDebt = 100_000,
}: {
  programFeeRate?: number;
  weeklyFeeCollectionRate?: number;
  defaultDebt?: number;
}) {
  const [enrolledDebt, setEnrolledDebt] = useState(defaultDebt);
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const reduced = useReducedMotion();
  const id = useId();

  const series = useMemo(
    () => weeklySplitSeries(enrolledDebt, { programFeeRate, weeklyFeeCollectionRate }),
    [enrolledDebt, programFeeRate, weeklyFeeCollectionRate],
  );
  const last = series.points[series.points.length - 1];
  const yMax = niceMax(last.cumulativeSavings);
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (week: number) => PAD.left + ((week - 1) / (series.points.length - 1)) * plotW;
  const y = (value: number) => PAD.top + plotH - (value / yMax) * plotH;

  const linePath = series.points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.week).toFixed(1)},${y(p.cumulativeSavings).toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L${x(last.week).toFixed(1)},${y(0).toFixed(1)} L${x(1).toFixed(1)},${y(0).toFixed(1)} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * yMax);
  const feeWeek = series.weeksToCollectFee;
  const hovered = hover !== null ? series.points[hover] : null;
  const show = inView || reduced;

  function onMove(event: React.PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * W;
    const ratio = Math.min(1, Math.max(0, (px - PAD.left) / plotW));
    setHover(Math.round(ratio * (series.points.length - 1)));
  }

  return (
    <div ref={ref} className="relative">
      <div className="rounded-3xl border border-line bg-white p-4 shadow-[0_24px_60px_-32px_rgba(12,107,86,0.35)] md:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-emerald uppercase">Live program math</p>
            <h3 className="mt-1 text-lg font-semibold text-ink">Money set aside, week by week</h3>
            <p className="mt-1 max-w-md text-sm leading-6 text-muted">
              At the weekly minimum for the debt you pick. The program fee comes out of each payment first, then every dollar is set aside for settlements.
            </p>
          </div>
          <label className="block w-full max-w-xs text-sm">
            <span className="flex items-baseline justify-between text-muted">
              <span>Enrolled business debt</span>
              <span className="font-semibold text-ink">{formatUsd(enrolledDebt)}</span>
            </span>
            <input
              type="range"
              className="mt-2 w-full accent-emerald"
              min={WEEKLY_SPLIT_MIN_DEBT}
              max={WEEKLY_SPLIT_MAX_DEBT}
              step={WEEKLY_SPLIT_STEP}
              value={enrolledDebt}
              aria-label="Enrolled business debt"
              onChange={(event) => setEnrolledDebt(Number(event.target.value))}
            />
          </label>
        </div>

        <div className="relative mt-5">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-labelledby={`${id}-title`}
            className="h-auto w-full touch-pan-y select-none"
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          >
            <title id={`${id}-title`}>{`Cumulative amount set aside over 52 weeks for ${formatUsd(enrolledDebt)} enrolled, reaching ${formatUsd(last.cumulativeSavings)}.`}</title>
            <defs>
              <linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#0c6b56" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#0c6b56" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} stroke="#e8ebe8" strokeWidth="1" />
                <text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end" fontSize="12" fill="#4d5b68" style={{ fontVariantNumeric: "tabular-nums" }}>
                  {compact(tick)}
                </text>
              </g>
            ))}
            {[1, 13, 26, 39, 52].map((week) => (
              <text key={week} x={x(week)} y={H - 14} textAnchor="middle" fontSize="12" fill="#4d5b68">
                Week {week}
              </text>
            ))}
            {feeWeek && feeWeek <= series.points.length ? (
              <g>
                <line x1={x(feeWeek)} x2={x(feeWeek)} y1={PAD.top} y2={y(0)} stroke="#4d5b68" strokeWidth="1.5" strokeDasharray="6 4" />
                <text x={x(feeWeek) + 8} y={PAD.top + 12} fontSize="12" fill="#4d5b68">
                  Fee collected · week {feeWeek}
                </text>
              </g>
            ) : null}
            <motion.path
              d={areaPath}
              fill={`url(#${id}-fill)`}
              initial={{ opacity: 0 }}
              animate={{ opacity: show ? 1 : 0 }}
              transition={{ duration: reduced ? 0 : 0.9, delay: reduced ? 0 : 0.6 }}
            />
            <motion.path
              d={linePath}
              fill="none"
              stroke="#0c6b56"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: show ? 1 : 0 }}
              transition={{ duration: reduced ? 0 : 1.4, ease: "easeInOut" }}
            />
            <motion.g initial={{ opacity: 0 }} animate={{ opacity: show ? 1 : 0 }} transition={{ delay: reduced ? 0 : 1.3, duration: 0.3 }}>
              <circle cx={x(last.week)} cy={y(last.cumulativeSavings)} r="6" fill="#0c6b56" stroke="#ffffff" strokeWidth="2" />
              <text x={x(last.week) - 10} y={y(last.cumulativeSavings) - 12} textAnchor="end" fontSize="13" fontWeight="600" fill="#101820">
                {formatUsd(last.cumulativeSavings)} set aside by week {last.week}
              </text>
            </motion.g>
            {hovered ? (
              <g>
                <line x1={x(hovered.week)} x2={x(hovered.week)} y1={PAD.top} y2={y(0)} stroke="#101820" strokeWidth="1" opacity="0.35" />
                <circle cx={x(hovered.week)} cy={y(hovered.cumulativeSavings)} r="6" fill="#0c6b56" stroke="#ffffff" strokeWidth="2" />
              </g>
            ) : null}
          </svg>

          {hovered ? (
            <div
              className="pointer-events-none absolute top-2 rounded-xl border border-line bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur"
              style={{ left: `calc(${(x(hovered.week) / W) * 100}% + 12px)`, transform: x(hovered.week) > W * 0.7 ? "translateX(calc(-100% - 24px))" : undefined }}
            >
              <p className="font-semibold text-ink">Week {hovered.week}</p>
              <p className="mt-1 text-muted">Payment <span className="font-semibold text-ink">{formatUsd(hovered.payment)}</span></p>
              <p className="text-muted">To the fee <span className="font-semibold text-ink">{formatUsd(hovered.toFee)}</span></p>
              <p className="text-muted">Set aside <span className="font-semibold text-ink">{formatUsd(hovered.toSavings)}</span></p>
              <p className="mt-1 border-t border-line pt-1 text-muted">Total set aside <span className="font-semibold text-ink">{formatUsd(hovered.cumulativeSavings)}</span></p>
            </div>
          ) : null}
        </div>

        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-cream px-4 py-3">
            <dt className="text-xs text-muted">Program fee</dt>
            <dd className="mt-0.5 text-xl font-semibold text-ink">{formatUsd(series.programFee)}</dd>
            <dd className="text-xs text-muted">{Math.round((programFeeRate ?? 0.22) * 100)}% of enrolled debt</dd>
          </div>
          <div className="rounded-2xl bg-cream px-4 py-3">
            <dt className="text-xs text-muted">Weekly payment</dt>
            <dd className="mt-0.5 text-xl font-semibold text-ink">{formatUsd(series.weeklyPayment)}</dd>
            <dd className="text-xs text-muted">the minimum at this debt level</dd>
          </div>
          <div className="rounded-2xl bg-cream px-4 py-3">
            <dt className="text-xs text-muted">To the fee each week</dt>
            <dd className="mt-0.5 text-xl font-semibold text-ink">{formatUsd(series.feeShareWeekly)}</dd>
            <dd className="text-xs text-muted">{Math.round((weeklyFeeCollectionRate ?? 0.33) * 100)}% of the payment, until week {feeWeek ?? "—"}</dd>
          </div>
        </dl>

        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-emerald underline-offset-2 hover:underline">Table view</summary>
          <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-line">
            <table className="w-full text-xs" style={{ fontVariantNumeric: "tabular-nums" }}>
              <thead className="sticky top-0 bg-cream text-left text-muted">
                <tr><th className="p-2">Week</th><th className="p-2">Payment</th><th className="p-2">To the fee</th><th className="p-2">Set aside</th><th className="p-2">Total set aside</th></tr>
              </thead>
              <tbody>
                {series.points.map((p) => (
                  <tr key={p.week} className="border-t border-line">
                    <td className="p-2">{p.week}</td><td className="p-2">{formatUsd(p.payment)}</td><td className="p-2">{formatUsd(p.toFee)}</td><td className="p-2">{formatUsd(p.toSavings)}</td><td className="p-2">{formatUsd(p.cumulativeSavings)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <p className="mt-3 text-xs leading-5 text-muted">
          “Set aside” means money in the merchant’s own Reliant account, held for settlements. It is not a savings estimate or a settlement result. Fee collection stays off until an attorney approval is recorded for the state. Results vary.
        </p>
      </div>
    </div>
  );
}
