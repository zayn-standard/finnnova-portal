import { redirect } from "next/navigation";
import { EnrollmentTracker } from "@/components/enrollment-tracker";
import { CostSheetDisplay } from "@/components/cost-sheet-display";
import { MerchantUpkeepForms } from "@/components/merchant-upkeep-forms";
import { PaymentActions } from "@/components/payment-actions";
import {
  CancellationForm,
  ComplaintForm,
  DocumentUploadForm,
  LegalEventForm,
  ProgramPaymentForm,
} from "@/components/phase3-forms";
import { evaluateProgramPayment } from "@/lib/cost-sheet/program-payment";
import { getPortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { loadWireStepPosition } from "@/lib/data/config";
import { loadRenderedDisclosure } from "@/lib/enrollment/load-disclosure";
import { outreachUnlockedAfterEnrollment } from "@/lib/enrollment/steps";
import { buildCostSheet } from "@/lib/cost-sheet/calculate";
import { DealCalculator } from "@/components/deal-calculator";
import { loadDealCalculatorContext } from "@/lib/deal-calculator/load";
import { formatUsd } from "@/lib/format";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV, STAFF_NAV } from "@/lib/portal-nav";
import { StaffFileActions } from "@/components/staff-file-actions";
import { StaffPartnerDebts } from "@/components/staff-partner-debts";
import { loadPartnerDebts } from "@/lib/data/partner-debts";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";

