import { redirect } from "next/navigation";

/** The lead list moved to the staff desk; old links still land in the right place. */
export default function AdminLeadsRedirect() {
  redirect("/staff/leads");
}
