import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getPortalSession } from "@/lib/auth/session";
import { listReps, loadLeads, type LeadSummary } from "@/lib/data/leads";
import { CLOSED_STATUSES, buildQueue, insideCallWindow, isDue, normalizePhoneDigits } from "@/lib/leads/model";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";
import { DeskFilters, DeskTabs, DeskTools, LeadTable } from "@/components/lead-desk";
import { DESK_VIEWS, type DeskView } from "@/lib/leads/views";

export const metadata = { title: "Leads" };
export const dynamic = "force-dynamic";

type Search = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function matchesView(lead: LeadSummary, view: DeskView, userId: string): boolean {
  switch (view) {
    case "all":
      return true;
    case "mine":
      return lead.assignedTo === userId;
    case "file":
      return lead.status === "file_started" || lead.status === "in_file";
    case "closed":
      return CLOSED_STATUSES.includes(lead.status);
    case "queue":
      return isDue(lead);
    default:
      return lead.status === view;
  }
}

export default async function StaffLeadsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "team_lead"].includes(session.role)) {
    redirect("/login");
  }
  const params = await searchParams;
  const viewParam = one(params.view);
  const view: DeskView = (DESK_VIEWS.some((entry) => entry.key === viewParam) ? viewParam : "queue") as DeskView;
  const rep = one(params.rep) || "all";
  const state = (one(params.state) || "all").toUpperCase();
  const batch = one(params.batch) || "all";
  const query = one(params.q).trim().toLowerCase();

  const [leads, reps] = await Promise.all([loadLeads(), listReps()]);

  const filtered = leads.filter((lead) => {
    if (rep === "none" ? lead.assignedTo !== null : rep !== "all" && lead.assignedTo !== rep) return false;
    if (state !== "ALL" && (lead.state ?? "") !== state) return false;
    if (batch === "website" ? lead.source !== "website" : batch !== "all" && lead.sourceBatch !== batch) return false;
    if (query) {
      const digits = normalizePhoneDigits(query);
      const haystack = [lead.legalName, lead.dbaName, lead.ownerName, lead.city, ...lead.emails.map((email) => email.address)].filter(Boolean).join(" ").toLowerCase();
      const phoneHit = digits.length >= 4 && lead.phones.some((phone) => normalizePhoneDigits(phone.number).includes(digits));
      if (!haystack.includes(query) && !phoneHit) return false;
    }
    return true;
  });

  const counts = Object.fromEntries(DESK_VIEWS.map((entry) => [entry.key, filtered.filter((lead) => matchesView(lead, entry.key, session.userId)).length])) as Record<DeskView, number>;
  const visible =
    view === "queue"
      ? buildQueue(filtered, { repId: session.role === "admin" ? null : session.userId, honorWindow: false })
      : filtered.filter((lead) => matchesView(lead, view, session.userId)).sort((a, b) => (a.nextContactAt ?? "9").localeCompare(b.nextContactAt ?? "9") || (a.sourceRank ?? 9999) - (b.sourceRank ?? 9999));
  const dueNow = view === "queue" ? visible.filter((lead) => insideCallWindow(lead.state)).length : 0;
  const states = Array.from(new Set(leads.map((lead) => lead.state).filter((code): code is string => Boolean(code)))).sort();
  const batches = Array.from(new Set(leads.map((lead) => lead.sourceBatch).filter((name): name is string => Boolean(name)))).sort();
  const open = leads.filter((lead) => ["new", "working", "callback", "interested", "booked"].includes(lead.status)).length;

  return (
    <PortalShell
      eyebrow="Leads"
      title="Lead desk"
      description="Every business on the list, who is working it, and what happens next. Work from the queue so the day starts where it is already morning."
      nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}
      brand={session.role === "admin" ? "Admin desk" : "Staff desk"}
      badge={{ label: "Open leads", value: String(open), note: `${leads.length} total` }}
      action={{ href: "/staff/leads/dial", label: "Start dialing" }}
      idleMinutes={30}
      wide
    >
      <Suspense fallback={null}>
        <DeskTabs active={view} counts={counts} />
        <DeskFilters reps={reps} states={states} batches={batches} rep={rep} state={state === "ALL" ? "all" : state} batch={batch} query={one(params.q)} />
      </Suspense>
      {view === "queue" ? (
        <p className="text-sm text-muted">
          {visible.length === 0 ? "Nothing is due." : `${visible.length} due, ${dueNow} inside the 8am to 9pm window where they are.`}{" "}
          <Link href="/staff/leads/dial" className="font-semibold text-emerald hover:underline">
            Start dialing
          </Link>
        </p>
      ) : null}
      <LeadTable
        leads={visible}
        emptyTitle={view === "queue" ? "The queue is clear" : "No leads here"}
        emptyBody={view === "queue" ? "Callbacks and new leads show up here when they are due." : "Change the view or the filters, or add a lead below."}
      />
      <DeskTools isAdmin={session.role === "admin"} />
    </PortalShell>
  );
}
