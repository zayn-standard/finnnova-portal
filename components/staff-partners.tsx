"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { CallListItem, ManagerOption, PartnerContactEntry, PartnerDeskPartner } from "@/lib/data/partner-desk";
import {
  CONTACT_OUTCOMES,
  KIND_LABELS,
  OUTCOME_LABELS,
  SEGMENT_LABELS,
  SEGMENT_ORDER,
  nextStepFor,
  relativeDays,
  relativeDaysInline,
  type ContactOutcome,
  type PartnerSegment,
} from "@/lib/partners/cadence";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

const SEGMENT_TONE: Record<PartnerSegment, string> = {
  new: "bg-sky-50 text-sky-800 ring-sky-200",
  never_sent: "bg-amber-50 text-amber-800 ring-amber-200",
  active: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  quiet: "bg-rose-50 text-rose-800 ring-rose-200",
  unresponsive: "bg-cream text-muted ring-line",
};

export function SegmentPill({ segment }: { segment: PartnerSegment }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${SEGMENT_TONE[segment]}`}>{SEGMENT_LABELS[segment]}</span>;
}

export function prettyPhone(value: string | null): string {
  if (!value) return "";
  const digits = value.replace(/\D/g, "");
  return digits.length === 10 ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` : value;
}

/** The segment tabs above the partner list. Counts come from the whole list, not the current filter. */
export function SegmentTabs({ counts, current, managerId }: { counts: Record<PartnerSegment | "all", number>; current: PartnerSegment | "all"; managerId: string | null }) {
  const tabs: Array<PartnerSegment | "all"> = ["all", ...SEGMENT_ORDER];
  const href = (segment: PartnerSegment | "all") => {
    const params = new URLSearchParams();
    if (segment !== "all") params.set("segment", segment);
    if (managerId) params.set("manager", managerId);
    const query = params.toString();
    return `/staff/partners${query ? `?${query}` : ""}`;
  };
  return (
    <nav aria-label="Partner segments" className="flex flex-wrap gap-2">
      {tabs.map((segment) => {
        const active = segment === current;
        return (
          <Link
            key={segment}
            href={href(segment)}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${active ? "bg-emerald text-white" : "border border-line bg-card text-ink hover:bg-cream"}`}
          >
            {segment === "all" ? "All" : SEGMENT_LABELS[segment]}
            <span className={`rounded-full px-1.5 text-xs tabular-nums ${active ? "bg-white/20" : "bg-cream text-muted"}`}>{counts[segment]}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Pick whose partners to look at. Admins and leads see everyone's; a manager lands on their own. */
export function ManagerFilter({ managers, current, basePath, extra }: { managers: ManagerOption[]; current: string | null; basePath: string; extra?: Record<string, string> }) {
  const href = (managerId: string | null) => {
    const params = new URLSearchParams(extra ?? {});
    if (managerId) params.set("manager", managerId);
    const query = params.toString();
    return `${basePath}${query ? `?${query}` : ""}`;
  };
  if (managers.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted">Manager</span>
      <Link href={href(null)} className={`rounded-full px-3 py-1 font-semibold ${current ? "border border-line text-ink hover:bg-cream" : "bg-ink text-white"}`}>
        Everyone
      </Link>
      {managers.map((manager) => (
        <Link
          key={manager.id}
          href={href(manager.id)}
          className={`rounded-full px-3 py-1 font-semibold ${current === manager.id ? "bg-ink text-white" : "border border-line text-ink hover:bg-cream"}`}
        >
          {manager.displayName}
          {manager.active ? "" : " (paused)"}
        </Link>
      ))}
    </div>
  );
}

export function PartnerTable({ partners }: { partners: PartnerDeskPartner[] }) {
  if (partners.length === 0) {
    return <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">No partners in this list.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-3xl border border-line bg-card">
      <table className="w-full min-w-[56rem] text-left text-sm">
        <thead className="text-[11px] tracking-[0.14em] text-muted uppercase">
          <tr className="border-b border-line">
            <th className="px-5 py-3 font-semibold">Partner</th>
            <th className="px-3 py-3 font-semibold">Manager</th>
            <th className="px-3 py-3 font-semibold">Last contact</th>
            <th className="px-3 py-3 text-right font-semibold">Deals sent</th>
            <th className="px-3 py-3 text-right font-semibold">Enrolled</th>
            <th className="px-5 py-3 font-semibold">Next step</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {partners.map((partner) => (
            <tr key={partner.id} className="hover:bg-cream/60">
              <td className="px-5 py-3">
                <Link href={`/staff/partners/${partner.id}`} className="font-semibold text-ink hover:text-emerald hover:underline">
                  {partner.legalName}
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <SegmentPill segment={partner.segment} />
                  <span>Joined {relativeDaysInline(partner.createdAt)}</span>
                </div>
              </td>
              <td className="px-3 py-3 text-ink">{partner.managerName ?? <span className="text-muted">Unassigned</span>}</td>
              <td className="px-3 py-3">
                <span className="text-ink">{relativeDays(partner.lastContactAt)}</span>
                {partner.lastOutcome ? <span className="block text-xs text-muted">{OUTCOME_LABELS[partner.lastOutcome]}</span> : null}
              </td>
              <td className="px-3 py-3 text-right tabular-nums text-ink">{partner.dealsSent}</td>
              <td className="px-3 py-3 text-right tabular-nums text-ink">{partner.enrolled}</td>
              <td className="px-5 py-3 text-ink">{nextStepFor(partner)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Log how a touch went. Used on the call list and the partner page. */
export function LogContactForm({ isoId, compact = false, onLogged }: { isoId: string; compact?: boolean; onLogged?: (summary: string) => void }) {
  const action = usePortalAction<{ summary?: string }>();
  const [kind, setKind] = useState<"call" | "text" | "email" | "note">("call");
  const [outcome, setOutcome] = useState<ContactOutcome | null>(null);
  const [note, setNote] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await action.run(() => postJson("/api/staff/partners", { action: "log", isoId, kind, outcome: kind === "note" ? null : outcome, note }), {
      failure: "That did not save.",
      onSuccess: (data) => {
        onLogged?.(data.summary ?? "Saved.");
      },
    });
    if (result?.ok) {
      setNote("");
      setOutcome(null);
      action.setMessage(result.summary ?? "Saved.");
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3">
      <div className="flex flex-wrap gap-2 text-sm" role="radiogroup" aria-label="What happened">
        {(["call", "text", "email", "note"] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="radio"
            aria-checked={kind === item}
            onClick={() => setKind(item)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${kind === item ? "bg-ink text-white" : "border border-line text-ink hover:bg-cream"}`}
          >
            {KIND_LABELS[item]}
          </button>
        ))}
      </div>
      {kind !== "note" ? (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Outcome">
          {CONTACT_OUTCOMES.map((item) => (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={outcome === item}
              onClick={() => setOutcome(item)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${
                outcome === item ? "bg-emerald text-white ring-emerald" : "bg-card text-ink ring-line hover:bg-cream"
              }`}
            >
              {OUTCOME_LABELS[item]}
            </button>
          ))}
        </div>
      ) : null}
      <textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        rows={compact ? 2 : 3}
        maxLength={2000}
        placeholder={kind === "note" ? "What to remember" : "What was said, what they need"}
        className="w-full rounded-2xl border border-line bg-white px-4 py-2.5 text-sm"
      />
      <div className="flex flex-wrap items-center gap-3">
        <ActionButton type="submit" size="sm" state={action.state} pendingLabel="Saving" doneLabel="Logged" disabled={kind !== "note" && !outcome}>
          {kind === "note" ? "Save note" : "Log it"}
        </ActionButton>
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </form>
  );
}

/** One partner on today's list, with the phone to dial and the outcome buttons right there. */
export function CallListCard({ item }: { item: CallListItem }) {
  const [logged, setLogged] = useState<string | null>(null);
  const digits = item.phone?.replace(/\D/g, "") ?? "";
  return (
    <li className="rounded-3xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/staff/partners/${item.id}`} className="text-lg font-semibold tracking-tight text-ink hover:text-emerald hover:underline">
              {item.legalName}
            </Link>
            <SegmentPill segment={item.segment} />
          </div>
          <p className="mt-1 text-sm text-ink">{item.reason}</p>
          <p className="mt-1 text-xs text-muted">
            Last contact {relativeDaysInline(item.lastContactAt)}
            {item.lastOutcome ? ` (${OUTCOME_LABELS[item.lastOutcome].toLowerCase()})` : ""} · {item.dealsSent} {item.dealsSent === 1 ? "deal" : "deals"} sent
            {item.noAnswerStreak > 0 ? ` · ${item.noAnswerStreak} no answer in a row` : ""}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-sm">
          {item.phone ? (
            <a href={`tel:${digits || item.phone}`} className="rounded-full bg-emerald px-4 py-2 font-semibold text-white hover:bg-emerald-bright">
              Call {prettyPhone(item.phone)}
            </a>
          ) : (
            <span className="text-muted">No phone on file</span>
          )}
          <a href={`mailto:${item.email}`} className="text-xs text-emerald hover:underline">
            {item.email}
          </a>
        </div>
      </div>
      <div className="mt-4 border-t border-line pt-4">
        {logged ? (
          <p className="text-sm font-semibold text-emerald" role="status">
            {logged}
          </p>
        ) : (
          <LogContactForm isoId={item.id} compact onLogged={setLogged} />
        )}
      </div>
    </li>
  );
}

export function ContactLog({ entries }: { entries: PartnerContactEntry[] }) {
  if (entries.length === 0) {
    return <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Nothing logged yet. The first call goes here.</p>;
  }
  return (
    <ol className="divide-y divide-line text-sm">
      {entries.map((entry) => (
        <li key={entry.id} className="py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-cream px-2 py-0.5 text-xs font-semibold text-ink">{KIND_LABELS[entry.kind]}</span>
            {entry.outcome ? <span className="text-xs font-semibold text-ink">{OUTCOME_LABELS[entry.outcome]}</span> : null}
            <span className="text-xs text-muted">
              {relativeDays(entry.occurredAt)}
              {entry.actorName ? ` · ${entry.actorName}` : ""}
            </span>
          </div>
          {entry.note ? <p className="mt-1 text-ink">{entry.note}</p> : null}
          {entry.nextContactAt ? <p className="mt-1 text-xs text-muted">Next touch {relativeDaysInline(entry.nextContactAt)}</p> : null}
        </li>
      ))}
    </ol>
  );
}

/** Fix a phone or email. The email warning is loud on purpose: it moves their login. */
export function PartnerContactInfoForm({ isoId, phone, email, canEdit }: { isoId: string; phone: string | null; email: string; canEdit: boolean }) {
  const action = usePortalAction();
  const [nextPhone, setNextPhone] = useState(phone ?? "");
  const [nextEmail, setNextEmail] = useState(email);
  const emailChanged = nextEmail.trim().toLowerCase() !== email.toLowerCase();
  if (!canEdit) {
    return (
      <dl className="space-y-3 text-sm">
        <div>
          <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Phone</dt>
          <dd className="mt-1 text-ink">{phone ? prettyPhone(phone) : "Not on file"}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Email</dt>
          <dd className="mt-1 break-all text-ink">{email}</dd>
        </div>
        <p className="text-xs text-muted">An admin or team lead can change these.</p>
      </dl>
    );
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await action.run(() => postJson("/api/staff/partners", { action: "contact_info", isoId, phone: nextPhone, email: nextEmail }), {
      success: emailChanged ? "Saved. Their login now uses the new email." : "Saved.",
      failure: "The change did not save.",
    });
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3 text-sm">
      <label className="block">
        <span className="mb-1 block font-medium text-ink">Phone</span>
        <input value={nextPhone} onChange={(event) => setNextPhone(event.target.value)} type="tel" className="w-full rounded-xl border border-line px-3 py-2" />
      </label>
      <label className="block">
        <span className="mb-1 block font-medium text-ink">Email</span>
        <input value={nextEmail} onChange={(event) => setNextEmail(event.target.value)} type="email" required className="w-full rounded-xl border border-line px-3 py-2" />
      </label>
      {emailChanged ? (
        <p role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          This changes how the partner signs in. From now on they use the new address, and any sign-in link already sent to the old one stops working. Tell them before you save.
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <ActionButton type="submit" size="sm" variant="secondary" state={action.state} pendingLabel="Saving" doneLabel="Saved">
          Save changes
        </ActionButton>
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </form>
  );
}

/** Move a partner to another manager: pick a name, then say yes. */
export function ReassignPartner({ isoId, currentManagerId, managers, canEdit }: { isoId: string; currentManagerId: string | null; managers: ManagerOption[]; canEdit: boolean }) {
  const action = usePortalAction<{ toName?: string }>();
  const [choice, setChoice] = useState<string>("");
  const [confirming, setConfirming] = useState(false);
  const options = managers.filter((manager) => manager.active && manager.id !== currentManagerId);
  const chosen = options.find((manager) => manager.id === choice) ?? null;
  if (!canEdit) return null;
  if (options.length === 0) {
    return <p className="text-sm text-muted">Add another active manager on the Managers page to move partners between them.</p>;
  }
  async function confirm() {
    if (!chosen) return;
    const result = await action.run(() => postJson("/api/staff/partners", { action: "reassign", isoId, managerId: chosen.id }), {
      success: `Moved to ${chosen.displayName}.`,
      failure: "The move did not save.",
    });
    if (result?.ok) {
      setConfirming(false);
      setChoice("");
    }
  }
  return (
    <div className="space-y-3 text-sm">
      <label className="block">
        <span className="mb-1 block font-medium text-ink">Move to</span>
        <select
          value={choice}
          onChange={(event) => {
            setChoice(event.target.value);
            setConfirming(false);
          }}
          className="w-full rounded-xl border border-line bg-white px-3 py-2"
        >
          <option value="">Choose a manager</option>
          {options.map((manager) => (
            <option key={manager.id} value={manager.id}>
              {manager.displayName}
            </option>
          ))}
        </select>
      </label>
      {chosen && !confirming ? (
        <ActionButton type="button" size="sm" variant="secondary" onClick={() => setConfirming(true)}>
          Move to {chosen.displayName}
        </ActionButton>
      ) : null}
      {chosen && confirming ? (
        <div className="rounded-2xl border border-line bg-cream px-4 py-3">
          <p className="text-ink">
            Move this partner to <span className="font-semibold">{chosen.displayName}</span>? They keep their deals, rate and history. Only the manager changes.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <ActionButton type="button" size="sm" state={action.state} pendingLabel="Moving" doneLabel="Moved" onClick={() => void confirm()}>
              Yes, move them
            </ActionButton>
            <ActionButton type="button" size="sm" variant="ghost" onClick={() => setConfirming(false)} disabled={action.pending}>
              Not now
            </ActionButton>
          </div>
        </div>
      ) : null}
      <ActionMessage state={action.state} message={action.message} />
    </div>
  );
}
