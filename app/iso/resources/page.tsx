import { redirect } from "next/navigation";
import { IsoTrainingQuiz } from "@/components/admin-program-forms";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { loadIsoProgress } from "@/lib/data/iso-progress";

export const metadata = { title: "ISO resources" };

export default async function IsoResourcesPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
  const progress = await loadIsoProgress(session.isoId);
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="font-serif text-4xl text-navy">ISO resources</h1>
      <p className="mt-3 text-muted">
        Scripts, guides, and marketing materials. Admin uploads; ISOs download
        through signed URLs.
      </p>
      <ul className="mt-8 space-y-3">
        {store.resources.map((resource) => (
          <li key={resource.id} className="rounded-sm border border-line bg-card p-4">
            <p className="font-medium text-navy">{resource.title}</p>
            <p className="text-sm capitalize text-muted">{resource.resourceType}</p>
          </li>
        ))}
      </ul>
      <section className="mt-8 rounded-sm border border-line bg-card p-5">
        <h2 className="font-serif text-2xl text-navy">Product training</h2>
        <p className="mt-2 text-sm text-muted">
          Level-ups apply only after this training is complete, unless admin turns
          the gate off.
        </p>
        {progress?.trainingCompleted ? (
          <p className="mt-3 text-sm text-navy">Training is complete.</p>
        ) : (
          <IsoTrainingQuiz />
        )}
      </section>
    </main>
  );
}
