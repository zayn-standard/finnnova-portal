import { redirect } from "next/navigation";
import { IsoRateForm } from "@/components/admin-program-forms";
import { getPortalSession } from "@/lib/auth/session";
import { listIsoAdminRows } from "@/lib/data/iso-progress";
import { formatPercent } from "@/lib/format";

export const metadata = { title: "ISO rates" };

export default async function AdminIsosPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }
  const isos = await listIsoAdminRows();
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="font-serif text-4xl text-navy">ISO starting rates</h1>
      <p className="mt-3 text-muted">
        Public advertising stays at 15%. Admin can set a negotiated starting rate
        per ISO. The default offer is 20%. Who, when, and why are written to the
        audit log. Founding ISO is a reporting flag only.
      </p>
      <ul className="mt-8 space-y-4">
        {isos.map((iso) => (
          <li key={iso.id} className="rounded-sm border border-line bg-card p-5">
            <p className="font-medium text-navy">{iso.legalName}</p>
            <p className="text-sm text-muted">
              Level {iso.tierCode} · current {formatPercent(iso.commissionRate)} · starting{" "}
              {formatPercent(iso.negotiatedStartingRate)} · {iso.activeEnrollmentCount} active
              {iso.foundingIso ? " · founding ISO (reporting)" : ""}
              {iso.trainingCompleted ? " · training complete" : " · training pending"}
            </p>
            <IsoRateForm isoId={iso.id} />
          </li>
        ))}
      </ul>
    </main>
  );
}
