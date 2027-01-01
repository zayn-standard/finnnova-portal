import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { canAccessPath, isAppRole, requiresStaffMfa } from "@/lib/auth/roles";

const PROTECTED = [
  "/staff",
  "/merchant",
  "/iso/dashboard",
  "/iso/commissions",
  "/iso/resources",
  "/iso/statements",
  "/iso/files",
  "/iso/leaderboard",
  "/iso/onboarding",
  "/iso/deals",
  "/iso/messages",
  "/iso/account",
  "/admin",
  "/negotiator",
  "/compliance",
  "/attorney",
  "/portal",
  "/mfa",
];

const PUBLIC_API = ["/api/qualify", "/api/auth", "/api/referral", "/api/referral-form", "/api/booking", "/api/consent", "/api/careers", "/api/iso/apply", "/api/esign/sign", "/api/cron"];

function redirectToLogin(request: NextRequest, pathname: string) {
  const login = new URL("/login", request.url);
  login.searchParams.set("next", pathname);
  return NextResponse.redirect(login);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  if ((code || tokenHash) && pathname !== "/auth/callback" && !pathname.startsWith("/api/")) {
    const callback = request.nextUrl.clone();
    callback.pathname = "/auth/callback";
    return NextResponse.redirect(callback);
  }

  const isApi = pathname.startsWith("/api/");
  const publicApi = PUBLIC_API.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  const needsAuth =
    PROTECTED.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) ||
    (isApi && !publicApi);
  if (!needsAuth) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!supabaseUrl || !supabaseAnon) {
    const demoRole = request.cookies.get("finnova_demo_session")?.value;
    if (isApi) return NextResponse.next();
    if (isAppRole(demoRole) && canAccessPath(demoRole, pathname)) {
      return NextResponse.next();
    }
    return redirectToLogin(request, pathname);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseAnon, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    if (isApi) {
      return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 401 });
    }
    return redirectToLogin(request, pathname);
  }

  // The profile and the idle setting go out together: one round trip, not two.
  const [{ data: profile }, { data: idleSetting }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    supabase.from("program_settings").select("value").eq("key", "staff_idle_minutes").maybeSingle(),
  ]);
  const role = isAppRole(profile?.role) ? profile.role : null;
  if (role && !isApi && pathname !== "/mfa" && !canAccessPath(role, pathname) && pathname !== "/portal") {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (role && requiresStaffMfa(role)) {
    const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assurance?.currentLevel !== "aal2" && pathname !== "/mfa") {
      if (isApi) {
        return NextResponse.json({ ok: false, error: "Staff MFA is required." }, { status: 403 });
      }
      const mfa = new URL("/mfa", request.url);
      mfa.searchParams.set("next", pathname);
      return NextResponse.redirect(mfa);
    }

    const idleMinutes = Number(
      process.env.FINNOVA_STAFF_IDLE_MINUTES || idleSetting?.value || 30,
    );
    const lastSeen = Number(request.cookies.get("finnova_last_seen")?.value || 0);
    if (lastSeen && Date.now() - lastSeen > idleMinutes * 60_000 && pathname !== "/mfa") {
      await supabase.auth.signOut();
      if (isApi) {
        return NextResponse.json({ ok: false, error: "Session expired." }, { status: 401 });
      }
      return redirectToLogin(request, pathname);
    }
    response.cookies.set("finnova_last_seen", String(Date.now()), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
  }

  return response;
}

export const config = {
  matcher: [
    "/",
    "/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)",
    "/staff/:path*",
    "/merchant/:path*",
    "/iso/dashboard/:path*",
    "/iso/commissions/:path*",
    "/iso/resources/:path*",
    "/iso/statements/:path*",
    "/iso/files/:path*",
    "/iso/leaderboard/:path*",
    "/iso/onboarding",
    "/iso/onboarding/:path*",
    "/iso/deals",
    "/iso/deals/:path*",
    "/iso/messages",
    "/iso/messages/:path*",
    "/iso/account",
    "/iso/account/:path*",
    "/admin",
    "/admin/:path*",
    "/negotiator/:path*",
    "/compliance/:path*",
    "/attorney/:path*",
    "/portal",
    "/mfa",
    "/api/:path*",
  ],
};
