const MARKETING_PATHS = new Set([
  "/",
  "/learn",
  "/how-it-works",
  "/faq",
  "/who-we-help",
  "/fees-and-risks",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/sms-terms",
  "/book",
  "/iso",
  "/partners",
  "/careers",
  "/login",
]);

/** MCA wording stays on public marketing pages. Onboarding and portal chrome use a neutral label. */
export function learnNavLabel(pathname: string): string {
  return MARKETING_PATHS.has(pathname) ? "Understand MCAs" : "Learn";
}
