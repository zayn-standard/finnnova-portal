import { EsignStatusPill } from "@/components/esign-status";
import { listEnvelopes } from "@/lib/esign/service";
import { isDemoMode } from "@/lib/supabase/env";

/** Signed and in-progress documents for one merchant file or one ISO. */
export async function EsignEnvelopeList({ merchantId, isoId }: { merchantId?: string; isoId?: string }) {
  if (isDemoMode() || (!merchantId && !isoId)) return null;
  const envelopes = await listEnvelopes({ merchantId, isoId });
  const visible = envelopes.filter((e) => e.status !== "draft" && e.status !== "voided");
  if (!visible.length) return null;
  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <h2 className="font-semibold text-2xl text-navy">Documents for signature</h2>
      <ul className="mt-3 space-y-3 text-sm">
        {visible.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white p-3">
            <div>
              <p className="font-medium text-ink">{e.title}</p>
              <p className="text-muted">
                {e.status === "completed" ? "Fully signed." : e.status === "sent" ? "Waiting for signatures. Check your email for the signing link." : "Closed."}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <EsignStatusPill status={e.status} />
              {e.status === "completed" ? <a className="text-emerald underline" href={`/api/esign/envelopes/${e.id}/download`}>Download signed copy</a> : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
