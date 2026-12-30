import { esignMockAllowed } from "@/lib/integrations/runtime";

export type EsignPacketRequest = {
  merchantId: string;
  includesCitadel: boolean;
};

export type EsignPacketResult = {
  envelopeId: string;
  status: "sent" | "completed" | "pending";
  signedPdfPath: string | null;
};

export interface EsignProvider {
  createPacket(request: EsignPacketRequest): Promise<EsignPacketResult>;
  markCompleted(envelopeId: string): Promise<EsignPacketResult>;
}

export class MockEsignProvider implements EsignProvider {
  async createPacket(request: EsignPacketRequest): Promise<EsignPacketResult> {
    if (!esignMockAllowed()) {
      return {
        envelopeId: `pending-esign-${request.merchantId.slice(0, 8)}`,
        status: "pending",
        signedPdfPath: null,
      };
    }
    return {
      envelopeId: `mock-env-${request.merchantId.slice(0, 8)}`,
      status: "sent",
      signedPdfPath: null,
    };
  }

  async markCompleted(envelopeId: string): Promise<EsignPacketResult> {
    if (!esignMockAllowed()) {
      return {
        envelopeId,
        status: "pending",
        signedPdfPath: null,
      };
    }
    return {
      envelopeId,
      status: "completed",
      signedPdfPath: `signed-packets/${envelopeId}.pdf`,
    };
  }
}

export function getEsignProvider(): EsignProvider {
  return new MockEsignProvider();
}
