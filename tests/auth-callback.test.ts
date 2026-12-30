import { describe, expect, it } from "vitest";
import {
  authCallbackForwardUrl,
  destinationAfterAuth,
  emailOtpType,
  portalEmailRedirectBase,
  readAuthCallbackParams,
} from "@/lib/auth/callback";
import { loginErrorMessage } from "@/lib/auth/login-errors";
import { homeForRole } from "@/lib/auth/roles";

describe("auth callback params", () => {
  it("reads token_hash and type for magic-link verification", () => {
    const params = readAuthCallbackParams(
      new URLSearchParams("token_hash=abc123&type=magiclink&next=/admin"),
    );
    expect(params.code).toBeNull();
    expect(params.tokenHash).toBe("abc123");
    expect(params.type).toBe("magiclink");
    expect(params.next).toBe("/admin");
  });

  it("defaults an unknown type to magiclink", () => {
    expect(emailOtpType("not-a-type")).toBe("magiclink");
    expect(emailOtpType("recovery")).toBe("recovery");
  });

  it("forwards a root ?code= visit to /auth/callback", () => {
    const root = authCallbackForwardUrl(new URL("https://finnnovarelief.com/?code=pkce-code-123"));
    expect(root?.pathname).toBe("/auth/callback");
    expect(root?.searchParams.get("code")).toBe("pkce-code-123");
  });

  it("forwards root and login requests that still carry auth query params", () => {
    const root = authCallbackForwardUrl(
      new URL("https://finnnovarelief.com/?token_hash=abc&type=magiclink"),
    );
    expect(root?.pathname).toBe("/auth/callback");
    expect(root?.searchParams.get("token_hash")).toBe("abc");
    expect(root?.searchParams.get("type")).toBe("magiclink");

    const login = authCallbackForwardUrl(
      new URL("https://finnnovarelief.com/login?code=pkce-code&as=admin"),
    );
    expect(login?.pathname).toBe("/auth/callback");
    expect(login?.searchParams.get("code")).toBe("pkce-code");
    expect(login?.searchParams.get("as")).toBe("admin");
  });

  it("does not forward the callback route itself", () => {
    expect(
      authCallbackForwardUrl(new URL("https://finnnovarelief.com/auth/callback?code=pkce-code")),
    ).toBeNull();
  });
});

describe("post-login destination", () => {
  it("sends each role to its portal home", () => {
    expect(homeForRole("admin")).toBe("/admin");
    expect(homeForRole("staff")).toBe("/staff");
    expect(homeForRole("iso")).toBe("/iso/dashboard");
    expect(homeForRole("merchant")).toBe("/merchant");
  });

  it("honors a safe relative next path the role can open", () => {
    expect(destinationAfterAuth({ role: "admin", next: "/admin/program" })).toBe("/admin/program");
    expect(destinationAfterAuth({ role: "merchant", next: "/admin" })).toBe("/merchant");
    expect(destinationAfterAuth({ role: "admin", next: "https://evil.example" })).toBe("/admin");
  });

  it("sends recovery links to the reset-password page", () => {
    expect(destinationAfterAuth({ role: "admin", type: "recovery" })).toBe("/reset-password");
    expect(
      destinationAfterAuth({ role: "staff", type: "recovery", next: "/reset-password" }),
    ).toBe("/reset-password");
  });
});

describe("login errors", () => {
  it("explains callback failures in plain words", () => {
    expect(loginErrorMessage("missing")).toMatch(/incomplete/i);
    expect(loginErrorMessage("expired")).toMatch(/expired/i);
    expect(loginErrorMessage("missing")).not.toContain("error=missing");
    expect(loginErrorMessage("unknown-code")).toMatch(/Sign-in did not finish/);
  });
});

describe("email redirect", () => {
  it("falls back to the production callback URL", () => {
    const previous = process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(portalEmailRedirectBase()).toBe("https://finnnovarelief.com/auth/callback");
    if (previous === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_URL;
    } else {
      process.env.NEXT_PUBLIC_SITE_URL = previous;
    }
  });
});

describe("authExchangeFailureRedirect", () => {
  it("sends a link opened in another browser to sign in with a notice, keeping door and next", async () => {
    const { authExchangeFailureRedirect } = await import("@/lib/auth/callback");
    const result = authExchangeFailureRedirect(
      { name: "AuthPKCECodeVerifierMissingError", message: "Code verifier could not be found" },
      { type: "signup", door: "iso", next: "/iso/onboarding/company" },
    );
    expect(result).toEqual({
      path: "/login",
      params: { as: "iso", next: "/iso/onboarding/company", notice: "other_browser" },
    });
  });

  it("still reports expired for any other exchange failure", async () => {
    const { authExchangeFailureRedirect } = await import("@/lib/auth/callback");
    const result = authExchangeFailureRedirect(
      { name: "AuthApiError", message: "invalid flow state, no valid flow state found" },
      { type: "magiclink", door: null, next: "//evil.example" },
    );
    expect(result).toEqual({ path: "/login", params: { error: "expired" } });
  });

  it("never shows the other-browser notice for a password recovery link", async () => {
    const { authExchangeFailureRedirect } = await import("@/lib/auth/callback");
    const result = authExchangeFailureRedirect(
      { name: "AuthPKCECodeVerifierMissingError", message: "Code verifier could not be found" },
      { type: "recovery", door: null, next: null },
    );
    expect(result.params).toEqual({ error: "expired" });
  });
});

describe("loginNoticeMessage", () => {
  it("returns copy only for known notices", async () => {
    const { loginNoticeMessage } = await import("@/lib/auth/login-errors");
    expect(loginNoticeMessage("other_browser")).toMatch(/different browser/i);
    expect(loginNoticeMessage("bogus")).toBeNull();
    expect(loginNoticeMessage(undefined)).toBeNull();
  });
});
