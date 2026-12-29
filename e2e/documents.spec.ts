import { expect, test } from "@playwright/test";
import { EMAILS, IDS, adminClient, loginWithMagicLink } from "./helpers";

test.describe("documents", () => {
  test("rejects bad types and accepts a PDF", async ({ page }) => {
    await loginWithMagicLink(page, EMAILS.merchant);
    const bad = await page.request.post("/api/documents/upload", {
      multipart: {
        documentType: "client_document",
        file: {
          name: "notes.exe",
          mimeType: "application/x-msdownload",
          buffer: Buffer.from("MZ"),
        },
      },
    });
    expect(bad.status()).toBe(400);

    const huge = await page.request.post("/api/documents/upload", {
      multipart: {
        documentType: "client_document",
        file: {
          name: "huge.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.alloc(10 * 1024 * 1024 + 1, 1),
        },
      },
    });
    expect(huge.status()).toBe(400);

    const good = await page.request.post("/api/documents/upload", {
      multipart: {
        documentType: "client_document",
        file: {
          name: "statement.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("%PDF-1.4 e2e"),
        },
      },
    });
    expect(good.ok(), await good.text()).toBeTruthy();

    const admin = adminClient();
    const { data: doc } = await admin
      .from("documents")
      .select("id")
      .eq("merchant_id", IDS.merchant)
      .order("uploaded_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    expect(doc?.id).toBeTruthy();

    const download = await page.request.get(`/api/documents/${doc!.id}/download`, {
      maxRedirects: 0,
    });
    expect([302, 303, 307]).toContain(download.status());
    const location = download.headers().location ?? "";
    const token = new URL(location, "http://localhost").searchParams.get("token");
    expect(token).toBeTruthy();
    const payload = JSON.parse(Buffer.from(token!.split(".")[1] ?? "", "base64url").toString("utf8")) as {
      exp?: number;
      iat?: number;
    };
    expect((payload.exp ?? 0) - (payload.iat ?? 0)).toBeLessThanOrEqual(60);

    const { count } = await admin
      .from("document_access_logs")
      .select("id", { count: "exact", head: true })
      .eq("document_id", doc!.id);
    expect(count ?? 0).toBeGreaterThan(0);
  });

  test("other merchant cannot download the file", async ({ browser }) => {
    const admin = adminClient();
    const { data: doc } = await admin
      .from("documents")
      .select("id")
      .eq("merchant_id", IDS.merchant)
      .limit(1)
      .maybeSingle();
    test.skip(!doc?.id, "upload test must run first");
    const other = await browser.newPage();
    await loginWithMagicLink(other, EMAILS.otherMerchant);
    const denied = await other.request.get(`/api/documents/${doc!.id}/download`);
    expect(denied.status()).toBe(403);
    await other.close();
  });
});
