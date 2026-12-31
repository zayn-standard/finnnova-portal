import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { logError } from "@/lib/logging";

const addSchema = z.object({
  action: z.literal("add"),
  displayName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().max(40).optional(),
  bookingUrl: z.string().trim().url().max(500).startsWith("https://", "The booking link must start with https://").or(z.literal("")).optional(),
  rotationOrder: z.number().int().min(1).max(999),
});

const toggleSchema = z.object({
  action: z.literal("toggle"),
  managerId: z.string().uuid(),
  active: z.boolean(),
});

const schema = z.discriminatedUnion("action", [addSchema, toggleSchema]);

/** Admin adds partner managers and pauses them; rotation skips paused ones. */
export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Enter a name, a work email, and a rotation order." }, { status: 400 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: false, error: "Partner managers need the live database." }, { status: 400 });
  }
  const admin = createAdminClient();
  const meta = await getRequestAuditMeta();
  try {
    if (parsed.data.action === "add") {
      const email = parsed.data.email.toLowerCase();
      // Link to a staff login when one exists, so the manager can read messages later.
      const { data: profile } = await admin.from("profiles").select("id").ilike("email", email).maybeSingle();
      const { data: manager, error } = await admin
        .from("partner_managers")
        .insert({
          profile_id: profile?.id ?? null,
          display_name: parsed.data.displayName,
          email,
          phone: parsed.data.phone || null,
          booking_url: parsed.data.bookingUrl || null,
          rotation_order: parsed.data.rotationOrder,
        })
        .select("id")
        .single();
      if (error || !manager) throw error ?? new Error("partner_manager_insert_failed");
      await admin.from("audit_logs").insert({
        actor_id: session.userId,
        actor_role: "admin",
        action: "partner_manager.added",
        table_name: "partner_managers",
        record_id: manager.id,
        ip_address: meta.ipAddress,
        user_agent: meta.userAgent,
        metadata: { rotationOrder: parsed.data.rotationOrder, linkedLogin: Boolean(profile?.id) },
      });
      return NextResponse.json({ ok: true, managerId: manager.id });
    }
    const { error } = await admin
      .from("partner_managers")
      .update({ active: parsed.data.active, updated_at: new Date().toISOString() })
      .eq("id", parsed.data.managerId);
    if (error) throw error;
    await admin.from("audit_logs").insert({
      actor_id: session.userId,
      actor_role: "admin",
      action: parsed.data.active ? "partner_manager.activated" : "partner_manager.paused",
      table_name: "partner_managers",
      record_id: parsed.data.managerId,
      ip_address: meta.ipAddress,
      user_agent: meta.userAgent,
      metadata: {},
    });
    return NextResponse.json({ ok: true });
  } catch {
    logError("partner_manager_write_failed");
    return NextResponse.json({ ok: false, error: "That could not be saved. Try again." }, { status: 500 });
  }
}
