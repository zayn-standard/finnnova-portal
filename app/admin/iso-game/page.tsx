import Link from "next/link";
import { redirect } from "next/navigation";
import { AwardBadgeForm, ChallengeForm, LevelEditForm, PerkEditForm } from "@/components/admin-iso-game-forms";
import { getPortalSession } from "@/lib/auth/session";
import { listAdminIsoGame } from "@/lib/data/iso-game";
import { formatPercent } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV } from "@/lib/portal-nav";

export const metadata = { title: "ISO game admin" };

const PANEL = "rounded-2xl border border-line bg-card p-5";
const SUMMARY = "cursor-pointer font-medium text-ink";

// Two starting levels share the display name "Partner", so each needs its own note.
const LEVEL_NOTES: Record<string, string> = {
  standard: "Where a new partner signs up.",
  starting_offer: "Below the first level-up. The partner's own agreed rate is what pays.",
  founding: "Partners you add by hand as founding.",
};

const METRIC_LABELS: Record<string, string> = {
  active_enrollments: "active files",
  enrolled_debt: "enrolled debt",
  submissions: "submissions",
};

function formatDay(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/New_York",
  });
}

export default async function AdminIsoGamePage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }
  const game = await listAdminIsoGame();
  const levels = Object.entries(game.levels)
    .map(([code, level]) => ({
      code,
      ...(level as { displayName: string; commissionRate: number; threshold: number | null }),
    }))
    .sort((a, b) => (a.threshold ?? 0) - (b.threshold ?? 0) || a.commissionRate - b.commissionRate);
  const now = new Date();
  const running = game.challenges.filter((challenge) => new Date(challenge.endsAt) >= now);

  return (
    <PortalShell
      eyebrow="Admin"
      title="Partner levels and rewards"
      description="Partners level up as their files become active. Badges, challenges, and wheel perks are recognition only and never pay cash. Cash bonuses live under Spiffs."
      nav={ADMIN_NAV}
    >
      <section className={PANEL}>
        <h2 className="text-xl font-semibold">Levels</h2>
        <p className="mt-1 text-sm text-muted">
          A file is active when the merchant is enrolled and has a cleared payment. To change one partner&apos;s starting rate, use{" "}
          <Link href="/admin/isos" className="text-emerald underline">ISO rates</Link>.
        </p>
        <ul className="mt-3 divide-y divide-line">
          {levels.map((level) => {
            const startingLevel = !level.threshold;
            const count = game.isos.filter((iso) => iso.tierCode === level.code).length;
            return (
              <li key={level.code} className="py-3">
                <details>
                  <summary className={SUMMARY}>
                    {level.displayName} · {formatPercent(level.commissionRate)} ·{" "}
                    {startingLevel ? "starting level" : `${level.threshold}+ active files`}
                    <span className="font-normal text-muted">
                      {" "}· {count} {count === 1 ? "partner" : "partners"}
                      {LEVEL_NOTES[level.code] ? ` · ${LEVEL_NOTES[level.code]}` : ""}
                    </span>
                  </summary>
                  {startingLevel ? (
                    <p className="mt-2 text-sm text-muted">
                      Changing the rate here updates this list only. It does not change what any partner is paid.
                    </p>
                  ) : null}
                  <LevelEditForm
                    code={level.code}
                    displayName={level.displayName}
                    commissionRate={level.commissionRate}
                    threshold={level.threshold}
                    startingLevel={startingLevel}
                  />
                </details>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={PANEL}>
        <h2 className="text-xl font-semibold">Partners ({game.isos.length})</h2>
        {game.isos.length === 0 ? <p className="mt-2 text-sm text-muted">No partners yet.</p> : null}
        <ul className="mt-3 max-h-96 divide-y divide-line overflow-y-auto text-sm">
          {game.isos.map((iso) => (
            <li key={iso.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span className="font-medium text-ink">{iso.displayName}</span>
              <span className="text-muted">
                {iso.levelName} · {formatPercent(iso.commissionRate)} · {iso.activeEnrollmentCount} active
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className={PANEL}>
          <h2 className="text-xl font-semibold">Challenges</h2>
          {running.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing is running right now.</p> : null}
          <ul className="mt-2 space-y-2 text-sm">
            {running.map((challenge) => (
              <li key={challenge.id}>
                <span className="font-medium text-ink">{challenge.title}</span>
                <span className="text-muted">
                  {" "}· {challenge.metric === "enrolled_debt" ? "$" : ""}
                  {challenge.target.toLocaleString("en-US")} {METRIC_LABELS[challenge.metric] ?? challenge.metric} · ends{" "}
                  {formatDay(challenge.endsAt)}
                  {challenge.rewardText ? ` · ${challenge.rewardText}` : ""}
                </span>
              </li>
            ))}
          </ul>
          <details className="mt-4">
            <summary className={SUMMARY}>New challenge</summary>
            <ChallengeForm />
          </details>
        </section>

        <section className={PANEL}>
          <h2 className="text-xl font-semibold">Badges</h2>
          <p className="mt-1 text-sm text-muted">
            Partners earn these automatically. Award one by hand only when the system missed it.
          </p>
          <details className="mt-4">
            <summary className={SUMMARY}>Award a badge by hand</summary>
            <AwardBadgeForm isos={game.isos} badges={game.badges} />
          </details>
        </section>
      </div>

      <section className={PANEL}>
        <h2 className="text-xl font-semibold">Wheel perks</h2>
        <p className="mt-1 text-sm text-muted">
          A partner gets a spin at set milestones and lands on one of these at random. Your team delivers it.
        </p>
        <ul className="mt-3 divide-y divide-line">
          {game.perks.map((perk) => (
            <li key={perk.code} className="py-3">
              <details>
                <summary className={SUMMARY}>
                  {perk.name}
                  <span className="font-normal text-muted"> · {perk.description}</span>
                </summary>
                <PerkEditForm code={perk.code} name={perk.name} description={perk.description} />
              </details>
            </li>
          ))}
        </ul>
      </section>
    </PortalShell>
  );
}
