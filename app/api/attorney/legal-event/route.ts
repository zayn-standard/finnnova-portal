import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/env";

const schema = z.object({
  eventId: z.string().uuid(),
  confirmDeadline: z.boolean().optional(),
  letterApprovalStatus: z.enum(["placeholder", "pending", "approved", "rejected"]).optional(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || (session.role !== "attorney" && session.role !== "admin")) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid legal-event update." }, { status: 400 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: true, demo: true });
  }

  const supabase = await createClient();
  const patch: Record<string, string | null> = {};
  if (parsed.data.confirmDeadline) {
    patch.deadline_confirmed_at = new Date().toISOString();
    patch.deadline_confirmed_by = session.userId;
  }
  if (parsed.data.letterApprovalStatus) {
    patch.letter_approval_status = parsed.data.letterApprovalStatus;
  }
  const { error } = await supabase.from("legal_events").update(patch).eq("id", parsed.data.eventId);
  if (error) {
    return NextResponse.json({ ok: false, error: "The legal event could not be updated." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
