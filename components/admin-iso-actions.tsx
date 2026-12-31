"use client";

import { useState } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

const LABELS: Record<string, string> = {
  standard: "Moved to Standard 15%",
  founding: "Moved to Founding 20%",
  suspend: "Partner suspended",
  unsuspend: "Partner reinstated",
  resend_agreement: "Agreement sent again",
};

export function AdminIsoActions({ isoId, status }: { isoId: string; status?: string }) {
  const action = usePortalAction();
  const [active, setActive] = useState<string | null>(null);

  async function run(key: string, body: { action: string; tier?: string }) {
    setActive(key);
    await action.run(() => postJson("/api/admin/isos", { isoId, ...body }), { success: LABELS[key] });
  }

  const stateFor = (key: string) => (active === key ? action.state : "idle");

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <ActionButton size="sm" variant="secondary" state={stateFor("standard")} pendingLabel="Moving" doneLabel="Standard 15%" onClick={() => void run("standard", { action: "set_tier", tier: "standard" })} disabled={action.pending && active !== "standard"}>
        Standard 15%
      </ActionButton>
      <ActionButton size="sm" variant="secondary" state={stateFor("founding")} pendingLabel="Moving" doneLabel="Founding 20%" onClick={() => void run("founding", { action: "set_tier", tier: "founding" })} disabled={action.pending && active !== "founding"}>
        Founding 20%
      </ActionButton>
      {status === "suspended" ? (
        <ActionButton size="sm" variant="secondary" state={stateFor("unsuspend")} pendingLabel="Reinstating" doneLabel="Reinstated" onClick={() => void run("unsuspend", { action: "unsuspend" })} disabled={action.pending && active !== "unsuspend"}>
          Unsuspend
        </ActionButton>
      ) : (
        <ActionButton size="sm" variant="danger" state={stateFor("suspend")} pendingLabel="Suspending" doneLabel="Suspended" onClick={() => void run("suspend", { action: "suspend" })} disabled={action.pending && active !== "suspend"}>
          Suspend
        </ActionButton>
      )}
      <ActionButton size="sm" variant="secondary" state={stateFor("resend_agreement")} pendingLabel="Sending" doneLabel="Sent" onClick={() => void run("resend_agreement", { action: "resend_agreement" })} disabled={action.pending && active !== "resend_agreement"}>
        Resend agreement
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </div>
  );
}
