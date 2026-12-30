import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/marketing/site";

const PATHS = [
  "/",
  "/learn",
  "/who-we-help",
  "/fees-and-risks",
  "/about",
  "/contact",
  "/how-it-works",
  "/faq",
  "/book",
  "/iso",
  "/careers",
  "/qualify",
  "/privacy",
  "/terms",
  "/sms-terms",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.map((path) => ({
    url: absoluteUrl(path),
    changeFrequency: "weekly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
