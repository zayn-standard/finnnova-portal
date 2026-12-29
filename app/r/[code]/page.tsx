import { ReferralActivate } from "@/components/referral-activate";

export default async function ReferralPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <ReferralActivate code={code} />;
}
