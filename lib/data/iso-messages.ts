import { getPhase2Store } from "@/lib/data/phase2-store";
import { createAdminClient } from "@/lib/supabase/admin";
import { addTeamAlert } from "@/lib/data/team-alerts";
import { isDemoMode } from "@/lib/supabase/env";
import { logError } from "@/lib/logging";

/**
 * Messages between a partner and the FinNova team.
 *
 * Hosted mode reads and writes with the admin client, so every caller must
 * check ownership first (a partner may only touch threads on their own
 * iso_id and their own merchants). Demo mode keeps a small in-memory list
 * that resets when the server restarts.
 */

export type IsoMessageSender = "iso" | "staff";

export type IsoMessage = {
  id: string;
  isoId: string;
  merchantId: string | null;
  senderRole: IsoMessageSender;
  senderProfileId: string | null;
  body: string;
  createdAt: string;
  readByIsoAt: string | null;
  readByStaffAt: string | null;
};

/** One conversation as the partner sees it: the general thread or one deal. */
export type IsoThread = {
  /** "general" or the merchant id. */
  key: string;
  merchantId: string | null;
  label: string;
  lastMessageAt: string | null;
  lastBody: string | null;
  /** Staff messages the partner has not opened yet. */
  unread: number;
};

/** One partner as staff sees it in the inbox. */
export type StaffPartnerThread = {
  isoId: string;
  legalName: string;
  lastMessageAt: string | null;
  lastBody: string | null;
  /** Partner messages staff has not opened yet. */
  unread: number;
};

export type PartnerConversation = {
  messages: IsoMessage[];
  /** Merchant id to business name, for per-deal labels. */
  merchantNames: Record<string, string>;
};

export const GENERAL_THREAD_KEY = "general";
export const MESSAGE_BODY_MAX = 4000;

const MESSAGE_SELECT =
  "id, iso_id, merchant_id, sender_role, sender_profile_id, body, created_at, read_by_iso_at, read_by_staff_at";

function mapMessage(row: Record<string, unknown>): IsoMessage {
  return {
    id: String(row.id),
    isoId: String(row.iso_id),
    merchantId: row.merchant_id ? String(row.merchant_id) : null,
    senderRole: row.sender_role === "staff" ? "staff" : "iso",
    senderProfileId: row.sender_profile_id ? String(row.sender_profile_id) : null,
    body: String(row.body ?? ""),
    createdAt: String(row.created_at ?? ""),
    readByIsoAt: row.read_by_iso_at ? String(row.read_by_iso_at) : null,
    readByStaffAt: row.read_by_staff_at ? String(row.read_by_staff_at) : null,
  };
}

function byNewest(a: { createdAt: string }, b: { createdAt: string }) {
  return b.createdAt.localeCompare(a.createdAt);
}

function byOldest(a: { createdAt: string }, b: { createdAt: string }) {
  return a.createdAt.localeCompare(b.createdAt);
}

function unreadForIso(message: IsoMessage) {
  return message.senderRole === "staff" && !message.readByIsoAt;
}

function unreadForStaff(message: IsoMessage) {
  return message.senderRole === "iso" && !message.readByStaffAt;
}

// ---------------------------------------------------------------------------
// Demo data: a couple of fixed exchanges, kept in memory for the session.
// ---------------------------------------------------------------------------

const DEMO_ISO_ID = "11111111-1111-4111-8111-111111111111";
const DEMO_ISO_USER = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const DEMO_STAFF_USER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const DEMO_ENROLLING_MERCHANT = "33333333-3333-4333-8333-333333333333";

