import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { updateSessionCostSheet } from "@/lib/data/qualification";
import { QUALIFICATION_COOKIE } from "@/lib/session-cookie";
import { z } from "zod";

const planSchema = z.object({
  citadelSelected: z.boolean(),
  citadelTierCode: z.string().trim().max(50).nullable().optional(),
});

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(QUALIFICATION_COOKIE)?.value;
  if (!sessionId) {
    return NextResponse.json(
      { ok: false, error: "No qualification session found." },
      { status: 401 },
    );
  }

  const parsed = planSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid plan selection." },
      { status: 400 },
    );
  }

  const session = await updateSessionCostSheet({
    sessionId,
    citadelSelected: parsed.data.citadelSelected,
    citadelTierCode: parsed.data.citadelTierCode,
  });

  if (!session?.costSheet) {
    return NextResponse.json(
      { ok: false, error: "This file cannot proceed to the plan sheet." },
      { status: 403 },
    );
  }

  return NextResponse.json({ ok: true, sheet: session.costSheet });
}
