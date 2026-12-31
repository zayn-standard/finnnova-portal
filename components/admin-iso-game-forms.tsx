"use client";

import type { FormEvent } from "react";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

function post(body: Record<string, unknown>) {
  return postJson("/api/admin/iso-game", body);
}

export function AwardBadgeForm({
  isos,
  badges,
}: {
  isos: Array<{ id: string; displayName: string }>;
  badges: Array<{ code: string; name: string }>;
}) {
  const action = usePortalAction();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const result = await action.run(
      () =>
        post({
          action: "award",
          isoId: String(form.get("isoId") || ""),
          badgeCode: String(form.get("badgeCode") || ""),
          reason: String(form.get("reason") || ""),
        }),
      { success: "Badge awarded and audit-logged.", failure: "Could not award." },
    );
    if (result?.ok) formElement.reset();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 text-sm">
      <label>
        ISO
        <select className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="isoId" required defaultValue="">
          <option value="" disabled>Choose an ISO</option>
          {isos.map((iso) => (
            <option key={iso.id} value={iso.id}>{iso.displayName}</option>
          ))}
        </select>
      </label>
      <label>
        Badge
        <select className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="badgeCode" required defaultValue="">
          <option value="" disabled>Choose a badge</option>
          {badges.map((badge) => (
            <option key={badge.code} value={badge.code}>{badge.name}</option>
          ))}
        </select>
      </label>
      <label>
        Reason
        <textarea className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="reason" required />
      </label>
      <ActionButton type="submit" state={action.state} pendingLabel="Awarding" doneLabel="Awarded">
        Award badge
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}

export function ChallengeForm() {
  const action = usePortalAction();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const result = await action.run(
      () =>
        post({
          action: "challenge",
          title: String(form.get("title") || ""),
          metric: String(form.get("metric") || "active_enrollments"),
          target: Number(form.get("target") || 0),
          rewardText: String(form.get("rewardText") || ""),
          endsAt: new Date(String(form.get("endsAt") || "")).toISOString(),
        }),
      { success: "Challenge created.", failure: "Could not save." },
    );
    if (result?.ok) formElement.reset();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 text-sm">
      <label>
        Title
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="title" required />
      </label>
      <label>
        Metric
        <select className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="metric" defaultValue="active_enrollments">
          <option value="active_enrollments">Active enrollments</option>
          <option value="enrolled_debt">Enrolled debt</option>
          <option value="submissions">Submissions</option>
        </select>
      </label>
      <label>
        Target
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="target" type="number" min="1" required />
      </label>
      <label>
        Text reward
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="rewardText" required />
      </label>
      <label>
        Ends
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="endsAt" type="date" required />
      </label>
      <ActionButton type="submit" state={action.state} pendingLabel="Creating" doneLabel="Created">
        Create challenge
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}

export function LevelEditForm({
  code,
  displayName,
  commissionRate,
  threshold,
}: {
  code: string;
  displayName: string;
  commissionRate: number;
  threshold: number | null;
}) {
  const action = usePortalAction();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const thresholdRaw = String(form.get("threshold") || "");
    await action.run(
      () =>
        post({
          action: "level",
          code,
          displayName: String(form.get("displayName") || ""),
          commissionRate: Number(form.get("commissionRate") || 0) / 100,
          threshold: thresholdRaw === "" ? null : Number(thresholdRaw),
        }),
      { success: "Level saved.", failure: "Could not save." },
    );
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 text-sm md:grid-cols-4">
      <label>
        Name
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="displayName" defaultValue={displayName} required />
      </label>
      <label>
        Rate %
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="commissionRate" type="number" step="0.1" defaultValue={Math.round(commissionRate * 1000) / 10} required />
      </label>
      <label>
        Active threshold
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="threshold" type="number" defaultValue={threshold ?? ""} />
      </label>
      <ActionButton type="submit" className="self-end" state={action.state} pendingLabel="Saving" doneLabel="Saved">
        Save {displayName}
      </ActionButton>
      <div className="md:col-span-4">
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </form>
  );
}

export function PerkEditForm({ code, name, description }: { code: string; name: string; description: string }) {
  const action = usePortalAction();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await action.run(
      () =>
        post({
          action: "perk",
          code,
          name: String(form.get("name") || ""),
          description: String(form.get("description") || ""),
        }),
      { success: "Perk saved.", failure: "Could not save." },
    );
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 text-sm">
      <label>
        Perk name
        <input className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="name" defaultValue={name} required />
      </label>
      <label>
        Description
        <textarea className="mt-1 w-full rounded-2xl border border-line px-3 py-2" name="description" defaultValue={description} required />
      </label>
      <ActionButton type="submit" state={action.state} pendingLabel="Saving" doneLabel="Saved">
        Save perk
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}
