import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoGame } from "@/lib/data/iso-game";
import { GENERAL_THREAD_KEY, loadIsoMessages, loadIsoThreads, markRead } from "@/lib/data/iso-messages";
import { IsoShell } from "@/components/iso-shell";
import { IsoMessagesPanel } from "@/components/iso-messages";

export const metadata = { title: "Messages" };

export default async function IsoMessagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const params = await searchParams;
  const requested = Array.isArray(params.thread) ? params.thread[0] : params.thread;
  const isoId = session.isoId;
  const [threads, game] = await Promise.all([isoId ? loadIsoThreads(isoId) : Promise.resolve([]), loadIsoGame(isoId)]);
  const selected = threads.find((thread) => thread.key === requested) ?? threads[0] ?? null;
  const selectedKey = selected?.key ?? GENERAL_THREAD_KEY;
  const merchantId = selected?.merchantId ?? null;
  const messages = isoId ? await loadIsoMessages(isoId, merchantId) : [];
  if (isoId && session.role === "iso") {
    // Opening a thread counts as reading FinNova's replies in it.
    await markRead(isoId, merchantId, "iso");
  }
  const threadsForView = threads.map((thread) => (thread.key === selectedKey ? { ...thread, unread: 0 } : thread));

  return (
    <IsoShell
      eyebrow="Messages"
      title="Messages"
      description="Ask us anything about a deal or the program. Replies land here."
      level={game ? { name: game.levelName, rate: game.commissionRate } : null}
    >
      {isoId ? (
        <IsoMessagesPanel threads={threadsForView} selectedKey={selectedKey} messages={messages} />
      ) : (
        <section className="rounded-3xl border border-line bg-card p-6 text-sm text-muted">
          Messages belong to a partner account. Staff can read and reply under Partner messages.
        </section>
      )}
    </IsoShell>
  );
}
