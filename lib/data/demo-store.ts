import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_ISO_TIERS } from "@/config/program";
import type {
  IsoRecord,
  QualificationOverride,
  QualificationSession,
} from "@/lib/data/types";
import { identitiesMatch } from "@/lib/qualification/identity";

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "demo-store.json");

type DemoStore = {
  isos: IsoRecord[];
  sessions: QualificationSession[];
  overrides: QualificationOverride[];
};

const DEMO_ISOS: IsoRecord[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    legalName: "Demo Founding ISO",
    email: "iso-founding@example.com",
    referralCode: "FOUNDING1",
    tierCode: DEFAULT_ISO_TIERS.startingOffer.code,
    commissionRate: DEFAULT_ISO_TIERS.startingOffer.commissionRate,
    agreementOnFile: true,
    w9OnFile: true,
    achOnFile: true,
    status: "active",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    legalName: "Demo Pending ISO",
    email: "iso-pending@example.com",
    referralCode: "PENDING1",
    tierCode: DEFAULT_ISO_TIERS.startingOffer.code,
    commissionRate: DEFAULT_ISO_TIERS.startingOffer.commissionRate,
    agreementOnFile: true,
    w9OnFile: false,
    achOnFile: false,
    status: "pending",
  },
];

async function readStore(): Promise<DemoStore> {
  try {
    const raw = await readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as DemoStore;
    return {
      isos: parsed.isos?.length ? parsed.isos : DEMO_ISOS,
      sessions: parsed.sessions ?? [],
      overrides: parsed.overrides ?? [],
    };
  } catch {
    return { isos: DEMO_ISOS, sessions: [], overrides: [] };
  }
}

async function writeStore(store: DemoStore): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

export async function demoFindIsoByCode(code: string): Promise<IsoRecord | null> {
  const store = await readStore();
  const normalized = code.trim().toUpperCase();
  return store.isos.find((iso) => iso.referralCode === normalized) ?? null;
}

export async function demoSaveSession(session: QualificationSession): Promise<void> {
  const store = await readStore();
  const index = store.sessions.findIndex((item) => item.id === session.id);
  if (index >= 0) {
    store.sessions[index] = session;
  } else {
    store.sessions.push(session);
  }
  await writeStore(store);
}

export async function demoGetSession(
  sessionId: string,
): Promise<QualificationSession | null> {
  const store = await readStore();
  const session = store.sessions.find((item) => item.id === sessionId) ?? null;
  if (!session) {
    return null;
  }
  const override =
    store.overrides.find((item) => item.qualificationResultId === session.id) ??
    session.override ??
    null;
  return {
    ...session,
    override,
    qualified: session.originallyQualified || Boolean(override),
  };
}

export async function demoFindPriorDecline(
  identity: QualificationSession["identity"],
): Promise<QualificationSession | null> {
  const store = await readStore();
  const match = store.sessions.find((session) => {
    if (session.originallyQualified) {
      return false;
    }
    const override = store.overrides.find(
      (item) => item.qualificationResultId === session.id,
    );
    if (override) {
      return false;
    }
    return identitiesMatch(session.identity, identity);
  });
  return match ?? null;
}

export async function demoFindExistingMerchant(
  identity: QualificationSession["identity"],
): Promise<QualificationSession | null> {
  const store = await readStore();
  return (
    store.sessions.find((session) => identitiesMatch(session.identity, identity)) ??
    null
  );
}

export async function demoListDeclinedSessions(): Promise<QualificationSession[]> {
  const store = await readStore();
  return store.sessions
    .filter((session) => !session.originallyQualified)
    .map((session) => {
      const override =
        store.overrides.find((item) => item.qualificationResultId === session.id) ??
        null;
      return {
        ...session,
        override,
        qualified: Boolean(override),
      };
    });
}

export async function demoSaveOverride(
  override: QualificationOverride,
): Promise<QualificationSession | null> {
  const store = await readStore();
  store.overrides.push(override);
  const session = store.sessions.find(
    (item) => item.id === override.qualificationResultId,
  );
  if (!session) {
    await writeStore(store);
    return null;
  }
  session.override = override;
  session.qualified = true;
  await writeStore(store);
  return session;
}
