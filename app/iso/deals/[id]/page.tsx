import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { loadIsoDeal } from "@/lib/data/iso-deals";
import { loadIsoGame } from "@/lib/data/iso-game";
import { loadPartnerDebts } from "@/lib/data/partner-debts";
import { markRead } from "@/lib/data/iso-messages";
import { formatUsd } from "@/lib/format";
import { dealDocumentTypeLabel } from "@/lib/iso/deal-documents";
import { checklistSummary, dealChecklist } from "@/lib/iso/deal-checklist";
import { PIPELINE_STAGES, declineReasonText, nextOwnerLabel, stageExplainer, stageLabel, stageTone } from "@/lib/iso/stages";
import { IsoShell } from "@/components/iso-shell";
import { IsoDealMessageComposer, IsoDealUploadForm } from "@/components/iso-deal-actions";
import { IsoMessageThread } from "@/components/iso-messages";
import { IsoDebtSchedule } from "@/components/iso-debt-schedule";
import { US_STATES } from "@/config/us-states";

export const metadata = { title: "Deal" };

const LONG_DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

function longDate(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : LONG_DATE.format(date);
}

function stateName(code: string | null): string | null {
  if (!code) return null;
  return US_STATES.find((state) => state.code === code.toUpperCase())?.name ?? code.toUpperCase();
}

