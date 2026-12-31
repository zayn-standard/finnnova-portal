import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { isRestrictedIsoState, ISO_PRODUCTS, ISO_SOURCE_OPTIONS } from "@/lib/iso/onboarding";
import { loadIsoOnboarding, writeIsoAudit } from "@/lib/data/iso-onboarding";
import { getRequestAuditMeta } from "@/lib/request-meta";

const companySchema = z.object({
  step: z.literal("company"),
  legalName: z.string().trim().min(2),
  dbaName: z.string().trim().optional(),
  entityType: z.string().trim().min(2),
  state: z.string().trim().length(2),
  website: z.string().trim().optional(),
  yearsInBusiness: z.number().min(0),
  title: z.string().trim().min(2),
  address: z.string().trim().min(5),
});

const bookSchema = z.object({
  step: z.literal("book"),
  products: z.array(z.string()).min(1),
  otherProduct: z.string().optional(),
  ownersPerMonth: z.number().min(0),
  sources: z.array(z.string()).min(1),
  dealsPerMonth: z.number().min(0),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: false, error: "Onboarding needs the live database." }, { status: 400 });
  }
  const body = await request.json();
  const iso = await loadIsoOnboarding(session.isoId);
  if (!iso || iso.status === "suspended") {
    return NextResponse.json({ ok: false, error: "This partner account is not available." }, { status: 403 });
  }
  const meta = await getRequestAuditMeta();
  const admin = createAdminClient();

  if (body.step === "company") {
    const parsed = companySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Complete every company field." }, { status: 400 });
    }
    if (isRestrictedIsoState(parsed.data.state)) {
      return NextResponse.json(
        {
          ok: false,
          error: "FinNova cannot onboard referral partners based in Washington, New Jersey, or Pennsylvania.",
        },
        { status: 400 },
      );
    }
    const { error } = await admin
      .from("isos")
      .update({
        legal_name: parsed.data.legalName,
        dba_name: parsed.data.dbaName || null,
        entity_type: parsed.data.entityType,
        company_state: parsed.data.state.toUpperCase(),
        website: parsed.data.website || null,
        years_in_business: parsed.data.yearsInBusiness,
        signer_title: parsed.data.title,
        principal_address: parsed.data.address,
        onboarding_step: "book",
      })
      .eq("id", iso.id);
    if (error) {
      return NextResponse.json({ ok: false, error: "That could not be saved. Try again." }, { status: 500 });
    }
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "iso",
      action: "iso.onboarding.company",
      recordId: iso.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return NextResponse.json({ ok: true, next: "/iso/onboarding/book" });
  }

  if (body.step === "book") {
    const parsed = bookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Tell us what you sell and how you source owners." }, { status: 400 });
    }
    const products = parsed.data.products.filter((item) => (ISO_PRODUCTS as readonly string[]).includes(item));
    const sources = parsed.data.sources.filter((item) => (ISO_SOURCE_OPTIONS as readonly string[]).includes(item));
    const { error } = await admin
      .from("isos")
      .update({
        book_profile: {
          products,
          otherProduct: parsed.data.otherProduct || "",
          ownersPerMonth: parsed.data.ownersPerMonth,
          sources,
          dealsPerMonth: parsed.data.dealsPerMonth,
        },
        onboarding_step: "agreement",
      })
      .eq("id", iso.id);
    if (error) {
      return NextResponse.json({ ok: false, error: "That could not be saved. Try again." }, { status: 500 });
    }
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "iso",
      action: "iso.onboarding.book",
      recordId: iso.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return NextResponse.json({ ok: true, next: "/iso/onboarding/agreement" });
  }

  if (body.step === "paid") {
    const { error } = await admin
      .from("isos")
      .update({
        paid_explainer_acked_at: new Date().toISOString(),
        onboarding_completed_at: new Date().toISOString(),
        onboarding_step: "done",
      })
      .eq("id", iso.id);
    if (error) {
      return NextResponse.json({ ok: false, error: "That could not be saved. Try again." }, { status: 500 });
    }
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "iso",
      action: "iso.onboarding.paid",
      recordId: iso.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return NextResponse.json({ ok: true, next: "/iso/onboarding/done" });
  }

  return NextResponse.json({ ok: false, error: "Unknown onboarding step." }, { status: 400 });
}
