"use client";

import { useReducedMotion } from "framer-motion";
import { Meter } from "@/components/iso-floor";

export type DeskMeter = { label: string; value: number; note?: string; money?: boolean; lead?: boolean };

/** A felt strip of counting meters. Used on the staff desk, the merchant file and admin payouts. */
export function DeskMeters({ meters, columns = 4 }: { meters: DeskMeter[]; columns?: 3 | 4 }) {
  const reduced = useReducedMotion() ?? false;
  const cols = columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4";
  return (
    <section className={`felt grid gap-3 rounded-3xl p-5 text-white md:p-6 ${cols}`}>
      {meters.map((meter) => (
        <div key={meter.label} className="rounded-2xl bg-white/5 px-5 py-4 ring-1 ring-white/10">
          <p className="text-[11px] tracking-[0.14em] text-white/55 uppercase">{meter.label}</p>
          <p className={`mt-1 text-3xl font-semibold tracking-tight ${meter.lead ? "coin-text" : ""}`}>
            <Meter value={meter.value} reduced={reduced} fraction={meter.money === false ? 0 : 0} plain={meter.money === false} />
          </p>
          {meter.note ? <p className="mt-1 text-xs text-white/60">{meter.note}</p> : null}
        </div>
      ))}
    </section>
  );
}
