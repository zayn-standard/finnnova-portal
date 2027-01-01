"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AgreementMarkdown } from "@/components/agreement-markdown";
import { US_STATES } from "@/config/us-states";
import { ISO_PRODUCTS, ISO_SOURCE_OPTIONS } from "@/lib/iso/onboarding";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

type NextStep = { next?: string };

export function IsoCompanyForm() {
  const action = usePortalAction<NextStep>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await action.run(
      () =>
        postJson("/api/iso/onboarding", {
          step: "company",
          legalName: form.get("legalName"),
          dbaName: form.get("dbaName"),
          entityType: form.get("entityType"),
          state: form.get("state"),
          website: form.get("website"),
          yearsInBusiness: Number(form.get("yearsInBusiness")),
          title: form.get("title"),
          address: form.get("address"),
        }),
      { failure: "The company details could not be saved.", next: (data) => data.next },
    );
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3">
      <input className="w-full rounded-md border border-line px-3 py-2" name="legalName" placeholder="Legal company name" required />
      <input className="w-full rounded-md border border-line px-3 py-2" name="dbaName" placeholder="DBA, if any" />
      <input className="w-full rounded-md border border-line px-3 py-2" name="entityType" placeholder="Entity type" required />
      <select className="w-full rounded-md border border-line px-3 py-2" name="state" required defaultValue="">
        <option value="" disabled>State</option>
        {US_STATES.map((state) => (
          <option key={state.code} value={state.code}>{state.name}</option>
        ))}
      </select>
      <input className="w-full rounded-md border border-line px-3 py-2" name="address" placeholder="Principal address" required />
      <input className="w-full rounded-md border border-line px-3 py-2" name="website" placeholder="Website" />
      <input className="w-full rounded-md border border-line px-3 py-2" name="yearsInBusiness" type="number" placeholder="Years in business" required />
      <input className="w-full rounded-md border border-line px-3 py-2" name="title" placeholder="Your role or title" required />
      <ActionButton type="submit" state={action.state} pendingLabel="Saving" doneLabel="Saved">
        Save and continue
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}

export function IsoBookForm() {
  const action = usePortalAction<NextStep>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await action.run(
      () =>
        postJson("/api/iso/onboarding", {
          step: "book",
          products: form.getAll("products"),
          otherProduct: form.get("otherProduct"),
          ownersPerMonth: Number(form.get("ownersPerMonth")),
          sources: form.getAll("sources"),
          dealsPerMonth: Number(form.get("dealsPerMonth")),
        }),
      { failure: "The book details could not be saved.", next: (data) => data.next },
    );
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <p className="text-sm text-muted">This is for our records. FinNova offers one product: business debt settlement for unsecured business debt.</p>
      <fieldset>
        <legend className="text-sm font-medium">What you currently sell</legend>
        {ISO_PRODUCTS.map((product) => (
          <label key={product} className="mt-2 flex gap-2 text-sm">
            <input type="checkbox" name="products" value={product} />
            {product}
          </label>
        ))}
      </fieldset>
      <input className="w-full rounded-md border border-line px-3 py-2" name="otherProduct" placeholder="If other, describe it" />
      <input className="w-full rounded-md border border-line px-3 py-2" name="ownersPerMonth" type="number" placeholder="Business owners you talk to per month" required />
      <fieldset>
        <legend className="text-sm font-medium">How you source</legend>
        {ISO_SOURCE_OPTIONS.map((source) => (
          <label key={source} className="mt-2 flex gap-2 text-sm">
            <input type="checkbox" name="sources" value={source} />
            {source}
          </label>
        ))}
      </fieldset>
      <input className="w-full rounded-md border border-line px-3 py-2" name="dealsPerMonth" type="number" placeholder="Estimated deals per month" required />
      <ActionButton type="submit" state={action.state} pendingLabel="Saving" doneLabel="Saved">
        Save and continue
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}

export function IsoAgreementForm({ rendered }: { rendered: string }) {
  const action = usePortalAction<NextStep>();
  const [consent, setConsent] = useState(false);
  const [typedName, setTypedName] = useState("");
  async function sign() {
    await action.run(() => postJson("/api/iso/agreement/sign", { typedName, consent }), {
      failure: "The agreement could not be signed.",
      // Signing finishes the required steps; W-9 and payout details wait on Home.
      next: "/iso/onboarding/done",
    });
  }
  return (
    <div className="space-y-4">
      <div className="max-h-[28rem] overflow-auto rounded-lg border border-line bg-white p-4"><AgreementMarkdown source={rendered} /></div>
      <a className="text-sm text-emerald underline" href="/api/iso/agreement/pdf">Download PDF</a>
      <label className="flex gap-2 text-sm">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        I consent to electronic records and electronic signatures under ESIGN and UETA.
      </label>
      <input className="w-full rounded-md border border-line px-3 py-2" value={typedName} onChange={(e) => setTypedName(e.target.value)} placeholder="Type your full legal name" />
      <ActionButton type="button" state={action.state} pendingLabel="Signing" doneLabel="Signed" onClick={() => void sign()}>
        I agree and sign
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </div>
  );
}

