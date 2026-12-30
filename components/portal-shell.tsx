import Link from "next/link";
import type { ReactNode } from "react";
import { Eyebrow } from "@/components/ui";
import { StaffIdleLogout } from "@/components/staff-idle-logout";

export function PortalShell({
  eyebrow,
  title,
  description,
  nav,
  idleMinutes,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  nav?: Array<{ href: string; label: string }>;
  idleMinutes?: number;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-6 md:py-10">
      {idleMinutes ? <StaffIdleLogout minutes={idleMinutes} /> : null}
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">{title}</h1>
      {description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{description}</p> : null}
      {nav && nav.length > 0 ? (
        <nav className="mt-5 flex flex-wrap gap-1 border-b border-line pb-3">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-2.5 py-1.5 text-sm text-ink hover:bg-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
      <div className="mt-6 space-y-5">{children}</div>
    </main>
  );
}
