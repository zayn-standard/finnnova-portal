"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AgreementMarkdown } from "@/components/agreement-markdown";
import { useRouter } from "next/navigation";
import { US_STATES } from "@/config/us-states";
import { ISO_PRODUCTS, ISO_SOURCE_OPTIONS } from "@/lib/iso/onboarding";

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return (await response.json()) as { ok: boolean; next?: string; error?: string };
}

export function IsoCompanyForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = await postJson("/api/iso/onboarding", {
      step: "company",
      legalName: form.get("legalName"),
      dbaName: form.get("dbaName"),
      entityType: form.get("entityType"),
      state: form.get("state"),
      website: form.get("website"),
      yearsInBusiness: Number(form.get("yearsInBusiness")),
      title: form.get("title"),
      address: form.get("address"),
    });
    if (!data.ok || !data.next) {
      setError(data.error || "The company details could not be saved.");
      return;
    }
    router.push(data.next);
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
      <button className="rounded-md bg-emerald px-4 py-2 text-sm text-white" type="submit">Save and continue</button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function IsoBookForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = await postJson("/api/iso/onboarding", {
      step: "book",
      products: form.getAll("products"),
      otherProduct: form.get("otherProduct"),
      ownersPerMonth: Number(form.get("ownersPerMonth")),
      sources: form.getAll("sources"),
      dealsPerMonth: Number(form.get("dealsPerMonth")),
    });
    if (!data.ok || !data.next) {
      setError(data.error || "The book details could not be saved.");
      return;
    }
    router.push(data.next);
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
      <button className="rounded-md bg-emerald px-4 py-2 text-sm text-white" type="submit">Save and continue</button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function IsoAgreementForm({ rendered }: { rendered: string }) {
  const router = useRouter();
  const [consent, setConsent] = useState(false);
  const [typedName, setTypedName] = useState("");
  const [error, setError] = useState<string | null>(null);
  async function sign() {
    const data = await postJson("/api/iso/agreement/sign", { typedName, consent });
    if (!data.ok || !data.next) {
      setError(data.error || "The agreement could not be signed.");
      return;
    }
    router.push(data.next);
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
      <button className="rounded-md bg-emerald px-4 py-2 text-sm text-white" type="button" onClick={() => void sign()}>
        I agree and sign
      </button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}

export function IsoW9Form() {
  const router = useRouter();
  const [tinKind, setTinKind] = useState<"ssn" | "ein">("ein");
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = await postJson("/api/iso/w9", {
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
    });
    if (!data.ok || !data.next) {
      setError(data.error || "The W-9 could not be saved.");
      return;
    }
    router.push(data.next);
  }
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/iso/w9", { method: "POST", body: form });
    const data = (await response.json()) as { ok: boolean; next?: string; error?: string };
    if (!data.ok || !data.next) {
      setError(data.error || "The W-9 could not be uploaded.");
      return;
    }
    router.push(data.next);
  }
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
        <button className="rounded-md bg-emerald px-4 py-2 text-sm text-white" type="submit">Save W-9</button>
      </form>
      <form onSubmit={(event) => void upload(event)} className="space-y-3">
        <p className="text-sm text-muted">Or upload a signed W-9 PDF.</p>
        <input type="file" name="file" accept="application/pdf" required />
        <button className="rounded-md border border-line px-4 py-2 text-sm" type="submit">Upload W-9</button>
      </form>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}

export function IsoPayoutForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = await postJson("/api/iso/payout", {
      bankName: form.get("bankName"),
      routing: form.get("routing"),
      account: form.get("account"),
      accountType: form.get("accountType"),
      authorized: form.get("authorized") === "on",
    });
    if (!data.ok || !data.next) {
      setError(data.error || "Payout details could not be saved.");
      return;
    }
    router.push(data.next);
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
      <button className="rounded-md bg-emerald px-4 py-2 text-sm text-white" type="submit">Save payout details</button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function IsoPaidAck() {
  const router = useRouter();
  async function ack() {
    const data = await postJson("/api/iso/onboarding", { step: "paid" });
    if (data.ok && data.next) router.push(data.next);
  }
  return (
    <button className="rounded-md bg-emerald px-4 py-2 text-sm text-white" type="button" onClick={() => void ack()}>
      Got it
    </button>
  );
}

export function IsoDealForm() {
  const router = useRouter();
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = await postJson("/api/iso/deals", {
      businessName: form.get("businessName"),
      ownerName: form.get("ownerName"),
      phone: form.get("phone"),
      email: form.get("email"),
      state: form.get("state"),
      estimatedDebt: Number(form.get("estimatedDebt")),
      notes: form.get("notes"),
      honeypot: form.get("company_website"),
      startedAt: startedAt.current,
    });
    if (!data.ok) {
      setError(data.error || "The deal could not be submitted.");
      return;
    }
    setOk(true);
    router.refresh();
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
      <input className="hidden" name="company_website" tabIndex={-1} autoComplete="off" />
      <div className="sm:col-span-2">
        <button className="inline-flex items-center justify-center rounded-full bg-emerald px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-bright" type="submit">Submit the deal</button>
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        {ok ? <p className="mt-3 text-sm font-semibold text-emerald">Deal submitted. The merchant gets a link to start, and the file shows under Files.</p> : null}
      </div>
    </form>
  );
}