export function IsoW9Form({ nextHref = "/iso/dashboard" }: { nextHref?: string }) {
  const action = usePortalAction<NextStep>();
  const [active, setActive] = useState<"save" | "upload" | null>(null);
  const [tinKind, setTinKind] = useState<"ssn" | "ein">("ein");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setActive("save");
    await action.run(
      () =>
        postJson("/api/iso/w9", {
          legalName: form.get("legalName"),
          businessName: form.get("businessName"),
          entityType: form.get("entityType"),
          addressLine1: form.get("addressLine1"),
          city: form.get("city"),
          state: form.get("state"),
          zip: form.get("zip"),
          tinKind,
          tin: form.get("tin"),
          certified: form.get("certified") === "on",
          typedSignature: form.get("typedSignature"),
        }),
      { failure: "The W-9 could not be saved.", next: nextHref },
    );
  }
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setActive("upload");
    await action.run(() => fetch("/api/iso/w9", { method: "POST", body: form }), {
      failure: "The W-9 could not be uploaded.",
      next: nextHref,
    });
  }
  const stateFor = (key: "save" | "upload") => (active === key ? action.state : "idle");
  return (
    <div className="space-y-6">
      <form onSubmit={(event) => void submit(event)} className="space-y-3">
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Name</span>
          <input className="w-full rounded-md border border-line px-3 py-2" name="legalName" required />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Business name</span>
          <input className="w-full rounded-md border border-line px-3 py-2" name="businessName" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Entity type</span>
          <input className="w-full rounded-md border border-line px-3 py-2" name="entityType" required />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Address</span>
          <input className="w-full rounded-md border border-line px-3 py-2" name="addressLine1" required />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">City</span>
          <input className="w-full rounded-md border border-line px-3 py-2" name="city" required />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">State</span>
          <input className="w-full rounded-md border border-line px-3 py-2" name="state" required />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">ZIP</span>
          <input className="w-full rounded-md border border-line px-3 py-2" name="zip" required />
        </label>
        <div className="flex gap-3 text-sm">
          <label><input type="radio" checked={tinKind === "ein"} onChange={() => setTinKind("ein")} /> EIN</label>
          <label><input type="radio" checked={tinKind === "ssn"} onChange={() => setTinKind("ssn")} /> SSN</label>
        </div>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">TIN</span>
          <input className="w-full rounded-md border border-line px-3 py-2" name="tin" required />
        </label>
        <label className="flex gap-2 text-sm"><input type="checkbox" name="certified" required /> I certify the W-9 information under penalties of perjury.</label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Type your signature</span>
          <input className="w-full rounded-md border border-line px-3 py-2" name="typedSignature" required />
        </label>
        <ActionButton type="submit" state={stateFor("save")} pendingLabel="Saving" doneLabel="Saved" disabled={action.pending && active !== "save"}>
          Save W-9
        </ActionButton>
      </form>
      <form onSubmit={(event) => void upload(event)} className="space-y-3">
        <p className="text-sm text-muted">Or upload a signed W-9 PDF.</p>
        <input type="file" name="file" accept="application/pdf" required className="block w-full max-w-full text-sm text-muted file:mr-3 file:rounded-full file:border file:border-line file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink" />
        <ActionButton type="submit" variant="secondary" state={stateFor("upload")} pendingLabel="Uploading" doneLabel="Uploaded" disabled={action.pending && active !== "upload"}>
          Upload W-9
        </ActionButton>
      </form>
      <ActionMessage state={action.state} message={action.message} />
    </div>
  );
}

