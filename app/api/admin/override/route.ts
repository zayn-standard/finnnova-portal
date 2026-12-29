import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { applyAdminOverride } from "@/lib/data/qualification";
import { getRequestAuditMeta } from "@/lib/request-meta";
import { DEMO_ADMIN_COOKIE } from "@/lib/session-cookie";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { getPortalSession } from "@/lib/auth/session";
import { z } from "zod";

const overrideSchema = z.object({
  sessionId: z.string().uuid(),
  reason: z.string().trim().min(12).max(2000),
});

async function resolveAdminActor(): Promise<{
  role: string | null;
  actor: string;
  profileId: string | null;
}> {
  if (isDemoMode()) {
    const session = await getPortalSession();
    if (session?.role === "admin") {
      return { role: "admin", actor: session.email, profileId: session.userId };
    }
    const cookieStore = await cookies();
    if (cookieStore.get(DEMO_ADMIN_COOKIE)?.value === "1") {
      return { role: "admin", actor: "demo-admin", profileId: null };
    }
    return { role: null, actor: "anonymous", profileId: null };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { role: null, actor: "anonymous", profileId: null };
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, email")
      .eq("id", user.id)
      .maybeSingle();
    return {
      role: profile?.role ?? null,
      actor: profile?.email || user.email || user.id,
      profileId: user.id,
    };
  } catch {
    return { role: null, actor: "anonymous", profileId: null };
  }
}

export async function POST(request: Request) {
  const parsed = overrideSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "A session and a written reason are required." },
      { status: 400 },
    );
  }

  const admin = await resolveAdminActor();
  const meta = await getRequestAuditMeta();
  const result = await applyAdminOverride({
    sessionId: parsed.data.sessionId,
    role: admin.role,
    adminActor: admin.actor,
    adminProfileId: admin.profileId,
    reason: parsed.data.reason,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  if (!result.ok) {
    return NextResponse.json(result, { status: 403 });
  }

  return NextResponse.json({ ok: true });
}
