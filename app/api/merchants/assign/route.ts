import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";

const schema = z.object({
  merchantId: z.string().uuid(),
  negotiatorId: z.string().uuid(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff"].includes(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Choose a negotiator." }, { status: 400 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: false, error: "Assignment needs the live database." }, { status: 400 });
  }
  const admin = createAdminClient();
  const { data: negotiator } = await admin
    .from("profiles")
    .select("id, role")
    .eq("id", parsed.data.negotiatorId)
    .maybeSingle();
  if (negotiator?.role !== "negotiator") {
    return NextResponse.json({ ok: false, error: "That user is not a negotiator." }, { status: 400 });
  }
  const { error } = await admin
    .from("merchants")
    .update({ assigned_negotiator_id: parsed.data.negotiatorId })
    .eq("id", parsed.data.merchantId);
  if (error) {
    return NextResponse.json({ ok: false, error: "Negotiator could not be assigned." }, { status: 400 });
  }
  await admin.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: session.role,
    action: "merchant.negotiator_assigned",
    table_name: "merchants",
    record_id: parsed.data.merchantId,
    metadata: { negotiatorId: parsed.data.negotiatorId },
  });
  return NextResponse.json({ ok: true });
}
