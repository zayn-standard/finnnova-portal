import type { ReactNode } from "react";
import { PortalShell } from "@/components/portal-shell";
import { ISO_NAV } from "@/lib/portal-nav";

/** The partner portal frame: the shared shell with the ISO rail and level badge. */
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
  return (
    <PortalShell
      eyebrow={eyebrow}
      title={title}
      description={description}
      nav={ISO_NAV}
      brand="Partner floor"
      badge={level ? { label: "Level", value: level.name, note: `${Math.round(level.rate * 100)}% of collected fees` } : null}
      action={action === undefined ? { href: "/iso/deals/new", label: "Submit a deal" } : action}
    >
      {children}
    </PortalShell>
  );
}