const demoMessages: IsoMessage[] = [
  {
    id: "msg-demo-1",
    isoId: DEMO_ISO_ID,
    merchantId: null,
    senderRole: "iso",
    senderProfileId: DEMO_ISO_USER,
    body: "Quick question: does the client need to bring bank statements to the enrollment call, or do you collect those?",
    createdAt: "2026-12-28T15:10:00.000Z",
    readByIsoAt: "2026-12-28T15:10:00.000Z",
    readByStaffAt: "2026-12-28T16:02:00.000Z",
  },
  {
    id: "msg-demo-2",
    isoId: DEMO_ISO_ID,
    merchantId: null,
    senderRole: "staff",
    senderProfileId: DEMO_STAFF_USER,
    body: "We collect them. If you already have the last three months you can upload them on the deal page and we will use those.",
    createdAt: "2026-12-28T16:05:00.000Z",
    readByIsoAt: null,
    readByStaffAt: "2026-12-28T16:05:00.000Z",
  },
  {
    id: "msg-demo-3",
    isoId: DEMO_ISO_ID,
    merchantId: DEMO_ENROLLING_MERCHANT,
    senderRole: "iso",
    senderProfileId: DEMO_ISO_USER,
    body: "The owner asked when the enrollment call is. Anything I should tell them?",
    createdAt: "2026-12-30T13:40:00.000Z",
    readByIsoAt: "2026-12-30T13:40:00.000Z",
    readByStaffAt: null,
  },
];

function demoMerchantNames(store: Awaited<ReturnType<typeof getPhase2Store>>, isoId: string) {
  const names: Record<string, string> = {};
  for (const merchant of store.merchants) {
    if (merchant.isoId === isoId) names[merchant.id] = merchant.legalName;
  }
  return names;
}

// ---------------------------------------------------------------------------
// Shared shaping
// ---------------------------------------------------------------------------

function buildThreads(messages: IsoMessage[], merchantNames: Record<string, string>): IsoThread[] {
  const general: IsoThread = {
    key: GENERAL_THREAD_KEY,
    merchantId: null,
    label: "General",
    lastMessageAt: null,
    lastBody: null,
    unread: 0,
  };
  const perMerchant = new Map<string, IsoThread>();
  for (const message of [...messages].sort(byNewest)) {
    let thread: IsoThread;
    if (!message.merchantId) {
      thread = general;
    } else {
      const existing = perMerchant.get(message.merchantId);
      if (existing) {
        thread = existing;
      } else {
        thread = {
          key: message.merchantId,
          merchantId: message.merchantId,
          label: merchantNames[message.merchantId] ?? "A deal",
          lastMessageAt: null,
          lastBody: null,
          unread: 0,
        };
        perMerchant.set(message.merchantId, thread);
      }
    }
    if (!thread.lastMessageAt) {
      thread.lastMessageAt = message.createdAt;
      thread.lastBody = message.body;
    }
    if (unreadForIso(message)) thread.unread += 1;
  }
  const deals = [...perMerchant.values()].sort((a, b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? ""));
  return [general, ...deals];
}

async function loadMerchantNames(isoId: string): Promise<Record<string, string>> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.from("merchants").select("id, legal_business_name").eq("iso_id", isoId);
    if (error) {
      logError("iso_message_merchants_load_failed");
      return {};
    }
    const names: Record<string, string> = {};
    for (const row of data ?? []) names[String(row.id)] = String(row.legal_business_name ?? "A deal");
    return names;
  } catch {
    logError("iso_message_merchants_load_failed");
    return {};
  }
}

