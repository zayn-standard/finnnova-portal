import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { logError, logInfo } from "@/lib/logging";
import { SITE_URL } from "@/lib/marketing/site";
import { emitEmailEvent, lastEmailEventAt } from "@/lib/email/dispatch";
import type { AutomationEvent } from "@/lib/email/automations";
import type { AutomationContent } from "@/lib/email/automation-templates";
import { loadPartnerDesk } from "@/lib/data/partner-desk";
import { addTeamAlert } from "@/lib/data/team-alerts";
import {
  buildPartnerNeverSent,
  buildPartnerQuiet,
  buildPartnerWelcome,
  followUpDue,
  parsePartnerCallCard,
  type PartnerCallCard,
  type PartnerMailFacts,
} from "@/lib/partners/follow-up";

/**
 * Partner follow-up mail: the facts each email is built from, the welcome
 * drip that starts when a partner signs, and the hourly pass that sends the
 * weekly never-sent email and the ten-day gone-quiet email. Every send goes
 * through emitEmailEvent, so the admin switch, the mailing address, the
 * unsubscribe list, the team skip and the three-day gap all apply.
 */

export async function loadPartnerCallCard(): Promise<PartnerCallCard | null> {
  if (isDemoMode()) return { day: "Thursday", time: "2:00 pm ET", link: "https://meet.example.com/finnova-partners", note: "Bring a file if you have one." };
  try {
    const admin = createAdminClient();
    const { data } = await admin.from("program_settings").select("value").eq("key", "partner_call_card").maybeSingle();
    return parsePartnerCallCard(data?.value);
  } catch {
    return null;
  }
}

export async function savePartnerCallCard(card: PartnerCallCard | null, actorId: string | null): Promise<boolean> {
  if (isDemoMode()) return true;
  try {
    const admin = createAdminClient();
    // program_settings.value is jsonb not null, so "hidden" is an empty object, which parsePartnerCallCard reads as no card.
    const value = card ? { day: card.day, time: card.time, link: card.link, note: card.note } : {};
    const { error } = await admin
      .from("program_settings")
      .upsert({ key: "partner_call_card", value, description: "Weekly partner call shown on the partner Home and in follow-up emails. Null hides it." }, { onConflict: "key" });
    if (error) throw error;
    await admin.from("audit_logs").insert({
      actor_id: actorId,
      actor_role: "admin",
      action: "program.partner_call_card_changed",
      table_name: "program_settings",
      record_id: null,
      metadata: { value },
    });
    return true;
  } catch {
    logError("partner_call_card_save_failed");
    return false;
  }
}

type IsoMailRow = {
  id: string;
  legal_name: string;
  display_name: string | null;
  email: string;
  manager_id: string | null;
  status: string | null;
  agreement_on_file: boolean | null;
  commission_rate: number | string | null;
};

async function partnerFacts(isoId: string): Promise<{ facts: PartnerMailFacts; email: string; replyTo: string | null } | null> {
  if (isDemoMode()) return null;
  try {
    const admin = createAdminClient();
    const { data: iso } = await admin
      .from("isos")
      .select("id, legal_name, display_name, email, manager_id, status, agreement_on_file, commission_rate")
      .eq("id", isoId)
      .maybeSingle();
    if (!iso) return null;
    const row = iso as IsoMailRow;
    type ManagerRow = { display_name: string; email: string; phone: string | null; booking_url: string | null };
    let manager: ManagerRow | null = null;
    if (row.manager_id) {
      const { data } = await admin.from("partner_managers").select("display_name, email, phone, booking_url").eq("id", row.manager_id).maybeSingle();
      manager = data ? (data as unknown as ManagerRow) : null;
    }
    const { count } = await admin.from("merchants").select("id", { count: "exact", head: true }).eq("iso_id", isoId);
    const callCard = await loadPartnerCallCard();
    return {
      email: row.email,
      replyTo: manager?.email ?? null,
      facts: {
        partnerName: row.display_name || row.legal_name,
        managerName: manager?.display_name ?? null,
        managerEmail: manager?.email ?? null,
        managerPhone: manager?.phone ?? null,
        bookingUrl: manager?.booking_url ?? null,
        callCard,
        dashboardUrl: `${SITE_URL}/iso/dashboard`,
        dealsUrl: `${SITE_URL}/iso/files`,
        dealsSent: count ?? 0,
        commissionRate: Number(row.commission_rate ?? 0),
      },
    };
  } catch {
    logError("partner_mail_facts_failed");
    return null;
  }
}

