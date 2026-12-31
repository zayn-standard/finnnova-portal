import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { logPartnerContact, reassignPartner, updatePartnerContactInfo } from "@/lib/data/partner-desk";
import { CONTACT_OUTCOMES } from "@/lib/partners/cadence";
import { getRequestAuditMeta } from "@/lib/request-meta";

const DESK_ROLES = new Set(["admin", "staff", "team_lead"]);
/** Moving a partner or changing their login email is a lead's call. */
const LEAD_ROLES = new Set(["admin", "team_lead"]);

const logSchema = z.object({
  action: z.literal("log"),
  isoId: z.string().uuid(),
  kind: z.enum(["call", "text", "email", "note"]),
  outcome: z.enum(CONTACT_OUTCOMES).nullable().optional(),
  note: z.string().trim().max(2000).optional(),
});

const contactInfoSchema = z.object({
  action: z.literal("contact_info"),
  isoId: z.string().uuid(),
  phone: z
    .string()
    .trim()
    .max(25)
    .refine((value) => value === "" || value.replace(/\D/g, "").length >= 10, "Enter a 10-digit phone number.")
    .optional(),
  email: z.string().trim().email("Enter a valid email.").max(254).or(z.literal("")).optional(),
});

const reassignSchema = z.object({
  action: z.literal("reassign"),
  isoId: z.string().uuid(),
  managerId: z.string().uuid(),
});

const schema = z.discriminatedUnion("action", [logSchema, contactInfoSchema, reassignSchema]);

/** The team desk writes: log a touch, fix a phone or email, move a partner to another manager. */
export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || !DESK_ROLES.has(session.role)) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "Check the form and try again." }, { status: 400 });
  }
  const actor = { userId: session.userId, fullName: session.fullName };
  const meta = await getRequestAuditMeta();
  const body = parsed.data;

  if (body.action === "log") {
    if (body.kind !== "note" && !body.outcome) {
      return NextResponse.json({ ok: false, error: "Pick how the call went." }, { status: 400 });
    }
    const result = await logPartnerContact({
      isoId: body.isoId,
      actor,
      kind: body.kind,
      outcome: body.kind === "note" ? null : (body.outcome ?? null),
      note: body.note?.trim() || null,
    });
    return result.ok ? NextResponse.json(result) : NextResponse.json(result, { status: 400 });
  }

  if (!LEAD_ROLES.has(session.role)) {
    return NextResponse.json({ ok: false, error: "Only an admin or team lead can do that." }, { status: 403 });
  }

  if (body.action === "contact_info") {
    if (!body.phone && !body.email) {
      return NextResponse.json({ ok: false, error: "Enter a new phone or email." }, { status: 400 });
    }
    const result = await updatePartnerContactInfo({
      isoId: body.isoId,
      actor,
      phone: body.phone || null,
      email: body.email || null,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return result.ok ? NextResponse.json(result) : NextResponse.json(result, { status: 400 });
  }

  const result = await reassignPartner({ isoId: body.isoId, managerId: body.managerId, actor, ipAddress: meta.ipAddress, userAgent: meta.userAgent });
  return result.ok ? NextResponse.json(result) : NextResponse.json(result, { status: 400 });
}
