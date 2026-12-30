import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { isAutomationEvent } from "@/lib/email/automations";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";

const schema = z.object({
  eventName: z.string(),
  paused: z.boolean(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success || !isAutomationEvent(parsed.data.eventName)) {
    return NextResponse.json({ ok: false, error: "Unknown automation." }, { status: 400 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: false, error: "Email tables are not available in demo mode." }, { status: 503 });
  }
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("email_automations")
    .update({ paused: parsed.data.paused, updated_at: new Date().toISOString() })
    .eq("event_name", parsed.data.eventName);
  if (error) {
    return NextResponse.json(
      { ok: false, error: "The automation table is not available yet." },
      { status: 503 },
    );
  }
  return NextResponse.json({ ok: true });
}