export default async function IsoDealPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getPortalSession();
  if (!session || !["iso", "admin", "staff"].includes(session.role)) {
    redirect("/login");
  }
  const { id } = await params;
  const [deal, game] = await Promise.all([loadIsoDeal(session, id), loadIsoGame(session.isoId)]);
  if (!deal) notFound();
  const debtEntries = await loadPartnerDebts(deal.id);
  if (session.role === "iso" && session.isoId) {
    // Opening the deal counts as reading FinNova's replies on it.
    await markRead(session.isoId, deal.id, "iso");
  }

  const explainer = stageExplainer(deal.stage);
  const onPipeline = PIPELINE_STAGES.includes(deal.stage as (typeof PIPELINE_STAGES)[number]);
  const currentIndex = PIPELINE_STAGES.indexOf(deal.stage as (typeof PIPELINE_STAGES)[number]);
  const lastUpdate = longDate(deal.updatedAt ?? deal.createdAt);
  const state = stateName(deal.state);
  const checklist = dealChecklist({
    merchantStatus: deal.status,
    documentTypes: deal.documents.map((doc) => doc.documentType),
    debtEntryCount: debtEntries.length,
  });
  const fileSummary = checklistSummary(checklist);

  return (
    <IsoShell
      eyebrow="My deals"
      title={deal.businessName}
      description={`Sent ${longDate(deal.createdAt) || "recently"}. ${explainer.missing}`}
      level={game ? { name: game.levelName, rate: game.commissionRate } : null}
    >
      <section className="rounded-3xl border border-line bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Where it stands</h2>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${stageTone(deal.stage)}`}>{stageLabel(deal.stage)}</span>
        </div>
        {onPipeline ? (
          <ol className="mt-5 grid gap-2 sm:grid-cols-4" aria-label="Deal progress">
            {PIPELINE_STAGES.map((key, index) => {
              const reached = index <= currentIndex;
              const current = index === currentIndex;
              return (
                <li
                  key={key}
                  aria-current={current ? "step" : undefined}
                  className={`rounded-2xl border px-4 py-3 ${
                    current ? "border-emerald bg-emerald text-white" : reached ? "border-emerald/40 bg-emerald-50 text-ink" : "border-line bg-white text-muted"
                  }`}
                >
                  <p className={`text-[11px] tracking-[0.14em] uppercase ${current ? "text-white/70" : "text-muted"}`}>Step {index + 1}</p>
                  <p className="mt-1 font-semibold">{stageLabel(key)}</p>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="mt-4 text-sm text-muted">
            {deal.stage === "declined"
              ? "This file did not qualify, so it is not moving through the pipeline."
              : deal.stage === "hold"
                ? "This file is on hold while a payment issue is worked."
                : "This file is closed."}
          </p>
        )}
      </section>

      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">What&apos;s next</h2>
          <dl className="mt-4 space-y-4 text-sm">
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">What&apos;s missing</dt>
              <dd className="mt-1 text-ink">{explainer.missing}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Who has the next step</dt>
              <dd className="mt-1 text-ink">
                <span className="font-semibold">{nextOwnerLabel(explainer.nextOwner)}</span>
                {explainer.nextLabel ? <span className="block text-muted">{explainer.nextLabel}</span> : null}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Last update</dt>
              <dd className="mt-1 text-ink">{lastUpdate || "Not yet"}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">The client</h2>
          <dl className="mt-4 space-y-4 text-sm">
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Owner</dt>
              <dd className="mt-1 text-ink">{deal.clientName ?? "Not provided"}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">State</dt>
              <dd className="mt-1 text-ink">{state ?? "Not provided"}</dd>
            </div>
            {deal.isoEstimatedDebt != null ? (
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Debt you entered</dt>
                <dd className="mt-1 tabular-nums text-ink">{formatUsd(deal.isoEstimatedDebt)}</dd>
              </div>
            ) : null}
          </dl>
          <p className="mt-4 text-xs text-muted">Contact details, bank information, and identity documents stay with FinNova.</p>
        </section>
      </div>

      {deal.stage !== "declined" && deal.stage !== "cancelled" ? (
        <section className="min-w-0 rounded-3xl border border-line bg-card p-6" aria-labelledby="complete-file-title">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="complete-file-title" className="text-xl font-semibold tracking-tight text-ink">
              A complete file
            </h2>
            <p className={`text-sm font-semibold ${fileSummary.complete ? "text-emerald" : "text-amber-800"}`}>
              {fileSummary.complete ? "Everything is in" : `${fileSummary.received} of ${fileSummary.total} in`}
            </p>
          </div>
          <p className="mt-1 text-sm text-muted">Nothing here holds the deal up. The more that is in, the faster the first call goes.</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {checklist.map((item) => (
              <li key={item.key} className={`rounded-2xl border px-4 py-3 ${item.received ? "border-emerald/40 bg-emerald-50" : "border-line bg-white"}`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-ink">{item.label}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${item.received ? "bg-emerald text-white" : "bg-cream text-muted"}`}>
                    {item.received ? "In" : "Missing"}
                  </span>
                </div>
                {!item.received ? <p className="mt-1 text-xs text-muted">{item.hint}</p> : null}
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t border-line pt-5" aria-labelledby="debt-schedule-title">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 id="debt-schedule-title" className="text-lg font-semibold tracking-tight text-ink">
                Debt schedule
              </h3>
              <p className="text-xs text-muted">Only you and FinNova see this.</p>
            </div>
            <p className="mt-1 text-sm text-muted">
              One line per funder, straight from the funding agreements. FinNova confirms each one on the first call and takes it into the file.
            </p>
            <div className="mt-4">
              <IsoDebtSchedule dealId={deal.id} entries={debtEntries} canEdit={session.role === "iso"} />
            </div>
          </div>
        </section>
      ) : null}

      {deal.stage === "declined" ? (
        <section className="rounded-3xl border border-rose-200 bg-rose-50 p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Why this file did not qualify</h2>
          <p className="mt-2 text-sm text-ink">{declineReasonText(deal.declineReason)}</p>
          <p className="mt-2 text-sm text-muted">If anything changed for this business, message us.</p>
        </section>
      ) : null}

      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        <section className="rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Your documents</h2>
          <p className="mt-1 text-sm text-muted">Files you added to this deal. Only you and FinNova see them.</p>
          {deal.documents.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Nothing uploaded yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line text-sm">
              {deal.documents.map((doc) => (
                <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{doc.fileName}</p>
                    <p className="text-xs text-muted">
                      {dealDocumentTypeLabel(doc.documentType)}
                      {doc.uploadedAt ? ` · ${longDate(doc.uploadedAt)}` : ""}
                    </p>
                  </div>
                  <a className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:bg-cream" href={`/api/documents/${doc.id}/download`}>
                    Download
                  </a>
                </li>
              ))}
            </ul>
          )}
          {session.role === "iso" ? (
            <div className="mt-5 border-t border-line pt-5">
              <IsoDealUploadForm dealId={deal.id} />
            </div>
          ) : null}
        </section>

        <section className="rounded-3xl border border-line bg-card p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Messages on this deal</h2>
            <Link href="/iso/messages" className="text-sm font-semibold text-emerald hover:underline">
              All messages
            </Link>
          </div>
          <div className="mt-4">
            <IsoMessageThread messages={deal.messages} viewer="iso" emptyText="No messages on this deal yet. Ask us anything below." />
          </div>
          {session.role === "iso" ? (
            <div className="mt-5 border-t border-line pt-5">
              <IsoDealMessageComposer dealId={deal.id} />
            </div>
          ) : null}
        </section>
      </div>
    </IsoShell>
  );
}
