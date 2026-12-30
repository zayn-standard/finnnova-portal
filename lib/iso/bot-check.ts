export function botCheckFailed(input: {
  honeypot?: string | null;
  startedAt?: number | null;
}): boolean {
  if (input.honeypot && input.honeypot.trim()) {
    return true;
  }
  if (!input.startedAt || Number.isNaN(input.startedAt)) {
    return true;
  }
  return Date.now() - input.startedAt < 800;
}
