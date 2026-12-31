"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { US_STATES } from "@/config/us-states";
import { postJson, usePortalAction } from "@/lib/hooks/use-portal-action";
import { ActionButton, ActionMessage } from "@/components/ui";

type Address = {
  line1: string;
  line2: string;
  city: string;
  state: string;
  zip: string;
};

type Entity = {
  legalName: string;
  dbaName: string;
  ein: string;
  entityType: string;
  stateOfFormation: string;
  address: Address;
  isPrimary: boolean;
};

type BankAddress = {
  bankName: string;
  accountLast4: string;
  address: Address;
};

const DEBT_TYPES = ["mca", "working_capital", "loan", "other", "secured", "consumer"] as const;

type Debt = {
  debtType: (typeof DEBT_TYPES)[number];
  funderName: string;
  currentBalance: string;
  weeklyPayment: string;
  relatedEntityName: string;
};

/** Everything the form holds, as typed. This is what "Save and finish later" stores. */
export type QualificationFormValues = {
  legalBusinessName: string;
  dbaName: string;
  ein: string;
  businessPhone: string;
  businessEmail: string;
  industry: string;
  yearsInBusiness: string;
  monthlyRevenue: string;
  businessAddress: Address;
  entities: Entity[];
  ownerFirstName: string;
  ownerLastName: string;
  ownerEmail: string;
  ownerPhone: string;
  ownerAddress: Address;
  bankStatementAddresses: BankAddress[];
  debts: Debt[];
  pendingLawsuit: boolean;
  otherProgramEnrolled: boolean;
  affordableWeeklyPayment: string;
  affordabilityNotes: string;
  callConsent: boolean;
  textConsent: boolean;
};

const emptyAddress = (): Address => ({
  line1: "",
  line2: "",
  city: "",
  state: "FL",
  zip: "",
});

const emptyEntity = (isPrimary = false): Entity => ({
  legalName: "",
  dbaName: "",
  ein: "",
  entityType: "LLC",
  stateOfFormation: "FL",
  address: emptyAddress(),
  isPrimary,
});

const emptyBank = (): BankAddress => ({ bankName: "", accountLast4: "", address: emptyAddress() });

const emptyDebt = (): Debt => ({
  debtType: "working_capital",
  funderName: "",
  currentBalance: "",
  weeklyPayment: "",
  relatedEntityName: "",
});

// Saved values come back from storage, so each piece is checked before it is trusted.
function str(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return fallback;
}

