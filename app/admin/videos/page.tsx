import { redirect } from "next/navigation";
import { AdminVideoForm } from "@/components/admin-video-form";
import { getPortalSession } from "@/lib/auth/session";
import { listSiteVideos } from "@/lib/data/site-videos";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV } from "@/lib/portal-nav";

export const metadata = { title: "Site videos" };

export default async function AdminVideosPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") redirect("/login");
  const videos = await listSiteVideos();
  return (
    <PortalShell eyebrow="Admin" title="Site videos" description="Paste an MP4, YouTube, Vimeo, or Loom URL. Empty slots render nothing." nav={ADMIN_NAV}>
      <div className="space-y-4">
        {videos.map((video) => (
          <AdminVideoForm key={video.slot} slot={video.slot} title={video.title} url={video.url} />
        ))}
      </div>
    </PortalShell>
  );
}
