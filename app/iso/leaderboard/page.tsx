import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoGame } from "@/lib/data/iso-game";
import { formatUsd } from "@/lib/format";
import { IsoShell } from "@/components/iso-shell";
import { LeaderboardOptIn } from "@/components/leaderboard-opt-in";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = { title: "Leaderboard" };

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
  const boards = [
    ["This month", game?.leaderboardMonth ?? []],
    ["All time", game?.leaderboardAllTime ?? []],
  ] as Array<[string, Array<{ displayName: string; enrolledDebt: number; activeEnrollments: number }>]>;
  return (
    <IsoShell
      eyebrow="Leaderboard"
      title="Who is on the board"
      description="Display names only. Merchant names, debts, and files are never shown."
      level={game ? { name: game.levelName, rate: game.commissionRate } : null}
    >
      {session.role === "iso" ? <LeaderboardOptIn displayName={displayName} optedIn={optedIn} /> : null}
      <div className="grid gap-5 lg:grid-cols-2">
        {boards.map(([title, rows]) => {
          const top = rows.reduce((max, row) => Math.max(max, row.enrolledDebt), 0);
          return (
            <section key={title} className="felt rounded-3xl p-6 text-white">
              <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
              <ol className="mt-4 space-y-3">
                {rows.length === 0 ? <li className="text-sm text-white/70">Nobody is on the board yet.</li> : null}
                {rows.map((row, index) => (
                  <li key={`${row.displayName}-${index}`} className="flex items-center gap-3">
                    <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${index === 0 ? "bg-coin text-felt" : "bg-white/10 text-white"}`}>
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="truncate font-semibold">{row.displayName}</p>
                        <p className="text-sm text-white/70">
                          {formatUsd(row.enrolledDebt)} · {row.activeEnrollments} active
                        </p>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full bg-gradient-to-r from-emerald-bright to-coin" style={{ width: `${top > 0 ? Math.max(4, Math.round((row.enrolledDebt / top) * 100)) : 4}%` }} />
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
    </IsoShell>
  );
}
