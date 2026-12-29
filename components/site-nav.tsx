"use client";

import Link from "next/link";
import { useState } from "react";

const LINKS = [
  { href: "/learn", label: "Understand MCAs" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/qualify", label: "Qualify" },
  { href: "/iso", label: "ISO partners" },
  { href: "/faq", label: "FAQ" },
];

export function SiteNav({
  portalHref,
  portalLabel,
}: {
  portalHref: string;
  portalLabel: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <nav className="hidden items-center gap-5 text-sm md:flex">
        {LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="text-white/80 hover:text-white">
            {link.label}
          </Link>
        ))}
        <Link
          href={portalHref}
          className="rounded-full border border-white/20 px-3 py-1.5 text-white hover:bg-white/10"
        >
          {portalLabel}
        </Link>
      </nav>
      <button
        type="button"
        className="rounded-full border border-white/20 px-3 py-1.5 text-sm md:hidden"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Menu
      </button>
      {open ? (
        <div className="absolute top-full right-4 left-4 mt-2 rounded-2xl border border-white/10 bg-navy-deep p-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
                {link.label}
              </Link>
            ))}
            <Link href={portalHref} onClick={() => setOpen(false)}>
              {portalLabel}
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
