"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { US_STATES } from "@/config/us-states";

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

type Debt = {
  debtType: "mca" | "working_capital" | "loan" | "other" | "secured" | "consumer";
  funderName: string;
  currentBalance: string;
  weeklyPayment: string;
  relatedEntityName: string;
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

export function QualificationForm({
  referralCode,
  referralActive,
}: {
  referralCode: string | null;
  referralActive: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const [legalBusinessName, setLegalBusinessName] = useState("");
  const [dbaName, setDbaName] = useState("");
  const [ein, setEin] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [industry, setIndustry] = useState("");
  const [yearsInBusiness, setYearsInBusiness] = useState("1");
  const [monthlyRevenue, setMonthlyRevenue] = useState("");
  const [businessAddress, setBusinessAddress] = useState<Address>(emptyAddress());
  const [entities, setEntities] = useState<Entity[]>([emptyEntity(true)]);
  const [ownerFirstName, setOwnerFirstName] = useState("");
  const [ownerLastName, setOwnerLastName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerAddress, setOwnerAddress] = useState<Address>(emptyAddress());
  const [banks, setBanks] = useState<BankAddress[]>([
    { bankName: "", accountLast4: "", address: emptyAddress() },
  ]);
  const [pendingLawsuit, setPendingLawsuit] = useState(false);
  const [otherProgramEnrolled, setOtherProgramEnrolled] = useState(false);
  const [affordableWeeklyPayment, setAffordableWeeklyPayment] = useState("");
  const [affordabilityNotes, setAffordabilityNotes] = useState("");
  const [callConsent, setCallConsent] = useState(false);
  const [textConsent, setTextConsent] = useState(false);
  const [debts, setDebts] = useState<Debt[]>([
    {
      debtType: "working_capital",
      funderName: "",
      currentBalance: "",
      weeklyPayment: "",
      relatedEntityName: "",
    },
  ]);

  const referralNote = useMemo(() => {
    if (!referralCode) return null;
    if (!referralActive) {
      return "This referral link is not active yet. You may still submit directly; the file will not be tagged to an ISO until the partner link is active.";
    }
    return `Referral code ${referralCode} will be attached to this file.`;
  }, [referralActive, referralCode]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const payload = {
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
      debts: debts.map((debt) => ({
        ...debt,
        currentBalance: Number(debt.currentBalance),
        weeklyPayment: Number(debt.weeklyPayment),
      })),
      referralCode: referralActive ? referralCode : "",
      pendingLawsuit,
      otherProgramEnrolled,
      affordableWeeklyPayment: affordableWeeklyPayment
        ? Number(affordableWeeklyPayment)
        : undefined,
      affordabilityNotes,
      callConsent,
      textConsent,
    };

    try {
      const response = await fetch("/api/qualify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        ok: boolean;
        qualified?: boolean;
        existingFile?: boolean;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setError(data.error || "Please review the form and try again.");
        setPending(false);
        return;
      }
      if (data.existingFile) {
        setError("A file already exists for this business. Sign in to continue that enrollment.");
        setPending(false);
        return;
      }
      router.push(data.qualified ? "/qualify/plan" : "/qualify/declined");
    } catch {
      setError("The form could not be submitted. Please try again.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      {referralNote ? (
        <p className="rounded-2xl border border-line bg-card px-4 py-3 text-sm text-navy">
          {referralNote}
        </p>
      ) : null}

      <section className="rounded-2xl border border-line bg-card p-6">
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

      <section className="rounded-2xl border border-line bg-card p-6">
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
            <div key={index} className="rounded-2xl bg-cream p-4">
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

      <section className="rounded-2xl border border-line bg-card p-6">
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

      <section className="rounded-2xl border border-line bg-card p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-semibold text-2xl text-navy">Bank statement addresses</h2>
          <button
            type="button"
            className="text-sm text-navy underline"
            onClick={() =>
              setBanks((current) => [
                ...current,
                { bankName: "", accountLast4: "", address: emptyAddress() },
              ])
            }
          >
            Add bank address
          </button>
        </div>
        <p className="mt-2 text-sm text-muted">
          Enter the address printed on every business bank statement.
        </p>
        <div className="mt-4 space-y-6">
          {banks.map((bank, index) => (
            <div key={index} className="rounded-2xl bg-cream p-4">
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

      <section className="rounded-2xl border border-line bg-card p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-semibold text-2xl text-navy">Unsecured business debts</h2>
          <button
            type="button"
            className="text-sm text-navy underline"
            onClick={() =>
              setDebts((current) => [
                ...current,
                {
                  debtType: "working_capital",
                  funderName: "",
                  currentBalance: "",
                  weeklyPayment: "",
                  relatedEntityName: "",
                },
              ])
            }
          >
            Add debt
          </button>
        </div>
        <p className="mt-2 text-sm text-muted">
          List each unsecured business debt: funder, current balance, and weekly payment.
          Secured, consumer, and personal debts are flagged. The owner has not decided
          whether mixed ineligible debt fails the file or is stripped out.
          The listed balances are summed. Qualification uses the configured
          minimum enrolled-debt threshold as a hard gate.
        </p>
        <div className="mt-4 space-y-4">
          {debts.map((debt, index) => (
            <div key={index} className="grid gap-3 rounded-2xl bg-cream p-4 md:grid-cols-2">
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

      <section className="rounded-2xl border border-line bg-card p-6">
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

      <section className="rounded-2xl border border-line bg-card p-6">
        <h2 className="font-semibold text-2xl text-navy">Call and text consent</h2>
        <p className="mt-2 text-sm text-muted">
          Both boxes start unchecked. Consent is optional and is stored with the time, IP address, and consent version.
        </p>
        <label className="mt-4 flex items-start gap-2 text-sm">
          <input type="checkbox" checked={callConsent} onChange={(e) => setCallConsent(e.target.checked)} />
          <span>I agree to receive calls about this review. DRAFT pending attorney review.</span>
        </label>
        <label className="mt-3 flex items-start gap-2 text-sm">
          <input type="checkbox" checked={textConsent} onChange={(e) => setTextConsent(e.target.checked)} />
          <span>I agree to receive text messages about this review. DRAFT pending attorney review.</span>
        </label>
      </section>

      {error ? (
        <p className="rounded-2xl border border-danger/30 bg-card px-4 py-3 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-emerald px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-bright disabled:opacity-60"
      >
        {pending ? "Submitting…" : "Submit qualification"}
      </button>
    </form>
  );
}