function bool(value: unknown): boolean {
  return value === true;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function normalizeAddress(value: unknown): Address {
  const input = record(value);
  const base = emptyAddress();
  return {
    line1: str(input.line1),
    line2: str(input.line2),
    city: str(input.city),
    state: str(input.state, base.state) || base.state,
    zip: str(input.zip),
  };
}

function normalizeList<T>(value: unknown, item: (entry: unknown, index: number) => T, fallback: () => T): T[] {
  if (!Array.isArray(value) || value.length === 0) return [fallback()];
  return value.map(item);
}

function normalizeValues(input: Partial<QualificationFormValues> | undefined): QualificationFormValues {
  const raw = record(input);
  return {
    legalBusinessName: str(raw.legalBusinessName),
    dbaName: str(raw.dbaName),
    ein: str(raw.ein),
    businessPhone: str(raw.businessPhone),
    businessEmail: str(raw.businessEmail),
    industry: str(raw.industry),
    yearsInBusiness: str(raw.yearsInBusiness, "1"),
    monthlyRevenue: str(raw.monthlyRevenue),
    businessAddress: normalizeAddress(raw.businessAddress),
    entities: normalizeList(
      raw.entities,
      (entry, index) => {
        const item = record(entry);
        const base = emptyEntity(index === 0);
        return {
          legalName: str(item.legalName),
          dbaName: str(item.dbaName),
          ein: str(item.ein),
          entityType: str(item.entityType, base.entityType) || base.entityType,
          stateOfFormation: str(item.stateOfFormation, base.stateOfFormation) || base.stateOfFormation,
          address: normalizeAddress(item.address),
          isPrimary: typeof item.isPrimary === "boolean" ? item.isPrimary : index === 0,
        };
      },
      () => emptyEntity(true),
    ),
    ownerFirstName: str(raw.ownerFirstName),
    ownerLastName: str(raw.ownerLastName),
    ownerEmail: str(raw.ownerEmail),
    ownerPhone: str(raw.ownerPhone),
    ownerAddress: normalizeAddress(raw.ownerAddress),
    bankStatementAddresses: normalizeList(
      raw.bankStatementAddresses,
      (entry) => {
        const item = record(entry);
        return {
          bankName: str(item.bankName),
          accountLast4: str(item.accountLast4),
          address: normalizeAddress(item.address),
        };
      },
      emptyBank,
    ),
    debts: normalizeList(
      raw.debts,
      (entry) => {
        const item = record(entry);
        const debtType = (DEBT_TYPES as readonly string[]).includes(str(item.debtType))
          ? (str(item.debtType) as Debt["debtType"])
          : "working_capital";
        return {
          debtType,
          funderName: str(item.funderName),
          currentBalance: str(item.currentBalance),
          weeklyPayment: str(item.weeklyPayment),
          relatedEntityName: str(item.relatedEntityName),
        };
      },
      emptyDebt,
    ),
    pendingLawsuit: bool(raw.pendingLawsuit),
    otherProgramEnrolled: bool(raw.otherProgramEnrolled),
    affordableWeeklyPayment: str(raw.affordableWeeklyPayment),
    affordabilityNotes: str(raw.affordabilityNotes),
    callConsent: bool(raw.callConsent),
    textConsent: bool(raw.textConsent),
  };
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-[0.85rem] border border-line bg-card px-3 py-2.5 text-base text-ink outline-none focus:border-emerald";

function AddressFields({
  value,
  onChange,
}: {
  value: Address;
  onChange: (next: Address) => void;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field label="Street address">
        <input
          className={inputClass}
          value={value.line1}
          onChange={(event) => onChange({ ...value, line1: event.target.value })}
          required
        />
      </Field>
      <Field label="Address line 2">
        <input
          className={inputClass}
          value={value.line2}
          onChange={(event) => onChange({ ...value, line2: event.target.value })}
        />
      </Field>
      <Field label="City">
        <input
          className={inputClass}
          value={value.city}
          onChange={(event) => onChange({ ...value, city: event.target.value })}
          required
        />
      </Field>
      <Field label="State">
        <select
          className={inputClass}
          value={value.state}
          onChange={(event) => onChange({ ...value, state: event.target.value })}
        >
          {US_STATES.map((state) => (
            <option key={state.code} value={state.code}>
              {state.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="ZIP">
        <input
          className={inputClass}
          value={value.zip}
          onChange={(event) => onChange({ ...value, zip: event.target.value })}
          required
        />
      </Field>
    </div>
  );
}

function ResumeLinkBox({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="rounded-md border border-line bg-cream p-4 text-sm">
      <p className="font-medium text-ink">Open this link on any device to pick up where you left off. We saved it for 30 days.</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          className={`${inputClass} font-mono text-sm`}
          value={url}
          readOnly
          aria-label="Resume link"
          onFocus={(event) => event.currentTarget.select()}
        />
        <button
          type="button"
          onClick={() => void copy()}
          className="rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-ink hover:bg-cream"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}

export function QualificationForm({
  referralCode,
  referralActive,
  initialValues,
  resumeCode = null,
}: {
  referralCode: string | null;
  referralActive: boolean;
  /** Saved answers from "Save and finish later". Anything missing falls back to a blank field. */
  initialValues?: Partial<QualificationFormValues>;
  resumeCode?: string | null;
}) {
  const [initial] = useState(() => normalizeValues(initialValues));
  const submitAction = usePortalAction<{ qualified?: boolean; existingFile?: boolean }>();
  const draftAction = usePortalAction<{ resumeUrl?: string; resumeCode?: string }>();
  const [existingFile, setExistingFile] = useState(false);
  const [resumeUrl, setResumeUrl] = useState<string | null>(null);
  const [savedResumeCode, setSavedResumeCode] = useState<string | null>(resumeCode);
  const [honeypot, setHoneypot] = useState("");
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const [legalBusinessName, setLegalBusinessName] = useState(initial.legalBusinessName);
  const [dbaName, setDbaName] = useState(initial.dbaName);
  const [ein, setEin] = useState(initial.ein);
  const [businessPhone, setBusinessPhone] = useState(initial.businessPhone);
  const [businessEmail, setBusinessEmail] = useState(initial.businessEmail);
  const [industry, setIndustry] = useState(initial.industry);
  const [yearsInBusiness, setYearsInBusiness] = useState(initial.yearsInBusiness);
  const [monthlyRevenue, setMonthlyRevenue] = useState(initial.monthlyRevenue);
  const [businessAddress, setBusinessAddress] = useState<Address>(initial.businessAddress);
  const [entities, setEntities] = useState<Entity[]>(initial.entities);
  const [ownerFirstName, setOwnerFirstName] = useState(initial.ownerFirstName);
  const [ownerLastName, setOwnerLastName] = useState(initial.ownerLastName);
  const [ownerEmail, setOwnerEmail] = useState(initial.ownerEmail);
  const [ownerPhone, setOwnerPhone] = useState(initial.ownerPhone);
  const [ownerAddress, setOwnerAddress] = useState<Address>(initial.ownerAddress);
  const [banks, setBanks] = useState<BankAddress[]>(initial.bankStatementAddresses);
  const [pendingLawsuit, setPendingLawsuit] = useState(initial.pendingLawsuit);
  const [otherProgramEnrolled, setOtherProgramEnrolled] = useState(initial.otherProgramEnrolled);
  const [affordableWeeklyPayment, setAffordableWeeklyPayment] = useState(initial.affordableWeeklyPayment);
  const [affordabilityNotes, setAffordabilityNotes] = useState(initial.affordabilityNotes);
  const [callConsent, setCallConsent] = useState(initial.callConsent);
  const [textConsent, setTextConsent] = useState(initial.textConsent);
  const [debts, setDebts] = useState<Debt[]>(initial.debts);

  const referralNote = useMemo(() => {
    if (!referralCode) return null;
    if (!referralActive) {
      return "This referral link is not active yet. You may still submit directly. The file will not be tagged to a partner until the partner link is active.";
    }
    return `Referral code ${referralCode} will be attached to this file.`;
  }, [referralActive, referralCode]);

  function currentValues(): QualificationFormValues {
    return {
      legalBusinessName,
      dbaName,
      ein,
      businessPhone,
      businessEmail,
      industry,
      yearsInBusiness,
      monthlyRevenue,
      businessAddress,
      entities,
      ownerFirstName,
      ownerLastName,
      ownerEmail,
      ownerPhone,
      ownerAddress,
      bankStatementAddresses: banks,
      debts,
      pendingLawsuit,
      otherProgramEnrolled,
      affordableWeeklyPayment,
      affordabilityNotes,
      callConsent,
      textConsent,
    };
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setExistingFile(false);
    const values = currentValues();
    const payload = {
      ...values,
      debts: values.debts.map((debt) => ({
        ...debt,
        currentBalance: Number(debt.currentBalance),
        weeklyPayment: Number(debt.weeklyPayment),
      })),
      referralCode: referralActive ? referralCode : "",
      resumeCode: savedResumeCode ?? "",
      affordableWeeklyPayment: values.affordableWeeklyPayment
        ? Number(values.affordableWeeklyPayment)
        : undefined,
    };

    await submitAction.run(() => postJson("/api/qualify", payload), {
      failure: "Please review the form and try again.",
      refresh: false,
      next: (data) => {
        if (data.existingFile) return undefined;
        return data.qualified ? "/qualify/plan" : "/qualify/declined";
      },
      onSuccess: (data) => {
        if (data.existingFile) setExistingFile(true);
      },
    });
  }

  async function saveForLater() {
    await draftAction.run(
      () =>
        postJson("/api/qualify/draft", {
          values: currentValues(),
          referralCode: referralCode ?? "",
          resumeCode: savedResumeCode ?? "",
          honeypot,
          startedAt: startedAt.current,
        }),
      {
        success: "Saved.",
        failure: "The form could not be saved.",
        refresh: false,
        onSuccess: (data) => {
          if (data.resumeUrl) setResumeUrl(data.resumeUrl);
          if (data.resumeCode) setSavedResumeCode(data.resumeCode);
        },
      },
    );
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="space-y-8">
      {referralNote ? (
        <p className="rounded-md border border-line bg-card px-4 py-3 text-sm text-navy">
          {referralNote}
        </p>
      ) : null}

      <section className="rounded-md border border-line bg-card p-6">
        <h2 className="font-semibold text-2xl text-navy">Business information</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="Legal business name">
            <input className={inputClass} value={legalBusinessName} onChange={(e) => setLegalBusinessName(e.target.value)} required />
          </Field>
          <Field label="DBA">
            <input className={inputClass} value={dbaName} onChange={(e) => setDbaName(e.target.value)} />
          </Field>
          <Field label="EIN">
            <input className={inputClass} value={ein} onChange={(e) => setEin(e.target.value)} placeholder="12-3456789" required />
          </Field>
          <Field label="Industry">
            <input className={inputClass} value={industry} onChange={(e) => setIndustry(e.target.value)} required />
          </Field>
          <Field label="Business phone">
            <input className={inputClass} value={businessPhone} onChange={(e) => setBusinessPhone(e.target.value)} required />
          </Field>
          <Field label="Business email">
            <input className={inputClass} type="email" value={businessEmail} onChange={(e) => setBusinessEmail(e.target.value)} required />
          </Field>
          <Field label="Years in business">
            <input className={inputClass} type="number" min="0" step="0.1" value={yearsInBusiness} onChange={(e) => setYearsInBusiness(e.target.value)} required />
          </Field>
          <Field label="Average monthly revenue">
            <input className={inputClass} type="number" min="0" step="0.01" value={monthlyRevenue} onChange={(e) => setMonthlyRevenue(e.target.value)} required />
          </Field>
        </div>
        <div className="mt-4">
          <p className="mb-2 text-sm text-muted">Primary business address</p>
          <AddressFields value={businessAddress} onChange={setBusinessAddress} />
        </div>
      </section>

      <section className="rounded-md border border-line bg-card p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-semibold text-2xl text-navy">Related business entities</h2>
          <button
            type="button"
            className="text-sm text-navy underline"
            onClick={() => setEntities((current) => [...current, emptyEntity(false)])}
          >
            Add entity
          </button>
        </div>
        <p className="mt-2 text-sm text-muted">
          List every related entity. Formation state and entity address are both
          reviewed.
        </p>
        <div className="mt-4 space-y-6">
          {entities.map((entity, index) => (
            <div key={index} className="rounded-md bg-cream p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-medium text-navy">Entity {index + 1}</p>
                {entities.length > 1 ? (
                  <button
                    type="button"
                    className="text-sm text-danger"
                    onClick={() =>
                      setEntities((current) => current.filter((_, i) => i !== index))
                    }
                  >
                    Remove
                  </button>
                ) : null}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Legal name">
                  <input
                    className={inputClass}
                    value={entity.legalName}
                    onChange={(e) =>
                      setEntities((current) =>
                        current.map((item, i) =>
                          i === index ? { ...item, legalName: e.target.value } : item,
                        ),
                      )
                    }
                    required
                  />
                </Field>
                <Field label="DBA">
                  <input
                    className={inputClass}
                    value={entity.dbaName}
                    onChange={(e) =>
                      setEntities((current) =>
                        current.map((item, i) =>
                          i === index ? { ...item, dbaName: e.target.value } : item,
                        ),
                      )
                    }
                  />
                </Field>
                <Field label="EIN">
                  <input
                    className={inputClass}
                    value={entity.ein}
                    onChange={(e) =>
                      setEntities((current) =>
                        current.map((item, i) =>
                          i === index ? { ...item, ein: e.target.value } : item,
                        ),
                      )
                    }
                  />
                </Field>
                <Field label="Entity type">
                  <input
                    className={inputClass}
                    value={entity.entityType}
                    onChange={(e) =>
                      setEntities((current) =>
                        current.map((item, i) =>
                          i === index ? { ...item, entityType: e.target.value } : item,
                        ),
                      )
                    }
                    required
                  />
                </Field>
                <Field label="State of formation">
                  <select
                    className={inputClass}
                    value={entity.stateOfFormation}
                    onChange={(e) =>
                      setEntities((current) =>
                        current.map((item, i) =>
                          i === index
                            ? { ...item, stateOfFormation: e.target.value }
                            : item,
                        ),
                      )
                    }
                  >
                    {US_STATES.map((state) => (
                      <option key={state.code} value={state.code}>
                        {state.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="mt-3">
                <AddressFields
                  value={entity.address}
                  onChange={(address) =>
                    setEntities((current) =>
                      current.map((item, i) =>
                        i === index ? { ...item, address } : item,
                      ),
                    )
                  }
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-md border border-line bg-card p-6">
        <h2 className="font-semibold text-2xl text-navy">Owner information</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="First name">
            <input className={inputClass} value={ownerFirstName} onChange={(e) => setOwnerFirstName(e.target.value)} required />
          </Field>
          <Field label="Last name">
            <input className={inputClass} value={ownerLastName} onChange={(e) => setOwnerLastName(e.target.value)} required />
          </Field>
          <Field label="Email">
            <input className={inputClass} type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} required />
          </Field>
          <Field label="Phone">
            <input className={inputClass} value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} required />
          </Field>
        </div>
        <div className="mt-4">
          <p className="mb-2 text-sm text-muted">Owner address</p>
          <AddressFields value={ownerAddress} onChange={setOwnerAddress} />
        </div>
      </section>

      <section className="rounded-md border border-line bg-card p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-semibold text-2xl text-navy">Bank statement addresses</h2>
          <button
            type="button"
            className="text-sm text-navy underline"
            onClick={() => setBanks((current) => [...current, emptyBank()])}
          >
            Add bank address
          </button>
        </div>
        <p className="mt-2 text-sm text-muted">
          Enter the address printed on every business bank statement.
        </p>
        <div className="mt-4 space-y-6">
          {banks.map((bank, index) => (
            <div key={index} className="rounded-md bg-cream p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-medium text-navy">Statement {index + 1}</p>
                {banks.length > 1 ? (
                  <button
                    type="button"
                    className="text-sm text-danger"
                    onClick={() =>
                      setBanks((current) => current.filter((_, i) => i !== index))
                    }
                  >
                    Remove
                  </button>
                ) : null}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Bank name">
                  <input
                    className={inputClass}
                    value={bank.bankName}
                    onChange={(e) =>
                      setBanks((current) =>
                        current.map((item, i) =>
                          i === index ? { ...item, bankName: e.target.value } : item,
                        ),
                      )
                    }
                    required
                  />
                </Field>
                <Field label="Account last 4">
                  <input
                    className={inputClass}
                    value={bank.accountLast4}
                    onChange={(e) =>
                      setBanks((current) =>
                        current.map((item, i) =>
                          i === index ? { ...item, accountLast4: e.target.value } : item,
                        ),
                      )
                    }
                  />
                </Field>
              </div>
              <div className="mt-3">
                <AddressFields
                  value={bank.address}
                  onChange={(address) =>
                    setBanks((current) =>
                      current.map((item, i) =>
                        i === index ? { ...item, address } : item,
                      ),
                    )
                  }
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-md border border-line bg-card p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-semibold text-2xl text-navy">Unsecured business debts</h2>
          <button
            type="button"
            className="text-sm text-navy underline"
            onClick={() => setDebts((current) => [...current, emptyDebt()])}
          >
            Add debt
          </button>
        </div>
        <p className="mt-2 text-sm text-muted">
          List each unsecured business debt: funder, current balance, and weekly payment.
          Secured, consumer, and personal debts are flagged and can keep the file from qualifying.
          Listed balances are summed. The file needs at least $50,000 in eligible debt.
        </p>
        <div className="mt-4 space-y-4">
          {debts.map((debt, index) => (
            <div key={index} className="grid gap-3 rounded-md bg-cream p-4 md:grid-cols-2">
              <Field label="Type">
                <select
                  className={inputClass}
                  value={debt.debtType}
                  onChange={(e) =>
                    setDebts((current) =>
                      current.map((item, i) =>
                        i === index
                          ? { ...item, debtType: e.target.value as Debt["debtType"] }
                          : item,
                      ),
                    )
                  }
                >
                  <option value="working_capital">Short-term working capital</option>
                  <option value="loan">Business loan</option>
                  <option value="secured">Secured debt</option>
                  <option value="consumer">Consumer or personal debt</option>
                  <option value="other">Other unsecured</option>
                </select>
              </Field>
              <Field label="Funder">
                <input
                  className={inputClass}
                  value={debt.funderName}
                  onChange={(e) =>
                    setDebts((current) =>
                      current.map((item, i) =>
                        i === index ? { ...item, funderName: e.target.value } : item,
                      ),
                    )
                  }
                  required
                />
              </Field>
              <Field label="Current balance">
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  step="0.01"
                  value={debt.currentBalance}
                  onChange={(e) =>
                    setDebts((current) =>
                      current.map((item, i) =>
                        i === index ? { ...item, currentBalance: e.target.value } : item,
                      ),
                    )
                  }
                  required
                />
              </Field>
              <Field label="Weekly payment">
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  step="0.01"
                  value={debt.weeklyPayment}
                  onChange={(e) =>
                    setDebts((current) =>
                      current.map((item, i) =>
                        i === index ? { ...item, weeklyPayment: e.target.value } : item,
                      ),
                    )
                  }
                  required
                />
              </Field>
              <Field label="Related entity (optional)">
                <input
                  className={inputClass}
                  value={debt.relatedEntityName}
                  onChange={(e) =>
                    setDebts((current) =>
                      current.map((item, i) =>
                        i === index
                          ? { ...item, relatedEntityName: e.target.value }
                          : item,
                      ),
                    )
                  }
                />
              </Field>
              {debts.length > 1 ? (
                <div className="flex items-end">
                  <button
                    type="button"
                    className="text-sm text-danger"
                    onClick={() =>
                      setDebts((current) => current.filter((_, i) => i !== index))
                    }
                  >
                    Remove debt
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-md border border-line bg-card p-6">
        <h2 className="font-semibold text-2xl text-navy">Lawsuits, other programs, and affordability</h2>
        <label className="mt-4 flex items-start gap-2 text-sm">
          <input type="checkbox" checked={pendingLawsuit} onChange={(e) => setPendingLawsuit(e.target.checked)} />
          <span>A lawsuit, judgment, or court deadline is pending.</span>
        </label>
        <label className="mt-3 flex items-start gap-2 text-sm">
          <input type="checkbox" checked={otherProgramEnrolled} onChange={(e) => setOtherProgramEnrolled(e.target.checked)} />
          <span>The business is already in another debt program.</span>
        </label>
        <div className="mt-4">
          <Field label="Affordable weekly program payment">
            <input
              className={inputClass}
              value={affordableWeeklyPayment}
              onChange={(e) => setAffordableWeeklyPayment(e.target.value)}
            />
          </Field>
        </div>
        <div className="mt-4">
          <Field label="Affordability notes">
            <textarea
              className={inputClass}
              value={affordabilityNotes}
              onChange={(e) => setAffordabilityNotes(e.target.value)}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-md border border-line bg-card p-6">
        <h2 className="font-semibold text-2xl text-navy">Call and text consent</h2>
        <p className="mt-2 text-sm text-muted">
          Both boxes start unchecked. Consent is optional and is stored with the time, IP address, and consent version.
        </p>
        <label className="mt-4 flex items-start gap-2 text-sm">
          <input type="checkbox" checked={callConsent} onChange={(e) => setCallConsent(e.target.checked)} />
          <span>I agree to receive calls about this review.</span>
        </label>
        <label className="mt-3 flex items-start gap-2 text-sm">
          <input type="checkbox" checked={textConsent} onChange={(e) => setTextConsent(e.target.checked)} />
          <span>I agree to receive text messages about this review.</span>
        </label>
      </section>

      <input
        className="hidden"
        name="company_website"
        tabIndex={-1}
        autoComplete="off"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
      />

      {existingFile ? (
        <p className="rounded-md border border-danger/30 bg-card px-4 py-3 text-sm text-danger">
          A file already exists for this business. Sign in to continue that enrollment.
        </p>
      ) : null}
      <ActionMessage state={submitAction.state} message={submitAction.message} />

      <div className="flex flex-wrap items-center gap-3">
        <ActionButton
          type="submit"
          state={submitAction.state}
          pendingLabel="Submitting"
          doneLabel="Submitted"
          disabled={draftAction.pending}
          className="px-6 py-3"
        >
          Submit qualification
        </ActionButton>
        <ActionButton
          type="button"
          variant="secondary"
          state={draftAction.state}
          pendingLabel="Saving"
          doneLabel="Saved"
          disabled={submitAction.pending}
          onClick={() => void saveForLater()}
          className="px-6 py-3"
        >
          Save and finish later
        </ActionButton>
      </div>
      {draftAction.state === "error" ? (
        <ActionMessage state={draftAction.state} message={draftAction.message} />
      ) : null}
      {resumeUrl ? <ResumeLinkBox url={resumeUrl} /> : null}
    </form>
  );
}
