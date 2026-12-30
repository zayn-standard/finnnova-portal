import { IsoEarningsCalculator } from "@/components/iso-earnings-calculator";
import { VideoEmbed } from "@/components/video-embed";

export function IsoHowPaid({
  isoRate,
  videoUrl,
}: {
  isoRate: number;
  videoUrl: string | null;
}) {
  const founding = isoRate >= 0.2;
  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <h2 className="text-2xl font-semibold">How you get paid</h2>
      <VideoEmbed url={videoUrl} title="How you get paid" />
      <div className="mt-4 space-y-3 text-sm leading-6 text-muted">
        <p>
          You earn {founding ? "20%" : "15%"} of the 22% program fee FinNova actually collects.
          The fee is collected at 33% of each cleared weekly merchant payment until it is fully collected.
        </p>
        <p>FinNova pays monthly, within 15 days after month end. A W-9 is required before the first payout. There is no upfront pay.</p>
        <p>Refunds, chargebacks, and 5-business-day cancellations claw back the commission on those fees.</p>
        <p>
          Agreement example on $100,000 enrolled debt: Founding $171.60 per week and $4,400 total;
          Standard $128.70 per week and $3,300 total, only to the extent the fee is collected.
        </p>
      </div>
      <IsoEarningsCalculator isoRate={founding ? 0.2 : 0.15} />
    </section>
  );
}
