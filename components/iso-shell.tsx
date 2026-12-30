import type { ReactNode } from "react";
import Link from "next/link";
import { IsoNav } from "@/components/iso-nav";
import { ISO_NAV } from "@/lib/portal-nav";

/**
 * The partner portal frame: a dark rail with the three working places
 * (Files, Structure a deal, Payouts) and the floor, plus a header row with
 * the page title and the one action that matters on every page.
 */
export function IsoShell({
  title,
  eyebrow = "Partner portal",
  description,
  level,
  action,
  children,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  level?: { name: string; rate: number } | null;
  action?: { href: string; label: string } | null;
  children: ReactNode;
}) {
  const cta = action === undefined ? { href: "/iso/deals/new", label: "Submit a deal" } : action;
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:px-6 md:py-8">
      <div className="grid min-w-0 gap-6 lg:grid-cols-[15rem_1fr]">
        <aside className="felt-rail min-w-0 overflow-hidden rounded-3xl p-4 text-white lg:sticky lg:top-6 lg:self-start lg:p-5">
          <div className="flex items-center justify-between gap-3 lg:block">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.18em] text-coin uppercase">FinNova Relief</p>
              <p className="mt-1 text-lg font-semibold tracking-tight">Partner floor</p>
            </div>
            {level ? (
              <div className="coin-ring rounded-2xl bg-white/5 px-3 py-2 text-right lg:mt-5 lg:text-left">
                <p className="text-[11px] tracking-[0.14em] text-white/60 uppercase">Level</p>
                <p className="coin-text text-xl font-semibold leading-tight">{level.name}</p>
                <p className="text-xs text-white/70">{Math.round(level.rate * 100)}% of collected fees</p>
              </div>
            ) : null}
          </div>
          <IsoNav items={ISO_NAV} />
          {cta ? (
            <Link
              href={cta.href}
              className="mt-5 hidden w-full items-center justify-center rounded-full bg-coin px-4 py-2.5 text-sm font-semibold text-felt transition hover:brightness-110 lg:inline-flex"
            >
              {cta.label}
            </Link>
          ) : null}
        </aside>
        <main className="min-w-0">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-[0.16em] text-emerald uppercase">{eyebrow}</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink md:text-4xl">{title}</h1>
              {description ? <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{description}</p> : null}
            </div>
            {cta ? (
              <Link
                href={cta.href}
                className="inline-flex items-center justify-center rounded-full bg-emerald px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-bright lg:hidden"
              >
                {cta.label}
              </Link>
            ) : null}
          </header>
          <div className="mt-6 min-w-0 space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
