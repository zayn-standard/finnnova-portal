"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { ISO_PUBLIC_TIERS } from "@/lib/marketing/iso-public";

const RATES = [15, 20, 25, 30];

export function IsoLadderChart() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduced = useReducedMotion();
  const show = inView || reduced;

  return (
    <div ref={ref} className="rounded-3xl border border-line bg-white p-6 md:p-8">
      <div className="grid gap-6 md:grid-cols-4">
        {ISO_PUBLIC_TIERS.map((tier, index) => {
          const rate = RATES[index];
          return (
            <div key={tier.name} className="flex flex-col">
              <div className="flex h-44 items-end">
                <div className="flex w-full flex-col items-start">
                  <p className="mb-2 text-2xl font-semibold text-ink">{tier.rate}</p>
                  <motion.div
                    className="w-6 rounded-t-[4px] bg-emerald"
                    initial={{ height: 0 }}
                    animate={{ height: show ? `${(rate / 30) * 120}px` : 0 }}
                    transition={{ duration: reduced ? 0 : 0.7, delay: reduced ? 0 : index * 0.12, ease: "easeOut" }}
                    aria-hidden
                  />
                </div>
              </div>
              <div className="mt-3 border-t border-line pt-3">
                <p className="font-semibold text-ink">{tier.name}</p>
                <p className="mt-1 text-sm leading-6 text-muted">{tier.unlock}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
