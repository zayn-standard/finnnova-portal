import { redirect } from "next/navigation";
import Link from "next/link";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { loadIsoGame } from "@/lib/data/iso-game";
import { loadIsoFiles } from "@/lib/data/iso-files";
import { IsoShell } from "@/components/iso-shell";
import { EsignEnvelopeList } from "@/components/esign-envelope-list";
import { IsoFilesBoard } from "@/components/iso-files-board";

export const metadata = { title: "Files" };

export default async function IsoFilesPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const [files, store, game] = await Promise.all([loadIsoFiles(session.isoId), getPhase2Store(), loadIsoGame(session.isoId)]);
  const documents = store.documents.filter((doc) => !session.isoId || doc.isoId === session.isoId);
  return (
    <IsoShell
      eyebrow="Files"
      title="Every file in one place"
      description="Each merchant you referred, where it sits in the pipeline, and the paperwork on your own account. Merchant bank details, debt schedules, and identity documents stay hidden."
      level={game ? { name: game.levelName, rate: game.commissionRate } : null}
    >
      <IsoFilesBoard files={files} />
      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        {session.isoId ? <EsignEnvelopeList isoId={session.isoId} /> : null}
        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Your paperwork</h2>
          <p className="mt-1 text-sm text-muted">Agreements, W-9s, and files admin has uploaded for you.</p>
          {documents.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
              Nothing uploaded yet. Signed agreements land here automatically.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line text-sm">
              {documents.map((doc) => (
                <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{doc.fileName}</p>
                    <p className="text-xs text-muted">
                      {doc.documentType} · uploaded by {doc.uploadedBy}
                    </p>
                  </div>
                  <a className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:bg-cream" href={`/api/documents/${doc.id}/download`}>
                    Download
                  </a>
                </li>
              ))}
            </ul>
          )}
          <Link href="/iso/commissions" className="mt-4 inline-block text-sm font-semibold text-emerald hover:underline">
            Payout readiness lives under Payouts
          </Link>
        </section>
      </div>
    </IsoShell>
  );
}
