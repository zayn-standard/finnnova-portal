"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { PROGRAM_STEPS } from "@/lib/marketing/copy";

export function ProgramPath() {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 55%"] });
  const scale = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <ol ref={ref} className="relative grid gap-8 md:grid-cols-5 md:gap-6">
      <div className="absolute top-3 left-3 hidden h-px w-[calc(100%-1.5rem)] bg-line md:block" aria-hidden />
      <motion.div className="absolute top-3 left-3 hidden h-px w-[calc(100%-1.5rem)] origin-left bg-emerald md:block" style={{ scaleX: scale }} aria-hidden />
      <div className="absolute top-3 bottom-3 left-3 w-px bg-line md:hidden" aria-hidden />
      <motion.div className="absolute top-3 bottom-3 left-3 w-px origin-top bg-emerald md:hidden" style={{ scaleY: scale }} aria-hidden />
      {PROGRAM_STEPS.map((step, index) => (
        <li key={step.title} className="relative pl-10 md:pl-0">
          <span className="absolute top-0 left-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-emerald bg-white text-xs font-semibold text-emerald md:relative">
            {index + 1}
          </span>
          <p className="mt-0 font-semibold text-ink md:mt-5">{step.title}</p>
          <p className="mt-1 text-sm leading-6 text-muted">{step.body}</p>
        </li>
      ))}
    </ol>
  );
}
