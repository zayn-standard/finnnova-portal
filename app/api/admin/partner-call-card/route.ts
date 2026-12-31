import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { savePartnerCallCard } from "@/lib/data/partner-mail";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set"),
    day: z.enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]),
    time: z.string().trim().min(3).max(40),
    link: z.union([z.literal(""), z.string().trim().url().startsWith("https://").max(500)]),
    note: z.string().trim().max(200),
  }),
  z.object({ action: z.literal("clear") }),
]);

/** Admin sets or hides the weekly partner call card. */
export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Pick a weekday, write the time, and use an https link or leave it blank." }, { status: 400 });
  }
  const card =
    parsed.data.action === "set"
      ? { day: parsed.data.day, time: parsed.data.time, link: parsed.data.link || null, note: parsed.data.note || null }
      : null;
  const ok = await savePartnerCallCard(card, session.userId);
  if (!ok) {
    return NextResponse.json({ ok: false, error: "The call card could not be saved." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, card });
}
