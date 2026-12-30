"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LOGIN_DOOR_COPY, LOGIN_DOORS } from "@/lib/auth/login-doors";
import { learnNavLabel } from "@/lib/marketing/learn-label";

const LINKS = [
  { href: "/learn", label: "learn" },
  { href: "/who-we-help", label: "Who we help" },
  { href: "/fees-and-risks", label: "Fees and risks" },
  { href: "/iso", label: "Partners" },
  { href: "/careers", label: "Careers" },
  { href: "/book", label: "Book a call" },
];

export function SiteNav({
  portalHref,
  portalLabel,
  signedIn,
}: {
  portalHref: string;
  portalLabel: string;
  signedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const pathname = usePathname();
  const links = LINKS.map((link) =>
    link.href === "/learn" ? { ...link, label: learnNavLabel(pathname) } : link,
  );

  return (
    <div className="flex items-center gap-3">
      <nav className="hidden items-center gap-5 text-sm md:flex">
        {links.map((link) => (
          <Link key={link.href} href={link.href} className="text-[#122033]/70 hover:text-[#122033]">
            {link.label}
          </Link>
        ))}
        {signedIn ? (
          <Link
            href={portalHref}
            className="rounded-full border border-[#e4ddd2] px-3 py-1.5 text-[#122033] hover:bg-[#f6f4ef]"
          >
            {portalLabel}
          </Link>
        ) : (
          <div className="relative">
            <button
              type="button"
              className="rounded-full border border-[#e4ddd2] px-3 py-1.5 text-[#122033] hover:bg-[#f6f4ef]"
              aria-expanded={loginOpen}
              onClick={() => setLoginOpen((value) => !value)}
            >
              Log in
            </button>
            {loginOpen ? (
              <div className="absolute right-0 mt-2 w-64 rounded-3xl border border-line bg-white p-2 shadow-[var(--shadow)]">
                {LOGIN_DOORS.map((door) => (
                  <Link
                    key={door}
                    href={`/login?as=${LOGIN_DOOR_COPY[door].query}`}
                    className="block rounded-2xl px-3 py-2 hover:bg-cream"
                    onClick={() => setLoginOpen(false)}
                  >
                    <span className="block font-medium text-ink">{LOGIN_DOOR_COPY[door].title}</span>
                    <span className="block text-xs text-muted">{LOGIN_DOOR_COPY[door].detail}</span>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </nav>
      <button
        type="button"
        className="rounded-full border border-line px-3 py-1.5 text-sm md:hidden"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Menu
      </button>
      {open ? (
        <div className="absolute top-full right-4 left-4 mt-2 rounded-3xl border border-line bg-white p-4 text-ink shadow-[var(--shadow)] md:hidden">
          <div className="flex flex-col gap-3 text-sm">
            {links.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
                {link.label}
              </Link>
            ))}
            {signedIn ? (
              <Link href={portalHref} onClick={() => setOpen(false)}>
                {portalLabel}
              </Link>
            ) : (
              <>
                <p className="pt-2 text-xs font-semibold tracking-wide text-muted uppercase">Log in</p>
                {LOGIN_DOORS.map((door) => (
                  <Link
                    key={door}
                    href={`/login?as=${door}`}
                    onClick={() => setOpen(false)}
                  >
                    {LOGIN_DOOR_COPY[door].title}
                  </Link>
                ))}
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
