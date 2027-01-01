"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ActionButton, ActionMessage, fieldClass } from "@/components/ui";
import { usePortalAction, postJson } from "@/lib/hooks/use-portal-action";
import { formatUsd } from "@/lib/format";
import type { LeadSummary, RepOption } from "@/lib/data/leads";
import {
  DISPOSITION_LABELS,
  STATUS_LABELS,
  formatPhone,
  localTimeLabel,
  type LeadStatus,
} from "@/lib/leads/model";
import { US_STATES } from "@/config/us-states";
import { DESK_VIEWS, relativeTime, type DeskView } from "@/lib/leads/views";

const STATUS_TONE: Record<LeadStatus, string> = {
  new: "bg-sky-50 text-sky-800 ring-sky-200",
  working: "bg-amber-50 text-amber-800 ring-amber-200",
  callback: "bg-violet-50 text-violet-800 ring-violet-200",
  interested: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  booked: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  file_started: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  in_file: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  not_interested: "bg-stone-100 text-stone-700 ring-stone-200",
  no_contact: "bg-stone-100 text-stone-700 ring-stone-200",
  bad_number: "bg-stone-100 text-stone-700 ring-stone-200",
  do_not_call: "bg-rose-50 text-rose-800 ring-rose-200",
};

export function StatusPill({ status }: { status: LeadStatus }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${STATUS_TONE[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

function useParamSetter() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "" || value === "all") next.delete(key);
      else next.set(key, value);
    }
    const query = next.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };
}

