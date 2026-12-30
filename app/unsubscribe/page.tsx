import { unsubscribeTokenMatches } from "@/lib/email/unsubscribe";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = { title: "Unsubscribe" };

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; token?: string }>;
}) {
  const params = await searchParams;
  const email = params.email?.trim().toLowerCase() ?? "";
  const token = params.token ?? "";
  let message = "This unsubscribe link is incomplete.";
  if (email && token && unsubscribeTokenMatches(email, token)) {
    if (!isDemoMode()) {
      try {
        const supabase = createAdminClient();
        await supabase.from("email_unsubscribes").upsert({ email });
        message = "You are unsubscribed from non-transactional FinNova email.";
      } catch {
        message = "The unsubscribe request could not be saved. Email zayn@finnnovarelief.com.";
      }
    } else {
      message = "Unsubscribe is recorded when the email tables are available.";
    }
  } else if (email || token) {
    message = "This unsubscribe link is invalid.";
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-16 md:px-6">
      <h1 className="text-3xl font-semibold">Unsubscribe</h1>
      <p className="mt-4 text-muted">{message}</p>
    </main>
  );
}
