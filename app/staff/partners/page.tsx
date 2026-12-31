import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadPartnerDesk, managerForProfile } from "@/lib/data/partner-desk";
import { SEGMENT_ORDER, type PartnerSegment } from "@/lib/partners/cadence";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";
import { ManagerFilter, PartnerTable, SegmentTabs } from "@/components/staff-partners";

export const metadata = { title: "Partners" };

const DESK_ROLES = ["admin", "staff", "team_lead"];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function StaffPartnersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await getPortalSession();
  if (!session || !DESK_ROLES.includes(session.role)) {
    redirect("/login");
  }
  const params = await searchParams;
  const segmentParam = first(params.segment);
  const segment: PartnerSegment | "all" = (SEGMENT_ORDER as string[]).includes(segmentParam ?? "") ? (segmentParam as PartnerSegment) : "all";
  const [{ partners, managers }, mine] = await Promise.all([loadPartnerDesk(), managerForProfile(session.userId)]);
  const managerParam = first(params.manager);
  // A manager lands on their own partners; "all" shows everyone's.
  const managerId = managerParam === "all" ? null : managerParam && managers.some((manager) => manager.id === managerParam) ? managerParam : (mine?.id ?? null);
  const scoped = managerId ? partners.filter((partner) => partner.managerId === managerId) : partners;
  const counts = Object.fromEntries([
    ["all", scoped.length],
    ...SEGMENT_ORDER.map((key) => [key, scoped.filter((partner) => partner.segment === key).length]),
  ]) as Record<PartnerSegment | "all", number>;
  const shown = (segment === "all" ? scoped : scoped.filter((partner) => partner.segment === segment)).sort((a, b) => {
    const order = SEGMENT_ORDER.indexOf(a.segment) - SEGMENT_ORDER.indexOf(b.segment);
    if (order !== 0) return order;
    return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
  });
  const neverSent = scoped.filter((partner) => partner.segment === "never_sent").length;

  return (
    <PortalShell
      eyebrow="Partners"
      title="Partners"
      description="Every partner, where they stand, and what they need next. Open one for the whole picture."
      nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}
      brand={session.role === "admin" ? "Admin desk" : "Staff desk"}
      badge={{ label: "Never sent", value: String(neverSent), note: `${scoped.length} ${scoped.length === 1 ? "partner" : "partners"}` }}
      action={{ href: "/staff/calls", label: "Today's calls" }}
      idleMinutes={30}
      wide
    >
      <div className="flex flex-col gap-4">
        <SegmentTabs counts={counts} current={segment} managerId={managerId} />
        <ManagerFilter managers={managers} current={managerId} basePath="/staff/partners" extra={segment === "all" ? { manager: "all" } : { segment, manager: "all" }} />
      </div>
      <PartnerTable partners={shown} />
    </PortalShell>
  );
}
