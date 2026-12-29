import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";
import { homeForRole } from "@/lib/auth/roles";

export default async function PortalPage() {
  const session = await getPortalSession();
  if (!session) {
    redirect("/login");
  }
  redirect(homeForRole(session.role));
}