export function IsoPayoutForm({ nextHref = "/iso/dashboard" }: { nextHref?: string }) {
  const action = usePortalAction<NextStep>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await action.run(
      () =>
        postJson("/api/iso/payout", {
          bankName: form.get("bankName"),
          routing: form.get("routing"),
          account: form.get("account"),
          accountType: form.get("accountType"),
          authorized: form.get("authorized") === "on",
        }),
      { failure: "Payout details could not be saved.", next: nextHref },
    );
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3">
      <input className="w-full rounded-md border border-line px-3 py-2" name="bankName" placeholder="Bank name" required />
      <input className="w-full rounded-md border border-line px-3 py-2" name="routing" placeholder="Routing number" required />
      <input className="w-full rounded-md border border-line px-3 py-2" name="account" placeholder="Account number" required />
      <select className="w-full rounded-md border border-line px-3 py-2" name="accountType" defaultValue="checking">
        <option value="checking">Checking</option>
        <option value="savings">Savings</option>
      </select>
      <label className="flex gap-2 text-sm"><input type="checkbox" name="authorized" required /> I authorize FinNova to deposit ISO commissions to this account.</label>
      <ActionButton type="submit" state={action.state} pendingLabel="Saving" doneLabel="Saved">
        Save payout details
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </form>
  );
}

export function IsoPaidAck({ nextHref = "/iso/dashboard" }: { nextHref?: string }) {
  const action = usePortalAction<NextStep>();
  async function ack() {
    await action.run(() => postJson("/api/iso/onboarding", { step: "paid" }), {
      failure: "That did not go through. Try again.",
      next: nextHref,
    });
  }
  return (
    <div className="space-y-3">
      <ActionButton type="button" state={action.state} pendingLabel="Continuing" doneLabel="Done" onClick={() => void ack()}>
        Got it
      </ActionButton>
      <ActionMessage state={action.state} message={action.message} />
    </div>
  );
}

export function IsoDealForm() {
  const action = usePortalAction<{ merchantId?: string; flagged?: boolean }>();
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const result = await action.run(
      () =>
        postJson("/api/iso/deals", {
          businessName: form.get("businessName"),
          ownerName: form.get("ownerName"),
          phone: form.get("phone"),
          email: form.get("email"),
          state: form.get("state"),
          estimatedDebt: Number(form.get("estimatedDebt")),
          notes: form.get("notes"),
          contactConsent: form.get("contactConsent") === "on",
          honeypot: form.get("company_website"),
          startedAt: startedAt.current,
        }),
      {
        success: "Deal submitted. The merchant gets a link to start, and the file shows under Files.",
        failure: "The deal could not be submitted.",
      },
    );
    if (result?.ok) {
      if (result.flagged) {
        action.setMessage("Deal submitted. This business may already be in our system, so the team will review it before it moves.");
      }
      formElement.reset();
    }
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm sm:col-span-2">
        <span className="mb-1 block font-medium text-ink">Business name</span>
        <input className="w-full rounded-xl border border-line px-3 py-2.5" name="businessName" required />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-medium text-ink">Owner</span>
        <input className="w-full rounded-xl border border-line px-3 py-2.5" name="ownerName" required />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-medium text-ink">Phone</span>
        <input className="w-full rounded-xl border border-line px-3 py-2.5" name="phone" type="tel" required />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-medium text-ink">Email</span>
        <input className="w-full rounded-xl border border-line px-3 py-2.5" name="email" type="email" required />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-medium text-ink">State</span>
        <select className="w-full rounded-xl border border-line px-3 py-2.5" name="state" required defaultValue="">
          <option value="" disabled>Choose a state</option>
          {US_STATES.map((state) => (
            <option key={state.code} value={state.code}>{state.name}</option>
          ))}
        </select>
      </label>
      <label className="text-sm sm:col-span-2">
        <span className="mb-1 block font-medium text-ink">Estimated unsecured business debt</span>
        <input className="w-full rounded-xl border border-line px-3 py-2.5" name="estimatedDebt" type="number" min={50000} step={1000} placeholder="50000" required />
        <span className="mt-1 block text-xs text-muted">Minimum $50,000. Round numbers are fine; the merchant confirms the exact balances.</span>
      </label>
      <label className="text-sm sm:col-span-2">
        <span className="mb-1 block font-medium text-ink">Notes for the review team</span>
        <textarea className="w-full rounded-xl border border-line px-3 py-2.5" name="notes" rows={3} />
      </label>
      <label className="flex items-start gap-2 text-sm sm:col-span-2">
        <input className="mt-1" type="checkbox" name="contactConsent" required />
        <span className="text-ink">The client agreed to be contacted by FinNova about this.</span>
      </label>
      <input className="hidden" name="company_website" tabIndex={-1} autoComplete="off" />
      <div className="sm:col-span-2">
        <ActionButton type="submit" state={action.state} pendingLabel="Submitting" doneLabel="Submitted" className="px-6">
          Submit the deal
        </ActionButton>
        <div className="mt-3">
          <ActionMessage state={action.state} message={action.message} />
        </div>
      </div>
    </form>
  );
}
