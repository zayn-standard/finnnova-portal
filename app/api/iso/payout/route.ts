import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadIsoOnboarding, writeIsoAudit } from "@/lib/data/iso-onboarding";
import { isValidAbaRouting } from "@/lib/iso/aba";
import { encryptPii, last4 } from "@/lib/iso/crypto";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { logError } from "@/lib/logging";

const schema = z.object({
  bankName: z.string().trim().min(2),
  routing: z.string().trim().min(9),
  account: z.string().trim().min(4),
  accountType: z.enum(["checking", "savings"]),
  authorized: z.literal(true),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (!session || session.role !== "iso" || !session.isoId) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Complete the bank details and ACH authorization." }, { status: 400 });
  }
  if (!isValidAbaRouting(parsed.data.routing)) {
    return NextResponse.json({ ok: false, error: "Enter a valid 9-digit routing number." }, { status: 400 });
  }
  const iso = await loadIsoOnboarding(session.isoId);
  if (!iso?.w9OnFile) {
    return NextResponse.json({ ok: false, error: "Complete the W-9 first." }, { status: 400 });
  }
  try {
    const admin = createAdminClient();
    const { error: payoutError } = await admin.from("iso_payout_accounts").upsert({
      iso_id: iso.id,
      bank_name: parsed.data.bankName,
      routing_last4: last4(parsed.data.routing),
      account_encrypted: encryptPii(parsed.data.account.replace(/\D/g, "")),
      account_last4: last4(parsed.data.account),
      account_type: parsed.data.accountType,
      ach_authorized: true,
    });
    if (payoutError) {
      throw payoutError;
    }
    const { error: isoError } = await admin.from("isos").update({ ach_on_file: true, onboarding_step: "paid" }).eq("id", iso.id);
    if (isoError) {
      throw isoError;
    }
    const meta = await getRequestAuditMeta();
    await writeIsoAudit({
      actorId: session.userId,
      actorRole: "iso",
      action: "iso.payout.saved",
      recordId: iso.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { accountLast4: last4(parsed.data.account) },
    });
    return NextResponse.json({ ok: true, next: "/iso/onboarding/paid" });
  } catch {
    logError("iso_payout_failed");
    return NextResponse.json({ ok: false, error: "Payout details could not be saved." }, { status: 500 });
  }
}
