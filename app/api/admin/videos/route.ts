import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { VIDEO_SLOTS } from "@/lib/data/site-videos";

const schema = z.object({
  slot: z.enum(VIDEO_SLOTS),
  url: z.string().trim().optional(),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Choose a video slot." }, { status: 400 });
  }
  const admin = createAdminClient();
  await admin
    .from("site_videos")
    .update({
      url: parsed.data.url || null,
      updated_at: new Date().toISOString(),
      updated_by: session.userId,
    })
    .eq("slot", parsed.data.slot);
  return NextResponse.json({ ok: true });
}
