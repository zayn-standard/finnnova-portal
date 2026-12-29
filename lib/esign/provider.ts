export type EsignPacketRequest = {
  merchantId: string;
  includesCitadel: boolean;
};

export type EsignPacketResult = {
  envelopeId: string;
  status: "sent" | "completed";
  signedPdfPath: string | null;
};

export interface EsignProvider {
  createPacket(request: EsignPacketRequest): Promise<EsignPacketResult>;
  markCompleted(envelopeId: string): Promise<EsignPacketResult>;
}

export class MockEsignProvider implements EsignProvider {
  async createPacket(request: EsignPacketRequest): Promise<EsignPacketResult> {
    return {
      envelopeId: `mock-env-${request.merchantId.slice(0, 8)}`,
      status: "sent",
      signedPdfPath: null,
    };
  }

  async markCompleted(envelopeId: string): Promise<EsignPacketResult> {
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
