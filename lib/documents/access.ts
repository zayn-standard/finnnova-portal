import type { PortalSession } from "@/lib/auth/session";

export type DocumentAccessRecord = {
  merchantId: string | null;
  isoId: string | null;
  assignedNegotiatorId?: string | null;
};

export function canAccessDocument(
  session: PortalSession,
  document: DocumentAccessRecord,
): boolean {
  if (session.role === "admin" || session.role === "staff" || session.role === "compliance") {
    return true;
  }
  if (session.role === "merchant") {
    return Boolean(session.merchantId && document.merchantId === session.merchantId);
  }
  if (session.role === "iso") {
    return Boolean(session.isoId && document.isoId === session.isoId);
  }
  if (session.role === "negotiator") {
    return Boolean(
      document.assignedNegotiatorId &&
        document.assignedNegotiatorId === session.userId,
    );
  }
  return false;
}

export const ALLOWED_DOCUMENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

export function validateDocumentUpload(file: File): { ok: true } | { ok: false; error: string } {
  if (file.size <= 0) {
    return { ok: false, error: "The file is empty." };
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    return { ok: false, error: "Files must be 10 MB or smaller." };
  }
  if (!(ALLOWED_DOCUMENT_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, error: "Upload a PDF, JPEG, PNG, or WebP file." };
  }
  return { ok: true };
}

export function safeFileName(name: string): string {
  const trimmed = name.trim().replace(/[/\\?%*:|"<>]/g, "-");
  return trimmed.slice(0, 180) || "upload";
}
