import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { promotePartnerDebt } from "@/lib/data/partner-debts";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";

const TEAM_ROLES = new Set(["admin", "staff", "team_lead"]);
const schema = z.object({ entryId: z.string().min(1) });

/** Staff take one partner-listed funder into the file as a real debt. */
export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !TEAM_ROLES.has(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Pick a funder." }, { status: 400 });
  }
  const result = await promotePartnerDebt({ entryId: parsed.data.entryId, actorId: session.userId });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  if (!isDemoMode()) {
    const admin = createAdminClient();
    await admin.from("audit_logs").insert({
      actor_id: session.userId,
      actor_role: session.role,
      action: "debt.promoted_from_partner",
      table_name: "merchant_debts",
      record_id: result.debtId,
      metadata: { merchantId: result.merchantId, entryId: parsed.data.entryId },
    });
  }
  return NextResponse.json({ ok: true, debtId: result.debtId });
}
