import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import {
  awardIsoBadge,
  createIsoChallenge,
  updateIsoLevelName,
  updateIsoPerk,
} from "@/lib/data/iso-game";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("award"),
    isoId: z.string().uuid(),
    badgeCode: z.string().trim().min(1),
    reason: z.string().trim().min(8),
  }),
  z.object({
    action: z.literal("challenge"),
    title: z.string().trim().min(3),
    metric: z.enum(["enrolled_debt", "active_enrollments", "submissions"]),
    target: z.number().positive(),
    rewardText: z.string().trim().min(2),
    endsAt: z.string().min(8),
  }),
  z.object({
    action: z.literal("level"),
    code: z.string().trim().min(1),
    displayName: z.string().trim().min(1),
    commissionRate: z.number().min(0).max(1),
    threshold: z.number().int().min(0).nullable(),
  }),
  z.object({
    action: z.literal("perk"),
    code: z.string().trim().min(1),
    name: z.string().trim().min(1),
    description: z.string().trim().min(1),
  }),
]);

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid ISO game update." }, { status: 400 });
  }
  if (parsed.data.action === "award") {
    const result = await awardIsoBadge({
      isoId: parsed.data.isoId,
      badgeCode: parsed.data.badgeCode,
      reason: parsed.data.reason,
      actorId: session.userId,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  if (parsed.data.action === "challenge") {
    const result = await createIsoChallenge({
      title: parsed.data.title,
      metric: parsed.data.metric,
      target: parsed.data.target,
      rewardText: parsed.data.rewardText,
      endsAt: parsed.data.endsAt,
      actorId: session.userId,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  if (parsed.data.action === "level") {
    const result = await updateIsoLevelName(
      parsed.data.code,
      parsed.data.displayName,
      parsed.data.commissionRate,
      parsed.data.threshold,
    );
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  const result = await updateIsoPerk(parsed.data.code, parsed.data.name, parsed.data.description);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
