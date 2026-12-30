import { NextResponse } from "next/server";
import { z } from "zod";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/logging";
import { emitEmailEvent } from "@/lib/email/dispatch";

const CAREERS_MAILTO = "mailto:zayn@finnnovarelief.com";

const schema = z.object({
  fullName: z.string().trim().min(1).max(200),
  email: z.string().trim().email(),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  roleInterest: z.string().trim().min(1).max(120),
  portfolioUrl: z.string().trim().max(500).optional().or(z.literal("")),
  note: z.string().trim().max(2000).optional().or(z.literal("")),
});

function unavailable() {
  return NextResponse.json(
    {
      ok: false,
      error: "Applications cannot be stored yet. Email zayn@finnnovarelief.com instead.",
      mailto: CAREERS_MAILTO,
    },
    { status: 503 },
  );
}

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Please review the application." }, { status: 400 });
  }
  if (isDemoMode()) {
    return unavailable();
  }

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("careers_applications").insert({
      full_name: parsed.data.fullName,
      email: parsed.data.email.trim().toLowerCase(),
      phone: parsed.data.phone || null,
      role_interest: parsed.data.roleInterest,
      portfolio_url: parsed.data.portfolioUrl || null,
      note: parsed.data.note || null,
    });
    if (error) {
      logError("careers_application_failed", { message: error.message });
      return unavailable();
    }
    await emitEmailEvent({
      event: "careers.application_received",
      recipient: parsed.data.email,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    logError("careers_application_failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return unavailable();
  }
}
