import { describe, expect, it } from "vitest";
import { destinationAfterLogin, roleMatchesDoor } from "@/lib/auth/login-doors";
import { authCallbackOrigin, magicLinkFailure, magicLinkRedirectTo } from "@/lib/auth/magic-link";
import { requiresStaffMfa } from "@/lib/auth/roles";

describe("login hub", () => {
  it("lands each matching door on that role's dashboard", () => {
    expect(destinationAfterLogin("admin", "admin")).toBe("/admin");
    expect(destinationAfterLogin("iso", "iso")).toBe("/iso/dashboard");
    expect(destinationAfterLogin("merchant", "merchant")).toBe("/merchant");
    expect(destinationAfterLogin("negotiator", "staff")).toBe("/negotiator");
    expect(destinationAfterLogin("attorney", "staff")).toBe("/attorney");
    expect(destinationAfterLogin("team_lead", "staff")).toBe("/staff");
  });

  it("does not let a door hint open another role's dashboard", () => {
    expect(roleMatchesDoor("merchant", "admin")).toBe(false);
    expect(destinationAfterLogin("merchant", "admin")).toBe("/merchant");
    expect(destinationAfterLogin("iso", "merchant")).toBe("/iso/dashboard");
  });

  it("still requires MFA for staff and admin", () => {
    expect(requiresStaffMfa("admin")).toBe(true);
    expect(requiresStaffMfa("staff")).toBe(true);
    expect(requiresStaffMfa("merchant")).toBe(false);
    expect(requiresStaffMfa("iso")).toBe(false);
  });
});

describe("magic link", () => {
  it("returns local requests to the local origin", () => {
    const request = new Request("http://localhost:3010/api/auth/magic-link");
    expect(authCallbackOrigin(request)).toBe("http://localhost:3010");
  });

  it("returns the live FinNova host to finnnovarelief.com", () => {
    const request = new Request("https://www.finnnovarelief.com/api/auth/magic-link", {
      headers: { "x-forwarded-host": "www.finnnovarelief.com", "x-forwarded-proto": "https" },
    });
    expect(magicLinkRedirectTo(request, { door: "iso" })).toBe(
      "https://finnnovarelief.com/auth/callback?as=iso",
    );
    expect(magicLinkRedirectTo(request, { next: "/reset-password" })).toBe(
      "https://finnnovarelief.com/auth/callback?next=%2Freset-password",
    );
  });

  it("surfaces the email send cooldown", () => {
    const failure = magicLinkFailure({
      status: 429,
      code: "over_email_send_rate_limit",
      message: "For security purposes, you can only request this after 53 seconds.",
    });
    expect(failure.status).toBe(429);
    expect(failure.error).toContain("53 seconds");
  });
});
