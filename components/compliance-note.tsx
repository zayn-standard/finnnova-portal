export function ComplianceNote({ className = "" }: { className?: string }) {
  return (
    <p className={`text-sm leading-6 text-muted ${className}`.trim()}>
      Results vary. FinNova Relief is not a loan, not a law firm, and not a government program.
      Settlement outcomes depend on funder agreement and are not guaranteed. Not available
      in WA, NJ, or PA. Washington, New Jersey, and Pennsylvania are blocked. FinNova Relief does
      not promise savings or a specific outcome.
    </p>
  );
}
