import { EsignSigningForm } from "@/components/esign-signing";
import { SIGNING_GATE_COPY } from "@/lib/esign/rules";
import { loadByToken, recordView } from "@/lib/esign/service";
import { looksLikeSigningToken } from "@/lib/esign/tokens";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = { title: "Sign document", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 md:px-6">
      <p className="text-sm font-medium text-emerald">FinNova Relief · Electronic signature</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1>
      <div className="mt-6">{children}</div>
    </main>
  );
}

export default async function SignPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!looksLikeSigningToken(token) || isDemoMode()) {
    return <Frame title="This signing link is not valid"><p className="text-muted">Ask the sender for a new link.</p></Frame>;
  }
  const bundle = await loadByToken(token);
  if (!bundle) {
    return <Frame title="This signing link is not valid"><p className="text-muted">The link may have been replaced by a newer one. Check your latest email from FinNova Relief, or ask the sender to resend.</p></Frame>;
  }
  const { envelope, signer, signers, fields, gate } = bundle;
  const documentUrl = `/api/esign/sign/${token}/document`;

  if (envelope.status === "completed") {
    return (
      <Frame title={envelope.title}>
        <div className="rounded-lg border border-emerald/30 bg-emerald/5 p-5">
          <p className="font-semibold text-ink">This document is fully signed.</p>
          <p className="mt-1 text-sm text-muted">The signed copy includes the certificate of completion with every signer, time, and IP address.</p>
          <a className="mt-4 inline-block rounded-md bg-emerald px-4 py-2 text-sm text-white" href={`${documentUrl}?download=1`}>Download the signed copy</a>
        </div>
        <iframe title="Signed document" src={documentUrl} className="mt-6 h-[75vh] w-full rounded-lg border border-line bg-white" />
      </Frame>
    );
  }

  if (!gate.ok) {
    return (
      <Frame title={envelope.title}>
        <p className="rounded-lg border border-line bg-white p-5 text-ink">{SIGNING_GATE_COPY[gate.reason]}</p>
      </Frame>
    );
  }

  await recordView(bundle, await getRequestAuditMeta());
  const others = signers.filter((s) => s.role === "signer" && s.id !== signer.id);
  const myFields = fields.filter((f) => f.signer_id === signer.id).map((f) => ({ id: f.id, kind: f.kind, page: f.page, label: f.label, required: f.required }));

  return (
    <Frame title={envelope.title}>
      <p className="max-w-2xl text-sm text-muted">
        {signer.name}, review the document below, then sign at the bottom. {others.length ? `${others.length} other ${others.length === 1 ? "party signs" : "parties sign"} this document as well.` : "You are the only signer."}
        {envelope.expires_at ? ` This request expires ${new Date(envelope.expires_at).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "long", day: "numeric", year: "numeric" })}.` : ""}
      </p>
      {envelope.message ? <p className="mt-3 max-w-2xl whitespace-pre-wrap rounded-lg border border-line bg-cream p-4 text-sm text-ink">{envelope.message}</p> : null}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div>
          <iframe title="Document to sign" src={documentUrl} className="h-[75vh] w-full rounded-lg border border-line bg-white" />
          <p className="mt-2 text-xs text-muted">
            Cannot see the document? <a className="text-emerald underline" href={`${documentUrl}?download=1`}>Open it as a PDF</a>.
          </p>
        </div>
        <EsignSigningForm token={token} signerName={signer.name} fields={myFields} />
      </div>
    </Frame>
  );
}
