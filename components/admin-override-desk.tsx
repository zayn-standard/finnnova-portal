"use client";

import { useState } from "react";
import { usePortalAction, postJson } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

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
  const session = usePortalAction();
  const override = usePortalAction();
  const [active, setActive] = useState<string | null>(null);

  async function startDemoAdmin() {
    await session.run(() => fetch("/api/admin/demo-session", { method: "POST" }), {
      failure: "Admin session could not be started.",
      refresh: false,
      onSuccess: () => setSessionReady(true),
    });
  }

  async function submitOverride(sessionId: string) {
    setActive(sessionId);
    const result = await override.run(
      () => postJson("/api/admin/override", { sessionId, reason: reasonById[sessionId] ?? "" }),
      { success: "Override recorded in the audit trail.", failure: "Override was not recorded." },
    );
    if (result?.ok) {
      setReasonById((current) => {
        const next = { ...current };
        delete next[sessionId];
        return next;
      });
    }
  }

  const stateFor = (id: string) => (active === id ? override.state : "idle");

  return (
    <div className="space-y-6">
      {demoMode && !sessionReady ? (
        <div className="space-y-2">
          <ActionButton type="button" state={session.state} pendingLabel="Starting" doneLabel="Started" onClick={() => void startDemoAdmin()}>
            Start local admin session
          </ActionButton>
          <ActionMessage state={session.state} message={session.message} />
        </div>
      ) : null}
      <ActionMessage state={override.state} message={override.message} />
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
                <ActionButton
                  type="button"
                  state={stateFor(file.id)}
                  pendingLabel="Recording"
                  doneLabel="Recorded"
                  disabled={!sessionReady || (override.pending && active !== file.id)}
                  onClick={() => void submitOverride(file.id)}
                >
                  Record admin override
                </ActionButton>
              </div>
            )}
          </article>
        ))
      )}
    </div>
  );
}
