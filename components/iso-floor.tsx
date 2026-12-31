"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import type { IsoGameSnapshot } from "@/lib/data/iso-game";
import type { PartnerManagerContact } from "@/lib/data/partner-managers";
import { DEFAULT_ISO_LEVEL_NAMES, DEFAULT_LEVEL_UP_RULES } from "@/lib/iso/tiers";
import { stageLabel, stageTone } from "@/lib/iso/stages";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton } from "@/components/ui";

function money(value: number, fraction = 0) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: fraction }).format(value);
}

/** Counts a number up like a payout meter. */
export function Meter({ value, reduced, fraction = 0, plain = false }: { value: number; reduced: boolean; fraction?: number; plain?: boolean }) {
  const raw = useMotionValue(reduced ? value : 0);
  const text = useTransform(raw, (latest) =>
    plain ? Math.round(latest).toLocaleString("en-US") : money(fraction ? latest : Math.round(latest), fraction),
  );
  useEffect(() => {
    if (reduced) {
      raw.set(value);
      return;
    }
    const controls = animate(raw, value, { duration: 1.2, ease: [0.2, 0.8, 0.2, 1] });
    return () => controls.stop();
  }, [raw, value, reduced]);
  return <motion.span>{text}</motion.span>;
}

function subscribeSound(onStoreChange: () => void) {
  window.addEventListener("finnova-iso-sound", onStoreChange);
  return () => window.removeEventListener("finnova-iso-sound", onStoreChange);
}

function soundSnapshot() {
  return window.localStorage.getItem("finnova_iso_sound") === "on";
}

