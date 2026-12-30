import { describe, expect, it } from "vitest";
import { confirmationEmailBody, hashedTokenCallbackUrl } from "@/lib/auth/email-confirmation";

describe("email confirmation links", () => {
  it("points the hashed token at our callback with the next step", () => {
    const url = new URL(
      hashedTokenCallbackUrl("https://finnnovarelief.com", {
        hashedToken: "abc123",
        type: "magiclink",
        next: "/iso/onboarding/company",
        door: "iso",
      }),
    );
    expect(url.origin + url.pathname).toBe("https://finnnovarelief.com/auth/callback");
    expect(url.searchParams.get("token_hash")).toBe("abc123");
    expect(url.searchParams.get("type")).toBe("magiclink");
    expect(url.searchParams.get("as")).toBe("iso");
    expect(url.searchParams.get("next")).toBe("/iso/onboarding/company");
  });

  it("drops an unsafe next path", () => {
    const url = new URL(
      hashedTokenCallbackUrl("https://finnnovarelief.com", {
        hashedToken: "abc123",
        type: "magiclink",
        next: "https://evil.example/steal",
      }),
    );
    expect(url.searchParams.has("next")).toBe(false);
  });

  it("puts the link in the email body", () => {
    const body = confirmationEmailBody("https://finnnovarelief.com/auth/callback?token_hash=x&type=magiclink");
    expect(body).toContain("https://finnnovarelief.com/auth/callback?token_hash=x&type=magiclink");
    expect(body).toContain("any device");
  });
});
