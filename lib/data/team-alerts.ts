import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { logError } from "@/lib/logging";

/**
 * The team bell. Short alerts for staff and admin about partners: someone
 * signed, someone sent a first deal, someone wrote in. Read state is per
 * person. Nothing here emails or texts anyone.
 */

export type TeamAlertKind = "partner_signed" | "partner_first_deal" | "partner_message" | "partner_unresponsive";

export type TeamAlert = {
  id: string;
  kind: TeamAlertKind;
  title: string;
  body: string | null;
  href: string | null;
  createdAt: string;
  read: boolean;
};

const DEMO_STAFF_USER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

type DemoAlert = Omit<TeamAlert, "read"> & { readBy: Set<string> };

let demoAlerts: DemoAlert[] | null = null;

function getDemoAlerts(): DemoAlert[] {
  if (demoAlerts) return demoAlerts;
  demoAlerts = [
    {
      id: "alert-1",
      kind: "partner_first_deal",
      title: "First deal from Founding ISO",
      body: "Harbor Demo LLC came in from their link.",
      href: "/staff/partners/11111111-1111-4111-8111-111111111111",
      createdAt: daysAgo(1),
      readBy: new Set(),
    },
    {
      id: "alert-2",
      kind: "partner_signed",
      title: "New partner: Coastal Capital Partners LLC",
      body: "Signed the agreement. Assigned to Kiana Reyes.",
      href: "/staff/partners/11111111-1111-4111-8111-222222222222",
      createdAt: daysAgo(3),
      readBy: new Set([DEMO_STAFF_USER]),
    },
  ];
  return demoAlerts;
}

export async function addTeamAlert(input: { kind: TeamAlertKind; title: string; body?: string | null; href?: string | null; isoId?: string | null }): Promise<void> {
  if (isDemoMode()) {
    getDemoAlerts().unshift({
      id: `alert-${Date.now()}`,
      kind: input.kind,
      title: input.title.slice(0, 200),
      body: input.body?.slice(0, 1000) ?? null,
      href: input.href ?? null,
      createdAt: new Date().toISOString(),
      readBy: new Set(),
    });
    return;
  }
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("team_alerts").insert({
      kind: input.kind,
      title: input.title.slice(0, 200),
      body: input.body?.slice(0, 1000) ?? null,
      href: input.href ?? null,
      iso_id: input.isoId ?? null,
    });
    if (error) throw error;
  } catch {
    // An alert must never fail the action that raised it.
    logError("team_alert_insert_failed", { kind: input.kind });
  }
}

export async function loadTeamAlerts(profileId: string | null, limit = 50): Promise<TeamAlert[]> {
  if (isDemoMode()) {
    return getDemoAlerts()
      .slice(0, limit)
      .map((alert) => ({ id: alert.id, kind: alert.kind, title: alert.title, body: alert.body, href: alert.href, createdAt: alert.createdAt, read: profileId ? alert.readBy.has(profileId) : false }));
  }
  try {
    const admin = createAdminClient();
    const { data: alerts, error } = await admin
      .from("team_alerts")
      .select("id, kind, title, body, href, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    const ids = (alerts ?? []).map((row) => String(row.id));
    const reads = new Set<string>();
    if (profileId && ids.length) {
      const { data } = await admin.from("team_alert_reads").select("alert_id").eq("profile_id", profileId).in("alert_id", ids);
      for (const row of data ?? []) reads.add(String(row.alert_id));
    }
    return (alerts ?? []).map((row) => ({
      id: String(row.id),
      kind: row.kind as TeamAlertKind,
      title: String(row.title),
      body: row.body ? String(row.body) : null,
      href: row.href ? String(row.href) : null,
      createdAt: String(row.created_at),
      read: reads.has(String(row.id)),
    }));
  } catch {
    logError("team_alerts_load_failed");
    return [];
  }
}

export async function countUnreadTeamAlerts(profileId: string | null): Promise<number> {
  const alerts = await loadTeamAlerts(profileId, 100);
  return alerts.filter((alert) => !alert.read).length;
}

export async function markTeamAlertsRead(profileId: string, alertIds: string[]): Promise<void> {
  if (!alertIds.length) return;
  if (isDemoMode()) {
    for (const alert of getDemoAlerts()) {
      if (alertIds.includes(alert.id)) alert.readBy.add(profileId);
    }
    return;
  }
  try {
    const admin = createAdminClient();
    const { error } = await admin
      .from("team_alert_reads")
      .upsert(alertIds.map((alertId) => ({ alert_id: alertId, profile_id: profileId })), { onConflict: "alert_id,profile_id", ignoreDuplicates: true });
    if (error) throw error;
  } catch {
    logError("team_alerts_mark_read_failed");
  }
}
