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
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const needsAuth = PROTECTED.some((prefix) => pathname.startsWith(prefix));
  if (!needsAuth) {
    return NextResponse.next();
  }

  const demoRole = request.cookies.get("finnova_demo_session")?.value;
  if (isAppRole(demoRole) && canAccessPath(demoRole, pathname)) {
    return NextResponse.next();
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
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
  ],
};
