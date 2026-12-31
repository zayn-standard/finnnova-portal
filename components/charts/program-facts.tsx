"use client";

import { useEffect, useRef } from "react";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { PROGRAM_FACTS, type ProgramFact } from "@/lib/marketing/chart-math";

function CountUp({ value, suffix }: { value: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduced = useReducedMotion();
  const raw = useMotionValue(0);
  const rounded = useTransform(raw, (v) => String(Math.round(v)));

  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      raw.set(value);
      return;
    }
    const controls = animate(raw, value, { duration: 1.1, ease: "easeOut" });
    return () => controls.stop();
  }, [inView, raw, reduced, value]);

  return (
    <span ref={ref}>
      <motion.span>{rounded}</motion.span>
      <span className="sr-only">{value}</span>
      <span className="text-[0.5em] font-semibold text-muted">{suffix}</span>
    </span>
  );
}

export function ProgramFacts({ facts = PROGRAM_FACTS }: { facts?: ProgramFact[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {facts.map((fact) => (
        <li key={fact.label} className="rounded-3xl border border-line bg-white p-6">
          <p className="text-5xl font-semibold tracking-tight text-ink">
            <CountUp value={fact.value} suffix={fact.suffix} />
          </p>
          <p className="mt-3 font-semibold text-ink">{fact.label}</p>
          <p className="mt-1 text-sm leading-6 text-muted">{fact.detail}</p>
        </li>
      ))}
    </ul>
  );
}
