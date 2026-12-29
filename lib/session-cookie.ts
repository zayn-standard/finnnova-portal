export const QUALIFICATION_COOKIE = "finnova_qid";
export const REFERRAL_COOKIE = "finnova_ref";
export const DEMO_ADMIN_COOKIE = "finnova_demo_admin";

export const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
};
