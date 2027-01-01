import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { addLeadNote, assignLead, createLead, logLeadCall, setLeadStatus, startLeadFile } from "@/lib/data/leads";
import { DISPOSITIONS, LEAD_STATUSES } from "@/lib/leads/model";
import { US_STATE_CODES } from "@/config/us-states";

const DESK_ROLES = new Set(["admin", "staff", "team_lead"]);

const logSchema = z.object({
  action: z.literal("log"),
  leadId: z.string().uuid(),
  disposition: z.enum(DISPOSITIONS),
  phone: z.string().trim().max(25).optional().or(z.literal("")),
  note: z.string().trim().max(2000).optional().or(z.literal("")),
  durationSeconds: z.number().int().min(0).max(24 * 3600).optional(),
  callId: z.string().trim().max(120).optional().or(z.literal("")),
  followUpAt: z.string().datetime({ offset: true }).optional().or(z.literal("")),
});

const noteSchema = z.object({
  action: z.literal("note"),
  leadId: z.string().uuid(),
  note: z.string().trim().min(1, "Write the note first.").max(2000),
});

const statusSchema = z.object({
  action: z.literal("status"),
  leadId: z.string().uuid(),
  status: z.enum(LEAD_STATUSES),
  note: z.string().trim().max(2000).optional().or(z.literal("")),
});

const assignSchema = z.object({
  action: z.literal("assign"),
  leadId: z.string().uuid(),
  repId: z.string().uuid().nullable(),
});

const startFileSchema = z.object({
  action: z.literal("start_file"),
  leadId: z.string().uuid(),
});

const createSchema = z.object({
  action: z.literal("create"),
  legalName: z.string().trim().min(2, "Enter the business name.").max(200),
  ownerName: z.string().trim().max(200).optional().or(z.literal("")),
  phone: z
    .string()
    .trim()
    .max(25)
    .refine((value) => value === "" || value.replace(/\D/g, "").length >= 10, "Enter a 10-digit phone number.")
    .optional()
    .or(z.literal("")),
  email: z.string().trim().email("Enter a valid email.").max(254).or(z.literal("")).optional(),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .refine((value) => value === "" || (US_STATE_CODES as readonly string[]).includes(value), "Pick a state.")
    .optional()
    .or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  notes: z.string().trim().max(4000).optional().or(z.literal("")),
});

const schema = z.discriminatedUnion("action", [logSchema, noteSchema, statusSchema, assignSchema, startFileSchema, createSchema]);

const blank = (value: string | undefined): string | null => (value && value.trim() ? value.trim() : null);

/** Everything a rep does on a lead: log a call, leave a note, change status, assign, start the file, add a lead. */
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
  const body = parsed.data;

  if (body.action === "log") {
    const result = await logLeadCall({
      leadId: body.leadId,
      actor,
      disposition: body.disposition,
      phone: blank(body.phone),
      note: blank(body.note),
      durationSeconds: body.durationSeconds ?? null,
      callId: blank(body.callId),
      followUpAt: body.followUpAt ? new Date(body.followUpAt) : null,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  if (body.action === "note") {
    const result = await addLeadNote({ leadId: body.leadId, actor, note: body.note });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  if (body.action === "status") {
    const result = await setLeadStatus({ leadId: body.leadId, actor, status: body.status, note: blank(body.note) });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  if (body.action === "assign") {
    const result = await assignLead({ leadId: body.leadId, actor, repId: body.repId });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  if (body.action === "start_file") {
    const result = await startLeadFile({ leadId: body.leadId, actor });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  const result = await createLead({
    actor,
    legalName: body.legalName,
    ownerName: blank(body.ownerName),
    phone: blank(body.phone),
    email: blank(body.email),
    state: blank(body.state),
    city: blank(body.city),
    notes: blank(body.notes),
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
