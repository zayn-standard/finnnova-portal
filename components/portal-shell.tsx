import type { ReactNode } from "react";
import Link from "next/link";
import { PortalNav } from "@/components/portal-nav";
import { StaffIdleLogout } from "@/components/staff-idle-logout";
import type { PortalNavItem } from "@/lib/portal-nav";

export type PortalBadge = { label: string; value: string; note?: string };
export type PortalAction = { href: string; label: string };

/**
 * The frame every signed-in page shares: a dark rail with the navigation,
 * a badge for the thing that matters most to this person, one primary
 * action, and a header with the page title. Children rise in with a
 * staggered animation (see .stage in globals.css).
 */
export function PortalShell({
  eyebrow,
  title,
  description,
  nav,
  idleMinutes,
  brand,
  badge,
  action,
  header,
  wide = false,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  nav?: PortalNavItem[];
  idleMinutes?: number;
  brand?: string;
  badge?: PortalBadge | null;
  action?: PortalAction | null;
  header?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  const railTitle = brand ?? eyebrow;
  return (
    <div className={`mx-auto px-4 py-6 md:px-6 md:py-8 ${wide ? "max-w-[90rem]" : "max-w-7xl"}`}>
      {idleMinutes ? <StaffIdleLogout minutes={idleMinutes} /> : null}
      <div className="grid min-w-0 gap-6 lg:grid-cols-[15rem_1fr]">
        <aside className="felt-rail min-w-0 overflow-hidden rounded-3xl p-4 text-white lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto lg:p-5">
          <div className="flex items-center justify-between gap-3 lg:block">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.18em] text-coin uppercase">FinNova Relief</p>
              <p className="mt-1 text-lg font-semibold tracking-tight">{railTitle}</p>
            </div>
            {badge ? (
              <div className="coin-ring rounded-2xl bg-white/5 px-3 py-2 text-right lg:mt-5 lg:text-left">
                <p className="text-[11px] tracking-[0.14em] text-white/60 uppercase">{badge.label}</p>
                <p className="coin-text text-xl font-semibold leading-tight">{badge.value}</p>
                {badge.note ? <p className="text-xs text-white/70">{badge.note}</p> : null}
              </div>
            ) : null}
          </div>
          {nav && nav.length > 0 ? <PortalNav items={nav} layoutKey={nav[0]?.href ?? "portal"} /> : null}
          {action ? (
            <Link
              href={action.href}
              className="mt-5 hidden w-full items-center justify-center rounded-full bg-coin px-4 py-2.5 text-sm font-semibold text-felt transition hover:brightness-110 lg:inline-flex"
            >
              {action.label}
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
            {header}
            {action ? (
              <Link
                href={action.href}
                className="inline-flex items-center justify-center rounded-full bg-emerald px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-bright lg:hidden"
              >
                {action.label}
              </Link>
            ) : null}
          </header>
          <div className="stage mt-6 min-w-0 space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
