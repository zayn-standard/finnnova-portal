import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/auth/session";

export const metadata = { title: "Admin" };

export default async function AdminHomePage() {
  const session = await getPortalSession();
  if (!session) {
    redirect("/login?next=/admin");
  }
  if (session.role !== "admin") {
    redirect("/login");
  }
  redirect("/admin/program");
}
