import { SITE_URL } from "@/lib/marketing/site";

const PRODUCTION_HOSTS = new Set(["finnnovarelief.com", "www.finnnovarelief.com"]);

function requestHost(request: Request): { host: string; hostname: string; proto: string } {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = (forwardedHost || url.host).toLowerCase();
  const hostname = host.split(":")[0] ?? host;
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    url.protocol.replace(":", "") ||
    "https";
  return { host, hostname, proto };
}

/**
 * Magic-link return address.
 * Local and preview hosts keep their own origin so the code exchange stays on that host.
 * The live FinNova host, and any Vercel production deployment, return to finnnovarelief.com.
 */
export function authCallbackOrigin(request: Request): string {
  const { host, hostname, proto } = requestHost(request);
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return `${proto}://${host}`;
  }
  if (PRODUCTION_HOSTS.has(hostname) || process.env.VERCEL_ENV === "production") {
    const site = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
    return site || SITE_URL;
  }
  return `${proto}://${host}`;
}

export function magicLinkRedirectTo(
  request: Request,
  options: { door?: string | null; next?: string | null },
): string {
  const callback = new URL("/auth/callback", authCallbackOrigin(request));
  if (options.door) callback.searchParams.set("as", options.door);
  if (options.next?.startsWith("/") && !options.next.startsWith("//")) {
    callback.searchParams.set("next", options.next);
  }
  return callback.toString();
}

export function magicLinkFailure(error: {
  message?: string;
  status?: number;
  code?: string;
}): { status: number; error: string } {
  const message = error.message ?? "";
  const code = error.code ?? "";
  if (
    error.status === 429 ||
    code === "over_email_send_rate_limit" ||
    /only request this after/i.test(message) ||
    /rate limit/i.test(message)
  ) {
    const seconds = message.match(/after (\d+) seconds/i)?.[1];
    return {
      status: 429,
      error: seconds
        ? `A login link was already requested. Wait ${seconds} seconds, then try again.`
        : "A login link was already requested. Wait a minute, then try again.",
    };
  }
  if (/redirect/i.test(message) && /(not allowed|invalid|whitelist)/i.test(message)) {
    return {
      status: 500,
      error: "The login link could not be sent because this site address is not allowed for sign-in yet.",
    };
  }
  return {
    status: 500,
    error: "The login link could not be sent. Try again in a minute.",
  };
}
