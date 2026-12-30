import { expect, test } from "@playwright/test";
import { EMAILS, loginWithMagicLink } from "./helpers";

test.describe("auth", () => {
  test("magic link login and logout", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.staff);
    await page.goto("/staff");
    await expect(page.getByRole("heading", { level: 1, name: /Good to see you/ })).toBeVisible();
    const logout = await page.request.post("/api/auth/logout");
    expect(logout.ok()).toBeTruthy();
    await page.goto("/staff");
    await expect(page).toHaveURL(/\/login/);
  });

  test("expired or invalid callback returns to login", async ({ page }) => {
    await page.goto("/auth/callback?code=expired-code");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/invalid or expired/i)).toBeVisible();
    await expect(page.getByText("error=missing")).toHaveCount(0);
  });

  test("token_hash callback without a valid token returns to login", async ({ page }) => {
    await page.goto("/auth/callback?token_hash=expired-token&type=magiclink");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/invalid or expired|Sign-in did not finish/i)).toBeVisible();
  });

  test("root magic-link params are forwarded to the auth callback", async ({ page }) => {
    await page.goto("/?token_hash=expired-token&type=magiclink");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText("error=missing")).toHaveCount(0);
  });

  test("root ?code= is forwarded to the auth callback", async ({ request }) => {
    const response = await request.get("/?code=expired-code", { maxRedirects: 0 });
    expect([307, 308]).toContain(response.status());
    expect(response.headers().location).toMatch(/\/auth\/callback\?code=expired-code/);
  });

  test("cleared session cannot reopen a protected route", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.admin);
    await page.context().clearCookies();
    await page.goto("/admin/program");
    await expect(page).toHaveURL(/\/login/);
  });

  test("two tabs do not leak roles", async ({ browser }) => {
    const staff = await browser.newPage();
    const merchant = await browser.newPage();
    await loginWithMagicLink(staff, EMAILS.staff);
    await loginWithMagicLink(merchant, EMAILS.merchant);
    await staff.goto("/staff");
    await merchant.goto("/merchant");
    await expect(staff.getByRole("heading", { level: 1, name: /Good to see you/ })).toBeVisible();
    await expect(merchant.getByRole("heading", { level: 1, name: /Good to see you/ })).toHaveCount(0);
    await staff.close();
    await merchant.close();
  });
});
