import type { PortalSession } from "@/lib/auth/session";
import { getPhase2Store } from "@/lib/data/phase2-store";
import { writeDemoDocument } from "@/lib/data/portal-writes";
import { loadIsoMessages, type IsoMessage } from "@/lib/data/iso-messages";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/env";
import { safeFileName } from "@/lib/documents/access";
import type { IsoDealDocumentType } from "@/lib/iso/deal-documents";
import { logError } from "@/lib/logging";

/**
 * One deal as the partner who sent it may see it.
 *
 * Nothing here carries the client's email, phone, bank details, ID
 * documents, or internal staff notes. Hosted mode reads with the admin
 * client, so ownership is checked here, explicitly, for role iso.
 */

export type IsoDealDocument = {
  id: string;
  fileName: string;
  documentType: string;
  uploadedAt: string | null;
};

export type IsoDeal = {
  id: string;
  isoId: string | null;
  businessName: string;
  /** The stage as the partner reads it: started, qualified, declined, enrolling, active, hold, cancelled. */
  stage: string;
  status: string;
  enrollmentStatus: string;
  createdAt: string | null;
  updatedAt: string | null;
  /** The debt total the partner entered when they sent the deal. */
  isoEstimatedDebt: number | null;
  duplicateFlaggedAt: string | null;
  /** First and last name only. */
  clientName: string | null;
  state: string | null;
  /** Decline reason code from the latest failed qualification, when declined. */
  declineReason: string | null;
  /** Only files this partner uploaded on this deal. */
  documents: IsoDealDocument[];
  messages: IsoMessage[];
};

/** The same case logic as the iso_merchant_summaries view. */
export function dealStageFromRow(status: string | null | undefined, enrollmentStatus: string | null | undefined): string {
  const current = status ?? "";
  const enrollment = enrollmentStatus ?? "";
  if (current === "declined") return "declined";
  if (current === "started") return "started";
  if (["qualified", "qualified_override", "needs_review"].includes(current) && enrollment === "qualified") return "qualified";
  return enrollment || "started";
}

/** Whether a merchant belongs to this partner. Demo and hosted. */
export async function isoOwnsMerchant(isoId: string | null, merchantId: string): Promise<boolean> {
  if (!isoId) return false;
  if (isDemoMode()) {
    const store = await getPhase2Store();
    return store.merchants.some((merchant) => merchant.id === merchantId && merchant.isoId === isoId);
  }
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.from("merchants").select("id, iso_id").eq("id", merchantId).maybeSingle();
    if (error || !data) return false;
    return data.iso_id === isoId;
  } catch {
    logError("iso_merchant_ownership_check_failed");
    return false;
  }
}

function canViewDeal(session: PortalSession, merchantIsoId: string | null): boolean {
  if (session.role === "admin" || session.role === "staff") return true;
  if (session.role === "iso") return Boolean(session.isoId && merchantIsoId === session.isoId);
  return false;
}

const MERCHANT_SELECT =
  "id, legal_business_name, status, enrollment_status, created_at, updated_at, iso_estimated_debt, iso_notes, duplicate_flagged_at, iso_id, business_state, owner_first_name, owner_last_name";

