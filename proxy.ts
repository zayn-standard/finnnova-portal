import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { canAccessPath, isAppRole } from "@/lib/auth/roles";

const PROTECTED = [
  "/staff",
  "/merchant",
  "/iso/dashboard",
  "/iso/commissions",
  "/iso/resources",
  "/iso/statements",
  "/iso/files",
  "/iso/leaderboard",
  "/admin",
  "/negotiator",
  "/compliance",
  "/portal",
];

function redirectToLogin(request: NextRequest, pathname: string) {
  const login = new URL("/login", request.url);
  login.searchParams.set("next", pathname);
  return NextResponse.redirect(login);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const needsAuth = PROTECTED.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (!needsAuth) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!supabaseUrl || !supabaseAnon) {
    const demoRole = request.cookies.get("finnova_demo_session")?.value;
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
    return redirectToLogin(request, pathname);
  }

  return response;
}

export const config = {
  matcher: [
    "/staff/:path*",
    "/merchant/:path*",
    "/iso/dashboard/:path*",
    "/iso/commissions/:path*",
    "/iso/resources/:path*",
    "/iso/statements/:path*",
    "/iso/files/:path*",
    "/iso/leaderboard/:path*",
    "/admin/:path*",
    "/negotiator/:path*",
    "/compliance/:path*",
    "/portal",
  ],
};
