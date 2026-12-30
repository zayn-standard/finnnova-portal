"use client";

import { useMemo, useState } from "react";
import { illustrateIsoEarnings } from "@/lib/iso/earnings";
import { formatUsd } from "@/lib/format";

export function IsoEarningsCalculator({ isoRate }: { isoRate: number }) {
  const [debt, setDebt] = useState(100000);
  const [weekly, setWeekly] = useState(2600);
  const result = useMemo(
    () => illustrateIsoEarnings({ enrolledDebt: debt, weeklyPayment: weekly, isoRate }),
    [debt, weekly, isoRate],
  );
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      <label className="text-sm">
        <span className="mb-1 block text-muted">Enrolled debt</span>
        <input
          className="w-full rounded-md border border-line px-3 py-2"
          type="number"
          value={debt}
          onChange={(event) => setDebt(Number(event.target.value))}
        />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-muted">Weekly payment</span>
        <input
          className="w-full rounded-md border border-line px-3 py-2"
          type="number"
          value={weekly}
          onChange={(event) => setWeekly(Number(event.target.value))}
        />
      </label>
      <p className="text-sm text-muted md:col-span-2">
        Illustration based on the agreement. Weekly commission while the fee collects: {formatUsd(result.weeklyCommission)}.
        Total commission if the full fee is collected: {formatUsd(result.totalCommission)}. Weeks to collect: {result.weeksToCollect}.
      </p>
    </div>
  );
}
