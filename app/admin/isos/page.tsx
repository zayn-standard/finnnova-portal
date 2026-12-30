import { redirect } from "next/navigation";
import { IsoRateForm } from "@/components/admin-program-forms";
import { AdminIsoActions } from "@/components/admin-iso-actions";
import { getPortalSession } from "@/lib/auth/session";
import { listIsoAdminRows } from "@/lib/data/iso-progress";
import { formatPercent } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV } from "@/lib/portal-nav";

export const metadata = { title: "ISO rates" };

export default async function AdminIsosPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }
  const isos = await listIsoAdminRows();
  return (
    <PortalShell
      eyebrow="Admin"
      title="ISO starting rates"
      description="Public advertising stays at 15%. Admin can set a negotiated starting rate per ISO. The default offer is 20%. The admin name, time, and reason are written to the audit log. Founding ISO is a reporting flag only."
      nav={ADMIN_NAV}
    >
      <ul className="mt-8 space-y-4">
        {isos.map((iso) => (
          <li key={iso.id} className="rounded-2xl border border-line bg-card p-5">
            <p className="font-medium text-navy">{iso.legalName}</p>
            <p className="text-sm text-muted">
              Level {iso.tierCode} · current {formatPercent(iso.commissionRate)} · starting{" "}
              {formatPercent(iso.negotiatedStartingRate)} · {iso.activeEnrollmentCount} active
              {iso.foundingIso ? " · founding ISO (reporting)" : ""}
              {iso.trainingCompleted ? " · training complete" : " · training pending"}
            </p>
            <p className="mt-1 text-sm text-muted">
              {iso.email} · {iso.status} · agreement {iso.agreementOnFile ? "on file" : "missing"} · W-9{" "}
              {iso.w9OnFile ? "on file" : "missing"} · ACH {iso.achOnFile ? "on file" : "missing"}
            </p>
            <IsoRateForm isoId={iso.id} />
            <AdminIsoActions isoId={iso.id} status={iso.status} />
          </li>
        ))}
      </ul>
    </PortalShell>
  );
}
