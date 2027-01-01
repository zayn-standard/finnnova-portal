import { logError } from "@/lib/logging";

/**
 * Browser calling through Telnyx. Everything here is OFF until the three
 * environment variables are set in Vercel; the desk then falls back to
 * plain tel: links so reps can still dial from a phone.
 *
 * TELNYX_API_KEY        secret, server only
 * TELNYX_CONNECTION_ID  the SIP connection the credentials are created on
 * TELNYX_FROM_NUMBER    the FinNova number shown to the person called, E.164
 */
export type CallingConfig = { apiKey: string; connectionId: string; fromNumber: string };

export function callingConfig(): CallingConfig | null {
  const apiKey = process.env.TELNYX_API_KEY?.trim();
  const connectionId = process.env.TELNYX_CONNECTION_ID?.trim();
  const fromNumber = process.env.TELNYX_FROM_NUMBER?.trim();
  if (!apiKey || !connectionId || !fromNumber) return null;
  return { apiKey, connectionId, fromNumber };
}

export function callingEnabled(): boolean {
  return callingConfig() !== null;
}

const TELNYX_API = "https://api.telnyx.com/v2";
/** Credentials are short lived so a leaked token is worth little. */
const CREDENTIAL_TTL_HOURS = 10;

/**
 * Mint a browser login token for one rep: create a telephony credential on
 * the connection, then ask for its JWT. The credential expires on its own.
 */
export async function mintCallToken(config: CallingConfig, repId: string): Promise<{ token: string } | { error: string }> {
  const headers = { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json", Accept: "application/json" };
  const expiresAt = new Date(Date.now() + CREDENTIAL_TTL_HOURS * 3_600_000).toISOString();
  try {
    const created = await fetch(`${TELNYX_API}/telephony_credentials`, {
      method: "POST",
      headers,
      body: JSON.stringify({ connection_id: config.connectionId, name: `finnova-desk-${repId.slice(0, 8)}`, expires_at: expiresAt }),
    });
    if (!created.ok) {
      logError("telnyx_credential_failed", { status: created.status });
      return { error: "Calling is not available right now." };
    }
    const payload = (await created.json()) as { data?: { id?: string } };
    const credentialId = payload.data?.id;
    if (!credentialId) return { error: "Calling is not available right now." };
    const tokenResponse = await fetch(`${TELNYX_API}/telephony_credentials/${credentialId}/token`, { method: "POST", headers });
    if (!tokenResponse.ok) {
      logError("telnyx_token_failed", { status: tokenResponse.status });
      return { error: "Calling is not available right now." };
    }
    const token = (await tokenResponse.text()).trim().replace(/^"|"$/g, "");
    return token ? { token } : { error: "Calling is not available right now." };
  } catch (error) {
    logError("telnyx_request_failed", { message: error instanceof Error ? error.message : "unknown" });
    return { error: "Calling is not available right now." };
  }
}
