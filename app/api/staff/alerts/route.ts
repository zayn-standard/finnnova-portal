import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { loadTeamAlerts, markTeamAlertsRead } from "@/lib/data/team-alerts";

const TEAM_ROLES = new Set(["admin", "staff", "team_lead"]);

const schema = z.object({ ids: z.array(z.string().min(1)).min(1).max(100) });

/** The team bell: the latest alerts and how many this person has not read. */
export async function GET() {
  const session = await getPortalSession();
  if (!session || !TEAM_ROLES.has(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const alerts = await loadTeamAlerts(session.userId, 30);
  return NextResponse.json({ ok: true, alerts, unread: alerts.filter((alert) => !alert.read).length });
}

/** Marks alerts read for this person only. */
export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !TEAM_ROLES.has(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Nothing to mark." }, { status: 400 });
  }
  await markTeamAlertsRead(session.userId, parsed.data.ids);
  return NextResponse.json({ ok: true });
}
