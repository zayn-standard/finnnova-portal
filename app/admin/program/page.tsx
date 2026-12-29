import { redirect } from "next/navigation";
import { ProgramSettingsForm, StateRuleForm } from "@/components/admin-program-forms";
import { getPortalSession } from "@/lib/auth/session";
import { loadProgramSettings, loadStateProgramRules } from "@/lib/data/config";
import { PortalShell } from "@/components/portal-shell";
import { ADMIN_NAV } from "@/lib/portal-nav";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = { title: "Program settings" };

export default async function AdminProgramPage() {
  const session = await getPortalSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }
  const [rules, settings] = await Promise.all([loadStateProgramRules(), loadProgramSettings()]);
  let versions: Array<{ id: string; key: string; effective_date: string | null; changed_at: string; reason: string | null }> = [];
  if (!isDemoMode()) {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("program_setting_versions")
      .select("id, key, effective_date, changed_at, reason")
      .order("changed_at", { ascending: false })
      .limit(40);
    versions = data ?? [];
  }
  return (
    <PortalShell
      eyebrow="Admin"
      title="Program settings"
      description="Rates, fees, tiers, deadlines, and state rules are stored with an effective date and a change log. WA, NJ, and PA stay blocked."
      nav={ADMIN_NAV}
      idleMinutes={settings.staffIdleMinutes ?? 30}
    >
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Rates, fees, tiers, and deadlines</h2>
        <ProgramSettingsForm
          programFeeRate={settings.programFeeRate}
          weeklyFeeCollectionRate={settings.weeklyFeeCollectionRate}
          minimumEnrolledDebt={settings.minimumEnrolledDebt}
          cancellationWindowBusinessDays={settings.cancellationWindowBusinessDays ?? 5}
          feeCollectionMethod={settings.feeCollectionMethod ?? "weekly_share"}
          staffIdleMinutes={settings.staffIdleMinutes ?? 30}
        />
      </section>
      <section className="space-y-4">
        <h2 className="font-semibold text-2xl text-navy">State program rules</h2>
        {rules.map((rule) => (
          <article key={rule.stateCode} className="rounded-2xl border border-line bg-card p-5">
            <p className="font-medium text-navy">
              {rule.stateCode} · {rule.status} · fee collection {rule.feeCollectionEnabled ? "on" : "off"}
            </p>
            <p className="text-sm text-muted">{rule.licenseNotes ?? rule.notes}</p>
            <StateRuleForm
              stateCode={rule.stateCode}
              status={rule.status}
              allowedFeeMethod={rule.allowedFeeMethod}
              feeCollectionEnabled={rule.feeCollectionEnabled}
              licenseNotes={rule.licenseNotes}
              effectiveDate={rule.effectiveDate}
              locked={["WA", "NJ", "PA"].includes(rule.stateCode)}
            />
          </article>
        ))}
      </section>
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-2xl text-navy">Change log</h2>
        {versions.length === 0 ? <p className="mt-2 text-sm text-muted">No setting versions recorded yet.</p> : null}
        <ul className="mt-3 space-y-2 text-sm">
          {versions.map((version) => (
            <li key={version.id}>
              {version.changed_at.slice(0, 10)} · {version.key} · effective {version.effective_date ?? "unset"} · {version.reason ?? "no reason"}
            </li>
          ))}
        </ul>
      </section>
    </PortalShell>
  );
}
