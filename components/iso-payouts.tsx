"use client";

import { useReducedMotion } from "framer-motion";
import { Meter } from "@/components/iso-floor";

/** The three money meters at the top of Payouts. */
export function IsoPayoutMeters({ earned, pending, paid }: { earned: number; pending: number; paid: number }) {
  const reduced = useReducedMotion() ?? false;
  const tiles = [
    { label: "Earned to date", value: earned, lead: true, note: "On cleared merchant payments" },
    { label: "Waiting to pay", value: pending, lead: false, note: "Goes out with the next statement" },
    { label: "Paid out", value: paid, lead: false, note: "Already in your account" },
  ];
  return (
    <section className="felt grid gap-3 rounded-3xl p-5 text-white sm:grid-cols-3 md:p-6">
      {tiles.map((tile) => (
        <div key={tile.label} className="rounded-2xl bg-white/5 px-5 py-4 ring-1 ring-white/10">
          <p className="text-[11px] tracking-[0.14em] text-white/55 uppercase">{tile.label}</p>
          <p className={`mt-1 text-3xl font-semibold tracking-tight ${tile.lead ? "coin-text" : ""}`}>
            <Meter value={tile.value} reduced={reduced} fraction={2} />
          </p>
          <p className="mt-1 text-xs text-white/60">{tile.note}</p>
        </div>
      ))}
    </section>
  );
}