export default async function StaffMerchantPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getPortalSession();
  if (!session || !["admin", "staff", "team_lead"].includes(session.role)) {
    redirect("/login");
  }
  const { id } = await params;
  const store = await getPhase2Store();
  const merchant = store.merchants.find((item) => item.id === id);
  if (!merchant) {
    redirect("/staff");
  }
  const payments = store.payments.filter((item) => item.merchantId === merchant.id);
  const sheet = buildCostSheet(
    [{ currentBalance: merchant.enrolledDebt, weeklyPayment: merchant.programWeeklyPayment ?? merchant.weeklyPayment }],
    { selected: merchant.citadelSelected },
  );
  const paymentCheck = evaluateProgramPayment({
    enrolledDebt: merchant.enrolledDebt,
    programWeeklyPayment: merchant.programWeeklyPayment ?? merchant.weeklyPayment,
    exceptionReason: merchant.weeklyMinimumExceptionReason,
  });
  const wirePosition = await loadWireStepPosition();
  const partnerDebts = merchant.isoId ? await loadPartnerDebts(merchant.id) : [];
  const disclosureBody = await loadRenderedDisclosure();
  const calculator = await loadDealCalculatorContext();

  return (
    <PortalShell
      eyebrow="Enrollment tracker"
      title={merchant.legalName}
      description={`Status: ${merchant.enrollmentStatus.charAt(0).toUpperCase()}${merchant.enrollmentStatus.slice(1)}`}
      nav={session.role === "admin" ? ADMIN_NAV : STAFF_NAV}
    >
      <div>
        {merchant.holdReason ? <p className="text-sm">Hold: {merchant.holdReason}</p> : null}
        {merchant.cancellationReason ? (
          <p className="text-sm">Cancelled: {merchant.cancellationReason}</p>
        ) : null}
      </div>
      <CostSheetDisplay sheet={sheet} />
      <DealCalculator
        audience="staff"
        settings={calculator.settings}
        stateRules={calculator.stateRules}
        addOnTiers={calculator.addOnTiers}
        merchants={[{ id: merchant.id, legalName: merchant.legalName }]}
        merchantId={merchant.id}
        initialDebts={merchant.debts.map((debt) => ({
          funder: debt.funder,
          balance: debt.originalBalance,
        }))}
        initialWeeklyPayment={merchant.programWeeklyPayment ?? merchant.weeklyPayment}
      />
      <p className="text-sm text-muted">
        Program payment {formatUsd(merchant.programWeeklyPayment ?? merchant.weeklyPayment)} · minimum{" "}
        {formatUsd(paymentCheck.minimumWeeklyPayment)} · weeks to collect fee{" "}
        {paymentCheck.weeksToCollect ?? "not available"}
        {paymentCheck.belowMinimum ? " · below minimum" : ""}
      </p>
      {merchant.otherProgramEnrolled ? (
        <p className="text-sm text-danger">
          Another program is flagged. This business cannot enroll in two programs. Written cancellation is required before signing.
        </p>
      ) : null}
      {merchant.pendingLawsuit ? (
        <p className="text-sm">Pending lawsuit flagged. Citadel tier choice is still an open decision.</p>
      ) : null}
      <section>
        <h2 className="mb-4 text-xl font-semibold text-ink">Enrollment steps</h2>
        <EnrollmentTracker
          merchantId={merchant.id}
          completed={merchant.completedSteps}
          canAct
          role={session.role}
          staffName={session.fullName}
          disclosureBody={disclosureBody}
          wirePosition={wirePosition}
        />
      </section>
      <section className="border border-line bg-card p-5">
        <h2 className="text-xl font-semibold text-ink">Weekly payment ledger</h2>
        <table className="mt-4 w-full text-left text-sm">
          <thead>
            <tr className="text-muted">
              <th className="py-2">Date</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Fee collected</th>
              <th>Settlement credit</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <tr className="border-t border-line">
                <td className="py-3 text-muted" colSpan={6}>No weekly payment scheduled yet. Use File actions below to schedule the first one.</td>
              </tr>
            ) : null}
            {payments.map((payment) => (
              <tr key={payment.id} className="border-t border-line">
                <td className="py-2">{payment.scheduledFor}</td>
                <td>{formatUsd(payment.amount)}</td>
                <td className="capitalize">{payment.status}</td>
                <td>{formatUsd(payment.feeCollected)}</td>
                <td>{formatUsd(payment.settlementCredit)}</td>
                <td>
                  <PaymentActions paymentId={payment.id} status={payment.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-sm">
          Remaining fee {formatUsd(merchant.programFee - merchant.feeCollected)} ·
          available for settlements {formatUsd(merchant.settlementAvailable)}
        </p>
      </section>
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Debts</h2>
        <ul className="mt-3 space-y-3 text-sm">
          {merchant.debts.map((debt) => (
            <li key={debt.id}>
              <p>
                {debt.funder} · {formatUsd(debt.originalBalance)} · {debt.status}
              </p>
              {debt.offers.map((offer) => (
                <p key={offer.id} className="text-muted">
                  Offer {formatUsd(offer.offeredAmount)} · {offer.status}
                  {offer.acceptedTerms ? ` · ${offer.acceptedTerms}` : ""}
                </p>
              ))}
            </li>
          ))}
        </ul>
      </section>
      {partnerDebts.length > 0 ? <StaffPartnerDebts entries={partnerDebts} /> : null}
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Tasks and notes</h2>
        {store.tasks.some((task) => task.merchantId === merchant.id) || store.notes.some((note) => note.merchantId === merchant.id) ? null : (
          <p className="mt-3 text-sm text-muted">Nothing logged on this file yet. Add a task or a note below.</p>
        )}
        <ul className="mt-3 space-y-2 text-sm">
          {store.tasks
            .filter((task) => task.merchantId === merchant.id)
            .map((task) => (
              <li key={task.id}>
                {task.title} · {task.owner} · due {task.dueAt}
              </li>
            ))}
          {store.notes
            .filter((note) => note.merchantId === merchant.id)
            .map((note) => (
              <li key={note.id}>{note.body}</li>
            ))}
        </ul>
      </section>
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Status history</h2>
        {store.statusHistory.some((item) => item.merchantId === merchant.id) ? null : (
          <p className="mt-3 text-sm text-muted">No status changes recorded yet.</p>
        )}
        <ul className="mt-3 space-y-2 text-sm">
          {store.statusHistory
            .filter((item) => item.merchantId === merchant.id)
            .map((item) => (
              <li key={item.id}>
                {item.fromStatus ?? "none"} → {item.toStatus}
                {item.reason ? ` · ${item.reason}` : ""}
              </li>
            ))}
        </ul>
      </section>
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Document center</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {store.documents
            .filter((doc) => doc.merchantId === merchant.id)
            .map((doc) => (
              <li key={doc.id}>
                {doc.documentType} · {doc.fileName} · uploaded by {doc.uploadedBy}{" "}
                <a className="text-navy underline" href={`/api/documents/${doc.id}/download`}>
                  Download
                </a>
              </li>
            ))}
        </ul>
        <p className="mt-3 text-sm text-muted">
          Files stay in private buckets. Downloads use signed URLs and are audit-logged.
        </p>
        <DocumentUploadForm documentType="client_document" merchantId={merchant.id} />
      </section>
      <StaffFileActions
        merchantId={merchant.id}
        negotiators={await loadNegotiators()}
        debts={merchant.debts.map((debt) => ({
          id: debt.id,
          funder: debt.funder,
          status: debt.status,
        }))}
      />
      <ProgramPaymentForm merchantId={merchant.id} />
      <ComplaintForm merchantId={merchant.id} />
      <CancellationForm merchantId={merchant.id} />
      <LegalEventForm merchantId={merchant.id} />
      <MerchantUpkeepForms
        merchantId={merchant.id}
        outreachUnlocked={outreachUnlockedAfterEnrollment(merchant.completedSteps)}
      />
    </PortalShell>
  );
}

async function loadNegotiators() {
  if (isDemoMode()) {
    return [{ id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", label: "Assigned negotiator" }];
  }
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("id, full_name, email")
    .eq("role", "negotiator");
  return (data ?? []).map((row) => ({
    id: row.id,
    label: row.full_name || row.email || "Negotiator",
  }));
}
