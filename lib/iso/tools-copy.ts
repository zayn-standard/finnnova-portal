import { SITE_URL } from "@/lib/marketing/site";

/**
 * Every word a partner sees on the Tools page lives here as data, so copy
 * can be reviewed in one place and checked by tests/tools-copy.test.ts.
 *
 * Rules: no promised savings, timelines, approvals, or income. Say
 * "short-term working capital". FinNova is not a lender or a law firm, and
 * results vary. The only number is the $50,000 minimum.
 */

export type ToolsCopyInput = {
  partnerName: string;
  referralUrl: string;
  phone: string | null;
};

export type CopyPiece = { id: string; label: string; body: string };
export type EmailPiece = CopyPiece & { subject: string };

export const TOOLS_PAGE = {
  title: "Tools",
  description: "What to look for, what to say, and everything with your link already on it.",
} as const;

export const FIT_CHECKLIST = {
  fit: {
    heading: "A fit",
    items: [
      "A business with unsecured business debt of $50,000 or more: short-term working capital, business lines, or business credit cards.",
      "Payments are eating into cash flow.",
      "The owner wants to stay open and keep operating.",
      "Not in Washington, New Jersey, or Pennsylvania.",
    ],
  },
  notFit: {
    heading: "Not a fit",
    items: [
      "Under $50,000 in business debt.",
      "Secured debt only: equipment, real estate, or SBA loans with collateral.",
      "Personal debt.",
      "A business already in another relief program.",
      "A business that has closed.",
    ],
  },
  sendUs: {
    heading: "What to send us",
    items: ["Business name", "Owner name and phone", "Email", "State", "A rough debt total"],
    closing: "The client finishes the rest from your link.",
  },
  note: "Never tell a client to stop paying a creditor. FinNova is not a lender or a law firm, and results vary. Do not promise savings, timelines, or approvals.",
} as const;

export const THREE_QUESTIONS = [
  {
    question: "How much are your business debt payments each week or month, and is that getting hard to cover?",
    ifYes: "If yes, send them. Payment pressure is the clearest sign this program is worth a look.",
  },
  {
    question:
      "Are the balances mostly short-term working capital, business lines, or business cards, rather than equipment or property loans?",
    ifYes: "If yes, send them. Unsecured business debt is what FinNova works with.",
  },
  {
    question: "Would you want help restructuring those payments while you keep running the business?",
    ifYes: "If yes, send them. The owner stays open and in charge the whole way through.",
  },
] as const;

export const FLYER_COPY = {
  brand: "FinNova Relief",
  headline: "Business debt pressure? There is a structured way through.",
  bullets: [
    "For unsecured business debt of $50,000 or more: short-term working capital, business lines, and business credit cards.",
    "One weekly payment plan built around what the business can afford.",
    "FinNova negotiates with funders on the business's behalf while the owner keeps operating.",
  ],
  talkTo: (partnerName: string) => `Talk to ${partnerName}`,
  scan: "Scan the code or visit the link to start.",
  footer: "FinNova LLC d/b/a FinNova Relief. Not a lender. Not a law firm. Results vary. Not available in WA, NJ, or PA.",
} as const;

export const EMAIL_DISCLAIMER = "FinNova is not a lender or a law firm, and results vary.";

export function textMessages({ partnerName, referralUrl, phone }: ToolsCopyInput): CopyPiece[] {
  const callback = phone ? ` Questions? Call or text me at ${phone}.` : "";
  return [
    {
      id: "text-intro",
      label: "First reach-out",
      body: `Hi, this is ${partnerName}. If your business carries short-term working capital debt of $50,000 or more and the payments are getting heavy, FinNova Relief may be able to help restructure them. Take a look: ${referralUrl}`,
    },
    {
      id: "text-question",
      label: "Quick question",
      body: `Hi, ${partnerName} here. Quick question: are weekly or daily business debt payments squeezing your cash flow? FinNova Relief works with businesses in that spot. Start here: ${referralUrl}`,
    },
    {
      id: "text-follow-up",
      label: "Follow-up",
      body: `Following up from ${partnerName}. If you want to look at restructuring your short-term working capital payments while you keep running the business, this is where to start: ${referralUrl}${callback}`,
    },
  ];
}

