import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PricingView } from "@/components/pricing/pricing-view";
import { CV_MAKER_ENABLED } from "@/lib/features";

export const metadata: Metadata = {
  title: "Prices",
  description: "What AI CV tailoring costs: AI included, with tailored CVs every month, or your own AI key. Lower prices in lower-income regions.",
  alternates: { canonical: "/pricing" },
};

// The paid plans' prices. Like the CV tools, only where they're switched on.
export default function PricingPage() {
  if (!CV_MAKER_ENABLED) notFound();
  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 pb-12 sm:px-6">
      <h1 className="text-[clamp(1.75rem,3.5vw,2.25rem)] leading-tight font-extrabold tracking-[-0.03em]">Prices</h1>
      <p className="mt-2 max-w-[38rem] text-pretty text-foreground/85">
        Jobs, companies, salaries and the check for whether you can apply from your country are free. So are the CV
        tools and one tailored CV, with an account. The plans add more tailoring and matching jobs, and differ in what does the tailoring.
      </p>
      <p className="mt-2 text-sm text-muted-foreground">Paid plans aren&apos;t open yet.</p>
      <div className="mt-8">
        <PricingView />
      </div>
    </div>
  );
}
