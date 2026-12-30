"use client";

import { useMemo, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { illustrateIsoEarnings } from "@/lib/iso/earnings";
import { formatUsd } from "@/lib/format";
import { Meter } from "@/components/iso-floor";

/** Slider-driven illustration of what one file pays at the partner's rate. */
export function IsoEarningsCalculator({ isoRate, tone = "light" }: { isoRate: number; tone?: "light" | "dark" }) {
  const reduced = useReducedMotion() ?? false;
  const [debt, setDebt] = useState(100000);
  const [weekly, setWeekly] = useState(2600);
  const result = useMemo(
    () => illustrateIsoEarnings({ enrolledDebt: debt, weeklyPayment: weekly, isoRate }),
    [debt, weekly, isoRate],
  );
  const dark = tone === "dark";
  const label = dark ? "text-white/70" : "text-muted";
  const value = dark ? "text-white" : "text-ink";
  return (
    <div className="mt-4 space-y-4">
      <label className="block text-sm">
        <span className={`flex justify-between ${label}`}>
          <span>Enrolled debt</span>
          <span className={`font-semibold ${value}`}>{formatUsd(debt)}</span>
        </span>
        <input
          className="mt-2 w-full accent-[#e4bd5e]"
          type="range"
          min={50000}
          max={1000000}
          step={5000}
          value={debt}
          onChange={(event) => setDebt(Number(event.target.value))}
          aria-label="Enrolled debt"
        />
      </label>
      <label className="block text-sm">
        <span className={`flex justify-between ${label}`}>
          <span>Weekly payment</span>
          <span className={`font-semibold ${value}`}>{formatUsd(weekly)}</span>
        </span>
        <input
          className="mt-2 w-full accent-[#e4bd5e]"
          type="range"
          min={500}
          max={15000}
          step={100}
          value={weekly}
          onChange={(event) => setWeekly(Number(event.target.value))}
          aria-label="Weekly payment"
        />
      </label>
      <div className={`grid grid-cols-3 gap-3 rounded-2xl p-4 ${dark ? "bg-white/5 ring-1 ring-white/10" : "bg-cream"}`}>
        <div>
          <p className={`text-[11px] tracking-[0.12em] uppercase ${label}`}>Per week</p>
          <p className={`mt-1 text-lg font-semibold ${value}`}>
            <Meter value={result.weeklyCommission} reduced={reduced} fraction={2} />
          </p>
        </div>
        <div>
          <p className={`text-[11px] tracking-[0.12em] uppercase ${label}`}>Full fee</p>
          <p className={`mt-1 text-lg font-semibold ${dark ? "coin-text" : "text-emerald"}`}>
            <Meter value={result.totalCommission} reduced={reduced} fraction={2} />
          </p>
        </div>
        <div>
          <p className={`text-[11px] tracking-[0.12em] uppercase ${label}`}>Weeks</p>
          <p className={`mt-1 text-lg font-semibold ${value}`}>
            <Meter value={result.weeksToCollect} reduced={reduced} plain />
          </p>
        </div>
      </div>
      <p className={`text-xs ${label}`}>
        Illustration based on the agreement. Program fee {formatUsd(result.programFee)}, collected at {formatUsd(result.weeklyFee)} a week.
      </p>
    </div>
  );
}