/** Load one deal for the partner portal, or null when it does not exist or is not theirs. */
export async function loadIsoDeal(session: PortalSession, id: string): Promise<IsoDeal | null> {
  if (isDemoMode()) {
    const store = await getPhase2Store();
    const merchant = store.merchants.find((item) => item.id === id);
    if (!merchant || !canViewDeal(session, merchant.isoId)) return null;
    const isoId = session.role === "iso" ? session.isoId : merchant.isoId;
    const messages = isoId ? await loadIsoMessages(isoId, merchant.id) : [];
    return {
      id: merchant.id,
      isoId: merchant.isoId,
      businessName: merchant.legalName,
      stage: merchant.enrollmentStatus,
      status: "qualified",
      enrollmentStatus: merchant.enrollmentStatus,
      createdAt: "2026-12-01T12:00:00.000Z",
      updatedAt: merchant.signedAt ?? "2026-12-15T12:00:00.000Z",
      isoEstimatedDebt: merchant.enrolledDebt,
      duplicateFlaggedAt: null,
      clientName: null,
      state: "FL",
      declineReason: null,
      documents: store.documents
        .filter((doc) => doc.merchantId === merchant.id && doc.isoId != null && doc.isoId === isoId)
        .map((doc) => ({ id: doc.id, fileName: doc.fileName, documentType: doc.documentType, uploadedAt: doc.uploadedAt })),
      messages,
    };
  }

  try {
    const admin = createAdminClient();
    const { data: row, error } = await admin.from("merchants").select(MERCHANT_SELECT).eq("id", id).maybeSingle();
    if (error) {
      logError("iso_deal_load_failed");
      return null;
    }
    if (!row) return null;
    const merchantIsoId = row.iso_id ? String(row.iso_id) : null;
    if (!canViewDeal(session, merchantIsoId)) return null;
    // Partners only see documents they uploaded. Staff viewing the partner page see the same set.
    const documentsIsoId = session.role === "iso" ? session.isoId : merchantIsoId;
    const stage = dealStageFromRow(row.status, row.enrollment_status);

    const [declineResult, documentsResult, messages] = await Promise.all([
      stage === "declined"
        ? admin
            .from("qualification_results")
            .select("decline_reason")
            .eq("merchant_id", id)
            .eq("qualified", false)
            .order("evaluated_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      documentsIsoId
        ? admin
            .from("documents")
            .select("id, file_name, document_type, uploaded_at")
            .eq("merchant_id", id)
            .eq("iso_id", documentsIsoId)
            .order("uploaded_at", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      documentsIsoId ? loadIsoMessages(documentsIsoId, id) : Promise.resolve([] as IsoMessage[]),
    ]);
    if (declineResult.error) logError("iso_deal_decline_load_failed");
    if (documentsResult.error) logError("iso_deal_documents_load_failed");

    const first = row.owner_first_name ? String(row.owner_first_name).trim() : "";
    const last = row.owner_last_name ? String(row.owner_last_name).trim() : "";
    const clientName = [first, last].filter(Boolean).join(" ") || null;

    return {
      id: String(row.id),
      isoId: merchantIsoId,
      businessName: String(row.legal_business_name ?? "Business"),
      stage,
      status: String(row.status ?? ""),
      enrollmentStatus: String(row.enrollment_status ?? ""),
      createdAt: row.created_at ? String(row.created_at) : null,
      updatedAt: row.updated_at ? String(row.updated_at) : null,
      isoEstimatedDebt: row.iso_estimated_debt == null ? null : Number(row.iso_estimated_debt),
      duplicateFlaggedAt: row.duplicate_flagged_at ? String(row.duplicate_flagged_at) : null,
      clientName,
      state: row.business_state ? String(row.business_state) : null,
      declineReason: declineResult.data?.decline_reason ? String(declineResult.data.decline_reason) : null,
      documents: (documentsResult.data ?? []).map((doc) => ({
        id: String(doc.id),
        fileName: String(doc.file_name ?? "Document"),
        documentType: String(doc.document_type ?? "other"),
        uploadedAt: doc.uploaded_at ? String(doc.uploaded_at) : null,
      })),
      messages,
    };
  } catch {
    logError("iso_deal_load_failed");
    return null;
  }
}

/**
 * Store a file a partner attached to one of their deals.
 *
 * Callers must already have confirmed `merchant.iso_id === isoId`. The row is
 * written with the admin client because the partner insert policy on
 * `documents` only allows rows without a merchant_id.
 */
export async function uploadIsoDealDocument(options: {
  merchantId: string;
  isoId: string;
  documentType: IsoDealDocumentType;
  file: File;
  uploadedBy: string;
  uploadedByName: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const fileName = safeFileName(options.file.name);
  if (isDemoMode()) {
    await writeDemoDocument({
      merchantId: options.merchantId,
      isoId: options.isoId,
      documentType: options.documentType,
      fileName,
      uploadedBy: options.uploadedByName,
    });
    return { ok: true };
  }
  try {
    const admin = createAdminClient();
    const bucket = "merchant-documents";
    const path = `${options.merchantId}/${Date.now()}-${fileName}`;
    const bytes = new Uint8Array(await options.file.arrayBuffer());
    const uploaded = await admin.storage.from(bucket).upload(path, bytes, {
      contentType: options.file.type || "application/octet-stream",
      upsert: false,
    });
    if (uploaded.error) {
      logError("iso_deal_document_upload_failed");
      return { ok: false, error: "Upload failed." };
    }
    const { error } = await admin.from("documents").insert({
      merchant_id: options.merchantId,
      iso_id: options.isoId,
      document_type: options.documentType,
      bucket_id: bucket,
      storage_path: path,
      file_name: fileName,
      uploaded_by: options.uploadedBy,
      content_type: options.file.type,
      byte_size: options.file.size,
    });
    if (error) {
      logError("iso_deal_document_row_failed");
      return { ok: false, error: "Document record could not be saved." };
    }
    return { ok: true };
  } catch {
    logError("iso_deal_document_upload_failed");
    return { ok: false, error: "Upload failed." };
  }
}