function useSound() {
  return useSyncExternalStore(subscribeSound, soundSnapshot, () => false);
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


export type FloorStats = {
  /** Every deal the partner has sent, whatever the stage. */
  submitted: number;
  /** Stage in started, qualified or enrolling. */
  inProgress: number;
  /** Stage active. */
  enrolled: number;
  /** Commission earned to date. */
  earned: number;
  /** Earned but not yet paid out. */
  pending: number;
  /** Same as `enrolled`; kept for older callers. */
  active: number;
};
export type FloorFile = {
  id: string;
  name: string;
  stage: string;
  enrolledDebt: number;
  programFee: number | null;
  feeCollected?: number;
  settlementAvailable?: number;
  weeklyPayment?: number;
  status?: string | null;
  declineReason?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  extra?: Record<string, string>;
};

/** A to-do that blocks the first payout, never the first deal. */
export type FloorSetupTodo = { key: string; label: string; href: string };

function shortDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function ProgressRing({ value, max, reduced }: { value: number; max: number; reduced: boolean }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const pct = max > 0 ? Math.min(1, value / max) : 1;
  return (
    <svg viewBox="0 0 128 128" className="h-32 w-32" role="img" aria-label={`${value} of ${max} active files toward the next level`}>
      <circle cx="64" cy="64" r={radius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="10" />
      <motion.circle
        cx="64"
        cy="64"
        r={radius}
        fill="none"
        stroke="url(#coin)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={circumference}
        initial={{ strokeDashoffset: reduced ? circumference * (1 - pct) : circumference }}
        animate={{ strokeDashoffset: circumference * (1 - pct) }}
        transition={{ duration: reduced ? 0 : 1.4, ease: [0.2, 0.8, 0.2, 1] }}
        transform="rotate(-90 64 64)"
      />
      <defs>
        <linearGradient id="coin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f3d484" />
          <stop offset="100%" stopColor="#b8893a" />
        </linearGradient>
      </defs>
      <text x="64" y="60" textAnchor="middle" className="fill-white text-[26px] font-semibold">
        {value}
      </text>
      <text x="64" y="80" textAnchor="middle" className="fill-white/60 text-[11px]">
        of {max} active
      </text>
    </svg>
  );
}

/** The top of Home: what is still missing before a payout, the referral link, and the four numbers. */
export function IsoFloorBoard({
  game,
  stats,
  referralUrl,
  qr,
  setupTodos,
}: {
  game: IsoGameSnapshot | null;
  stats: FloorStats;
  referralUrl: string | null;
  qr: string | null;
  setupTodos: FloorSetupTodo[];
}) {
  const reduced = useReducedMotion() ?? false;
  const soundOn = useSound();
  const [copied, setCopied] = useState(false);
  const tickerItems = useMemo(() => {
    const items: string[] = [];
    for (const note of game?.notifications.slice(0, 6) ?? []) items.push(note.title);
    for (const teaser of game?.teasers ?? []) items.push(`${teaser.name}: ${teaser.remainingLabel}`);
    return items.length ? items : ["Submit a deal to light up the board."];
  }, [game]);

  async function copyLink() {
    if (!referralUrl) return;
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const tiles = [
    { label: "Deals sent", value: stats.submitted, moneyValue: false, lead: false },
    { label: "In progress", value: stats.inProgress, moneyValue: false, lead: false },
    { label: "Enrolled", value: stats.enrolled, moneyValue: false, lead: false },
    { label: "Earned", value: stats.earned, moneyValue: true, lead: true },
  ];

  return (
    <div className="space-y-6">
      {setupTodos.length > 0 ? (
        <section className="rounded-3xl border border-coin/50 bg-amber-50 p-6" aria-labelledby="finish-setup-title">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="finish-setup-title" className="text-xl font-semibold tracking-tight text-ink">Finish setting up</h2>
            <p className="text-sm text-muted">Needed before your first payout, not before your first deal.</p>
          </div>
          <ul className="mt-4 flex flex-wrap gap-2">
            {setupTodos.map((todo) => (
              <li key={todo.key}>
                <Link
                  href={todo.href}
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-ink transition hover:bg-cream"
                >
                  <span className="inline-block h-2 w-2 rounded-full bg-coin" aria-hidden="true" />
                  {todo.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="felt overflow-hidden rounded-3xl text-white">
        <div className="grid gap-6 p-6 md:p-8 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="flex flex-col rounded-2xl bg-white/6 p-5 ring-1 ring-white/10">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold tracking-[0.18em] text-coin uppercase">Your referral link</p>
              <label className="flex items-center gap-2 text-xs text-white/60">
                <input
                  type="checkbox"
                  checked={soundOn}
                  onChange={(event) => {
                    window.localStorage.setItem("finnova_iso_sound", event.target.checked ? "on" : "off");
                    window.dispatchEvent(new Event("finnova-iso-sound"));
                  }}
                />
                Sound
              </label>
            </div>
            {referralUrl ? (
              <>
                <p className="mt-2 break-all text-sm text-white/85">{referralUrl}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void copyLink()}
                    className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15"
                  >
                    {copied ? "Copied" : "Copy link"}
                  </button>
                  <Link href="/iso/deals/new" className="rounded-full bg-coin px-4 py-2 text-sm font-semibold text-felt transition hover:brightness-110">
                    Submit a deal
                  </Link>
                </div>
                {qr ? (
                  <div className="mt-4 flex items-center gap-4">
                    {/* Server-generated QR for this partner's link. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="h-24 w-24 rounded-lg bg-white p-1" src={qr} alt="Referral QR code" />
                    <p className="text-xs leading-5 text-white/60">Clients who scan this land on the qualifier tagged to you.</p>
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-white/60">The link turns on once your agreement is signed.</p>
                )}
              </>
            ) : (
              <p className="mt-2 text-sm text-white/75">Your referral link appears once onboarding is complete.</p>
            )}
          </div>

          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-coin uppercase">Your numbers</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {tiles.map((tile) => (
                <div key={tile.label} className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                  <p className="text-[11px] tracking-[0.14em] text-white/55 uppercase">{tile.label}</p>
                  <p className={`mt-1 text-xl font-semibold tracking-tight ${tile.lead ? "coin-text" : ""}`}>
                    <Meter value={tile.value} reduced={reduced} plain={!tile.moneyValue} />
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs leading-5 text-white/55">
              Earned is commission posted on program fees FinNova has collected. In progress covers deals sent, qualified, or enrolling.
            </p>
          </div>
        </div>
        <div className="border-t border-white/10 bg-black/20 py-2.5 text-sm text-white/80" aria-label="Floor activity">
          {reduced ? (
            <p className="truncate px-6">{tickerItems.join("   ·   ")}</p>
          ) : (
            <div className="overflow-hidden whitespace-nowrap">
              <div className="ticker-track inline-flex gap-10">
                {[...tickerItems, ...tickerItems].map((item, index) => (
                  <span key={`${item}-${index}`} className="inline-flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-coin" aria-hidden="true" />
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

/** The partner's newest deals, each opening its own page. */
export function IsoLatestDeals({ files, limit = 5 }: { files: FloorFile[]; limit?: number }) {
  const sorted = [...files].sort((a, b) => (b.updatedAt ?? b.createdAt ?? "").localeCompare(a.updatedAt ?? a.createdAt ?? ""));
  return (
    <section className="rounded-3xl border border-line bg-card p-6" aria-labelledby="latest-deals-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="latest-deals-title" className="text-xl font-semibold tracking-tight text-ink">Latest deals</h2>
        <Link href="/iso/files" className="text-sm font-semibold text-emerald hover:underline">
          All deals
        </Link>
      </div>
      {sorted.length === 0 ? (
        <p className="mt-3 text-sm text-muted">No deals yet. Submit a deal or share your link.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {sorted.slice(0, limit).map((file) => (
            <li key={file.id}>
              <Link href={`/iso/deals/${file.id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 transition hover:bg-cream">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{file.name}</p>
                  <p className="text-xs text-muted">
                    {file.enrolledDebt > 0 ? `${money(file.enrolledDebt)} enrolled` : "Balances not confirmed yet"}
                    {file.updatedAt ? ` · Updated ${shortDate(file.updatedAt)}` : ""}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${stageTone(file.stage)}`}>{stageLabel(file.stage)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Who looks after this partner, with one-tap phone and email. */
export function IsoPartnerManagerCard({ manager }: { manager: PartnerManagerContact | null }) {
  const digits = manager?.phone?.replace(/\D/g, "") ?? "";
  const prettyPhone = digits.length === 10 ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` : manager?.phone ?? "";
  return (
    <section className="rounded-3xl border border-line bg-card p-6" aria-labelledby="partner-manager-title">
      <p className="text-[11px] font-semibold tracking-[0.18em] text-emerald uppercase">Your partner manager</p>
      {manager ? (
        <>
          <h2 id="partner-manager-title" className="mt-2 text-xl font-semibold tracking-tight text-ink">{manager.displayName}</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {manager.phone ? (
              <li>
                <a className="font-semibold text-emerald hover:underline" href={`tel:${digits || manager.phone}`}>{prettyPhone}</a>
              </li>
            ) : null}
            <li>
              <a className="break-all font-semibold text-emerald hover:underline" href={`mailto:${manager.email}`}>{manager.email}</a>
            </li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            {manager.bookingUrl ? (
              <a
                href={manager.bookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex rounded-full bg-emerald px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-bright"
              >
                Book a call
              </a>
            ) : null}
            <Link href="/iso/messages" className="inline-flex rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-ink transition hover:bg-cream">
              Message the team
            </Link>
          </div>
        </>
      ) : (
        <>
          <h2 id="partner-manager-title" className="mt-2 text-xl font-semibold tracking-tight text-ink">Your partner manager is being assigned.</h2>
          <p className="mt-2 text-sm text-muted">Message us any time.</p>
          <Link href="/iso/messages" className="mt-4 inline-flex rounded-full bg-emerald px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-bright">
            Open Messages
          </Link>
        </>
      )}
    </section>
  );
}

/** The next level by its active-deal threshold, from the game snapshot or the default ladder. */
function nextLevelFor(game: IsoGameSnapshot): { name: string; rate: number } | null {
  if (game.nextThreshold == null) return null;
  const rule = DEFAULT_LEVEL_UP_RULES.find((item) => item.activeEnrollmentThreshold === game.nextThreshold);
  if (!rule) return null;
  return { name: rule.displayName ?? DEFAULT_ISO_LEVEL_NAMES[rule.code] ?? rule.code, rate: rule.commissionRate };
}

/** Level badge, progress ring, and the exact distance to the next level. */
export function IsoTierCard({ game, fallbackActive }: { game: IsoGameSnapshot | null; fallbackActive: number }) {
  const reduced = useReducedMotion() ?? false;
  const active = game?.activeEnrollmentCount ?? fallbackActive;
  const progressMax = game?.nextThreshold ?? Math.max(active, 1);
  const nextLevel = game ? nextLevelFor(game) : null;
  const remaining = game?.nextThreshold != null ? Math.max(0, game.nextThreshold - active) : 0;
  return (
    <section className="felt rounded-3xl p-6 text-white" aria-labelledby="tier-title">
      <div className="flex flex-wrap items-center gap-3">
        <motion.span
          className="coin-ring inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2"
          animate={reduced ? undefined : { boxShadow: ["0 0 0 1px rgba(228,189,94,0.5), 0 0 12px rgba(228,189,94,0.15)", "0 0 0 1px rgba(228,189,94,0.8), 0 0 28px rgba(228,189,94,0.4)", "0 0 0 1px rgba(228,189,94,0.5), 0 0 12px rgba(228,189,94,0.15)"] }}
          transition={{ duration: 2.2, repeat: Infinity }}
        >
          <span className="text-[11px] font-semibold tracking-[0.18em] text-white/60 uppercase">Level</span>
          <span id="tier-title" className="coin-text text-xl font-semibold">{game?.levelName ?? "Partner"}</span>
          <span className="text-sm text-white/70">{Math.round((game?.commissionRate ?? 0) * 100)}%</span>
        </motion.span>
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <ProgressRing value={active} max={progressMax} reduced={reduced} />
        <div>
          <p className="text-sm text-white/70">{game?.progressLabel || "Active deals move you up the ladder."}</p>
          <p className="mt-2 text-sm font-semibold text-white">
            {game?.nextThreshold == null
              ? "You are at the top level."
              : nextLevel
                ? `${remaining} more active ${remaining === 1 ? "deal" : "deals"} to reach ${nextLevel.name} at ${Math.round(nextLevel.rate * 100)}%`
                : `${remaining} more active ${remaining === 1 ? "deal" : "deals"} to reach the next level`}
          </p>
          <p className="mt-2 text-xs text-white/50">Rate changes apply to fees collected after the change. Nothing is retroactive.</p>
        </div>
      </div>
    </section>
  );
}

function Wheel({
  perks,
  fallbackLabel,
  spinning,
  rotation,
}: {
  perks: Array<{ code: string; name: string }>;
  fallbackLabel: string;
  spinning: boolean;
  rotation: number;
}) {
  const segments = perks.length ? perks : [{ code: "milestone", name: fallbackLabel }];
  const count = segments.length;
  const seg = 360 / count;
  const radius = 100;
  const palette = ["#0f7d64", "#13304a", "#e4bd5e", "#0c6b56", "#1c4a66", "#b8893a"];
  function arc(index: number) {
    const start = (index * seg - 90) * (Math.PI / 180);
    const end = ((index + 1) * seg - 90) * (Math.PI / 180);
    const x1 = 110 + radius * Math.cos(start);
    const y1 = 110 + radius * Math.sin(start);
    const x2 = 110 + radius * Math.cos(end);
    const y2 = 110 + radius * Math.sin(end);
    const large = seg > 180 ? 1 : 0;
    return `M110 110 L${x1} ${y1} A${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`;
  }
  return (
    <div className="relative mx-auto h-56 w-56">
      <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1" aria-hidden="true">
        <div className="h-0 w-0 border-x-[10px] border-t-[16px] border-x-transparent border-t-coin" />
      </div>
      <motion.svg
        viewBox="0 0 220 220"
        className="h-56 w-56 drop-shadow-[0_18px_30px_rgba(0,0,0,0.45)]"
        animate={{ rotate: rotation }}
        transition={{ duration: spinning ? 3.2 : 0, ease: [0.15, 0.85, 0.15, 1] }}
        role="img"
        aria-label="Milestone wheel"
      >
        <circle cx="110" cy="110" r="106" fill="#0a1a2b" stroke="#e4bd5e" strokeWidth="3" />
        {count === 1 ? (
          <circle cx="110" cy="110" r={radius} fill={palette[0]} />
        ) : (
          segments.map((segment, index) => (
            <path key={segment.code} d={arc(index)} fill={palette[index % palette.length]} stroke="#0a1a2b" strokeWidth="2" />
          ))
        )}
        {segments.map((segment, index) => {
          const angle = index * seg + seg / 2 - 90;
          const rad = angle * (Math.PI / 180);
          const x = 110 + 64 * Math.cos(rad);
          const y = 110 + 64 * Math.sin(rad);
          return (
            <text
              key={`${segment.code}-label`}
              x={x}
              y={y}
              fill="#ffffff"
              fontSize="9"
              fontWeight="600"
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {segment.name.length > 14 ? `${segment.name.slice(0, 13)}…` : segment.name}
            </text>
          );
        })}
        <circle cx="110" cy="110" r="16" fill="#e4bd5e" stroke="#0a1a2b" strokeWidth="3" />
      </motion.svg>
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

/** Wheel, challenges, badges, leaderboard, activity, and the level-up jackpot. */
export function IsoFloorGames({ game }: { game: IsoGameSnapshot }) {
  const router = useRouter();
  const levelUp = usePortalAction();
  const reduced = useReducedMotion() ?? false;
  const soundOn = useSound();
  const [toast, setToast] = useState<string | null>(null);
  const [jackpot, setJackpot] = useState(Boolean(game.pendingLevelUp) && !reduced);
  const [wheelResult, setWheelResult] = useState<string | null>(game.wheel.lastPerk);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [board, setBoard] = useState<"month" | "all">("month");
  const coins = useMemo(() => Array.from({ length: reduced ? 0 : 18 }, (_, index) => index), [reduced]);

  useEffect(() => {
    const key = `finnova_iso_earned_${game.isoId}`;
    const previous = window.localStorage.getItem(key);
    window.localStorage.setItem(key, String(game.earnedCommission));
    if (previous && Number(previous) < game.earnedCommission) {
      const timer = window.setTimeout(() => {
        setToast("A commission posted.");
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

  async function dismissJackpot() {
    const result = await levelUp.run(() => postJson("/api/iso/game", { action: "seen_level_up" }));
    // A second press while the first is in flight returns null; leave the overlay to the first one.
    if (result) setJackpot(false);
  }

  async function spin() {
    if (spinning) return;
    setSpinning(true);
    const response = await fetch("/api/iso/game", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "spin" }),
    });
    const data = (await response.json()) as { ok: boolean; perk?: { name: string; code?: string }; error?: string };
    if (!data.ok || !data.perk) {
      setSpinning(false);
      setToast(data.error || "No spin is available.");
      return;
    }
    const perkName = data.perk.name;
    const count = Math.max(1, game.perks.length);
    const seg = 360 / count;
    const index = Math.max(0, game.perks.findIndex((perk) => perk.name === perkName || perk.code === data.perk?.code));
    const center = index * seg + seg / 2;
    const target = rotation - (rotation % 360) + 360 * 4 + (360 - center);
    setRotation(reduced ? 360 - center : target);
    window.setTimeout(
      () => {
        setSpinning(false);
        setWheelResult(perkName);
        setToast(`Perk revealed: ${perkName}`);
        playChaChing(soundOn);
        router.refresh();
      },
      reduced ? 0 : 3300,
    );
  }

  const rows = board === "month" ? game.leaderboardMonth : game.leaderboardAllTime;
  const top = rows.reduce((max, row) => Math.max(max, row.enrolledDebt), 0);
  const awarded = game.badges.filter((badge) => badge.awarded).length;

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <div className="space-y-5">
        <section className="felt rounded-3xl p-6 text-white">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight">Milestone wheel</h2>
            <span className="text-xs text-white/60">{game.wheel.milestoneName}</span>
          </div>
          <div className="mt-5">
            <Wheel perks={game.perks} fallbackLabel={game.wheel.milestoneName} spinning={spinning} rotation={rotation} />
          </div>
          <div className="mt-5 text-center">
            {game.wheel.available && !wheelResult ? (
              <ActionButton
                type="button"
                variant="coin"
                state={spinning ? "pending" : "idle"}
                pendingLabel="Spinning…"
                onClick={() => void spin()}
                className="px-6"
              >
                Spin the wheel
              </ActionButton>
            ) : (
              <p className="text-sm text-white/75">
                {wheelResult ? `Last perk: ${wheelResult}.` : "The next spin opens at your next milestone."}
              </p>
            )}
            <p className="mt-3 text-xs text-white/50">Perks are set by admin. The wheel never pays cash or changes your rate.</p>
          </div>
        </section>

        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Challenges</h2>
          {game.challenges.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No challenge is running right now.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {game.challenges.map((challenge) => {
                const pct = challenge.target > 0 ? Math.min(100, Math.round((challenge.progress / challenge.target) * 100)) : 0;
                return (
                  <li key={challenge.id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-semibold text-ink">{challenge.title}</p>
                      <p className="text-xs text-muted">
                        <Countdown endsAt={challenge.endsAt} />
                      </p>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-cream" role="progressbar" aria-valuemin={0} aria-valuemax={challenge.target} aria-valuenow={challenge.progress} aria-label={challenge.title}>
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-emerald to-coin"
                        initial={{ width: reduced ? `${pct}%` : 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: reduced ? 0 : 0.9, ease: [0.2, 0.8, 0.2, 1] }}
                      />
                    </div>
                    <p className="mt-1.5 text-sm text-muted">
                      {challenge.progress} of {challenge.target}
                      {challenge.rewardText ? ` · ${challenge.rewardText}` : ""}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        </div>
        <section className="rounded-3xl border border-line bg-card p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Badges</h2>
            <span className="text-xs text-muted">
              {awarded} of {game.badges.length}
            </span>
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {game.badges.map((badge, index) => (
              <motion.li
                key={badge.code}
                className={`rounded-2xl p-3 ring-1 ${badge.awarded ? "bg-felt text-white ring-coin/60" : "bg-cream text-ink ring-line"}`}
                initial={reduced ? false : { rotateY: 80, opacity: 0 }}
                animate={{ rotateY: 0, opacity: 1 }}
                transition={{ delay: reduced ? 0 : index * 0.04, duration: 0.35 }}
                title={badge.awarded ? badge.rewardText || "Earned" : badge.description}
              >
                <span
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                    badge.awarded ? "bg-coin text-felt" : "bg-white text-muted ring-1 ring-line"
                  }`}
                  aria-hidden="true"
                >
                  {badge.awarded ? "✓" : index + 1}
                </span>
                <p className="mt-2 text-sm font-semibold leading-tight">{badge.name}</p>
                <p className={`mt-1 text-xs leading-4 ${badge.awarded ? "text-white/70" : "text-muted"}`}>
                  {badge.awarded ? badge.rewardText || "Earned" : badge.description}
                </p>
              </motion.li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-3xl border border-line bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Leaderboard</h2>
            <div className="inline-flex rounded-full bg-cream p-1 text-sm">
              {(["month", "all"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setBoard(key)}
                  className={`rounded-full px-3 py-1 transition ${board === key ? "bg-white font-semibold text-ink shadow-sm" : "text-muted"}`}
                >
                  {key === "month" ? "This month" : "All time"}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-1 text-xs text-muted">Display names only. No merchant data.</p>
          <ol className="mt-4 space-y-3">
            {rows.length === 0 ? <li className="text-sm text-muted">Nobody is on the board yet.</li> : null}
            {rows.map((row, index) => (
              <li key={`${row.displayName}-${index}`} className="flex items-center gap-3">
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    index === 0 ? "bg-coin text-felt" : index === 1 ? "bg-slate-200 text-ink" : index === 2 ? "bg-amber-100 text-amber-900" : "bg-cream text-muted"
                  }`}
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-sm font-semibold text-ink">{row.displayName}</p>
                    <p className="text-sm text-muted">
                      {money(row.enrolledDebt)} · {row.activeEnrollments} active
                    </p>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream">
                    <motion.div
                      className="h-full rounded-full bg-emerald"
                      initial={{ width: 0 }}
                      animate={{ width: `${top > 0 ? Math.max(4, Math.round((row.enrolledDebt / top) * 100)) : 4}%` }}
                      transition={{ duration: reduced ? 0 : 0.8, delay: reduced ? 0 : index * 0.06 }}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <Link href="/iso/leaderboard" className="mt-4 inline-block text-sm font-semibold text-emerald hover:underline">
            Full board and your display name
          </Link>
        </section>

        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Activity</h2>
          <ul className="mt-3 space-y-1.5 text-sm text-muted">
            {game.notifications.length === 0 ? <li>Nothing yet. Your first referral starts the feed.</li> : null}
            {game.notifications.slice(0, 6).map((note) => (
              <li key={note.id} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coin" aria-hidden="true" />
                <span>
                  <span className="text-ink">{note.title}</span> · {note.body}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <AnimatePresence>
        {toast ? (
          <motion.div
            className="fixed bottom-6 right-6 z-40 rounded-full bg-felt px-4 py-3 text-sm text-white shadow-lg ring-1 ring-coin/60"
            initial={reduced ? false : { y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ opacity: 0 }}
            role="status"
          >
            {toast}
          </motion.div>
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {jackpot && game.pendingLevelUp ? (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-felt/95 px-6 text-center text-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="levelup-title"
          >
            <div className="relative max-w-md">
              <div className="pointer-events-none absolute inset-x-0 -top-24 h-48">
                {coins.map((coin) => (
                  <motion.span
                    key={coin}
                    className="absolute left-1/2 text-2xl text-coin"
                    initial={{ y: -40, x: (coin - 9) * 22, opacity: 0, rotate: 0 }}
                    animate={{ y: 220, opacity: [0, 1, 1, 0], rotate: 360 }}
                    transition={{ duration: 1.6, delay: (coin % 6) * 0.12, ease: "easeIn" }}
                  >
                    ●
                  </motion.span>
                ))}
              </div>
              <div className="flex justify-center gap-2 text-4xl">
                {["7", "7", "7"].map((reel, index) => (
                  <motion.span
                    key={reel + index}
                    className="inline-flex h-16 w-14 items-center justify-center rounded-xl bg-white font-semibold text-felt"
                    animate={reduced ? undefined : { y: [0, -12, 0] }}
                    transition={{ duration: 0.35, repeat: 4, delay: index * 0.08 }}
                  >
                    {reel}
                  </motion.span>
                ))}
              </div>
              <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-coin uppercase">Level up</p>
              <p id="levelup-title" className="coin-text mt-2 text-5xl font-semibold tracking-tight">
                {game.pendingLevelUp.levelName}
              </p>
              <p className="mt-3 text-base text-white/80">{game.pendingLevelUp.body}</p>
              <ActionButton variant="coin" className="mt-8" state={levelUp.state} pendingLabel="Saving" doneLabel="Saved" type="button" onClick={() => void dismissJackpot()}>
                Continue
              </ActionButton>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
