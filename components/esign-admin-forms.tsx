"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionButton, ActionMessage } from "@/components/ui";

type Signer = { name: string; email: string; role: "signer" | "cc"; signingOrder: number };
type Field = { signerIndex: number; kind: "signature" | "initials" | "date" | "name" | "text" | "checkbox"; page: number; x: number; y: number; width: number; height: number; label: string; required: boolean };

const FIELD_KINDS: Field["kind"][] = ["signature", "date", "name", "initials", "text", "checkbox"];

export function NewEnvelopeForm({ merchants }: { merchants: Array<{ id: string; label: string }> }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [documentType, setDocumentType] = useState("agreement");
  const [merchantId, setMerchantId] = useState("");
  const [message, setMessage] = useState("");
  const [expiresDays, setExpiresDays] = useState(30);
  const [pageCount, setPageCount] = useState(1);
  const [signers, setSigners] = useState<Signer[]>([{ name: "", email: "", role: "signer", signingOrder: 1 }]);
  const [fields, setFields] = useState<Field[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function updateSigner(i: number, patch: Partial<Signer>) {
    setSigners(signers.map((s, n) => (n === i ? { ...s, ...patch } : s)));
  }
  function updateField(i: number, patch: Partial<Field>) {
    setFields(fields.map((f, n) => (n === i ? { ...f, ...patch } : f)));
  }
  function addSignatureBlocks() {
    // One signature + date pair per signer, stacked from the bottom of the last page.
    const blocks: Field[] = [];
    signers.forEach((s, i) => {
      if (s.role === "cc") return;
      const y = 0.9 - blocks.length * 0.045;
      blocks.push({ signerIndex: i + 1, kind: "signature", page: pageCount, x: 0.08, y, width: 0.36, height: 0.05, label: `${s.name || `Signer ${i + 1}`} signature`, required: true });
      blocks.push({ signerIndex: i + 1, kind: "date", page: pageCount, x: 0.6, y: y + 0.012, width: 0.18, height: 0.03, label: "Date", required: true });
    });
    setFields([...fields, ...blocks]);
  }

  async function submit() {
    setError(null);
    if (!file) return setError("Choose the PDF to send.");
    setBusy(true);
    const body = new FormData();
    body.set("document", file);
    body.set(
      "payload",
      JSON.stringify({
        title,
        documentType,
        merchantId: merchantId || null,
        isoId: null,
        message: message || null,
        expiresDays,
        signers: signers.map((s) => ({ ...s, signingOrder: Number(s.signingOrder) || 1 })),
        fields: fields.map((f) => ({ ...f, label: f.label || undefined })),
      }),
    );
    const response = await fetch("/api/esign/envelopes", { method: "POST", body });
    const data = (await response.json().catch(() => ({ ok: false }))) as { ok: boolean; error?: string; next?: string };
    if (!data.ok || !data.next) {
      setBusy(false);
      return setError(data.error || "The envelope could not be created.");
    }
    // Keep the button locked while the envelope page loads.
    router.push(data.next);
  }

  const input = "w-full rounded-md border border-line bg-white px-3 py-2 text-sm";
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block text-sm"><span className="text-muted">Document title</span><input id="env-title" className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enrollment agreement" /></label>
        <label className="block text-sm"><span className="text-muted">Type</span>
          <select id="env-type" className={input} value={documentType} onChange={(e) => setDocumentType(e.target.value)}>
            <option value="agreement">Agreement</option>
            <option value="enrollment_packet">Enrollment packet</option>
            <option value="ach_authorization">ACH authorization</option>
            <option value="disclosure">Disclosure</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="block text-sm"><span className="text-muted">Attach to merchant file (optional)</span>
          <select id="env-merchant" className={input} value={merchantId} onChange={(e) => setMerchantId(e.target.value)}>
            <option value="">None</option>
            {merchants.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </label>
        <label className="block text-sm"><span className="text-muted">Expires in (days)</span><input id="env-expires" type="number" min={1} max={120} className={input} value={expiresDays} onChange={(e) => setExpiresDays(Number(e.target.value) || 30)} /></label>
        <label className="block text-sm md:col-span-2"><span className="text-muted">Message to signers (optional)</span><textarea id="env-message" className={input} rows={3} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
        <label className="block text-sm md:col-span-2"><span className="text-muted">PDF</span>
          <input id="env-file" type="file" accept="application/pdf" className="mt-1 block text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <label className="block text-sm"><span className="text-muted">Pages in the PDF (for field placement)</span><input id="env-pages" type="number" min={1} className={input} value={pageCount} onChange={(e) => setPageCount(Math.max(1, Number(e.target.value) || 1))} /></label>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-ink">Signers</h3>
          <button type="button" className="text-sm text-emerald underline" onClick={() => setSigners([...signers, { name: "", email: "", role: "signer", signingOrder: signers.length + 1 }])}>Add signer</button>
        </div>
        {signers.map((s, i) => (
          <div key={i} className="grid gap-2 rounded-lg border border-line bg-white p-3 md:grid-cols-[1fr_1fr_120px_90px_auto]">
            <input aria-label="Signer name" className={input} placeholder="Full name" value={s.name} onChange={(e) => updateSigner(i, { name: e.target.value })} />
            <input aria-label="Signer email" className={input} placeholder="Email" type="email" value={s.email} onChange={(e) => updateSigner(i, { email: e.target.value })} />
            <select aria-label="Signer role" className={input} value={s.role} onChange={(e) => updateSigner(i, { role: e.target.value as Signer["role"] })}>
              <option value="signer">Signs</option>
              <option value="cc">Gets a copy</option>
            </select>
            <input aria-label="Signing order" type="number" min={1} className={input} value={s.signingOrder} disabled={s.role === "cc"} onChange={(e) => updateSigner(i, { signingOrder: Number(e.target.value) || 1 })} />
            <button type="button" className="text-sm text-muted underline" onClick={() => setSigners(signers.filter((_, n) => n !== i))}>Remove</button>
          </div>
        ))}
        <p className="text-xs text-muted">Signers with the same order number are emailed together. A higher number waits until lower numbers have signed.</p>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-ink">Fields on the document</h3>
          <div className="flex gap-4 text-sm">
            <button type="button" className="text-emerald underline" onClick={addSignatureBlocks}>Add signature and date for every signer</button>
            <button type="button" className="text-emerald underline" onClick={() => setFields([...fields, { signerIndex: 1, kind: "signature", page: pageCount, x: 0.08, y: 0.85, width: 0.36, height: 0.05, label: "", required: true }])}>Add a field</button>
          </div>
        </div>
        {fields.length ? (
          <div className="overflow-x-auto rounded-lg border border-line bg-white">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted"><tr><th className="p-2">Kind</th><th className="p-2">Signer</th><th className="p-2">Page</th><th className="p-2">Left %</th><th className="p-2">Top %</th><th className="p-2">Width %</th><th className="p-2">Height %</th><th className="p-2">Label</th><th className="p-2"></th></tr></thead>
              <tbody>
                {fields.map((f, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="p-2"><select aria-label="Field kind" className={input} value={f.kind} onChange={(e) => updateField(i, { kind: e.target.value as Field["kind"] })}>{FIELD_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}</select></td>
                    <td className="p-2"><select aria-label="Field signer" className={input} value={f.signerIndex} onChange={(e) => updateField(i, { signerIndex: Number(e.target.value) })}>{signers.map((s, n) => <option key={n} value={n + 1}>{s.name || `Signer ${n + 1}`}</option>)}</select></td>
                    <td className="p-2"><input aria-label="Page" type="number" min={1} max={pageCount} className={input} value={f.page} onChange={(e) => updateField(i, { page: Number(e.target.value) || 1 })} /></td>
                    {(["x", "y", "width", "height"] as const).map((key) => (
                      <td key={key} className="p-2"><input aria-label={key} type="number" min={0} max={100} step={0.5} className={input} value={Math.round(f[key] * 1000) / 10} onChange={(e) => updateField(i, { [key]: Math.min(1, Math.max(0, Number(e.target.value) / 100)) } as Partial<Field>)} /></td>
                    ))}
                    <td className="p-2"><input aria-label="Label" className={input} value={f.label} onChange={(e) => updateField(i, { label: e.target.value })} /></td>
                    <td className="p-2"><button type="button" className="text-muted underline" onClick={() => setFields(fields.filter((_, n) => n !== i))}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted">No fields yet. Every signer needs at least one signature field. Positions are percentages of the page from the top-left corner.</p>
        )}
      </div>

      <ActionButton type="button" state={busy ? "pending" : error ? "error" : "idle"} pendingLabel="Creating" doneLabel="Created" onClick={() => void submit()}>
        Create draft
      </ActionButton>
      <ActionMessage state="error" message={error} />
    </div>
  );
}

export function EnvelopeActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [showVoid, setShowVoid] = useState(false);

  async function act(action: "send" | "remind" | "void") {
    setError(null);
    setBusy(action);
    const response = await fetch(`/api/esign/envelopes/${id}/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(action === "void" ? { reason: voidReason } : {}) });
    const data = (await response.json().catch(() => ({ ok: false }))) as { ok: boolean; error?: string };
    setBusy(null);
    if (!data.ok) return setError(data.error || "The action could not be completed.");
    setShowVoid(false);
    router.refresh();
  }
  const stateFor = (action: "send" | "remind" | "void") => (busy === action ? "pending" : "idle");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {status === "draft" ? <ActionButton type="button" state={stateFor("send")} pendingLabel="Sending" doneLabel="Sent" disabled={busy !== null} onClick={() => void act("send")}>Send for signature</ActionButton> : null}
        {status === "sent" ? <ActionButton type="button" variant="secondary" state={stateFor("remind")} pendingLabel="Sending" doneLabel="Sent" disabled={busy !== null} onClick={() => void act("remind")}>Send reminder</ActionButton> : null}
        {["draft", "sent", "declined", "expired"].includes(status) ? <ActionButton type="button" variant="danger" disabled={busy !== null} onClick={() => setShowVoid(!showVoid)}>Void</ActionButton> : null}
      </div>
      {showVoid ? (
        <div className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-white p-3">
          <label className="block text-sm"><span className="text-muted">Reason (sent to signers)</span><input id="void-reason" className="mt-1 w-72 rounded-md border border-line px-3 py-2" value={voidReason} onChange={(e) => setVoidReason(e.target.value)} /></label>
          <ActionButton type="button" variant="danger" state={stateFor("void")} pendingLabel="Voiding" doneLabel="Voided" disabled={busy !== null} onClick={() => void act("void")}>Confirm void</ActionButton>
        </div>
      ) : null}
      <ActionMessage state="error" message={error} />
    </div>
  );
}
