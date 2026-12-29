import { redirect } from "next/navigation";
import { ProgramSettingsForm, StateRuleForm } from "@/components/admin-program-forms";
import { getPortalSession } from "@/lib/auth/session";
import { loadStateProgramRules, loadWireStepPosition } from "@/lib/data/config";

export const metadata = { title: "Program settings" };

export default async function AdminProgramPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }
  const [rules, wirePosition] = await Promise.all([
    loadStateProgramRules(),
    loadWireStepPosition(),
  ]);
  return (
    <main className="mx-auto max-w-4xl space-y-8 px-6 py-12">
      <div>
        <h1 className="font-serif text-4xl text-navy">Program settings</h1>
        <p className="mt-3 text-muted">
          ISO level-up thresholds, training gate, grace hold, wire position, and
          per-state program rules live in the database. WA, NJ, and PA stay
          hard-blocked until compliance confirms state rules.
        </p>
        <p className="mt-2 text-sm text-muted">Current wire position: {wirePosition}</p>
      </div>
      <section className="rounded-sm border border-line bg-card p-5">
        <h2 className="font-serif text-2xl text-navy">Tiers and enrollment sequence</h2>
        <p className="mt-2 text-sm text-danger">
          Collecting a wire before signed agreements needs compliance and attorney
          review under advance-fee rules. The default keeps the wire after e-sign.
        </p>
        <ProgramSettingsForm />
      </section>
      <section className="space-y-4">
        <h2 className="font-serif text-2xl text-navy">State program rules</h2>
        {rules.map((rule) => (
          <article key={rule.stateCode} className="rounded-sm border border-line bg-card p-5">
            <p className="font-medium text-navy">
              {rule.stateCode} · {rule.allowed ? "allowed" : "blocked"}
            </p>
            <p className="text-sm text-muted">{rule.notes}</p>
            <StateRuleForm stateCode={rule.stateCode} allowed={rule.allowed} />
          </article>
        ))}
      </section>
    </main>
  );
}
