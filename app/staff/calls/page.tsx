import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadCallList, managerForProfile } from "@/lib/data/partner-desk";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";
import { CallListCard, ManagerFilter } from "@/components/staff-partners";

export const metadata = { title: "Call list" };

const DESK_ROLES = ["admin", "staff", "team_lead"];

export default async function StaffCallListPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await getPortalSession();
  if (!session || !DESK_ROLES.includes(session.role)) {
    redirect("/login");
  }
  const params = await searchParams;
  const requested = Array.isArray(params.manager) ? params.manager[0] : params.manager;
  const mine = await managerForProfile(session.userId);
  const preliminary = await loadCallList(null);
  const managerId = requested === "all" ? null : requested && preliminary.managers.some((manager) => manager.id === requested) ? requested : (mine?.id ?? null);
  const items = managerId ? preliminary.items.filter((item) => item.managerId === managerId) : preliminary.items;
  const who = managerId ? preliminary.managers.find((manager) => manager.id === managerId)?.displayName : null;

  return (
    <PortalShell
      eyebrow="Partners"
      title="Today's calls"
      description={`${who ? `${who}'s list` : "Everyone's list"}. New partners first, then the ones who never sent a deal, then the quiet ones. Partners who sent a deal in the last two weeks are left off.`}
      nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}
      brand={session.role === "admin" ? "Admin desk" : "Staff desk"}
      badge={{ label: "To call", value: String(items.length), note: who ?? "All managers" }}
      action={{ href: "/staff/partners", label: "All partners" }}
      idleMinutes={30}
    >
      <ManagerFilter managers={preliminary.managers} current={managerId} basePath="/staff/calls" extra={{ manager: "all" }} />
      {items.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">Nothing due today. Partners come back here when their next touch is due.</p>
      ) : (
        <ul className="space-y-4">
          {items.map((item) => (
            <CallListCard key={item.id} item={item} />
          ))}
        </ul>
      )}
    </PortalShell>
  );
}
