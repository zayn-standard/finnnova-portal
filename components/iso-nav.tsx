"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS: Record<string, string> = {
  "/iso/dashboard": "M3 11.5 12 4l9 7.5M5 10v10h5v-6h4v6h5V10",
  "/iso/files": "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z",
  "/iso/deals/new": "M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0M14 5v4M8 10v4M16 15v4",
  "/iso/commissions": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v10m3-7.5c0-1.4-1.3-2.5-3-2.5s-3 .9-3 2 1.3 1.8 3 2 3 .9 3 2.2-1.3 2.3-3 2.3-3-1.1-3-2.5",
  "/iso/leaderboard": "M8 21h8m-4-4v4M6 3h12v5a6 6 0 0 1-12 0V3ZM6 5H3v2a4 4 0 0 0 4 4M18 5h3v2a4 4 0 0 1-4 4",
  "/iso/resources": "M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5Zm4 2h8M8 11h8M8 15h5",
  "/iso/documents": "M7 3h7l5 5v13H7V3Zm7 0v5h5M10 13h6M10 17h6",
};

export function IsoNav({ items }: { items: Array<{ href: string; label: string }> }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Partner portal" className="mt-4 flex min-w-0 gap-1 overflow-x-auto pb-1 lg:mt-6 lg:flex-col lg:overflow-visible lg:pb-0">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition ${
              active ? "bg-white/10 font-semibold text-white" : "text-white/70 hover:bg-white/5 hover:text-white"
            }`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-4 w-4 ${active ? "text-coin" : "text-white/50"}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={ICONS[item.href] ?? "M4 12h16"} />
            </svg>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
