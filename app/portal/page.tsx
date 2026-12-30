import { redirect } from "next/navigation";
import { destinationAfterAuth } from "@/lib/auth/iso-destination";
import { getPortalSession } from "@/lib/auth/session";

export default async function PortalPage() {
  const session = await getPortalSession();
  if (!session) {
    redirect("/login");
  }
  redirect(await destinationAfterAuth({ role: session.role, userId: session.userId }));
}
