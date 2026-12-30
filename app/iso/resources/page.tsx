import { redirect } from "next/navigation";
import { IsoTrainingQuiz } from "@/components/admin-program-forms";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { loadIsoProgress } from "@/lib/data/iso-progress";
import { loadIsoGame } from "@/lib/data/iso-game";
import { IsoShell } from "@/components/iso-shell";

export const metadata = { title: "Resources" };

export default async function IsoResourcesPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const [store, progress, game] = await Promise.all([getPhase2Store(), loadIsoProgress(session.isoId), loadIsoGame(session.isoId)]);
  return (
    <IsoShell
      eyebrow="Resources"
      title="Scripts, guides, and training"
      description="Admin uploads the materials. Product training unlocks level-ups."
      level={game ? { name: game.levelName, rate: game.commissionRate } : null}
    >
      <div className="grid gap-5 lg:grid-cols-[1fr_0.9fr]">
        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Materials</h2>
          {store.resources.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
              Nothing uploaded yet. Scripts, guides, and marketing pieces show here as admin adds them.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line text-sm">
              {store.resources.map((resource) => (
                <li key={resource.id} className="flex items-center justify-between gap-3 py-3">
                  <p className="font-semibold text-ink">{resource.title}</p>
                  <span className="rounded-full bg-cream px-2.5 py-1 text-xs font-semibold capitalize text-muted">{resource.resourceType}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={`rounded-3xl p-6 ${progress?.trainingCompleted ? "border border-line bg-card" : "felt text-white"}`}>
          <p className={`text-[11px] font-semibold tracking-[0.18em] uppercase ${progress?.trainingCompleted ? "text-emerald" : "text-coin"}`}>Product training</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">{progress?.trainingCompleted ? "Training complete" : "Unlock your next level"}</h2>
          <p className={`mt-2 text-sm ${progress?.trainingCompleted ? "text-muted" : "text-white/75"}`}>
            Level-ups apply only after this training is complete, unless admin turns the gate off.
          </p>
          {progress?.trainingCompleted ? null : (
            <div className="mt-4 rounded-2xl bg-white p-4 text-ink">
              <IsoTrainingQuiz />
            </div>
          )}
        </section>
      </div>
    </IsoShell>
  );
}
