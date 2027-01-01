import type { ReactNode } from "react";
import Link from "next/link";
import { AccountMenu } from "@/components/account-menu";
import { TeamBell } from "@/components/team-bell";
import { PortalNav } from "@/components/portal-nav";
import { LinkPending } from "@/components/link-pending";
import { StaffIdleLogout } from "@/components/staff-idle-logout";
import type { PortalNavItem } from "@/lib/portal-nav";

export type PortalBadge = { label: string; value: string; note?: string };
export type PortalAction = { href: string; label: string };
export type PortalAccount = { name: string; items: PortalNavItem[]; logoutHref?: string };

/**
 * The frame every signed-in page shares: a dark rail with the navigation,
 * a badge for the thing that matters most to this person, one primary
 * action that stays within reach on every screen size, an optional account
 * menu under the person's name, and a header with the page title. Children
 * rise in with a staggered animation (see .stage in globals.css).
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
  account,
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
  account?: PortalAccount | null;
  header?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  const railTitle = brand ?? (eyebrow === "Admin" ? "Admin desk" : eyebrow === "Staff" ? "Staff desk" : eyebrow);
  // The team bell rides with the Partners desk: staff, team leads and admin have it in their nav.
  const showBell = Boolean(nav?.some((item) => item.href === "/staff/partners"));
  const showTopBar = Boolean(action || account || showBell);
  return (
    <div className={`mx-auto px-4 py-6 md:px-6 md:py-8 ${wide ? "max-w-[90rem]" : "max-w-7xl"}`}>
      {idleMinutes ? <StaffIdleLogout minutes={idleMinutes} /> : null}
      {showTopBar ? (
        <div className="sticky top-0 z-30 -mx-4 -mt-6 mb-4 flex items-center justify-between gap-3 bg-background px-4 py-3 md:-mx-6 md:-mt-8 md:px-6 lg:hidden">
          <p className="hidden min-w-0 truncate text-[11px] font-semibold tracking-[0.18em] text-emerald uppercase sm:block">{railTitle}</p>
          <div className="flex shrink-0 items-center gap-2">
            {showBell ? <TeamBell /> : null}
            {account ? <AccountMenu name={account.name} items={account.items} logoutHref={account.logoutHref} /> : null}
            {action ? (
              <Link
                href={action.href}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-bright"
              >
                {action.label}
                <LinkPending />
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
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
          {action ? (
            <Link
              href={action.href}
              className="mt-5 hidden w-full items-center justify-center gap-2 rounded-full bg-coin px-4 py-2.5 text-sm font-semibold text-felt transition hover:brightness-110 lg:inline-flex"
            >
              {action.label}
              <LinkPending />
            </Link>
          ) : null}
          {nav && nav.length > 0 ? <PortalNav items={nav} layoutKey={nav[0]?.href ?? "portal"} /> : null}
        </aside>
        <main className="min-w-0">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-[0.16em] text-emerald uppercase">{eyebrow}</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink md:text-4xl">{title}</h1>
              {description ? <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{description}</p> : null}
            </div>
            {header || account || showBell ? (
              <div className="flex flex-wrap items-center gap-3">
                {header}
                {showBell ? (
                  <div className="hidden lg:block">
                    <TeamBell />
                  </div>
                ) : null}
                {account ? (
                  <div className="hidden lg:block">
                    <AccountMenu name={account.name} items={account.items} logoutHref={account.logoutHref} />
                  </div>
                ) : null}
              </div>
            ) : null}
          </header>
          <div className="stage mt-6 min-w-0 space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
