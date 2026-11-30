import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { FaqSection } from "@/components/faq-section";
import { PayGauge } from "@/components/salaries/pay-gauge";
import { PayHistogram } from "@/components/salaries/pay-histogram";
import { PaySlips } from "@/components/salaries/pay-slips";
import { RangeRows } from "@/components/salaries/range-rows";
import { surface } from "@/components/ui/surface";
import { getSalaryData } from "@/lib/data/salaries";
import { formatDate } from "@/lib/format";
import { DEFAULT_JOB_PARAMS, jobRegions, serializeJobParams, type JobRegion } from "@/lib/jobs";
import { byPay, salaryByRegion, salaryCategories, salaryFaqs, salaryHistogram, salaryPath, salaryStats, usd } from "@/lib/salaries";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/site";
import { cn } from "@/lib/utils";

const TOP = 12;

// Region tints mean geography (DESIGN.md), so the region rows wear them.
const REGION_TONES: Record<JobRegion, string> = {
  anywhere: "bg-region-worldwide-foreground",
  "us-canada": "bg-region-americas-foreground",
  "latin-america": "bg-region-americas-foreground",
  europe: "bg-region-europe-foreground",
  "middle-east-africa": "bg-region-other-foreground",
  "asia-pacific": "bg-region-asia-pacific-foreground",
};

export async function generateMetadata(): Promise<Metadata> {
  const { roles } = await getSalaryData();
  const stats = salaryStats(roles);
  const title = `Remote tech salaries: what ${roles.length} job postings pay`;
  const description = `The median remote tech job posting with a US-dollar range pays ${usd(stats.medianMin)}–${usd(stats.medianMax)} a year. Pay by kind of work and by where the role is open, and the highest-paying remote roles right now, updated hourly.`;
  return { title, description, alternates: { canonical: "/salaries" }, openGraph: { ...OG_BASE, title, description, url: "/salaries", images: [DEFAULT_OG_IMAGE] } };
}

export default async function SalariesPage() {
  const { roles, remoteRoles, published, updatedAt } = await getSalaryData();
  const stats = salaryStats(roles);
  const categories = salaryCategories(roles);
  const regions = salaryByRegion(roles);
  const inUsCanada = roles.filter((role) => jobRegions(role.location).includes("us-canada")).length;
  const top = [...roles].sort(byPay).slice(0, TOP);
  const asOf = formatDate(updatedAt);
  const faqs = salaryFaqs({ label: null, stats, top, categories, published, remoteRoles, asOf });
  const withPay = `/jobs${serializeJobParams({ ...DEFAULT_JOB_PARAMS, pay: true })}`;

  return (
    <div className="mx-auto max-w-4xl px-4 pt-6 pb-12 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">Remote tech salaries</h1>
      <p className="mt-2 max-w-[40rem] leading-relaxed text-foreground/85">{faqs[0].answer}</p>
      <p className="mt-2 text-xs text-muted-foreground">
        As of <time dateTime={updatedAt}>{asOf}</time>; open roles refresh every hour.
      </p>

      {/* The page's figure: every published range on a dollar ruler. */}
      <section aria-labelledby="spread" className={cn(surface, "mt-6 p-5 sm:p-7")}>
        <h2 id="spread" className="text-3xl leading-tight font-extrabold tracking-[-0.03em] text-balance sm:text-4xl">
          The middle half pay <span className="tabular-nums">{usd(stats.p25)}–{usd(stats.p75)}</span>
        </h2>
        <p className="mt-2 text-muted-foreground">
          {stats.count} remote roles with a yearly US-dollar range, by the middle of their range. The median is {usd(stats.medianMid)}.
        </p>
        <div className="mt-8">
          <PayHistogram buckets={salaryHistogram(roles)} p25={stats.p25} p75={stats.p75} median={stats.medianMid} caption="Remote postings by the midpoint of their yearly range" />
        </div>
      </section>

      {categories.length > 0 && (
        <section aria-labelledby="by-kind" className="mt-14">
          <h2 id="by-kind" className="text-xl font-bold tracking-tight">
            By kind of work
          </h2>
          <p className="mt-1 text-muted-foreground">The typical range for each, from the median bottom to the median top; the dot is the middle posting.</p>
          <div className="mt-4 -mx-3">
            <RangeRows
              caption="Typical yearly pay by kind of work"
              rows={categories.map((category) => ({
                key: category.key,
                label: category.label,
                href: salaryPath(category.key),
                low: category.medianMin,
                high: category.medianMax,
                mid: category.medianMid,
                count: category.count,
              }))}
            />
          </div>
        </section>
      )}

      <section aria-labelledby="by-region" className="mt-14">
        <h2 id="by-region" className="text-xl font-bold tracking-tight">
          By where the role is open
        </h2>
        <p className="mt-1 max-w-[40rem] text-muted-foreground">
          {inUsCanada} of {stats.count} published ranges are for roles open in the US &amp; Canada, where the law asks many employers to show pay
          {regions.length > 1 ? ". A role open in several regions counts in each." : ", so there are too few elsewhere to compare yet."}
        </p>
        {regions.length > 1 && (
          <div className="mt-4 -mx-3">
            <RangeRows
              caption="Typical yearly pay by where the role is open"
              rows={regions.map((region) => ({
                key: region.key,
                label: region.label,
                low: region.medianMin,
                high: region.medianMax,
                mid: region.medianMid,
                count: region.count,
                tone: REGION_TONES[region.key],
              }))}
            />
          </div>
        )}
      </section>

      <section aria-labelledby="top" className="mt-14">
        <h2 id="top" className="text-xl font-bold tracking-tight">
          Highest-paying remote roles right now
        </h2>
        <p className="mt-1 mb-4 text-muted-foreground">Each range drawn on the same scale, from zero to the highest shown.</p>
        <PaySlips roles={top} />
        <p className="mt-4">
          <Link href={withPay} className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline">
            Every remote role that shows pay
            <ArrowRightIcon className="size-4" aria-hidden />
          </Link>
        </p>
      </section>

      <div className="mt-14 grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-labelledby="shown" className={cn(surface, "p-6")}>
          <h2 id="shown" className="mb-4 font-bold">
            How many show pay
          </h2>
          <PayGauge shown={published} total={remoteRoles} />
        </section>
        <section aria-labelledby="counting" className="rounded-3xl border p-6 text-sm leading-relaxed dark:border-white/[0.08]">
          <h2 id="counting" className="text-base font-bold">
            How we count
          </h2>
          <p className="mt-2 text-foreground/85">
            Only postings that give a yearly range in US dollars are counted, because other currencies and hourly rates aren’t comparable.{" "}
            {published - stats.count > 0 && `${published - stats.count} more remote roles show pay in another way. `}
            Figures outside $15k–$1M a year are left out as likely mislabelled. Ranges come straight from the companies’ job boards, so
            they’re what the company advertises, not what people are paid.
          </p>
        </section>
      </div>

      <div className="mt-14 max-w-3xl">
        <FaqSection faqs={faqs} />
      </div>
    </div>
  );
}
