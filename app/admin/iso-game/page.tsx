import { redirect } from "next/navigation";
import { AwardBadgeForm, ChallengeForm, LevelEditForm, PerkEditForm } from "@/components/admin-iso-game-forms";
import { getPortalSession } from "@/lib/auth/session";
import { listAdminIsoGame } from "@/lib/data/iso-game";
import { formatPercent } from "@/lib/format";

export const metadata = { title: "ISO game admin" };

export default async function AdminIsoGamePage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }
  const game = await listAdminIsoGame();
  return (
    <main className="mx-auto max-w-4xl space-y-8 px-6 py-12">
      <div>
        <p className="text-sm tracking-[0.18em] text-gold uppercase">Admin</p>
        <h1 className="mt-2 font-serif text-4xl text-navy">ISO levels, badges, and challenges</h1>
        <p className="mt-3 text-muted">
          Level names, thresholds, badge rules, and wheel perks are database settings.
          Awards and tier changes are audit-logged. Wheel perks are text only and never pay cash.
        </p>
      </div>
      <section className="rounded-sm border border-line bg-card p-5">
        <h2 className="font-serif text-2xl text-navy">ISOs by level</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {game.isos.map((iso) => (
            <li key={iso.id}>
              {iso.displayName} · {iso.levelName} · {formatPercent(iso.commissionRate)} · {iso.activeEnrollmentCount} active
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-sm border border-line bg-card p-5">
        <h2 className="font-serif text-2xl text-navy">Levels</h2>
        {Object.entries(game.levels).map(([code, level]) => {
          const row = level as { displayName: string; commissionRate: number; threshold: number | null };
          return (
            <LevelEditForm
              key={code}
              code={code}
              displayName={row.displayName}
              commissionRate={row.commissionRate}
              threshold={row.threshold}
            />
          );
        })}
      </section>
      <section className="rounded-sm border border-line bg-card p-5">
        <h2 className="font-serif text-2xl text-navy">Award a badge</h2>
        <AwardBadgeForm isos={game.isos} badges={game.badges} />
      </section>
      <section className="rounded-sm border border-line bg-card p-5">
        <h2 className="font-serif text-2xl text-navy">Monthly challenge</h2>
        <ChallengeForm />
      </section>
      <section className="space-y-4">
        <h2 className="font-serif text-2xl text-navy">Wheel perks</h2>
        {game.perks.map((perk) => (
          <article key={perk.code} className="rounded-sm border border-line bg-card p-5">
            <PerkEditForm code={perk.code} name={perk.name} description={perk.description} />
          </article>
        ))}
      </section>
    </main>
  );
}
