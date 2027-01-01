import { isDemoMode } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";

export const VIDEO_SLOTS = [
  "iso_welcome",
  "iso_how_paid",
  "iso_submit_deal",
  "merchant_welcome",
] as const;

export type VideoSlot = (typeof VIDEO_SLOTS)[number];

export const VIDEO_SLOT_TITLES: Record<VideoSlot, string> = {
  iso_welcome: "ISO welcome",
  iso_how_paid: "How you get paid",
  iso_submit_deal: "How to submit a deal",
  merchant_welcome: "Merchant welcome",
};

export async function loadSiteVideo(slot: VideoSlot): Promise<string | null> {
  if (isDemoMode()) return null;
  try {
    const supabase = createAdminClient();
    const { data } = await supabase.from("site_videos").select("url").eq("slot", slot).maybeSingle();
    const url = data?.url?.trim();
    return url || null;
  } catch {
    return null;
  }
}

export async function listSiteVideos() {
  if (isDemoMode()) {
    return VIDEO_SLOTS.map((slot) => ({ slot, title: VIDEO_SLOT_TITLES[slot], url: null as string | null }));
  }
  const supabase = createAdminClient();
  const { data } = await supabase.from("site_videos").select("slot, title, url").order("slot");
  return (data ?? []).map((row) => ({ ...row, title: row.title || VIDEO_SLOT_TITLES[row.slot as VideoSlot] || row.slot }));
}
