"use client";

import { useState, type FormEvent } from "react";
import { ActionButton, ActionMessage, fieldClass } from "@/components/ui";
import { usePortalAction, postJson } from "@/lib/hooks/use-portal-action";
import type { LeadEventRecord, LeadSummary, RepOption } from "@/lib/data/leads";
import {
  DISPOSITIONS,
  DISPOSITION_LABELS,
  LEAD_STATUSES,
  STATUS_LABELS,
  formatPhone,
  type Disposition,
  type LeadStatus,
} from "@/lib/leads/model";
import { relativeTime } from "@/lib/leads/views";

/** Dispositions that need a follow-up time picker. */
const SCHEDULED: readonly Disposition[] = [
  "callback_requested",
  "interested",
  "booked",
];

function toLocalInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function LogCallForm({
  lead,
  compact = false,
  defaultPhone,
  durationSeconds,
  callId,
  onLogged,
}: {
  lead: LeadSummary;
  compact?: boolean;
  defaultPhone?: string | null;
  durationSeconds?: number | null;
  callId?: string | null;
  onLogged?: (summary: string, status: LeadStatus | undefined) => void;
}) {
  const action = usePortalAction<{ message?: string; status?: LeadStatus }>();
  const callable = lead.phoneViews.filter((phone) => phone.callable);
  const [phone, setPhone] = useState<string>(
    defaultPhone ?? callable[0]?.number ?? lead.phones[0]?.number ?? "",
  );
  const [disposition, setDisposition] = useState<Disposition | null>(null);
  const [note, setNote] = useState("");
  const [followUp, setFollowUp] = useState(() =>
    toLocalInputValue(new Date(Date.now() + 24 * 3_600_000)),
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!disposition) {
      action.setMessage("Pick how the call went.");
      return;
    }
    const followUpAt =
      SCHEDULED.includes(disposition) && followUp
        ? new Date(followUp).toISOString()
        : "";
    const result = await action.run(
      () =>
        postJson("/api/leads", {
          action: "log",
          leadId: lead.id,
          disposition,
          phone,
          note,
          durationSeconds: durationSeconds ?? undefined,
          callId: callId ?? "",
          followUpAt,
        }),
      {
        failure: "That did not save.",
        refresh: !onLogged,
        onSuccess: (data) => onLogged?.(data.message ?? "Saved.", data.status),
      },
    );
    if (result?.ok) {
      setNote("");
      setDisposition(null);
      action.setMessage(result.message ?? "Saved.");
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3">
      {lead.phones.length > 1 && !(compact && defaultPhone) ? (
        <select
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          className={`${fieldClass} w-auto`}
          aria-label="Number called"
        >
          {lead.phoneViews.map((entry) => (
            <option key={entry.number} value={entry.number}>
              {formatPhone(entry.number)} · {entry.label}
              {entry.callable ? "" : ` · ${entry.blockedReason}`}
            </option>
          ))}
        </select>
      ) : null}
      <div
        className="flex flex-wrap gap-2"
        role="radiogroup"
        aria-label="How the call went"
      >
        {DISPOSITIONS.map((item) => (
          <button
            key={item}
            type="button"
            role="radio"
            aria-checked={disposition === item}
            onClick={() => setDisposition(item)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              disposition === item
                ? item === "do_not_call"
                  ? "bg-rose-700 text-white"
                  : "bg-ink text-white"
                : "border border-line text-ink hover:bg-cream"
            }`}
          >
            {DISPOSITION_LABELS[item]}
          </button>
        ))}
      </div>
      {disposition && SCHEDULED.includes(disposition) ? (
        <label className="block text-sm text-ink">
          <span className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
            When to follow up
          </span>
          <input
            type="datetime-local"
            value={followUp}
            onChange={(event) => setFollowUp(event.target.value)}
            className={`${fieldClass} mt-1 w-auto`}
          />
        </label>
      ) : null}
      {disposition === "do_not_call" ? (
        <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          This blocks every number and email on the lead for good. Use it only
          when the person asked not to be contacted.
        </p>
      ) : null}
      <textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder={
          compact
            ? "What they said"
            : "What they said, what you promised, anything the next caller needs"
        }
        className={`${fieldClass} ${compact ? "min-h-16" : "min-h-24"}`}
        maxLength={2000}
        aria-label="Call note"
      />
      <div className="flex flex-wrap items-center gap-3">
        <ActionButton
          type="submit"
          state={action.state}
          pendingLabel="Saving"
          doneLabel="Saved"
        >
          Save the call
        </ActionButton>
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </form>
  );
}

export function LeadNoteForm({ leadId }: { leadId: string }) {
  const action = usePortalAction();
  const [note, setNote] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await action.run(
      () => postJson("/api/leads", { action: "note", leadId, note }),
      { failure: "That did not save." },
    );
    if (result?.ok) setNote("");
  }
  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-2 sm:flex-row sm:items-start"
    >
      <textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="Add a note without logging a call"
        className={`${fieldClass} min-h-12 flex-1`}
        maxLength={2000}
        aria-label="Note"
      />
      <ActionButton
        type="submit"
        state={action.state}
        variant="secondary"
        pendingLabel="Saving"
        doneLabel="Saved"
      >
        Add note
      </ActionButton>
    </form>
  );
}

export function AssignRepSelect({
  lead,
  reps,
}: {
  lead: LeadSummary;
  reps: RepOption[];
}) {
  const action = usePortalAction();
  return (
    <div className="flex items-center gap-2">
      <select
        value={lead.assignedTo ?? ""}
        onChange={(event) =>
          void action.run(
            () =>
              postJson("/api/leads", {
                action: "assign",
                leadId: lead.id,
                repId: event.target.value || null,
              }),
            { failure: "That did not save." },
          )
        }
        className={`${fieldClass} w-auto`}
        aria-label="Assigned rep"
        disabled={action.state === "pending"}
      >
        <option value="">Pool (nobody)</option>
        {reps.map((rep) => (
          <option key={rep.id} value={rep.id}>
            {rep.name}
          </option>
        ))}
      </select>
      <ActionMessage state={action.state} message={action.message} />
    </div>
  );
}

export function StatusSelect({ lead }: { lead: LeadSummary }) {
  const action = usePortalAction();
  return (
    <div className="flex items-center gap-2">
      <select
        value={lead.status}
        onChange={(event) =>
          void action.run(
            () =>
              postJson("/api/leads", {
                action: "status",
                leadId: lead.id,
                status: event.target.value,
              }),
            { failure: "That did not save." },
          )
        }
        className={`${fieldClass} w-auto`}
        aria-label="Status"
        disabled={action.state === "pending"}
      >
        {LEAD_STATUSES.map((status) => (
          <option key={status} value={status}>
            {STATUS_LABELS[status]}
          </option>
        ))}
      </select>
      <ActionMessage state={action.state} message={action.message} />
    </div>
  );
}

export function StartFileButton({ lead }: { lead: LeadSummary }) {
  const action = usePortalAction<{ resumeCode?: string }>();
  const [code, setCode] = useState<string | null>(lead.qualificationResumeCode);
  if (code) {
    return (
      <a
        href={`/qualify?resume=${encodeURIComponent(code)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center rounded-md bg-emerald px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-bright"
      >
        Open the intake file
      </a>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <ActionButton
        type="button"
        state={action.state}
        pendingLabel="Starting"
        doneLabel="Started"
        onClick={() =>
          void action.run(
            () =>
              postJson("/api/leads", { action: "start_file", leadId: lead.id }),
            {
              failure: "The file could not be started.",
              onSuccess: (data) => setCode(data.resumeCode ?? null),
            },
          )
        }
      >
        Start the intake file
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </div>
  );
}

const KIND_LABEL: Record<LeadEventRecord["kind"], string> = {
  call: "Call",
  note: "Note",
  status: "Status",
  assign: "Assigned",
  import: "Imported",
  file: "File",
};

function duration(seconds: number | null): string {
  if (!seconds) return "";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes ? `${minutes}m ${rest}s` : `${rest}s`;
}

export function LeadTimeline({ events }: { events: LeadEventRecord[] }) {
  if (events.length === 0)
    return (
      <p className="text-sm text-muted">
        Nothing logged yet. The first call starts the story.
      </p>
    );
  return (
    <ol className="divide-y divide-line/70">
      {events.map((event) => (
        <li key={event.id} className="py-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold text-ink">
              {KIND_LABEL[event.kind]}
            </span>
            {event.outcome ? (
              <span className="font-semibold text-ink">
                {DISPOSITION_LABELS[event.outcome]}
              </span>
            ) : null}
            {event.phone ? (
              <span className="text-muted">{formatPhone(event.phone)}</span>
            ) : null}
            {event.durationSeconds ? (
              <span className="text-muted">
                {duration(event.durationSeconds)}
              </span>
            ) : null}
            <span className="ml-auto text-xs text-muted">
              {event.actorName ? `${event.actorName} · ` : ""}
              {relativeTime(event.occurredAt)}
            </span>
          </div>
          {event.note ? (
            <p className="mt-1 whitespace-pre-wrap text-ink">{event.note}</p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
