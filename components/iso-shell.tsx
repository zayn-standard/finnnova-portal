import type { ReactNode } from "react";
import { PortalShell } from "@/components/portal-shell";
import { getPortalSession } from "@/lib/auth/session";
import { ISO_ACCOUNT_NAV, ISO_NAV } from "@/lib/portal-nav";

/**
 * The partner portal frame: the shared shell with the ISO rail, the level
 * badge, "Submit a deal" within reach on every screen, and the partner's
 * name opening their own pages (Profile, W-9, Payout info) plus log out.
 */
export async function IsoShell({
  title,
  eyebrow = "Partner portal",
  description,
  level,
  action,
  partnerName,
  children,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  level?: { name: string; rate: number } | null;
  action?: { href: string; label: string } | null;
  /** The partner's name for the account menu. Defaults to the signed-in name. */
  partnerName?: string | null;
  children: ReactNode;
}) {
  const name = partnerName?.trim() || (await getPortalSession())?.fullName?.trim() || "Account";
  return (
    <PortalShell
      eyebrow={eyebrow}
      title={title}
      description={description}
      nav={ISO_NAV}
      brand="Partner floor"
      badge={level ? { label: "Level", value: level.name, note: `${Math.round(level.rate * 100)}% of collected fees` } : null}
      action={action === undefined ? { href: "/iso/deals/new", label: "Submit a deal" } : action}
      account={{ name, items: ISO_ACCOUNT_NAV }}
    >
      {children}
    </PortalShell>
  );
}
