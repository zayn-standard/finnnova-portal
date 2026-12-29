"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import type { IsoGameSnapshot } from "@/lib/data/iso-game";

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

function SlotCounter({ value, reduced }: { value: number; reduced: boolean }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (reduced) {
      return;
    }
    const start = performance.now();
    const duration = 900;
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      setShown(Math.round(value * progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <span>{formatMoney(reduced ? value : shown)}</span>;
}

function subscribeSound(onStoreChange: () => void) {
  window.addEventListener("finnova-iso-sound", onStoreChange);
  return () => window.removeEventListener("finnova-iso-sound", onStoreChange);
}

function soundSnapshot() {
  return window.localStorage.getItem("finnova_iso_sound") === "on";
}

function playChaChing(enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  const context = new AudioContext();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(880, context.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(1320, context.currentTime + 0.12);
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.28);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.3);
}

export function IsoGamePanel({ game }: { game: IsoGameSnapshot }) {
  const router = useRouter();
  const reduced = useReducedMotion() ?? false;
  const soundOn = useSyncExternalStore(subscribeSound, soundSnapshot, () => false);
  const [toast, setToast] = useState<string | null>(null);
  const [jackpot, setJackpot] = useState(Boolean(game.pendingLevelUp) && !reduced);
  const [wheelResult, setWheelResult] = useState<string | null>(game.wheel.lastPerk);
  const [spinning, setSpinning] = useState(false);
  const progressMax = game.nextThreshold ?? Math.max(game.activeEnrollmentCount, 1);
  const progressPct = Math.min(100, Math.round((game.activeEnrollmentCount / progressMax) * 100));

  useEffect(() => {
    const key = `finnova_iso_earned_${game.isoId}`;
    const previous = window.localStorage.getItem(key);
    window.localStorage.setItem(key, String(game.earnedCommission));
    if (previous && Number(previous) < game.earnedCommission) {
      const timer = window.setTimeout(() => {
        setToast("Cha-ching. A commission posted.");
        playChaChing(soundOn);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [game.earnedCommission, game.isoId, soundOn]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const coins = useMemo(() => Array.from({ length: reduced ? 0 : 18 }, (_, index) => index), [reduced]);

  async function dismissJackpot() {
    setJackpot(false);
    await fetch("/api/iso/game", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "seen_level_up" }),
    });
    router.refresh();
  }

  async function spin() {
    setSpinning(true);
    const response = await fetch("/api/iso/game", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "spin" }),
    });
    const data = (await response.json()) as { ok: boolean; perk?: { name: string }; error?: string };
    window.setTimeout(() => {
      setSpinning(false);
      if (data.ok && data.perk) {
        setWheelResult(data.perk.name);
        setToast(`Perk revealed: ${data.perk.name}`);
        playChaChing(soundOn);
        router.refresh();
      } else {
        setToast(data.error || "Spin unavailable.");
      }
    }, reduced ? 0 : 1400);
  }

  return (
    <section className="mt-6 space-y-4">
      <div className="rounded-2xl border border-line bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted">Level badge</p>
            <motion.p
              className="mt-1 inline-flex rounded-full bg-emerald px-3 py-1 text-2xl font-semibold text-white"
              animate={reduced ? undefined : { boxShadow: ["0 0 0 rgba(184,149,106,0)", "0 0 18px rgba(184,149,106,0.8)", "0 0 0 rgba(184,149,106,0)"] }}
              transition={{ duration: 1.6, repeat: Infinity }}
            >
              {game.levelName}
            </motion.p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={soundOn}
              onChange={(event) => {
                window.localStorage.setItem("finnova_iso_sound", event.target.checked ? "on" : "off");
                window.dispatchEvent(new Event("finnova-iso-sound"));
              }}
            />
            Sound {soundOn ? "on" : "off"}
          </label>
        </div>
        <p className="mt-4 text-sm text-navy">{game.progressLabel}</p>
        <div
          className="mt-2 h-3 overflow-hidden rounded-2xl bg-cream"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={progressMax}
          aria-valuenow={game.activeEnrollmentCount}
          aria-label={game.progressLabel}
        >
          <motion.div
            className="h-full bg-emerald"
            initial={{ width: reduced ? `${progressPct}%` : 0 }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: reduced ? 0 : 0.8 }}
          />
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div>
            <p className="text-xs text-muted uppercase">Earned</p>
            <p className="text-2xl text-navy">
              <SlotCounter value={game.earnedCommission} reduced={reduced} />
            </p>
          </div>
          <div>
            <p className="text-xs text-muted uppercase">Weekly streak</p>
            <p className="text-2xl text-navy">{game.streak} <span aria-hidden="true">🔥</span></p>
          </div>
          <div>
            <p className="text-xs text-muted uppercase">Commission rate</p>
            <p className="text-2xl text-navy">{Math.round(game.commissionRate * 100)}%</p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {game.teasers.map((teaser) => (
          <article key={teaser.code} className="rounded-2xl border border-line bg-card p-4">
            <p className="text-xs uppercase text-muted">Next milestone</p>
            <p className="mt-1 font-medium text-navy">{teaser.name}</p>
            <p className="text-sm text-muted">{teaser.remainingLabel}</p>
          </article>
        ))}
      </div>

      <div>
        <h2 className="font-semibold text-2xl text-navy">Badges</h2>
        <ul className="mt-3 grid gap-3 md:grid-cols-2">
          {game.badges.map((badge, index) => (
            <motion.li
              key={badge.code}
              className={`rounded-2xl border p-4 ${badge.awarded ? "border-emerald bg-card" : "border-line bg-cream"}`}
              initial={reduced ? false : { rotateY: 80, opacity: 0 }}
              animate={{ rotateY: 0, opacity: 1 }}
              transition={{ delay: reduced ? 0 : index * 0.04, duration: 0.35 }}
            >
              <p className="font-medium text-navy">{badge.name}</p>
              <p className="text-sm text-muted">{badge.awarded ? badge.rewardText || "Unlocked" : badge.description}</p>
            </motion.li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Milestone wheel</h2>
        <p className="mt-2 text-sm text-muted">
          The wheel only reveals an admin perk. It never pays cash or changes commission.
        </p>
        <motion.div
          className="mx-auto mt-4 flex h-28 w-28 items-center justify-center rounded-full border-4 border-emerald bg-navy-deep text-center text-sm text-white"
          animate={spinning && !reduced ? { rotate: 720 } : { rotate: 0 }}
          transition={{ duration: 1.3 }}
        >
          {wheelResult ?? game.wheel.milestoneName}
        </motion.div>
        {game.wheel.available ? (
          <button className="mt-4 rounded-full bg-emerald px-3 py-2 text-sm text-white" type="button" onClick={() => void spin()}>
            Spin the wheel
          </button>
        ) : (
          <p className="mt-3 text-sm text-muted">
            {wheelResult ? `Last perk: ${wheelResult}. No spins left for this milestone.` : "No spin is open yet."}
          </p>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Leaderboard title="This month" rows={game.leaderboardMonth} />
        <Leaderboard title="All time" rows={game.leaderboardAllTime} />
      </div>

      <div className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Challenges</h2>
        <ul className="mt-3 space-y-3 text-sm">
          {game.challenges.map((challenge) => (
            <li key={challenge.id}>
              <p className="font-medium text-navy">{challenge.title}</p>
              <p className="text-muted">
                {challenge.progress} of {challenge.target} · reward {challenge.rewardText ?? "text perk"} · ends{" "}
                <Countdown endsAt={challenge.endsAt} />
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Notifications</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {game.notifications.length === 0 ? <li>No notifications yet.</li> : null}
          {game.notifications.map((note) => (
            <li key={note.id}>
              {note.title} · {note.body}
            </li>
          ))}
        </ul>
      </div>

      <AnimatePresence>
        {toast ? (
          <motion.div
            className="fixed bottom-6 right-6 rounded-full bg-emerald px-4 py-3 text-sm text-white shadow-lg"
            initial={reduced ? false : { y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {toast}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {jackpot && game.pendingLevelUp ? (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy-deep/90 px-6 text-center text-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div>
              <div className="flex justify-center gap-2 text-4xl">
                {["7", "★", "7"].map((reel, index) => (
                  <motion.span
                    key={reel + index}
                    className="inline-flex h-16 w-14 items-center justify-center rounded-xl bg-white text-[#0b1f33]"
                    animate={reduced ? undefined : { y: [0, -12, 0] }}
                    transition={{ duration: 0.35, repeat: 4, delay: index * 0.08 }}
                  >
                    {reel}
                  </motion.span>
                ))}
              </div>
              <div className="pointer-events-none relative mt-4 h-16">
                {coins.map((coin) => (
                  <motion.span
                    key={coin}
                    className="absolute left-1/2 text-emerald-bright"
                    initial={{ y: 0, x: 0, opacity: 1 }}
                    animate={{ y: 80, x: (coin - 9) * 12, opacity: 0 }}
                    transition={{ duration: 0.9 }}
                  >
                    ●
                  </motion.span>
                ))}
              </div>
              <p className="mt-4 text-4xl font-semibold text-emerald-bright">{game.pendingLevelUp.levelName}</p>
              <p className="mt-2">{game.pendingLevelUp.body}</p>
              <button className="mt-6 rounded-full bg-emerald px-4 py-2 text-white" type="button" onClick={() => void dismissJackpot()}>
                Continue
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}

function Leaderboard({
  title,
  rows,
}: {
  title: string;
  rows: Array<{ displayName: string; enrolledDebt: number; activeEnrollments: number }>;
}) {
  return (
    <div className="rounded-2xl border border-line bg-card p-5">
      <h2 className="font-semibold text-2xl text-navy">{title}</h2>
      <p className="mt-1 text-xs text-muted">ISO display names only. No merchant data.</p>
      <ol className="mt-3 space-y-2 text-sm">
        {rows.map((row, index) => (
          <li key={`${row.displayName}-${index}`}>
            {index + 1}. {row.displayName} · {formatMoney(row.enrolledDebt)} · {row.activeEnrollments} active
          </li>
        ))}
      </ol>
    </div>
  );
}

function Countdown({ endsAt }: { endsAt: string }) {
  const [label, setLabel] = useState("counting down");
  useEffect(() => {
    const tick = () => {
      const remaining = new Date(endsAt).getTime() - Date.now();
      if (remaining <= 0) {
        setLabel("ended");
        return;
      }
      const days = Math.floor(remaining / 86400000);
      const hours = Math.floor((remaining % 86400000) / 3600000);
      setLabel(`${days}d ${hours}h left`);
    };
    const start = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 60000);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
    };
  }, [endsAt]);
  return <span>{label}</span>;
}