export function DeskTabs({
  active,
  counts,
}: {
  active: DeskView;
  counts: Partial<Record<DeskView, number>>;
}) {
  const setParams = useParamSetter();
  return (
    <div
      className="flex flex-wrap gap-2"
      role="tablist"
      aria-label="Lead views"
    >
      {DESK_VIEWS.map((view) => (
        <button
          key={view.key}
          type="button"
          role="tab"
          aria-selected={active === view.key}
          onClick={() =>
            setParams({ view: view.key === "queue" ? null : view.key })
          }
          className={`rounded-full px-3 py-1 text-xs font-semibold ${active === view.key ? "bg-ink text-white" : "border border-line text-ink hover:bg-cream"}`}
        >
          {view.label}
          {counts[view.key] !== undefined ? (
            <span
              className={`ml-1.5 ${active === view.key ? "text-white/70" : "text-muted"}`}
            >
              {counts[view.key]}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function DeskFilters({
  reps,
  states,
  batches,
  rep,
  state,
  batch,
  query,
}: {
  reps: RepOption[];
  states: string[];
  batches: string[];
  rep: string;
  state: string;
  batch: string;
  query: string;
}) {
  const setParams = useParamSetter();
  const [text, setText] = useState(query);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setParams({ q: text.trim() || null });
      }}
      className="flex flex-wrap items-center gap-2 text-sm"
    >
      <div className="w-64">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Search name, owner, phone"
          className={fieldClass}
          aria-label="Search leads"
        />
      </div>
      <div className="w-44">
        <select
          value={rep}
          onChange={(event) => setParams({ rep: event.target.value })}
          className={fieldClass}
          aria-label="Rep"
        >
          <option value="all">Every rep</option>
          <option value="none">Unassigned</option>
          {reps.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </div>
      <div className="w-36">
        <select
          value={state}
          onChange={(event) => setParams({ state: event.target.value })}
          className={fieldClass}
          aria-label="State"
        >
          <option value="all">Every state</option>
          {states.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
      </div>
      {batches.length > 0 ? (
        <div className="w-44">
          <select
            value={batch}
            onChange={(event) => setParams({ batch: event.target.value })}
            className={fieldClass}
            aria-label="Drop"
          >
            <option value="all">Every drop</option>
            <option value="website">Website requests</option>
            {batches.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <button
        type="submit"
        className="rounded-md border border-line px-3 py-2 text-xs font-semibold text-ink hover:bg-cream"
      >
        Search
      </button>
    </form>
  );
}

export function LeadTable({
  leads,
  emptyTitle,
  emptyBody,
}: {
  leads: LeadSummary[];
  emptyTitle: string;
  emptyBody: string;
}) {
  if (leads.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line bg-card px-5 py-8 text-center">
        <p className="font-semibold text-ink">{emptyTitle}</p>
        <p className="mt-2 text-sm text-muted">{emptyBody}</p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-3xl border border-line bg-card">
      <table className="w-full min-w-[960px] text-sm">
        <thead>
          <tr className="border-b border-line text-left text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">
            <th className="px-4 py-3">Business</th>
            <th className="px-4 py-3">Where</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Rep</th>
            <th className="px-4 py-3 text-right">Debt service</th>
            <th className="px-4 py-3 text-right">Balance</th>
            <th className="px-4 py-3">Last</th>
            <th className="px-4 py-3">Next</th>
            <th className="px-4 py-3 text-right">Tries</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => (
            <tr
              key={lead.id}
              className="border-b border-line/70 last:border-0 hover:bg-cream/60"
            >
              <td className="px-4 py-3">
                <Link
                  href={`/staff/leads/${lead.id}`}
                  className="font-semibold text-ink hover:text-emerald"
                >
                  {lead.legalName}
                </Link>
                <div className="text-xs text-muted">
                  {lead.ownerName ?? "Owner unknown"}
                  {lead.tier ? ` · Tier ${lead.tier}` : ""}
                  {lead.sourceRank !== null ? ` · #${lead.sourceRank}` : ""}
                  {lead.tcpaLitigator ? (
                    <span className="ml-2 font-semibold text-rose-700">
                      TCPA litigator
                    </span>
                  ) : null}
                  {lead.callableCount === 0 && !lead.tcpaLitigator ? (
                    <span className="ml-2 font-semibold text-amber-700">
                      No callable number
                    </span>
                  ) : null}
                </div>
              </td>
              <td className="px-4 py-3 text-ink">
                {lead.city ? `${lead.city}, ` : ""}
                {lead.state ?? "?"}
                <div className="text-xs text-muted">
                  {lead.state ? localTimeLabel(lead.state) : ""}
                </div>
              </td>
              <td className="px-4 py-3">
                <StatusPill status={lead.status} />
              </td>
              <td className="px-4 py-3 text-ink">
                {lead.assignedToName ?? (
                  <span className="text-muted">Pool</span>
                )}
              </td>
              <td className="px-4 py-3 text-right text-ink">
                {lead.weeklyDebtService !== null
                  ? `${formatUsd(lead.weeklyDebtService)}/wk`
                  : ""}
              </td>
              <td className="px-4 py-3 text-right text-ink">
                {lead.estBalanceTotal !== null
                  ? formatUsd(lead.estBalanceTotal)
                  : ""}
              </td>
              <td className="px-4 py-3 text-ink">
                {relativeTime(lead.lastContactAt)}
                {lead.lastOutcome ? (
                  <div className="text-xs text-muted">
                    {DISPOSITION_LABELS[lead.lastOutcome]}
                  </div>
                ) : null}
              </td>
              <td className="px-4 py-3 text-ink">
                {lead.nextContactAt ? relativeTime(lead.nextContactAt) : ""}
              </td>
              <td className="px-4 py-3 text-right text-ink">{lead.attempts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ImportLeadsForm() {
  const action = usePortalAction<{ message?: string }>();
  const [batch, setBatch] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await action.run(
      () => fetch("/api/leads/import", { method: "POST", body: form }),
      { failure: "The sheet could not be imported." },
    );
    if (result?.ok) {
      action.setMessage(result.message ?? "Imported.");
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <input
          name="batch"
          value={batch}
          onChange={(event) => setBatch(event.target.value)}
          placeholder="Drop name, for example First drop"
          className={fieldClass}
          required
          maxLength={120}
          aria-label="Drop name"
        />
        <input
          ref={fileRef}
          name="file"
          type="file"
          accept=".csv,text/csv"
          className={`${fieldClass} file:mr-3 file:rounded-md file:border-0 file:bg-cream file:px-3 file:py-1 file:text-xs file:font-semibold`}
          required
          aria-label="CSV file"
        />
        <ActionButton
          type="submit"
          state={action.state}
          pendingLabel="Importing"
          doneLabel="Imported"
          variant="secondary"
        >
          Import sheet
        </ActionButton>
      </div>
      <p className="text-xs text-muted">
        The by-importance sheet from the lead provider. Uploading the same drop
        again updates the rows and keeps the call history.
      </p>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}

export function AddLeadForm() {
  const action = usePortalAction<{ leadId?: string }>();
  const [values, setValues] = useState({
    legalName: "",
    ownerName: "",
    phone: "",
    email: "",
    state: "",
    city: "",
    notes: "",
  });
  const set =
    (key: keyof typeof values) =>
    (
      event: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setValues((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await action.run(
      () => postJson("/api/leads", { action: "create", ...values }),
      {
        failure: "The lead could not be added.",
        next: (data) =>
          data.leadId ? `/staff/leads/${data.leadId}` : undefined,
      },
    );
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          value={values.legalName}
          onChange={set("legalName")}
          placeholder="Business name"
          className={fieldClass}
          required
          maxLength={200}
          aria-label="Business name"
        />
        <input
          value={values.ownerName}
          onChange={set("ownerName")}
          placeholder="Owner name"
          className={fieldClass}
          maxLength={200}
          aria-label="Owner name"
        />
        <input
          value={values.phone}
          onChange={set("phone")}
          placeholder="Phone"
          className={fieldClass}
          maxLength={25}
          inputMode="tel"
          aria-label="Phone"
        />
        <input
          value={values.email}
          onChange={set("email")}
          placeholder="Email"
          className={fieldClass}
          maxLength={254}
          type="email"
          aria-label="Email"
        />
        <input
          value={values.city}
          onChange={set("city")}
          placeholder="City"
          className={fieldClass}
          maxLength={100}
          aria-label="City"
        />
        <select
          value={values.state}
          onChange={set("state")}
          className={fieldClass}
          aria-label="State"
        >
          <option value="">State</option>
          {US_STATES.map((state) => (
            <option key={state.code} value={state.code}>
              {state.name}
            </option>
          ))}
        </select>
      </div>
      <textarea
        value={values.notes}
        onChange={set("notes")}
        placeholder="Anything worth knowing before the first call"
        className={`${fieldClass} min-h-20`}
        maxLength={4000}
        aria-label="Notes"
      />
      <div className="flex items-center gap-3">
        <ActionButton
          type="submit"
          state={action.state}
          pendingLabel="Adding"
          doneLabel="Added"
          variant="secondary"
        >
          Add lead
        </ActionButton>
        <ActionMessage state={action.state} message={action.message} />
      </div>
    </form>
  );
}

export function DeskTools({ isAdmin }: { isAdmin: boolean }) {
  const [open, setOpen] = useState<"import" | "add" | null>(null);
  return (
    <div className="rounded-3xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(open === "add" ? null : "add")}
          className={`rounded-full px-3 py-1 text-xs font-semibold ${open === "add" ? "bg-ink text-white" : "border border-line text-ink hover:bg-cream"}`}
        >
          Add a lead
        </button>
        {isAdmin ? (
          <button
            type="button"
            onClick={() => setOpen(open === "import" ? null : "import")}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${open === "import" ? "bg-ink text-white" : "border border-line text-ink hover:bg-cream"}`}
          >
            Import a sheet
          </button>
        ) : null}
      </div>
      {open === "add" ? (
        <div className="mt-4">
          <AddLeadForm />
        </div>
      ) : null}
      {open === "import" && isAdmin ? (
        <div className="mt-4">
          <ImportLeadsForm />
        </div>
      ) : null}
    </div>
  );
}

export function PhoneLine({
  number,
  label,
}: {
  number: string;
  label: string;
}) {
  return (
    <span className="text-ink">
      <a href={`tel:${number}`} className="font-medium hover:text-emerald">
        {formatPhone(number)}
      </a>
      <span className="ml-2 text-xs text-muted">{label}</span>
    </span>
  );
}
