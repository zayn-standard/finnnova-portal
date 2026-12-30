import Link from "next/link";
import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";
import { DeskMeters } from "@/components/desk-meters";
import { IsoFilesBoard } from "@/components/iso-files-board";
import { stageLabel, stageTone } from "@/lib/iso/stages";

export const metadata = { title: "Desk" };

export default async function StaffDashboardPage() {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "team_lead"].includes(session.role)) {
    redirect("/login");
  }
  const store = await getPhase2Store();
  const merchants = store.merchants;
  const active = merchants.filter((merchant) => merchant.enrollmentStatus === "active");
  const feeCollected = merchants.reduce((sum, merchant) => sum + merchant.feeCollected, 0);
  const feeOutstanding = active.reduce((sum, merchant) => sum + Math.max(0, merchant.programFee - merchant.feeCollected), 0);
  const settlementFunds = active.reduce((sum, merchant) => sum + merchant.settlementAvailable, 0);
  const openAlerts = store.alerts.filter((alert) => alert.status === "open");
  const openTasks = store.tasks
    .filter((task) => task.status !== "done" && task.status !== "completed")
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    .slice(0, 8);
  const recent = [...store.statusHistory].sort((a, b) => b.changedAt.localeCompare(a.changedAt)).slice(0, 8);
  const nameOf = (merchantId: string) => merchants.find((merchant) => merchant.id === merchantId)?.legalName ?? "A file";
  const files = merchants.map((merchant) => ({
    id: merchant.id,
    name: merchant.legalName,
    stage: merchant.enrollmentStatus,
    enrolledDebt: merchant.enrolledDebt,
    programFee: merchant.programFee,
    extra: {
      fee: formatUsd(Math.max(0, merchant.programFee - merchant.feeCollected)),
      settlement: formatUsd(merchant.settlementAvailable),
      weekly: formatUsd(merchant.programWeeklyPayment ?? merchant.weeklyPayment),
    },
  }));

  return (
    <PortalShell
      eyebrow={session.role === "admin" ? "Admin" : "Staff"}
      brand={session.role === "admin" ? "Admin desk" : "Staff desk"}
      title={`Good to see you, ${session.fullName.split(" ")[0]}`}
      description="Every merchant file, what it owes, what it has paid, and what needs a hand today."
      nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}
      badge={{ label: "Active files", value: String(active.length), note: `${merchants.length} on the desk` }}
      action={{ href: "/admin/esign", label: "Send for signature" }}
      idleMinutes={30}
    >
      <DeskMeters
        meters={[
          { label: "Fees collected", value: feeCollected, lead: true, note: "On cleared payments, all files" },
          { label: "Fees still to collect", value: feeOutstanding, note: "Across active files" },
          { label: "Settlement funds", value: settlementFunds, note: "Available to negotiate with" },
          { label: "Needs attention", value: openAlerts.length + openTasks.length, money: false, note: "Open alerts and tasks" },
        ]}
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_0.8fr]">
        <section className="min-w-0 rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Needs a hand</h2>
          {openAlerts.length === 0 && openTasks.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
              Nothing is waiting. Missed payments and due tasks show up here.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line text-sm">
              {openAlerts.map((alert) => (
                <li key={alert.id} className="flex flex-wrap items-start gap-3 py-3">
                  <span className="mt-1 inline-flex h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/staff/merchants/${alert.merchantId}`} className="font-semibold text-ink hover:text-emerald hover:underline">
                      {nameOf(alert.merchantId)}
                    </Link>
                    <p className="text-muted">{alert.message}</p>
                  </div>
                  <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800 ring-1 ring-rose-200">Missed payment</span>
                </li>
              ))}
              {openTasks.map((task) => (
                <li key={task.id} className="flex flex-wrap items-start gap-3 py-3">
                  <span className="mt-1 inline-flex h-2.5 w-2.5 shrink-0 rounded-full bg-coin" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/staff/merchants/${task.merchantId}`} className="font-semibold text-ink hover:text-emerald hover:underline">
                      {nameOf(task.merchantId)}
                    </Link>
                    <p className="text-muted">
                      {task.title} · {task.owner}
                    </p>
                  </div>
                  <span className="text-xs text-muted tabular-nums">due {task.dueAt.slice(0, 10)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="min-w-0 rounded-3xl border border-line bg-card p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Latest moves</h2>
          {recent.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Status changes land here as files move.</p>
          ) : (
            <ul className="mt-4 space-y-3 text-sm">
              {recent.map((entry) => (
                <li key={entry.id} className="flex items-center gap-3">
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${stageTone(entry.toStatus)}`}>{stageLabel(entry.toStatus)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{nameOf(entry.merchantId)}</p>
                    <p className="truncate text-xs text-muted">
                      {entry.changedAt.slice(0, 10)} · {entry.changedBy}
                      {entry.reason ? ` · ${entry.reason}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <IsoFilesBoard
        files={files}
        heading="Merchant files"
        hrefBase="/staff/merchants"
        columns={[
          { key: "fee", label: "Fee remaining" },
          { key: "settlement", label: "Settlement funds" },
          { key: "weekly", label: "Weekly" },
        ]}
      />
    </PortalShell>
  );
}
