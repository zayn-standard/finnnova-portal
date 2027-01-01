"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import type { PortalNavItem } from "@/lib/portal-nav";
import { LinkPending } from "@/components/link-pending";

const ICONS: Record<string, string> = {
  "/iso/dashboard": "M3 11.5 12 4l9 7.5M5 10v10h5v-6h4v6h5V10",
  "/staff": "M3 11.5 12 4l9 7.5M5 10v10h5v-6h4v6h5V10",
  "/negotiator": "M3 11.5 12 4l9 7.5M5 10v10h5v-6h4v6h5V10",
  "/iso/files": "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z",
  "/iso/deals/new": "M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0M14 5v4M8 10v4M16 15v4",
  "/admin/deal-calculator": "M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0M14 5v4M8 10v4M16 15v4",
  "/staff/deal-calculator": "M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0M14 5v4M8 10v4M16 15v4",
  "/iso/commissions": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v10m3-7.5c0-1.4-1.3-2.5-3-2.5s-3 .9-3 2 1.3 1.8 3 2 3 .9 3 2.2-1.3 2.3-3 2.3-3-1.1-3-2.5",
  "/admin/commissions": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v10m3-7.5c0-1.4-1.3-2.5-3-2.5s-3 .9-3 2 1.3 1.8 3 2 3 .9 3 2.2-1.3 2.3-3 2.3-3-1.1-3-2.5",
  "/staff/commissions": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v10m3-7.5c0-1.4-1.3-2.5-3-2.5s-3 .9-3 2 1.3 1.8 3 2 3 .9 3 2.2-1.3 2.3-3 2.3-3-1.1-3-2.5",
  "/admin/overrides": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v10m3-7.5c0-1.4-1.3-2.5-3-2.5s-3 .9-3 2 1.3 1.8 3 2 3 .9 3 2.2-1.3 2.3-3 2.3-3-1.1-3-2.5",
  "/iso/leaderboard": "M8 21h8m-4-4v4M6 3h12v5a6 6 0 0 1-12 0V3ZM6 5H3v2a4 4 0 0 0 4 4M18 5h3v2a4 4 0 0 1-4 4",
  "/admin/iso-game": "M8 21h8m-4-4v4M6 3h12v5a6 6 0 0 1-12 0V3ZM6 5H3v2a4 4 0 0 0 4 4M18 5h3v2a4 4 0 0 1-4 4",
  "/admin/spiffs": "M12 2l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 8.3l6.1-.7L12 2Z",
  "/iso/resources": "M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5Zm4 2h8M8 11h8M8 15h5",
  "/admin/leads": "M3 6h18v12H3zM3 7l9 6 9-6",
  "/admin/state-review": "M4 4h16v16H4zM8 12l3 3 5-6",
  "/admin/esign": "M4 17c3-6 6-6 8 0s5 6 8 0M4 21h16",
  "/admin/isos": "M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0ZM4 21a8 8 0 0 1 16 0",
  "/admin/iso-agreements": "M7 3h7l5 5v13H7V3Zm7 0v5h5M10 13h6M10 17h6",
  "/admin/program": "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm8 4h2M2 12h2m8-10v2m0 16v2m6.4-14.4 1.4-1.4M4.2 19.8l1.4-1.4m0-12.8L4.2 4.2m15.6 15.6-1.4-1.4",
  "/admin/videos": "M4 6h12v12H4zM16 10l5-3v10l-5-3",
  "/admin/emails": "M3 6h18v12H3zM3 7l9 6 9-6",
  "/staff/creditors": "M3 10h18M5 10V8l7-4 7 4v2M6 10v8M10 10v8M14 10v8M18 10v8M3 18h18",
  "/negotiator/creditors": "M3 10h18M5 10V8l7-4 7 4v2M6 10v8M10 10v8M14 10v8M18 10v8M3 18h18",
};

function Icon({ href, active }: { href: string; active: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`h-4 w-4 shrink-0 ${active ? "text-coin" : "text-white/50"}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={ICONS[href] ?? "M4 12h16M4 6h16M4 18h10"} />
    </svg>
  );
}

/** The rail navigation: grouped links with an active pill that slides between them. */
export function PortalNav({ items, layoutKey = "portal" }: { items: PortalNavItem[]; layoutKey?: string }) {
  const pathname = usePathname();
  const reduced = useReducedMotion() ?? false;
  const groups: Array<{ name: string | undefined; items: PortalNavItem[] }> = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.name === item.group) last.items.push(item);
    else groups.push({ name: item.group, items: [item] });
  }
  const exact = items.some((item) => item.href === pathname);
  function isActive(item: PortalNavItem) {
    if (item.href === pathname) return true;
    if (exact) return false;
    return item.href !== "/staff" && pathname.startsWith(`${item.href}/`);
  }
  return (
    <nav aria-label="Portal" className="mt-4 flex min-w-0 gap-1 overflow-x-auto pb-1 lg:mt-6 lg:flex-col lg:overflow-visible lg:pb-0">
      {groups.map((group, groupIndex) => (
        <div key={`${group.name ?? "main"}-${groupIndex}`} className="flex shrink-0 gap-1 lg:flex-col">
          {group.name ? (
            <p className="hidden px-3 pt-3 pb-1 text-[10px] font-semibold tracking-[0.18em] text-white/40 uppercase lg:block">{group.name}</p>
          ) : null}
          {group.items.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition ${
                  active ? "font-semibold text-white" : "text-white/70 hover:bg-white/5 hover:text-white"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId={reduced ? undefined : `${layoutKey}-nav-active`}
                    className="absolute inset-0 rounded-xl bg-white/10 ring-1 ring-coin/40"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                ) : null}
                <span className="relative flex items-center gap-2.5">
                  <Icon href={item.href} active={active} />
                  {item.label}
                  <LinkPending className="ml-auto text-coin" />
                </span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
