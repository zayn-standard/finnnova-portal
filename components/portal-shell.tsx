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
    <main className="mx-auto max-w-6xl px-4 py-10 md:px-6 md:py-12">
      {idleMinutes ? <StaffIdleLogout minutes={idleMinutes} /> : null}
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink md:text-4xl">{title}</h1>
      {description ? <p className="mt-3 max-w-3xl text-muted">{description}</p> : null}
      {nav && nav.length > 0 ? (
        <nav className="mt-6 flex flex-wrap gap-2">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full border border-line bg-card px-3 py-1.5 text-sm text-ink hover:border-emerald"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
      <div className="mt-8 space-y-6">{children}</div>
    </main>
  );
}
