import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoGame } from "@/lib/data/iso-game";
import { loadIsoFiles } from "@/lib/data/iso-files";
import { IsoShell } from "@/components/iso-shell";
import { IsoFilesBoard } from "@/components/iso-files-board";

export const metadata = { title: "My deals" };

export default async function IsoFilesPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const [files, game] = await Promise.all([loadIsoFiles(session.isoId), loadIsoGame(session.isoId)]);
  return (
    <IsoShell
      eyebrow="My deals"
      title="My deals"
      description="Every deal you sent, where it stands, and what happens next."
      level={game ? { name: game.levelName, rate: game.commissionRate } : null}
    >
      <IsoFilesBoard files={files} heading="Pipeline" hrefBase="/iso/deals" />
    </IsoShell>
  );
}
