import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadScoreboard, monthLabel } from "@/lib/data/partner-desk";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";

export const metadata = { title: "Scoreboard" };

const DESK_ROLES = ["admin", "staff", "team_lead"];

export default async function StaffScoreboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await getPortalSession();
  if (!session || !DESK_ROLES.includes(session.role)) {
    redirect("/login");
  }
  const params = await searchParams;
  const requested = Array.isArray(params.month) ? params.month[0] : params.month;
  const { rows, months, managers } = await loadScoreboard();
  const month = months.includes(requested ?? "") ? (requested as string) : months[0];
  const shown = rows.filter((row) => row.month === month).sort((a, b) => b.enrolled - a.enrolled || b.dealsSent - a.dealsSent || b.conversations - a.conversations);
  const totals = shown.reduce(
    (sum, row) => ({
      partnersAssigned: sum.partnersAssigned + row.partnersAssigned,
      callsLogged: sum.callsLogged + row.callsLogged,
      conversations: sum.conversations + row.conversations,
      dealsSent: sum.dealsSent + row.dealsSent,
      enrolled: sum.enrolled + row.enrolled,
    }),
    { partnersAssigned: 0, callsLogged: 0, conversations: 0, dealsSent: 0, enrolled: 0 },
  );

  return (
    <PortalShell
      eyebrow="Partners"
      title="Scoreboard"
      description="By manager, by month. Deals and enrollments count the partners each manager looks after. Calls are what they logged."
      nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}
      brand={session.role === "admin" ? "Admin desk" : "Staff desk"}
      badge={{ label: "Enrolled", value: String(totals.enrolled), note: monthLabel(month) }}
      action={{ href: "/staff/calls", label: "Today's calls" }}
      idleMinutes={30}
    >
      <nav aria-label="Month" className="flex flex-wrap gap-2">
        {months.map((key) => (
          <a
            key={key}
            href={`/staff/scoreboard?month=${key}`}
            aria-current={key === month ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${key === month ? "bg-emerald text-white" : "border border-line bg-card text-ink hover:bg-cream"}`}
          >
            {monthLabel(key)}
          </a>
        ))}
      </nav>
      {managers.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">Add a partner manager and their numbers show up here.</p>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-line bg-card">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="text-[11px] tracking-[0.14em] text-muted uppercase">
              <tr className="border-b border-line">
                <th className="px-5 py-3 font-semibold">Manager</th>
                <th className="px-3 py-3 text-right font-semibold">New partners</th>
                <th className="px-3 py-3 text-right font-semibold">Calls logged</th>
                <th className="px-3 py-3 text-right font-semibold">Conversations</th>
                <th className="px-3 py-3 text-right font-semibold">Deals sent</th>
                <th className="px-5 py-3 text-right font-semibold">Enrolled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line tabular-nums">
              {shown.map((row) => (
                <tr key={row.managerId}>
                  <td className="px-5 py-3 font-semibold text-ink">{row.managerName}</td>
                  <td className="px-3 py-3 text-right text-ink">{row.partnersAssigned}</td>
                  <td className="px-3 py-3 text-right text-ink">{row.callsLogged}</td>
                  <td className="px-3 py-3 text-right text-ink">{row.conversations}</td>
                  <td className="px-3 py-3 text-right text-ink">{row.dealsSent}</td>
                  <td className="px-5 py-3 text-right font-semibold text-ink">{row.enrolled}</td>
                </tr>
              ))}
              <tr className="bg-cream/60">
                <td className="px-5 py-3 font-semibold text-ink">Everyone</td>
                <td className="px-3 py-3 text-right text-ink">{totals.partnersAssigned}</td>
                <td className="px-3 py-3 text-right text-ink">{totals.callsLogged}</td>
                <td className="px-3 py-3 text-right text-ink">{totals.conversations}</td>
                <td className="px-3 py-3 text-right text-ink">{totals.dealsSent}</td>
                <td className="px-5 py-3 text-right font-semibold text-ink">{totals.enrolled}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted">A conversation is a call logged as answered or booked. Enrollment counts the month the client enrolled.</p>
    </PortalShell>
  );
}
