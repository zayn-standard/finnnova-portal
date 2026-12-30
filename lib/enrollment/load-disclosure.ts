import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/env";
import {
  ACTIVE_DISCLOSURE_BODY,
  ACTIVE_DISCLOSURE_VERSION,
  renderDisclosureBody,
} from "@/lib/enrollment/disclosures";

export async function loadRenderedDisclosure(): Promise<string | null> {
  let body = ACTIVE_DISCLOSURE_BODY;
  if (!isDemoMode()) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("disclosure_versions")
      .select("body")
      .eq("disclosure_key", "enrollment")
      .eq("version", ACTIVE_DISCLOSURE_VERSION)
      .is("retired_at", null)
      .maybeSingle();
    if (data?.body) {
      body = data.body;
    }
  }
  return renderDisclosureBody(body);
}