async function loadAllForIso(isoId: string): Promise<IsoMessage[]> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("iso_messages")
      .select(MESSAGE_SELECT)
      .eq("iso_id", isoId)
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) {
      logError("iso_messages_load_failed");
      return [];
    }
    return (data ?? []).map((row) => mapMessage(row as Record<string, unknown>));
  } catch {
    logError("iso_messages_load_failed");
    return [];
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** The partner's threads: General first, then each deal with messages, newest first. */
export async function loadIsoThreads(isoId: string): Promise<IsoThread[]> {
  if (isDemoMode()) {
    const store = await getPhase2Store();
    return buildThreads(
      demoMessages.filter((message) => message.isoId === isoId),
      demoMerchantNames(store, isoId),
    );
  }
  const [messages, merchantNames] = await Promise.all([loadAllForIso(isoId), loadMerchantNames(isoId)]);
  return buildThreads(messages, merchantNames);
}

/** Messages in one thread, oldest first. `merchantId` null is the general thread. */
export async function loadIsoMessages(isoId: string, merchantId: string | null): Promise<IsoMessage[]> {
  if (isDemoMode()) {
    return demoMessages
      .filter((message) => message.isoId === isoId && message.merchantId === merchantId)
      .sort(byOldest);
  }
  try {
    const admin = createAdminClient();
    let query = admin.from("iso_messages").select(MESSAGE_SELECT).eq("iso_id", isoId);
    query = merchantId ? query.eq("merchant_id", merchantId) : query.is("merchant_id", null);
    const { data, error } = await query.order("created_at", { ascending: true }).limit(500);
    if (error) {
      logError("iso_messages_load_failed");
      return [];
    }
    return (data ?? []).map((row) => mapMessage(row as Record<string, unknown>));
  } catch {
    logError("iso_messages_load_failed");
    return [];
  }
}

/** Every message with one partner, across the general thread and all deals, oldest first. */
export async function loadPartnerConversation(isoId: string): Promise<PartnerConversation> {
  if (isDemoMode()) {
    const store = await getPhase2Store();
    return {
      messages: demoMessages.filter((message) => message.isoId === isoId).sort(byOldest),
      merchantNames: demoMerchantNames(store, isoId),
    };
  }
  const [messages, merchantNames] = await Promise.all([loadAllForIso(isoId), loadMerchantNames(isoId)]);
  return { messages: messages.sort(byOldest), merchantNames };
}

/** Every partner for the staff inbox, with their latest message and unread count. */
export async function loadStaffPartnerThreads(): Promise<StaffPartnerThread[]> {
  if (isDemoMode()) {
    const store = await getPhase2Store();
    const partners = store.isoProfiles.length
      ? store.isoProfiles.map((iso) => ({ id: iso.id, legalName: iso.legalName }))
      : [{ id: DEMO_ISO_ID, legalName: "Founding ISO" }];
    return partners
      .map((partner) => summarizePartner(partner.id, partner.legalName, demoMessages))
      .sort(sortPartners);
  }
  try {
    const admin = createAdminClient();
    const [isosResult, messagesResult] = await Promise.all([
      admin.from("isos").select("id, legal_name").order("legal_name", { ascending: true }),
      admin.from("iso_messages").select(MESSAGE_SELECT).order("created_at", { ascending: false }).limit(2000),
    ]);
    if (isosResult.error || messagesResult.error) {
      logError("staff_partner_threads_load_failed");
      return [];
    }
    const messages = (messagesResult.data ?? []).map((row) => mapMessage(row as Record<string, unknown>));
    return (isosResult.data ?? [])
      .map((iso) => summarizePartner(String(iso.id), String(iso.legal_name ?? "Partner"), messages))
      .sort(sortPartners);
  } catch {
    logError("staff_partner_threads_load_failed");
    return [];
  }
}

function summarizePartner(isoId: string, legalName: string, messages: IsoMessage[]): StaffPartnerThread {
  const mine = messages.filter((message) => message.isoId === isoId).sort(byNewest);
  return {
    isoId,
    legalName,
    lastMessageAt: mine[0]?.createdAt ?? null,
    lastBody: mine[0]?.body ?? null,
    unread: mine.filter(unreadForStaff).length,
  };
}

function sortPartners(a: StaffPartnerThread, b: StaffPartnerThread) {
  if (a.unread !== b.unread) return b.unread - a.unread;
  return (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? "") || a.legalName.localeCompare(b.legalName);
}

/** The team bell: a partner wrote in. The message body stays in the thread; the bell gets a preview. */
async function alertPartnerMessage(isoId: string, body: string): Promise<void> {
  let name = "a partner";
  if (!isDemoMode()) {
    try {
      const { data } = await createAdminClient().from("isos").select("legal_name").eq("id", isoId).maybeSingle();
      if (data?.legal_name) name = String(data.legal_name);
    } catch {
      // The alert still goes out with the generic name.
    }
  } else {
    name = "Founding ISO";
  }
  await addTeamAlert({
    kind: "partner_message",
    title: `Message from ${name}`,
    body: body.length > 140 ? `${body.slice(0, 140)}…` : body,
    href: `/staff/partner-messages?iso=${encodeURIComponent(isoId)}`,
    isoId,
  });
}

export async function sendIsoMessage(options: {
  isoId: string;
  merchantId: string | null;
  senderRole: IsoMessageSender;
  senderProfileId: string | null;
  body: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const body = options.body.trim();
  if (!body || body.length > MESSAGE_BODY_MAX) {
    return { ok: false, error: "Write a message of up to 4,000 characters." };
  }
  const now = new Date().toISOString();
  if (isDemoMode()) {
    const id = `msg-demo-${demoMessages.length + 1}-${Date.now()}`;
    demoMessages.push({
      id,
      isoId: options.isoId,
      merchantId: options.merchantId,
      senderRole: options.senderRole,
      senderProfileId: options.senderProfileId,
      body,
      createdAt: now,
      readByIsoAt: options.senderRole === "iso" ? now : null,
      readByStaffAt: options.senderRole === "staff" ? now : null,
    });
    if (options.senderRole === "iso") await alertPartnerMessage(options.isoId, body);
    return { ok: true, id };
  }
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("iso_messages")
      .insert({
        iso_id: options.isoId,
        merchant_id: options.merchantId,
        sender_role: options.senderRole,
        sender_profile_id: options.senderProfileId,
        body,
        read_by_iso_at: options.senderRole === "iso" ? now : null,
        read_by_staff_at: options.senderRole === "staff" ? now : null,
      })
      .select("id")
      .single();
    if (error || !data) {
      logError("iso_message_send_failed");
      return { ok: false, error: "The message could not be sent." };
    }
    if (options.senderRole === "iso") await alertPartnerMessage(options.isoId, body);
    return { ok: true, id: String(data.id) };
  } catch {
    logError("iso_message_send_failed");
    return { ok: false, error: "The message could not be sent." };
  }
}

/**
 * Mark the other side's messages as read.
 * `merchantId` null is the general thread; `undefined` means every thread
 * for this partner (the staff inbox shows them all at once).
 */
export async function markRead(isoId: string, merchantId: string | null | undefined, role: IsoMessageSender): Promise<void> {
  const now = new Date().toISOString();
  const otherSide: IsoMessageSender = role === "iso" ? "staff" : "iso";
  if (isDemoMode()) {
    for (const message of demoMessages) {
      if (message.isoId !== isoId || message.senderRole !== otherSide) continue;
      if (merchantId !== undefined && message.merchantId !== merchantId) continue;
      if (role === "iso" && !message.readByIsoAt) message.readByIsoAt = now;
      if (role === "staff" && !message.readByStaffAt) message.readByStaffAt = now;
    }
    return;
  }
  try {
    const admin = createAdminClient();
    const column = role === "iso" ? "read_by_iso_at" : "read_by_staff_at";
    let query = admin
      .from("iso_messages")
      .update({ [column]: now })
      .eq("iso_id", isoId)
      .eq("sender_role", otherSide)
      .is(column, null);
    if (merchantId === null) query = query.is("merchant_id", null);
    else if (merchantId) query = query.eq("merchant_id", merchantId);
    const { error } = await query;
    if (error) logError("iso_message_mark_read_failed");
  } catch {
    logError("iso_message_mark_read_failed");
  }
}
