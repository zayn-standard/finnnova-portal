import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";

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
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="font-serif text-4xl text-navy">ISO document center</h1>
      <ul className="mt-8 space-y-3">
        {documents.map((doc) => (
          <li key={doc.id} className="rounded-sm border border-line bg-card p-4">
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
    </main>
  );
}