/** The copy for a partner event, built fresh at send time so names and the call card are current. */
export async function partnerContentFor(event: AutomationEvent, isoId: string): Promise<{ content: AutomationContent; replyTo: string | null } | null> {
  const loaded = await partnerFacts(isoId);
  if (!loaded) return null;
  const { facts, replyTo } = loaded;
  switch (event) {
    case "partner.welcome_0":
      return { content: buildPartnerWelcome(0, facts), replyTo };
    case "partner.welcome_2":
      return { content: buildPartnerWelcome(2, facts), replyTo };
    case "partner.welcome_5":
      return { content: buildPartnerWelcome(5, facts), replyTo };
    case "partner.welcome_10":
      return { content: buildPartnerWelcome(10, facts), replyTo };
    case "partner.never_sent":
      return { content: buildPartnerNeverSent(facts), replyTo };
    case "partner.quiet":
      return { content: buildPartnerQuiet(facts), replyTo };
    default:
      return null;
  }
}

/** True once the partner has sent any deal. Stops the welcome drip. */
export async function partnerHasFirstDeal(isoId: string): Promise<boolean> {
  if (isDemoMode()) return false;
  try {
    const admin = createAdminClient();
    const { data } = await admin.from("isos").select("first_deal_at").eq("id", isoId).maybeSingle();
    if (data?.first_deal_at) return true;
    const { count } = await admin.from("merchants").select("id", { count: "exact", head: true }).eq("iso_id", isoId);
    return (count ?? 0) > 0;
  } catch {
    return false;
  }
}

/**
 * Called when a partner signs the agreement. Day 0 goes now (if its switch
 * is on); days 2, 5 and 10 are queued and each checks its own switch, the
 * first-deal stop and every send gate when its time comes.
 */
export async function startPartnerWelcome(isoId: string): Promise<void> {
  if (isDemoMode()) return;
  const loaded = await partnerFacts(isoId);
  if (!loaded) return;
  const day0 = await partnerContentFor("partner.welcome_0", isoId);
  await emitEmailEvent({ event: "partner.welcome_0", recipient: loaded.email, relatedId: isoId, content: day0?.content ?? null, replyTo: loaded.replyTo });
  for (const event of ["partner.welcome_2", "partner.welcome_5", "partner.welcome_10"] as const) {
    await emitEmailEvent({ event, recipient: loaded.email, relatedId: isoId });
  }
}

/**
 * The hourly pass. Runs once a day at the partner mail hour: the weekly
 * never-sent email and the ten-day gone-quiet email, each only when due.
 */
export async function runPartnerFollowUps(now = new Date()): Promise<{ considered: number; emitted: number }> {
  if (isDemoMode()) return { considered: 0, emitted: 0 };
  let considered = 0;
  let emitted = 0;
  try {
    const { partners } = await loadPartnerDesk(now);
    for (const partner of partners) {
      considered += 1;
      const candidate = partner.segment === "never_sent" ? "partner.never_sent" : partner.segment === "quiet" ? "partner.quiet" : null;
      if (!candidate) continue;
      const lastSameEventAt = await lastEmailEventAt(candidate, partner.email);
      const due = followUpDue(
        { segment: partner.segment, status: partner.status, agreementOnFile: partner.agreementOnFile, createdAt: partner.createdAt, lastSameEventAt },
        now,
      );
      if (!due) continue;
      const built = await partnerContentFor(due, partner.id);
      if (!built) continue;
      await emitEmailEvent({ event: due, recipient: partner.email, relatedId: partner.id, content: built.content, replyTo: built.replyTo });
      emitted += 1;
    }
    if (emitted) logInfo("partner_follow_ups_run", { emitted });
  } catch {
    logError("partner_follow_ups_failed");
  }
  return { considered, emitted };
}

/** Raised from the deal route the first time a partner sends a deal. */
export async function alertFirstPartnerDeal(options: { isoId: string; partnerName: string; businessName: string; wasFirst: boolean }): Promise<void> {
  if (!options.wasFirst) return;
  await addTeamAlert({
    kind: "partner_first_deal",
    title: `First deal from ${options.partnerName}`,
    body: `${options.businessName} came in from their link. A complete file makes the first call faster.`,
    href: `/staff/partners/${options.isoId}`,
    isoId: options.isoId,
  });
}
