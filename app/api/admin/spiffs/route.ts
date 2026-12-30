import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { reviewSpiffAward, updateSpiffRule } from "@/lib/data/iso-spiffs";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("rule"),
    code: z.string().trim().min(1),
    name: z.string().trim().min(2).max(80),
    threshold: z.number().int().min(1).max(1000),
    amount: z.number().min(0).max(1_000_000),
    isActive: z.boolean(),
  }),
  z.object({
    action: z.enum(["approve", "pay", "void"]),
    awardId: z.string().uuid(),
    notes: z.string().trim().max(500).default(""),
    payoutReference: z.string().trim().max(120).nullable().optional(),
  }),
]);

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid spiff update." }, { status: 400 });
  }
  if (parsed.data.action === "rule") {
    const result = await updateSpiffRule({ ...parsed.data, actorId: session.userId });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  const result = await reviewSpiffAward({
    awardId: parsed.data.awardId,
    action: parsed.data.action,
    notes: parsed.data.notes,
    payoutReference: parsed.data.payoutReference ?? null,
    actorId: session.userId,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
