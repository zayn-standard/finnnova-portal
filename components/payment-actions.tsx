"use client";

import { useState } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

export function PaymentActions({
  paymentId,
  status,
}: {
  paymentId: string;
  status: string;
}) {
  const action = usePortalAction();
  const [active, setActive] = useState<"clear" | "return" | null>(null);

  async function run(key: "clear" | "return") {
    setActive(key);
    await action.run(() => postJson("/api/payments/clear", { paymentId, action: key }), {
      success: key === "clear" ? "Payment marked cleared." : "Payment marked returned.",
      failure: "Payment could not be updated.",
    });
  }

  const stateFor = (key: "clear" | "return") => (active === key ? action.state : "idle");

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "scheduled" ? (
        <ActionButton
          size="sm"
          variant="secondary"
          state={stateFor("clear")}
          pendingLabel="Marking"
          doneLabel="Marked"
          disabled={action.pending && active !== "clear"}
          onClick={() => void run("clear")}
        >
          Mark cleared
        </ActionButton>
      ) : null}
      {status === "cleared" ? (
        <ActionButton
          size="sm"
          variant="danger"
          state={stateFor("return")}
          pendingLabel="Marking"
          doneLabel="Marked"
          disabled={action.pending && active !== "return"}
          onClick={() => void run("return")}
        >
          Mark returned
        </ActionButton>
      ) : null}
      <ActionMessage state={action.state} message={action.message} />
    </div>
  );
}
