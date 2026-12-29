import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoGame } from "@/lib/data/iso-game";
import { formatUsd } from "@/lib/format";

export const metadata = { title: "ISO leaderboard" };

export default async function IsoLeaderboardPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const game = await loadIsoGame(session.isoId);
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-12">
      <p className="text-sm tracking-[0.18em] text-gold uppercase">ISO portal</p>
      <h1 className="mt-2 font-serif text-4xl text-navy">Leaderboard</h1>
      <p className="text-muted">Display names only. Merchant names, debts, and files are not shown.</p>
      {(
        [
          ["This month", game?.leaderboardMonth ?? []],
          ["All time", game?.leaderboardAllTime ?? []],
        ] as Array<[string, Array<{ displayName: string; enrolledDebt: number; activeEnrollments: number }>]>
      ).map(([title, rows]) => (
        <section key={title} className="rounded-sm border border-line bg-card p-5">
          <h2 className="font-serif text-2xl text-navy">{title}</h2>
          <ol className="mt-3 space-y-2 text-sm">
            {rows.map((row, index) => (
              <li key={`${row.displayName}-${index}`}>
                {index + 1}. {row.displayName} · {formatUsd(row.enrolledDebt)} enrolled · {row.activeEnrollments} active
              </li>
            ))}
          </ol>
        </section>
      ))}
    </main>
  );
}
