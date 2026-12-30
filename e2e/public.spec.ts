import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PUBLIC_PAGES = ["/", "/learn", "/how-it-works", "/faq", "/qualify", "/iso", "/login", "/book", "/who-we-help", "/fees-and-risks", "/about", "/contact", "/careers", "/privacy", "/terms", "/sms-terms", "/llms.txt"];

test.describe("public pages", () => {
  for (const path of PUBLIC_PAGES) {
    test(`renders ${path} without console errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      const response = await page.goto(path);
      expect(response?.ok()).toBeTruthy();
      await expect(page.locator("body")).toBeVisible();
      expect(errors, errors.join("\n")).toEqual([]);
    });
  }

  test("crawls internal links and images", async ({ page, request }) => {
    const seen = new Set<string>();
    const queue = [...PUBLIC_PAGES];
    while (queue.length) {
      const path = queue.shift()!;
      if (seen.has(path)) continue;
      seen.add(path);
      const response = await page.goto(path);
      expect(response?.status(), path).toBeLessThan(400);
      const hrefs = await page.locator("a[href]").evaluateAll((anchors) =>
        anchors.map((anchor) => (anchor as HTMLAnchorElement).getAttribute("href") || ""),
      );
      for (const href of hrefs) {
        if (!href.startsWith("/") || href.startsWith("//")) continue;
        const next = href.split("#")[0];
        if (next && !seen.has(next)) queue.push(next);
      }
      const images = page.locator("img");
      const count = await images.count();
      for (let index = 0; index < count; index += 1) {
        const src = await images.nth(index).getAttribute("src");
        if (!src || src.startsWith("data:")) continue;
        const imageResponse = await request.get(src);
        expect(imageResponse.ok(), src).toBeTruthy();
      }
    }
    expect(seen.size).toBeGreaterThan(5);
  });

  test("self-check score changes with answers", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Check any statement that matches the business.")).toBeVisible();
    const boxes = page.locator("input[type=checkbox]");
    await boxes.nth(0).check();
    await boxes.nth(1).check();
    await expect(
      page.getByText("Some of these pressures are present."),
    ).toBeVisible();
    await boxes.nth(2).check();
    await expect(
      page.getByText("Several MCA pressure points are present."),
    ).toBeVisible();
  });

  test("weekly calculator boundaries", async ({ page }) => {
    await page.goto("/how-it-works");
    const debt = page.getByLabel("Enrolled business debt");
    const weekly = page.getByLabel("Program weekly payment to illustrate");

    await debt.fill("50000");
    await expect(page.getByText("22% of enrolled debt")).toBeVisible();
    await expect(page.locator("dd").filter({ hasText: "$11,000.00" })).toBeVisible();
    await expect(page.locator("dd").filter({ hasText: "$1,282.06" })).toBeVisible();

    await debt.fill("49999");
    await expect(page.locator("dd").filter({ hasText: "$10,999.78" })).toBeVisible();

    await debt.fill("50001");
    await expect(page.locator("dd").filter({ hasText: "$11,000.22" })).toBeVisible();

    await debt.fill("1000000");
    await expect(page.locator("dd").filter({ hasText: "$220,000.00" })).toBeVisible();
    await expect(page.locator("dd").filter({ hasText: "$25,641.03" })).toBeVisible();

    await weekly.fill("1000");
    await expect(page.getByText("33% of the weekly payment")).toBeVisible();
    await expect(page.locator("dd").filter({ hasText: "$330.00" })).toBeVisible();
    await expect(page.getByText("This weekly amount is below the configured minimum.")).toBeVisible();
  });

  test("public pages do not name Citadel", async ({ page }) => {
    for (const path of PUBLIC_PAGES) {
      await page.goto(path);
      const text = await page.locator("body").innerText();
      const options = (await page.locator("option").allTextContents()).join("\n");
      expect(`${text}\n${options}`, path).not.toMatch(/\bCitadel\b/);
    }
  });

  test("login hub lists each door", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("link", { name: /Admin login/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Partner \(ISO\) login/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Staff login/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Merchant login/ })).toBeVisible();
    await page.goto("/login?as=iso");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Forgot password" })).toBeVisible();
  });

  test("careers page offers the application form", async ({ page }) => {
    await page.goto("/careers");
    await expect(page.getByRole("heading", { name: "Open roles at FinNova Relief" })).toBeVisible();
    await expect(page.getByLabel("Role interested in")).toBeVisible();
  });

  test("home page has no serious accessibility violations", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Book a 15-minute review call" }).first()).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((violation) =>
      ["serious", "critical"].includes(violation.impact ?? ""),
    );
    expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
  });
});
