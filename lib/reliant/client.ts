export type ReliantHandoffRequest = {
  merchantId: string;
  weeklyAmount: number;
  achDay: string;
};

export type ReliantHandoffResult = {
  accountId: string;
  status: "pending" | "confirmed";
};

export interface ReliantClient {
  createAccount(request: ReliantHandoffRequest): Promise<ReliantHandoffResult>;
  confirmAccount(accountId: string): Promise<ReliantHandoffResult>;
}

export class MockReliantClient implements ReliantClient {
  async createAccount(
    request: ReliantHandoffRequest,
  ): Promise<ReliantHandoffResult> {
    return {
      accountId: `reliant-mock-${request.merchantId.slice(0, 8)}`,
      status: "pending",
    };
  }

  async confirmAccount(accountId: string): Promise<ReliantHandoffResult> {
    return { accountId, status: "confirmed" };
  }
}

export function getReliantClient(): ReliantClient {
  return new MockReliantClient();
}
