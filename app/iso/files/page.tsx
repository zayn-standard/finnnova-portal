import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { PortalShell } from "@/components/portal-shell";
import { EmptyState } from "@/components/ui";
import { ISO_NAV } from "@/lib/portal-nav";
import { EsignEnvelopeList } from "@/components/esign-envelope-list";

export const metadata = { title: "ISO files" };

export default async function IsoFilesPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
  const documents = store.documents.filter(
    (doc) => !session.isoId || doc.isoId === session.isoId,
  );
  return (
    <PortalShell eyebrow="ISO portal" title="ISO document center" nav={ISO_NAV}>
      {session.isoId ? <EsignEnvelopeList isoId={session.isoId} /> : null}
      <ul className="mt-6 space-y-3">
        {documents.length === 0 ? (
          <li>
            <EmptyState title="No ISO files yet" body="Agreements, W-9s, and other ISO documents will appear here after upload." />
          </li>
        ) : null}
        {documents.map((doc) => (
          <li key={doc.id} className="rounded-2xl border border-line bg-card p-4">
            <p className="font-medium text-navy">{doc.fileName}</p>
            <p className="text-sm text-muted">
              {doc.documentType} · uploaded by {doc.uploadedBy}
            </p>
            <a className="text-sm text-navy underline" href={`/api/documents/${doc.id}/download`}>
              Download
            </a>
          </li>
        ))}
      </ul>
    </PortalShell>
  );
}
