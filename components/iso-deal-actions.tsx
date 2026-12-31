"use client";

import { type FormEvent } from "react";
import { ISO_DEAL_DOCUMENT_TYPES } from "@/lib/iso/deal-documents";
import { usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";
import { IsoMessageComposer } from "@/components/iso-messages";

/** Upload a bank statement, debt schedule, or other file onto one of the partner's deals. */
export function IsoDealUploadForm({ dealId }: { dealId: string }) {
  const action = usePortalAction();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await action.run(
      () => fetch(`/api/iso/deals/${encodeURIComponent(dealId)}/documents`, { method: "POST", body: data }),
      { success: "Uploaded. FinNova can see it now.", failure: "The file could not be uploaded." },
    );
    if (result?.ok) form.reset();
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="block text-sm">
          <span className="font-medium text-ink">File</span>
          <input
            name="file"
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            required
            className="mt-1 block w-full text-sm text-muted file:mr-3 file:rounded-full file:border file:border-line file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-ink">What it is</span>
          <select name="documentType" defaultValue="bank_statements" className="mt-1 block rounded-full border border-line bg-white px-4 py-2 text-sm">
            {ISO_DEAL_DOCUMENT_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-xs text-muted">PDF, JPEG, PNG, or WebP, up to 10 MB. Do not upload ID documents; FinNova collects those from the client directly.</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ActionMessage state={action.state} message={action.message} />
        <ActionButton type="submit" state={action.state} pendingLabel="Uploading" doneLabel="Uploaded" className="ml-auto">
          Upload
        </ActionButton>
      </div>
    </form>
  );
}

/** The compose box for this deal's thread. */
export function IsoDealMessageComposer({ dealId }: { dealId: string }) {
  return <IsoMessageComposer endpoint="/api/iso/messages" extra={{ merchantId: dealId }} placeholder="Ask about this deal" />;
}
