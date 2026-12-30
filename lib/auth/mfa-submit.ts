import { isSafeRelativePath } from "@/lib/auth/callback";
import { homeForRole, isAppRole, type AppRole } from "@/lib/auth/roles";

export const MFA_CODE_ERROR = "That code didn't work. Wait for a new code and try again.";

export type MfaErrorLike = {
  message?: string;
  status?: number;
} | null;

export type MfaApi = {
  challenge: (params: { factorId: string }) => Promise<{
    data: { id: string } | null;
    error: MfaErrorLike;
  }>;
  verify: (params: { factorId: string; challengeId: string; code: string }) => Promise<{
    data: unknown;
    error: MfaErrorLike;
  }>;
  getAuthenticatorAssuranceLevel: () => Promise<{
    data: { currentLevel?: string | null } | null;
    error: MfaErrorLike;
  }>;
};

export function isRetryableMfaError(error: MfaErrorLike): boolean {
  if (!error) return false;
  if (typeof error.status === "number" && error.status >= 500) return true;
  return /unexpected failure|timeout|gateway|deadlock|503|504/i.test(error.message ?? "");
}

export function mfaPortalPath(role: AppRole | null, next: string | null | undefined): string {
  if (isSafeRelativePath(next) && next !== "/mfa" && !next.startsWith("/mfa?")) {
    return next;
  }
  return role ? homeForRole(role) : "/portal";
}

export async function challengeStaffFactor(
  mfa: MfaApi,
  factorId: string,
): Promise<{ challengeId: string | null; error: MfaErrorLike }> {
  const first = await mfa.challenge({ factorId });
  if (!first.error && first.data?.id) {
    return { challengeId: first.data.id, error: null };
  }
  if (isRetryableMfaError(first.error)) {
    const retry = await mfa.challenge({ factorId });
    if (!retry.error && retry.data?.id) {
      return { challengeId: retry.data.id, error: null };
    }
    return { challengeId: null, error: retry.error ?? first.error };
  }
  return { challengeId: null, error: first.error };
}

export async function verifyStaffMfaCode(
  client: {
    auth: {
      mfa: MfaApi;
      refreshSession: () => Promise<unknown>;
    };
  },
  input: { factorId: string; code: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const assuranceBefore = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceBefore.data?.currentLevel === "aal2") {
    return { ok: true };
  }

  const challenge = await challengeStaffFactor(client.auth.mfa, input.factorId);
  if (!challenge.challengeId) {
    const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assurance.data?.currentLevel === "aal2") {
      await client.auth.refreshSession();
      return { ok: true };
    }
    return { ok: false, error: MFA_CODE_ERROR };
  }

  const verified = await client.auth.mfa.verify({
    factorId: input.factorId,
    challengeId: challenge.challengeId,
    code: input.code.trim(),
  });
  if (verified.error) {
    const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assurance.data?.currentLevel === "aal2") {
      await client.auth.refreshSession();
      return { ok: true };
    }
    return { ok: false, error: MFA_CODE_ERROR };
  }

  await client.auth.refreshSession();
  return { ok: true };
}

export function createMfaSubmitGate() {
  let inFlight: Promise<{ ok: true } | { ok: false; error: string }> | null = null;
  return {
    pending() {
      return inFlight !== null;
    },
    run(task: () => Promise<{ ok: true } | { ok: false; error: string }>) {
      if (inFlight) return inFlight;
      inFlight = task().finally(() => {
        inFlight = null;
      });
      return inFlight;
    },
  };
}

export function roleFromProfile(value: string | null | undefined): AppRole | null {
  return isAppRole(value) ? value : null;
}
