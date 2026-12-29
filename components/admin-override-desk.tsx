"use client";

import { useState } from "react";

type DeclinedFile = {
  id: string;
  merchantLabel: string;
  declineReasons: string[];
  overrideReason: string | null;
};

export function AdminOverrideDesk({
  files,
  demoMode,
}: {
  files: DeclinedFile[];
  demoMode: boolean;
}) {
  const [sessionReady, setSessionReady] = useState(!demoMode);
  const [reasonById, setReasonById] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  async function startDemoAdmin() {
    const response = await fetch("/api/admin/demo-session", { method: "POST" });
    if (response.ok) {
      setSessionReady(true);
    } else {
      setMessage("Admin session could not be started.");
    }
  }

  async function submitOverride(sessionId: string) {
    setMessage(null);
    const response = await fetch("/api/admin/override", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        reason: reasonById[sessionId] ?? "",
      }),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    if (!data.ok) {
      setMessage(data.error || "Override was not recorded.");
      return;
    }
    setMessage("Override recorded in the audit trail.");
    window.location.reload();
  }

  return (
    <div className="space-y-6">
      {demoMode && !sessionReady ? (
        <button
          type="button"
          onClick={() => void startDemoAdmin()}
          className="rounded-full bg-emerald px-4 py-2 text-sm text-white"
        >
          Start local demo admin session
        </button>
      ) : null}
      {message ? <p className="text-sm text-navy">{message}</p> : null}
      {files.length === 0 ? (
        <p className="text-muted">No declined files are on record.</p>
      ) : (
        files.map((file) => (
          <article key={file.id} className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-semibold text-xl text-navy">{file.merchantLabel}</h2>
            <p className="mt-1 text-sm text-muted">
              Decline reasons: {file.declineReasons.join(", ") || "unspecified"}
            </p>
            {file.overrideReason ? (
              <p className="mt-3 text-sm text-ok">
                Override on file: {file.overrideReason}
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                <label className="block text-sm">
                  <span className="mb-1 block text-muted">Written override reason</span>
                  <textarea
                    className="min-h-24 w-full rounded-2xl border border-line px-3 py-2"
                    value={reasonById[file.id] ?? ""}
                    onChange={(event) =>
                      setReasonById((current) => ({
                        ...current,
                        [file.id]: event.target.value,
                      }))
                    }
                  />
                </label>
                <button
                  type="button"
                  disabled={!sessionReady}
                  onClick={() => void submitOverride(file.id)}
                  className="rounded-full bg-emerald px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  Record admin override
                </button>
              </div>
            )}
          </article>
        ))
      )}
    </div>
  );
}
