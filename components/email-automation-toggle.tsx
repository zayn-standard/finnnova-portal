"use client";

import { useState } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

export function EmailAutomationToggle({
  eventName,
  paused,
}: {
  eventName: string;
  paused: boolean;
}) {
  const [current, setCurrent] = useState(paused);
  const action = usePortalAction();

  async function toggle() {
    const next = !current;
    await action.run(() => postJson("/api/admin/email-automations", { eventName, paused: next }), {
      failure: "The automation could not be updated.",
      onSuccess: () => setCurrent(next),
    });
  }

  return (
    <div>
      <ActionButton
        type="button"
        variant="secondary"
        size="sm"
        state={action.state}
        pendingLabel="Updating"
        doneLabel={current ? "Paused" : "On"}
        onClick={() => void toggle()}
      >
        {current ? "Paused" : "On"}
      </ActionButton>
      <div className="mt-1">
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </div>
  );
}
