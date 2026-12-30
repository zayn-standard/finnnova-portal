import { redirect } from "next/navigation";
import { IsoDealForm } from "@/components/iso-onboarding-forms";
import { VideoEmbed } from "@/components/video-embed";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoOnboarding } from "@/lib/data/iso-onboarding";
import { loadSiteVideo } from "@/lib/data/site-videos";

export const metadata = { title: "Submit a deal" };

export default async function IsoDealPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) redirect("/login?as=iso");
  const iso = await loadIsoOnboarding(session.isoId);
  if (!iso?.agreementOnFile) redirect("/iso/onboarding/agreement");
  const submitVideo = await loadSiteVideo("iso_submit_deal");
  return (
    <main className="mx-auto max-w-xl px-4 py-12 md:px-6">
      <h1 className="text-3xl font-semibold">Submit a deal</h1>
      <p className="mt-3 text-sm text-muted">
        FinNova takes one product: business debt settlement for unsecured business debt. Minimum $50,000. Not available in WA, NJ, or PA.
      </p>
      <VideoEmbed url={submitVideo} title="How to submit a deal" />
      <div className="mt-6">
        <IsoDealForm />
      </div>
    </main>
  );
}