export function emails({ partnerName, referralUrl, phone }: ToolsCopyInput): EmailPiece[] {
  const signOff = phone ? `${partnerName}\n${phone}` : partnerName;
  return [
    {
      id: "email-intro",
      label: "Introduction",
      subject: "A structured way through business debt",
      body: [
        "Hi,",
        "",
        "I work with FinNova Relief, a program for businesses carrying unsecured business debt of $50,000 or more: short-term working capital, business lines, and business credit cards.",
        "",
        "If the payments are eating into your cash flow, FinNova builds one weekly payment plan around what the business can afford and negotiates with your funders on your behalf while you keep operating.",
        "",
        `You can see if it fits and start your file here: ${referralUrl}`,
        "",
        "Happy to answer questions before you do.",
        "",
        signOff,
        "",
        EMAIL_DISCLAIMER,
      ].join("\n"),
    },
    {
      id: "email-follow-up",
      label: "Follow-up",
      subject: "Following up on your business debt payments",
      body: [
        "Hi,",
        "",
        "Checking back in. If your business debt payments are still hard to cover, FinNova Relief can walk you through how a restructured weekly plan would work for your business.",
        "",
        "It takes a few minutes to start, and you will hear back on whether the program is a fit before anything moves forward.",
        "",
        `Start here: ${referralUrl}`,
        "",
        "Reply to this email or reach me directly if you would rather talk first.",
        "",
        signOff,
        "",
        EMAIL_DISCLAIMER,
      ].join("\n"),
    },
  ];
}

export function socialPosts({ partnerName, referralUrl }: ToolsCopyInput): CopyPiece[] {
  return [
    {
      id: "social-linkedin",
      label: "LinkedIn",
      body: [
        "A lot of business owners I talk to are carrying short-term working capital debt that made sense when they took it on and is now eating into cash flow.",
        "",
        "I partner with FinNova Relief, a program for businesses with unsecured business debt of $50,000 or more. FinNova builds one weekly payment plan around what the business can afford and negotiates with funders on the owner's behalf, so the business stays open and operating.",
        "",
        `If that sounds like your business or a client's, take a look: ${referralUrl}`,
        "",
        `${partnerName}`,
        "",
        EMAIL_DISCLAIMER,
      ].join("\n"),
    },
    {
      id: "social-facebook",
      label: "Facebook",
      body: [
        "Running a business and feeling the squeeze from short-term working capital payments, business lines, or business cards?",
        "",
        `FinNova Relief helps businesses with unsecured business debt of $50,000 or more restructure those payments into one weekly plan while the owner keeps running the business. I can walk you through it. Start here: ${referralUrl}`,
        "",
        `${partnerName}`,
        "",
        EMAIL_DISCLAIMER,
      ].join("\n"),
    },
    {
      id: "social-instagram",
      label: "Instagram caption",
      body: [
        "Business debt pressure? There is a structured way through.",
        "",
        `If your business carries short-term working capital debt of $50,000 or more and the payments are getting heavy, FinNova Relief may be able to help restructure them while you keep the doors open. Link to start: ${referralUrl}`,
        "",
        `Sent by ${partnerName}. ${EMAIL_DISCLAIMER}`,
        "",
        "#smallbusiness #businessowner #cashflow",
      ].join("\n"),
    },
  ];
}

export function allCopyPieces(input: ToolsCopyInput): Array<CopyPiece | EmailPiece> {
  return [...textMessages(input), ...emails(input), ...socialPosts(input)];
}

export const EMBED_SECTION = {
  heading: "Put a form on your website",
  explanation: "Anyone who fills it in is credited to you.",
} as const;

export function embedFormUrl(referralCode: string): string {
  return `${SITE_URL}/embed/refer/${encodeURIComponent(referralCode)}`;
}

export function embedSnippet(referralCode: string): string {
  return `<iframe src="${embedFormUrl(referralCode)}" width="100%" height="640" style="border:0" title="Refer a business to FinNova Relief"></iframe>`;
}

export const TRAINING_VIDEOS = [
  { slot: "iso_welcome", title: "Welcome to FinNova" },
  { slot: "iso_how_paid", title: "How you get paid" },
  { slot: "iso_submit_deal", title: "How to submit a deal" },
] as const;

export const TRAINING_VIDEOS_EMPTY = "Training videos appear here as FinNova adds them.";

/** The name, contact details, and link that get filled into every piece. */
export type ToolsPartner = {
  partnerName: string;
  phone: string | null;
  email: string;
  referralCode: string | null;
  referralUrl: string;
  linkActive: boolean;
};

export function resolveToolsPartner(
  iso: {
    legalName: string;
    dbaName: string | null;
    phone: string | null;
    email: string;
    referralCode: string;
    agreementOnFile: boolean;
    status: string;
  } | null,
  fallback: { fullName: string; email: string },
): ToolsPartner {
  if (iso) {
    return {
      partnerName: iso.dbaName?.trim() || iso.legalName,
      phone: iso.phone,
      email: iso.email,
      referralCode: iso.referralCode,
      referralUrl: `${SITE_URL}/r/${iso.referralCode}`,
      linkActive: iso.agreementOnFile && iso.status === "active",
    };
  }
  // Admin and staff see a sample with their own name and the public start page.
  return {
    partnerName: fallback.fullName,
    phone: null,
    email: fallback.email,
    referralCode: null,
    referralUrl: `${SITE_URL}/qualify`,
    linkActive: true,
  };
}
