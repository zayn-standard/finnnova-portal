import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/env";

const schema = z.object({
  displayName: z.string().trim().min(2).max(80),
  optIn: z.boolean(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Enter a display name." }, { status: 400 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: true });
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("isos")
    .update({
      display_name: parsed.data.displayName,
      leaderboard_opt_in: parsed.data.optIn,
    })
    .eq("id", session.isoId);
  if (error) {
    return NextResponse.json({ ok: false, error: "Listing could not be saved." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
