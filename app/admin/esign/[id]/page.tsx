import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { PortalShell } from "@/components/portal-shell";
import { EnvelopeActions } from "@/components/esign-admin-forms";
import { EsignStatusPill } from "@/components/esign-status";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";
import { ESIGN_SENDER_ROLES } from "@/lib/esign/guard";
import { signingTimestamp } from "@/lib/esign/rules";
import { loadEnvelope } from "@/lib/esign/service";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = { title: "Envelope" };
export const dynamic = "force-dynamic";

const EVENT_LABELS: Record<string, string> = {
  created: "Envelope created",
  sent: "Sent for signature",
  email_sent: "Signing email sent",
  reminder_sent: "Reminder email sent",
  reminded: "Reminder requested",
  viewed: "Document opened",
  consented: "Consented to electronic records",
  signed: "Signed",
  declined: "Declined",
  completed: "All signatures collected",
  voided: "Voided",
  downloaded: "Downloaded",
};

export default async function EnvelopePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getPortalSession();
  if (!session || !(ESIGN_SENDER_ROLES as readonly string[]).includes(session.role)) redirect("/login");
  if (isDemoMode()) notFound();
  const { id } = await params;
  const bundle = await loadEnvelope(id);
  if (!bundle) notFound();
  const { envelope, signers, fields, events } = bundle;
  const nav = session.role === "admin" ? ADMIN_NAV : STAFF_NAV;
  const ts = (value: string | null) => (value ? signingTimestamp(new Date(value)) : "—");

  return (
    <PortalShell eyebrow="E-sign" title={envelope.title} description={`${envelope.document_type.replace(/_/g, " ")} · ${envelope.source_page_count} page${envelope.source_page_count === 1 ? "" : "s"} · created ${ts(envelope.created_at)}`} nav={nav}>
      <p className="text-sm"><Link href="/admin/esign" className="text-emerald underline">All envelopes</Link></p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <EsignStatusPill status={envelope.status} />
        <span className="text-sm text-muted">
          {envelope.status === "sent" && envelope.expires_at ? `Expires ${ts(envelope.expires_at)}` : null}
          {envelope.status === "completed" ? `Completed ${ts(envelope.completed_at)}` : null}
          {envelope.status === "voided" ? `Voided ${ts(envelope.voided_at)}${envelope.void_reason ? `: ${envelope.void_reason}` : ""}` : null}
        </span>
      </div>
      <div className="mt-4"><EnvelopeActions id={envelope.id} status={envelope.status} /></div>

      <div className="mt-4 flex flex-wrap gap-4 text-sm">
        <a className="text-emerald underline" href={`/api/esign/envelopes/${envelope.id}/download?kind=source`}>Original PDF</a>
        {envelope.status === "sent" ? <a className="text-emerald underline" href={`/api/esign/envelopes/${envelope.id}/download?kind=current`}>Current copy (partially signed)</a> : null}
        {envelope.signed_path ? <a className="text-emerald underline" href={`/api/esign/envelopes/${envelope.id}/download?kind=signed`}>Signed copy with certificate</a> : null}
      </div>

      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-card p-5">
          <h2 className="text-lg font-semibold text-navy">Signers</h2>
          <ul className="mt-3 space-y-3">
            {signers.map((s) => (
              <li key={s.id} className="rounded-lg border border-line bg-white p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-ink">{s.name} <span className="font-normal text-muted">· {s.email}</span></p>
                  <EsignStatusPill status={s.role === "cc" ? "pending" : s.status} />
                </div>
                <p className="mt-1 text-muted">
                  {s.role === "cc" ? "Receives a copy" : `Order ${s.signing_order}`} · sent {ts(s.sent_at)} · opened {ts(s.viewed_at)} · signed {ts(s.signed_at)}
                  {s.reminder_count ? ` · ${s.reminder_count} reminder${s.reminder_count === 1 ? "" : "s"}` : ""}
                </p>
                {s.status === "signed" ? <p className="mt-1 text-muted">Signed as “{s.signature_name}” ({s.signature_kind}) · IP {s.ip_address ?? "—"} · {(s.user_agent ?? "").slice(0, 80)}</p> : null}
                {s.status === "declined" ? <p className="mt-1 text-danger">Declined {ts(s.declined_at)}{s.decline_reason ? `: ${s.decline_reason}` : ""}</p> : null}
              </li>
            ))}
          </ul>
          <h3 className="mt-5 text-sm font-semibold text-ink">Fields</h3>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            {fields.map((f) => (
              <li key={f.id}>{f.kind} · page {f.page} · {signers.find((s) => s.id === f.signer_id)?.name ?? "unassigned"}{f.label ? ` · ${f.label}` : ""}{f.value ? ` · "${f.value}"` : ""}</li>
            ))}
            {!fields.length ? <li>No fields.</li> : null}
          </ul>
        </div>
        <div className="rounded-2xl border border-line bg-card p-5">
          <h2 className="text-lg font-semibold text-navy">Signing log</h2>
          <p className="mt-1 text-xs text-muted">Original SHA-256 {envelope.source_sha256.slice(0, 16)}… {envelope.signed_sha256 ? `· signed SHA-256 ${envelope.signed_sha256.slice(0, 16)}…` : ""}</p>
          <ol className="mt-3 space-y-2 text-sm">
            {events.map((e) => (
              <li key={e.id} className="flex gap-3">
                <span className="w-44 shrink-0 text-muted">{ts(e.occurred_at)}</span>
                <span>
                  <span className="font-medium text-ink">{EVENT_LABELS[e.event] ?? e.event}</span>
                  <span className="text-muted"> · {signers.find((s) => s.id === e.signer_id)?.email ?? e.actor_role ?? "system"}{e.ip_address ? ` · ${e.ip_address}` : ""}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </PortalShell>
  );
}
