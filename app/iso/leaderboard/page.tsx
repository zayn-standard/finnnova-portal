import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoGame } from "@/lib/data/iso-game";
import { formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { ISO_NAV } from "@/lib/portal-nav";
import { LeaderboardOptIn } from "@/components/leaderboard-opt-in";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = { title: "ISO leaderboard" };

export default async function IsoLeaderboardPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const game = await loadIsoGame(session.isoId);
  let displayName = "";
  let optedIn = false;
  if (!isDemoMode() && session.isoId) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("isos")
      .select("display_name, leaderboard_opt_in")
      .eq("id", session.isoId)
      .maybeSingle();
    displayName = data?.display_name ?? "";
    optedIn = Boolean(data?.leaderboard_opt_in);
  }
  return (
    <PortalShell
      eyebrow="ISO portal"
      title="Leaderboard"
      description="Display names only. Merchant names, debts, and files are not shown."
      nav={ISO_NAV}
    >
      {session.role === "iso" ? (
        <LeaderboardOptIn displayName={displayName} optedIn={optedIn} />
      ) : null}
      {(
        [
          ["This month", game?.leaderboardMonth ?? []],
          ["All time", game?.leaderboardAllTime ?? []],
        ] as Array<[string, Array<{ displayName: string; enrolledDebt: number; activeEnrollments: number }>]>
      ).map(([title, rows]) => (
        <section key={title} className="rounded-2xl border border-line bg-card p-5">
          <h2 className="font-semibold text-2xl text-navy">{title}</h2>
          <ol className="mt-3 space-y-2 text-sm">
            {rows.map((row, index) => (
              <li key={`${row.displayName}-${index}`}>
                {index + 1}. {row.displayName} · {formatUsd(row.enrolledDebt)} enrolled · {row.activeEnrollments} active
              </li>
            ))}
          </ol>
        </section>
      ))}
    </PortalShell>
  );
}
