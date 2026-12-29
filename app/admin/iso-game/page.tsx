import { redirect } from "next/navigation";
import { AwardBadgeForm, ChallengeForm, LevelEditForm, PerkEditForm } from "@/components/admin-iso-game-forms";
import { getPortalSession } from "@/lib/auth/session";
import { listAdminIsoGame } from "@/lib/data/iso-game";
import { formatPercent } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV } from "@/lib/portal-nav";

export const metadata = { title: "ISO game admin" };

export default async function AdminIsoGamePage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }
  const game = await listAdminIsoGame();
  return (
    <PortalShell
      eyebrow="Admin"
      title="ISO levels, badges, and challenges"
      description="Level names, thresholds, badge rules, and wheel perks are database settings. Awards and tier changes are audit-logged. Wheel perks are text only and never pay cash."
      nav={ADMIN_NAV}
    >
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">ISOs by level</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {game.isos.map((iso) => (
            <li key={iso.id}>
              {iso.displayName} · {iso.levelName} · {formatPercent(iso.commissionRate)} · {iso.activeEnrollmentCount} active
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Levels</h2>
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
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Award a badge</h2>
        <AwardBadgeForm isos={game.isos} badges={game.badges} />
      </section>
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Monthly challenge</h2>
        <ChallengeForm />
      </section>
      <section className="space-y-4">
        <h2 className="font-semibold text-2xl text-navy">Wheel perks</h2>
        {game.perks.map((perk) => (
          <article key={perk.code} className="rounded-2xl border border-line bg-card p-5">
            <PerkEditForm code={perk.code} name={perk.name} description={perk.description} />
          </article>
        ))}
      </section>
    </PortalShell>
  );
}
