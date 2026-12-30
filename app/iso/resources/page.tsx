import { redirect } from "next/navigation";
import { IsoTrainingQuiz } from "@/components/admin-program-forms";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { loadIsoProgress } from "@/lib/data/iso-progress";
import { PortalShell } from "@/components/portal-shell";
import { EmptyState } from "@/components/ui";
import { ISO_NAV } from "@/lib/portal-nav";

export const metadata = { title: "ISO resources" };

export default async function IsoResourcesPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
  const progress = await loadIsoProgress(session.isoId);
  return (
    <PortalShell
      eyebrow="ISO portal"
      title="ISO resources"
      description="Scripts, guides, and marketing materials. Admin uploads them. ISOs download through signed links."
      nav={ISO_NAV}
    >
      <ul className="space-y-3">
        {store.resources.length === 0 ? (
          <li>
            <EmptyState title="No resources uploaded yet" body="Admin can add scripts, guides, and marketing materials here." />
          </li>
        ) : null}
        {store.resources.map((resource) => (
          <li key={resource.id} className="rounded-2xl border border-line bg-card p-4">
            <p className="font-medium text-navy">{resource.title}</p>
            <p className="text-sm capitalize text-muted">{resource.resourceType}</p>
          </li>
        ))}
      </ul>
      <section className="mt-8 rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Product training</h2>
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
    </PortalShell>
  );
}
