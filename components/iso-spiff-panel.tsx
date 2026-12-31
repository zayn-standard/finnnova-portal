"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import type { IsoSpiffSnapshot } from "@/lib/data/iso-spiffs";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton } from "@/components/ui";
import { monthLabel, spiffStatusLabel } from "@/lib/iso/spiffs";

function money(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

/** Counts the prize up like a payout meter. */
function PrizeCounter({ value, reduced }: { value: number; reduced: boolean }) {
  const raw = useMotionValue(reduced ? value : 0);
  const text = useTransform(raw, (latest) => money(Math.round(latest)));
  useEffect(() => {
    if (reduced) {
      raw.set(value);
      return;
    }
    const controls = animate(raw, value, { duration: 1.4, ease: "easeOut" });
    return () => controls.stop();
  }, [raw, value, reduced]);
  return <motion.span>{text}</motion.span>;
}

export function IsoSpiffPanel({ spiffs }: { spiffs: IsoSpiffSnapshot }) {
  const action = usePortalAction();
  const reduced = useReducedMotion() ?? false;
  const [celebrating, setCelebrating] = useState(Boolean(spiffs.pendingCelebration));
  const rule = spiffs.rules[0] ?? null;
  const coins = useMemo(() => Array.from({ length: reduced ? 0 : 28 }, (_, index) => index), [reduced]);

  async function dismiss() {
    const result = await action.run(() => postJson("/api/iso/game", { action: "seen_spiff" }));
    // A second press while the first is in flight returns null; leave the overlay to the first one.
    if (result) setCelebrating(false);
  }

  if (!rule) return null;
  const chips = Array.from({ length: rule.threshold }, (_, index) => index < spiffs.enrolledThisMonth);
  const pending = spiffs.pendingCelebration;

  return (
    <section className="felt overflow-hidden rounded-3xl text-white">
      <div className="grid gap-6 p-6 md:grid-cols-[1.2fr_0.8fr] md:p-8">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-coin uppercase">
            {monthLabel(spiffs.periodMonth)} spiff
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
            {rule.threshold} enrolled files pays {money(rule.amount)}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/75">
            {rule.earnedThisMonth
              ? "You hit it. The spiff is under review and pays with your next statement once approved."
              : rule.remaining === rule.threshold
                ? "Every referred file that enrolls and stays active this month lights a chip. Fill the row and the spiff is yours."
                : `${rule.remaining} more ${rule.remaining === 1 ? "file" : "files"} this month and the spiff is yours.`}
          </p>
          <div
            className="mt-6 flex flex-wrap gap-2"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={rule.threshold}
            aria-valuenow={Math.min(spiffs.enrolledThisMonth, rule.threshold)}
            aria-label={`${spiffs.enrolledThisMonth} of ${rule.threshold} files enrolled this month`}
          >
            {chips.map((lit, index) => (
              <motion.span
                key={index}
                className={`flex h-11 w-11 items-center justify-center rounded-full border-2 text-sm font-semibold ${
                  lit ? "border-coin bg-coin text-felt" : "border-white/25 text-white/50"
                }`}
                initial={reduced ? false : { scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: reduced ? 0 : index * 0.05, type: "spring", stiffness: 260, damping: 18 }}
              >
                {index + 1}
              </motion.span>
            ))}
          </div>
          <p className="mt-3 text-xs text-white/60">
            Counts files that enrolled this calendar month and are still active. Spiffs are reviewed by an admin before they pay.
          </p>
        </div>
        <div className="flex flex-col justify-between rounded-2xl bg-white/8 p-5 ring-1 ring-white/10">
          <div>
            <p className="text-xs text-white/60 uppercase">This month</p>
            <p className="mt-1 text-5xl font-semibold tracking-tight">
              {spiffs.enrolledThisMonth}
              <span className="text-2xl text-white/50"> / {rule.threshold}</span>
            </p>
          </div>
          <div className="mt-6">
            <p className="text-xs text-white/60 uppercase">Spiff history</p>
            {spiffs.awards.length === 0 ? (
              <p className="mt-1 text-sm text-white/70">No spiffs yet. The first one lands here.</p>
            ) : (
              <ul className="mt-1 space-y-1 text-sm">
                {spiffs.awards.slice(0, 4).map((award) => (
                  <li key={award.id} className="flex justify-between gap-3">
                    <span>{monthLabel(award.periodMonth)}</span>
                    <span className="text-white/75">
                      {money(award.amount)} · {spiffStatusLabel(award.status)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {celebrating && pending ? (
          <motion.div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-felt/95 px-6 text-center text-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="spiff-title"
          >
            <div className="relative max-w-md">
              <div className="pointer-events-none absolute inset-x-0 -top-24 h-48">
                {coins.map((coin) => (
                  <motion.span
                    key={coin}
                    className="absolute left-1/2 text-2xl text-coin"
                    initial={{ y: -40, x: (coin - 14) * 16, opacity: 0, rotate: 0 }}
                    animate={{ y: 220, opacity: [0, 1, 1, 0], rotate: 360 }}
                    transition={{ duration: 1.6, delay: (coin % 7) * 0.12, ease: "easeIn" }}
                  >
                    ●
                  </motion.span>
                ))}
              </div>
              <div className="flex justify-center gap-2 text-4xl">
                {["$", "$", "$"].map((reel, index) => (
                  <motion.span
                    key={reel + index}
                    className="inline-flex h-16 w-14 items-center justify-center rounded-xl bg-white font-semibold text-navy"
                    animate={reduced ? undefined : { y: [0, -14, 0] }}
                    transition={{ duration: 0.35, repeat: 5, delay: index * 0.1 }}
                  >
                    {reel}
                  </motion.span>
                ))}
              </div>
              <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-coin uppercase">Spiff earned</p>
              <p id="spiff-title" className="mt-2 text-6xl font-semibold tracking-tight">
                <PrizeCounter value={pending.amount} reduced={reduced} />
              </p>
              <p className="mt-3 text-base text-white/80">
                {pending.qualifyingCount} {pending.qualifyingCount === 1 ? "file" : "files"} enrolled in {monthLabel(pending.periodMonth)}. An admin reviews it, then it pays with your next statement.
              </p>
              <ActionButton
                variant="coin"
                className="mt-8"
                state={action.state}
                pendingLabel="Saving"
                doneLabel="Saved"
                type="button"
                onClick={() => void dismiss()}
              >
                Keep going
              </ActionButton>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
