import { NextResponse } from "next/server";
import { z } from "zod";
import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  email: z.string().trim().email().optional(),
  phone: z.string().trim().min(10).optional(),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success || (!parsed.data.email && !parsed.data.phone)) {
    return NextResponse.json({ ok: false, error: "Enter an email or phone to opt out." }, { status: 400 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ ok: true, demo: true });
  }
  const supabase = createAdminClient();
  await supabase.from("do_not_contact").insert({
    email: parsed.data.email ?? null,
    phone: parsed.data.phone ?? null,
    reason: "opt_out",
  });
  if (parsed.data.email) {
    await supabase
      .from("contact_consents")
      .update({ opted_out_at: new Date().toISOString(), call_consent: false, text_consent: false })
      .eq("email", parsed.data.email);
  }
  return NextResponse.json({ ok: true });
}
