import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";

export const metadata = { title: "ISO resources" };

export default async function IsoResourcesPage() {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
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
    </main>
  );
}
