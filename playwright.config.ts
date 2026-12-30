import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3010";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      testMatch: /public\.spec\.ts/,
      use: { ...devices["Pixel 7"] },
    },
  ],
  webServer: process.env.PLAYWRIGHT_SKIP_WEBSERVER
    ? undefined
    : {
        command: "npm run dev -- --hostname localhost --port 3010",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: {
          ...process.env,
          FINNOVA_ADMIN_EMAILS:
            process.env.FINNOVA_ADMIN_EMAILS || "bootstrap-admin@e2e.finnova.test",
          NEXT_PUBLIC_FINNOVA_MAILING_ADDRESS:
            process.env.NEXT_PUBLIC_FINNOVA_MAILING_ADDRESS ||
            "Business mailing address configured for enrollment",
          ISO_PII_ENCRYPTION_KEY:
            process.env.ISO_PII_ENCRYPTION_KEY || "finnova-e2e-iso-pii-key",
        },
      },
});
