import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/marketing/site";

const PUBLIC_AGENTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "PerplexityBot",
  "Google-Extended",
  "Bingbot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/portal", "/api", "/login"],
      },
      ...PUBLIC_AGENTS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow: ["/admin", "/portal", "/api", "/login"],
      })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
