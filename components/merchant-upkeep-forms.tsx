"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function MerchantUpkeepForms({
  merchantId,
  outreachUnlocked,
}: {
  merchantId: string;
  outreachUnlocked: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  async function post(url: string, body: Record<string, unknown>) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as { ok: boolean; error?: string };
    setMessage(data.ok ? "Saved." : data.error || "Could not save.");
    if (data.ok) {
      router.refresh();
    }
  }

  function onTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void post("/api/tasks", {
      merchantId,
      title: String(form.get("title") || ""),
      owner: String(form.get("owner") || ""),
      dueAt: String(form.get("dueAt") || ""),
    });
  }

  function onNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void post("/api/notes", {
      merchantId,
      body: String(form.get("body") || ""),
    });
  }

  function onStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void post("/api/merchants/status", {
      merchantId,
      action: String(form.get("action") || ""),
      reason: String(form.get("reason") || ""),
    });
  }

  function onOutreach(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!outreachUnlocked) {
      return;
    }
    const form = new FormData(event.currentTarget);
    void post("/api/creditors/outreach", {
      merchantId,
      notes: String(form.get("notes") || ""),
    });
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form onSubmit={onTask} className="space-y-2 rounded-2xl border border-line bg-card p-4">
        <h3 className="font-semibold text-lg text-navy">Add task</h3>
        <input className="w-full rounded-2xl border border-line px-3 py-2" name="title" placeholder="Title" required />
        <input className="w-full rounded-2xl border border-line px-3 py-2" name="owner" placeholder="Owner" defaultValue="Kiana" required />
        <input className="w-full rounded-2xl border border-line px-3 py-2" name="dueAt" type="date" required />
        <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">Save task</button>
      </form>
      <form onSubmit={onNote} className="space-y-2 rounded-2xl border border-line bg-card p-4">
        <h3 className="font-semibold text-lg text-navy">Add note</h3>
        <textarea className="w-full rounded-2xl border border-line px-3 py-2" name="body" required />
        <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">Save note</button>
      </form>
      <form onSubmit={onStatus} className="space-y-2 rounded-2xl border border-line bg-card p-4">
        <h3 className="font-semibold text-lg text-navy">Hold or cancel</h3>
        <select className="w-full rounded-2xl border border-line px-3 py-2" name="action" defaultValue="hold">
          <option value="hold">Hold</option>
          <option value="cancel">Cancel</option>
          <option value="resume">Resume</option>
        </select>
        <input className="w-full rounded-2xl border border-line px-3 py-2" name="reason" placeholder="Reason" required />
        <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">Update status</button>
      </form>
      <form onSubmit={onOutreach} className="space-y-2 rounded-2xl border border-line bg-card p-4">
        <h3 className="font-semibold text-lg text-navy">Creditor outreach</h3>
        <p className="text-xs text-muted">
          {outreachUnlocked
            ? "Outreach is open for this file."
            : "Locked until Zoom onboarding, e-sign, Reliant, optional add-on setup, and outstanding documents are complete."}
        </p>
        {outreachUnlocked ? (
          <>
            <textarea className="w-full rounded-2xl border border-line px-3 py-2" name="notes" required />
            <button className="rounded-full bg-emerald px-3 py-2 text-sm text-white" type="submit">Log outreach</button>
          </>
        ) : null}
      </form>
      {message ? <p className="text-sm text-navy">{message}</p> : null}
    </div>
  );
}
