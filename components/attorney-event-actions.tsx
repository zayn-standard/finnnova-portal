"use client";

import { useState } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

export function AttorneyEventActions({ eventId }: { eventId: string }) {
  const action = usePortalAction();
  const [active, setActive] = useState<"confirm" | "letter" | null>(null);

  async function send(key: "confirm" | "letter", body: Record<string, unknown>) {
    setActive(key);
    await action.run(() => postJson("/api/attorney/legal-event", { eventId, ...body }), {
      success: key === "confirm" ? "Deadline confirmed." : "Letter approval marked pending.",
      failure: "Could not save.",
    });
  }

  const stateFor = (key: "confirm" | "letter") => (active === key ? action.state : "idle");

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
      <ActionButton
        size="sm"
        variant="secondary"
        state={stateFor("confirm")}
        pendingLabel="Confirming"
        doneLabel="Confirmed"
        disabled={action.pending && active !== "confirm"}
        onClick={() => void send("confirm", { confirmDeadline: true })}
      >
        Confirm deadline
      </ActionButton>
      <ActionButton
        size="sm"
        variant="secondary"
        state={stateFor("letter")}
        pendingLabel="Marking"
        doneLabel="Marked"
        disabled={action.pending && active !== "letter"}
        onClick={() => void send("letter", { letterApprovalStatus: "pending" })}
      >
        Mark letter approval pending
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </div>
  );
}
