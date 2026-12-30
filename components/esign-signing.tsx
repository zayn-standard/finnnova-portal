"use client";

import { useEffect, useRef, useState } from "react";

type Field = { id: string; kind: string; page: number; label: string | null; required: boolean };

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return (await response.json().catch(() => ({ ok: false, error: "Something went wrong." }))) as { ok: boolean; error?: string; completed?: boolean };
}

function SignaturePad({ onChange }: { onChange: (dataUrl: string | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const hasInk = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f1a2b";
  }, []);

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    drawing.current = true;
    const p = point(event);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const p = point(event);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    hasInk.current = true;
  }
  function end() {
    if (!drawing.current) return;
    drawing.current = false;
    onChange(hasInk.current ? canvasRef.current?.toDataURL("image/png") ?? null : null);
  }
  function clear() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasInk.current = false;
    onChange(null);
  }
  return (
    <div className="space-y-2">
      <canvas
        ref={canvasRef}
        className="h-36 w-full touch-none rounded-md border border-line bg-white"
        aria-label="Draw your signature"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
        onPointerCancel={end}
      />
      <button type="button" className="text-sm text-emerald underline" onClick={clear}>Clear</button>
    </div>
  );
}

export function EsignSigningForm({ token, signerName, fields }: { token: string; signerName: string; fields: Field[] }) {
  const [consent, setConsent] = useState(false);
  const [typedName, setTypedName] = useState(signerName);
  const [kind, setKind] = useState<"typed" | "drawn">("typed");
  const [image, setImage] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<null | "signed" | "completed" | "declined">(null);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");

  const textFields = fields.filter((f) => f.kind === "text" || f.kind === "checkbox");

  async function sign() {
    setError(null);
    if (!consent) return setError("Check the consent box to sign electronically.");
    if (kind === "drawn" && !image) return setError("Draw your signature, or switch to a typed signature.");
    setBusy(true);
    const data = await postJson(`/api/esign/sign/${token}`, { consent, typedName, signatureKind: kind, signatureImage: kind === "drawn" ? image : null, textValues: values });
    setBusy(false);
    if (!data.ok) return setError(data.error || "Your signature could not be recorded.");
    setDone(data.completed ? "completed" : "signed");
  }

  async function decline() {
    setBusy(true);
    const data = await postJson(`/api/esign/sign/${token}/decline`, { reason });
    setBusy(false);
    if (!data.ok) return setError(data.error || "The document could not be declined.");
    setDone("declined");
  }

  if (done === "completed") {
    return (
      <div className="rounded-lg border border-emerald/30 bg-emerald/5 p-5">
        <p className="text-lg font-semibold text-ink">Signed. Everyone has signed, so this document is complete.</p>
        <p className="mt-2 text-sm text-muted">A copy with the certificate of completion is on its way to your email.</p>
        <a className="mt-4 inline-block rounded-md bg-emerald px-4 py-2 text-sm text-white" href={`/api/esign/sign/${token}/document?download=1`}>Download the signed copy</a>
      </div>
    );
  }
  if (done === "signed") {
    return (
      <div className="rounded-lg border border-emerald/30 bg-emerald/5 p-5">
        <p className="text-lg font-semibold text-ink">Your signature is recorded.</p>
        <p className="mt-2 text-sm text-muted">Another party still has to sign. You will get the completed copy by email when they do.</p>
      </div>
    );
  }
  if (done === "declined") {
    return (
      <div className="rounded-lg border border-line bg-white p-5">
        <p className="text-lg font-semibold text-ink">You declined to sign.</p>
        <p className="mt-2 text-sm text-muted">The sender has been notified. Nothing else is needed from you.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {textFields.length ? (
        <div className="space-y-3 rounded-lg border border-line bg-white p-4">
          <p className="text-sm font-semibold text-ink">Fill in</p>
          {textFields.map((f) =>
            f.kind === "checkbox" ? (
              <label key={f.id} className="flex gap-2 text-sm">
                <input type="checkbox" id={`field-${f.id}`} checked={values[f.id] === "true"} onChange={(e) => setValues({ ...values, [f.id]: e.target.checked ? "true" : "false" })} />
                {f.label || "Confirm"}{f.required ? " *" : ""}
              </label>
            ) : (
              <label key={f.id} className="block text-sm">
                <span className="text-muted">{f.label || "Text"}{f.required ? " *" : ""}</span>
                <input id={`field-${f.id}`} className="mt-1 w-full rounded-md border border-line px-3 py-2" value={values[f.id] ?? ""} onChange={(e) => setValues({ ...values, [f.id]: e.target.value })} />
              </label>
            ),
          )}
        </div>
      ) : null}

      <div className="space-y-3 rounded-lg border border-line bg-white p-4">
        <p className="text-sm font-semibold text-ink">Your signature</p>
        <div className="flex gap-2 text-sm">
          <button type="button" className={`rounded-md border px-3 py-1.5 ${kind === "typed" ? "border-emerald bg-emerald/10 text-emerald" : "border-line"}`} onClick={() => setKind("typed")}>Type</button>
          <button type="button" className={`rounded-md border px-3 py-1.5 ${kind === "drawn" ? "border-emerald bg-emerald/10 text-emerald" : "border-line"}`} onClick={() => setKind("drawn")}>Draw</button>
        </div>
        <label className="block text-sm">
          <span className="text-muted">Full legal name</span>
          <input id="typed-name" className="mt-1 w-full rounded-md border border-line px-3 py-2" value={typedName} onChange={(e) => setTypedName(e.target.value)} autoComplete="name" />
        </label>
        {kind === "typed" ? (
          <div className="rounded-md border border-dashed border-line bg-cream px-4 py-3">
            <p className="font-serif text-2xl italic text-ink">{typedName || "Your name"}</p>
            <p className="mt-1 text-xs text-muted">This is how your signature will appear on the document.</p>
          </div>
        ) : (
          <SignaturePad onChange={setImage} />
        )}
        <label className="flex gap-2 text-sm">
          <input type="checkbox" id="esign-consent" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            I agree to use electronic records and signatures under the U.S. ESIGN Act and UETA, and I adopt the signature above as my own. My name, email, IP address, device, and the time of signing will be recorded on the certificate of completion.
          </span>
        </label>
        <button type="button" disabled={busy} className="rounded-md bg-emerald px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60" onClick={() => void sign()}>
          {busy ? "Recording…" : "Sign document"}
        </button>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
      </div>

      <div className="text-sm">
        {declining ? (
          <div className="space-y-2 rounded-lg border border-line bg-white p-4">
            <label className="block">
              <span className="text-muted">Reason (optional)</span>
              <input id="decline-reason" className="mt-1 w-full rounded-md border border-line px-3 py-2" value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
            <div className="flex gap-3">
              <button type="button" disabled={busy} className="rounded-md border border-danger px-4 py-2 text-danger" onClick={() => void decline()}>Decline to sign</button>
              <button type="button" className="text-muted underline" onClick={() => setDeclining(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button type="button" className="text-muted underline" onClick={() => setDeclining(true)}>I do not want to sign this</button>
        )}
      </div>
    </div>
  );
}
