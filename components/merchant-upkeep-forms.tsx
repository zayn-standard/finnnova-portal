"use client";

import type { FormEvent } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

export function MerchantUpkeepForms({
  merchantId,
  outreachUnlocked,
}: {
  merchantId: string;
  outreachUnlocked: boolean;
}) {
  const taskAction = usePortalAction();
  const noteAction = usePortalAction();
  const statusAction = usePortalAction();
  const outreachAction = usePortalAction();

  async function onTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await taskAction.run(
      () =>
        postJson("/api/tasks", {
          merchantId,
          title: String(data.get("title") || ""),
          owner: String(data.get("owner") || ""),
          dueAt: String(data.get("dueAt") || ""),
        }),
      { success: "Task saved.", failure: "Could not save." },
    );
    if (result?.ok) form.reset();
  }

  async function onNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await noteAction.run(
      () =>
        postJson("/api/notes", {
          merchantId,
          body: String(data.get("body") || ""),
        }),
      { success: "Note saved.", failure: "Could not save." },
    );
    if (result?.ok) form.reset();
  }

  function onStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void statusAction.run(
      () =>
        postJson("/api/merchants/status", {
          merchantId,
          action: String(data.get("action") || ""),
          reason: String(data.get("reason") || ""),
        }),
      { success: "Status updated.", failure: "Could not save." },
    );
  }

  async function onOutreach(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!outreachUnlocked) {
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await outreachAction.run(
      () =>
        postJson("/api/creditors/outreach", {
          merchantId,
          notes: String(data.get("notes") || ""),
        }),
      { success: "Outreach logged.", failure: "Could not save." },
    );
    if (result?.ok) form.reset();
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form onSubmit={(event) => void onTask(event)} className="space-y-2 rounded-2xl border border-line bg-card p-4">
        <h3 className="font-semibold text-lg text-navy">Add task</h3>
        <input className="w-full rounded-2xl border border-line px-3 py-2" name="title" placeholder="Title" required />
        <input className="w-full rounded-2xl border border-line px-3 py-2" name="owner" placeholder="Owner" defaultValue="Kiana" required />
        <input className="w-full rounded-2xl border border-line px-3 py-2" name="dueAt" type="date" required />
        <ActionButton type="submit" state={taskAction.state} pendingLabel="Saving" doneLabel="Saved">
          Save task
        </ActionButton>
        <ActionMessage state={taskAction.state} message={taskAction.message} />
      </form>
      <form onSubmit={(event) => void onNote(event)} className="space-y-2 rounded-2xl border border-line bg-card p-4">
        <h3 className="font-semibold text-lg text-navy">Add note</h3>
        <textarea className="w-full rounded-2xl border border-line px-3 py-2" name="body" required />
        <ActionButton type="submit" state={noteAction.state} pendingLabel="Saving" doneLabel="Saved">
          Save note
        </ActionButton>
        <ActionMessage state={noteAction.state} message={noteAction.message} />
      </form>
      <form onSubmit={onStatus} className="space-y-2 rounded-2xl border border-line bg-card p-4">
        <h3 className="font-semibold text-lg text-navy">Hold or cancel</h3>
        <select className="w-full rounded-2xl border border-line px-3 py-2" name="action" defaultValue="hold">
          <option value="hold">Hold</option>
          <option value="cancel">Cancel</option>
          <option value="resume">Resume</option>
        </select>
        <input className="w-full rounded-2xl border border-line px-3 py-2" name="reason" placeholder="Reason" required />
        <ActionButton type="submit" state={statusAction.state} pendingLabel="Updating" doneLabel="Updated">
          Update status
        </ActionButton>
        <ActionMessage state={statusAction.state} message={statusAction.message} />
      </form>
      <form onSubmit={(event) => void onOutreach(event)} className="space-y-2 rounded-2xl border border-line bg-card p-4">
        <h3 className="font-semibold text-lg text-navy">Creditor outreach</h3>
        <p className="text-xs text-muted">
          {outreachUnlocked
            ? "Outreach is open for this file."
            : "Locked until Zoom onboarding, e-sign, Reliant, optional add-on setup, and outstanding documents are complete."}
        </p>
        {outreachUnlocked ? (
          <>
            <textarea className="w-full rounded-2xl border border-line px-3 py-2" name="notes" required />
            <ActionButton type="submit" state={outreachAction.state} pendingLabel="Logging" doneLabel="Logged">
              Log outreach
            </ActionButton>
            <ActionMessage state={outreachAction.state} message={outreachAction.message} />
          </>
        ) : null}
      </form>
    </div>
  );
}
