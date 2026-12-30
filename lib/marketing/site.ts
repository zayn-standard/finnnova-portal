export const SITE_URL = "https://finnnovarelief.com";
export const SITE_NAME = "FinNova Relief";
export const LEGAL_NAME = "FinNova LLC";

export function absoluteUrl(path: string): string {
  return new URL(path, SITE_URL).toString();
}
