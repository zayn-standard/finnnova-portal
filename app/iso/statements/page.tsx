import { redirect } from "next/navigation";

/** Statements now live under Payouts. */
export default function IsoStatementPage() {
  redirect("/iso/commissions");
}
