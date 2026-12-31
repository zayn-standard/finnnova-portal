import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const supabaseOrigin = supabaseUrl ? new URL(supabaseUrl).origin : "";
const supabaseWs = supabaseOrigin.replace(/^http/, "ws");

function buildContentSecurityPolicy(frameAncestors: string): string {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
    "object-src 'none'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    `connect-src 'self'${supabaseOrigin ? ` ${supabaseOrigin} ${supabaseWs}` : ""}`,
  ].join("; ");
}

const contentSecurityPolicy = buildContentSecurityPolicy("'none'");
// Partner forms under /embed are meant to sit inside a partner's own site.
const embedContentSecurityPolicy = buildContentSecurityPolicy("*");

const nextConfig: NextConfig = {
  experimental: {
    proxyClientMaxBodySize: "12mb",
  },
  // Portal pages read cookies, headers, and form input at request time.
  cacheComponents: false,
  poweredByHeader: false,
  async redirects() {
    return [
      { source: "/partners", destination: "/iso", permanent: false },
      {
        source: "/:path*",
        has: [{ type: "host", value: "finnnova-portal.vercel.app" }],
        destination: "https://www.finnnovarelief.com/:path*",
        permanent: true,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
      // Must come after the global rule: for the same header key the last match wins.
      {
        source: "/embed/:path*",
        headers: [{ key: "Content-Security-Policy", value: embedContentSecurityPolicy }],
      },
    ];
  },
};

export default nextConfig;
