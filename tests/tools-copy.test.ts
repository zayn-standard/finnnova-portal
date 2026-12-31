import { describe, expect, it } from "vitest";
import {
  EMAIL_DISCLAIMER,
  FIT_CHECKLIST,
  FLYER_COPY,
  THREE_QUESTIONS,
  allCopyPieces,
  embedSnippet,
  emails,
  resolveToolsPartner,
  socialPosts,
  textMessages,
} from "@/lib/iso/tools-copy";

const referralUrl = "https://finnnovarelief.com/r/FOUNDING1";
const longName = "Atlantic Coast Business Funding Partners LLC";
const inputs = [
  { partnerName: "Founding Desk", referralUrl, phone: "3055550100" },
  { partnerName: longName, referralUrl, phone: null },
  { partnerName: longName, referralUrl, phone: "(305) 555-0100" },
];

const BANNED = ["guarantee", "guaranteed", "MCA", "save you", "%"];

function containsBanned(text: string): string[] {
  return BANNED.filter((word) => (word === "MCA" ? /\bMCA\b/.test(text) : text.toLowerCase().includes(word.toLowerCase())));
}

describe("partner tools copy", () => {
  it("keeps every text message under 300 characters", () => {
    for (const input of inputs) {
      for (const text of textMessages(input)) {
        expect(text.body.length, `${text.id} for ${input.partnerName}`).toBeLessThan(300);
      }
    }
  });

  it("puts the referral link and the partner's name in every piece", () => {
    for (const input of inputs) {
      const pieces = allCopyPieces(input);
      expect(pieces).toHaveLength(8);
      for (const piece of pieces) {
        expect(piece.body, piece.id).toContain(input.referralUrl);
        expect(piece.body, piece.id).toContain(input.partnerName);
      }
    }
  });

  it("never promises or names the product the wrong way", () => {
    for (const input of inputs) {
      for (const piece of allCopyPieces(input)) {
        const text = "subject" in piece ? `${piece.subject}\n${piece.body}` : piece.body;
        expect(containsBanned(text), piece.id).toEqual([]);
      }
    }
    const staticCopy = [
      ...FIT_CHECKLIST.fit.items,
      ...FIT_CHECKLIST.notFit.items,
      ...FIT_CHECKLIST.sendUs.items,
      FIT_CHECKLIST.sendUs.closing,
      FIT_CHECKLIST.note,
      ...THREE_QUESTIONS.flatMap((item) => [item.question, item.ifYes]),
      FLYER_COPY.headline,
      ...FLYER_COPY.bullets,
      FLYER_COPY.footer,
    ];
    for (const text of staticCopy) {
      expect(containsBanned(text), text).toEqual([]);
    }
  });

  it("says FinNova is not a lender in every email", () => {
    for (const input of inputs) {
      const pieces = emails(input);
      expect(pieces).toHaveLength(2);
      for (const email of pieces) {
        expect(email.subject.length).toBeGreaterThan(0);
        expect(email.body).toContain("not a lender");
        expect(email.body).toContain(EMAIL_DISCLAIMER);
      }
    }
  });

  it("ships three social posts for LinkedIn, Facebook, and Instagram", () => {
    const labels = socialPosts(inputs[0]).map((post) => post.label);
    expect(labels).toEqual(["LinkedIn", "Facebook", "Instagram caption"]);
  });

  it("builds the website embed snippet from the referral code", () => {
    const snippet = embedSnippet("FOUNDING1");
    expect(snippet).toContain('src="https://finnnovarelief.com/embed/refer/FOUNDING1"');
    expect(snippet).toContain('width="100%"');
    expect(snippet).toContain('height="640"');
    expect(snippet).toContain('style="border:0"');
    expect(snippet).toContain('title="Refer a business to FinNova Relief"');
  });

  it("prefers the DBA for the partner display name and gates the link on the agreement", () => {
    const base = {
      legalName: "Founding ISO",
      dbaName: "Founding Desk",
      phone: "3055550100",
      email: "iso@example.com",
      referralCode: "FOUNDING1",
      agreementOnFile: true,
      status: "active",
    };
    const active = resolveToolsPartner(base, { fullName: "Staff", email: "staff@example.com" });
    expect(active.partnerName).toBe("Founding Desk");
    expect(active.referralUrl).toBe(referralUrl);
    expect(active.linkActive).toBe(true);

    const unsigned = resolveToolsPartner({ ...base, dbaName: null, agreementOnFile: false }, { fullName: "Staff", email: "s@example.com" });
    expect(unsigned.partnerName).toBe("Founding ISO");
    expect(unsigned.linkActive).toBe(false);

    const sample = resolveToolsPartner(null, { fullName: "Kiana", email: "kiana@example.com" });
    expect(sample.partnerName).toBe("Kiana");
    expect(sample.referralCode).toBeNull();
    expect(sample.referralUrl).toBe("https://finnnovarelief.com/qualify");
  });
});
