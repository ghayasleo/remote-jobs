import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { CompanyLogo } from "@/components/company/company-logo";
import { NumberTicker } from "@/components/charts/number-ticker";
import { SegmentedBar } from "@/components/charts/segmented-bar";
import { FaqSection } from "@/components/faq-section";
import { MarketChart } from "@/components/market/market-chart";
import { Movers } from "@/components/market/movers";
import { surface } from "@/components/ui/surface";
import { getWeeklyPosts } from "@/lib/data/bluesky";
import { getMarket } from "@/lib/data/market";
import { getWeeklyReports } from "@/lib/data/weekly";
import { formatDate } from "@/lib/format";
import { marketFaqs } from "@/lib/market-faqs";
import { MOMENTUM } from "@/lib/momentum";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/site";
import { cn } from "@/lib/utils";
import { weekLabel, weeklyPath } from "@/lib/weekly";

const number = new Intl.NumberFormat("en");

export async function generateMetadata(): Promise<Metadata> {
  const market = await getMarket();
  const title = "Remote hiring market: who’s hiring more, who’s slowing down";
  const description = `${number.format(market.remoteRoles)} open remote tech roles at ${market.hiringCompanies} companies, ${number.format(market.posted7)} posted in the last 7 days. Open roles day by day, and which companies are heating up, cooling down or paused. Updated hourly.`;
  return { title, description, alternates: { canonical: "/market" }, openGraph: { ...OG_BASE, title, description, url: "/market", images: [DEFAULT_OG_IMAGE] } };
}

// Hiring gold for companies adding roles, greys for the rest, red only for a stop.
const MOMENTUM_COLOURS = {
  growing: "bg-hiring-mark",
  started: "bg-hiring-mark/50",
  steady: "bg-muted-foreground/25",
  slowing: "bg-muted-foreground/60",
  paused: "bg-destructive/70",
} as const;

export default async function MarketPage() {
  const [market, reports, posts] = await Promise.all([getMarket(), getWeeklyReports(), getWeeklyPosts()]);
  const asOf = formatDate(market.updatedAt);
  const faqs = marketFaqs(market, asOf);
  const report = reports[0];
  const most = market.postingMost[0]?.count ?? 1;

  return (
    <div className="mx-auto max-w-5xl px-4 pt-6 pb-12 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">Remote hiring market</h1>
      <p className="mt-2 max-w-[40rem] leading-relaxed text-foreground/85">{faqs[0].answer}</p>

      {/* The page's one figure: open roles over time, with each day's openings and closings under it. */}
      <section aria-label="Open remote roles over time" className={cn(surface, "mt-6 p-5 sm:p-7")}>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <p>
            <NumberTicker value={market.remoteRoles} className="block text-5xl leading-none font-extrabold tracking-[-0.04em] tabular-nums sm:text-6xl" />
            <span className="mt-2 block text-sm text-muted-foreground">
              open remote roles at {number.format(market.hiringCompanies)} companies, as of <time dateTime={market.updatedAt}>{asOf}</time>
            </span>
          </p>
          {market.opened7 !== null && market.closed7 !== null && (
            // Opened and closed side by side rather than a net figure: the count of open roles also moves when
            // duplicate listings are merged, so a net would disagree with the line.
            <dl className="flex gap-8 tabular-nums">
              <div className="flex flex-col-reverse">
                <dt className="text-sm text-muted-foreground">opened, last 7 days</dt>
                <dd className="text-2xl font-bold tracking-tight text-hiring-foreground">+{number.format(market.opened7)}</dd>
              </div>
              <div className="flex flex-col-reverse">
                <dt className="text-sm text-muted-foreground">closed, last 7 days</dt>
                <dd className="text-2xl font-bold tracking-tight">−{number.format(market.closed7)}</dd>
              </div>
            </dl>
          )}
        </div>
        {market.days.length >= 2 ? (
          <div className="mt-8">
            <MarketChart days={market.days} caption={`Open remote roles, day by day since ${formatDate(market.days[0].date)}`} />
          </div>
        ) : (
          <p className="mt-6 text-sm text-muted-foreground">The day-by-day chart appears once two days are recorded.</p>
        )}
      </section>

      <section aria-labelledby="momentum" className="mt-14">
        <h2 id="momentum" className="text-xl font-bold tracking-tight text-balance">
          Who’s speeding up, who’s slowing down
        </h2>
        {market.hasTrends ? (
          <>
            <p className="mt-1 max-w-[40rem] text-muted-foreground">
              Every company with a job board we read, by how its open remote roles changed over the last four weeks.
            </p>
            <SegmentedBar
              className="mt-5"
              caption="Companies by hiring momentum"
              unit="companies"
              segments={(["growing", "started", "steady", "slowing", "paused"] as const).map((label) => ({
                key: label,
                label: MOMENTUM[label],
                value: market.counts[label] ?? 0,
                className: MOMENTUM_COLOURS[label],
              }))}
            />
            <div className="mt-8 grid gap-5 lg:grid-cols-2">
              <Movers id="heating" title="Heating up" hint="Most growth in open remote roles." rows={market.heatingUp} rising />
              <Movers id="cooling" title="Cooling down" hint="Biggest drops in open remote roles." rows={market.coolingDown} rising={false} />
            </div>
            {market.paused.length > 0 && (
              <div className="mt-8">
                <h3 className="font-bold">Paused</h3>
                <p className="mt-0.5 text-sm text-muted-foreground">Had open remote roles, and none for at least three days now.</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {market.paused.map((row) => (
                    <li key={row.slug}>
                      <Link
                        href={`/company-profiles/${row.slug}`}
                        className="flex h-10 items-center gap-2 rounded-full border pr-4 pl-2.5 text-sm transition-colors duration-150 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 dark:border-white/[0.08]"
                      >
                        <CompanyLogo name={row.name} domain={row.domain} size="xs" />
                        <span className="font-semibold">{row.name}</span>
                        <span className="text-muted-foreground tabular-nums">had {number.format(row.then)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : (
          <p className="mt-1 max-w-[40rem] text-muted-foreground">
            We record every company’s open roles daily{market.historySince && <> since {formatDate(market.historySince)}</>}. Who’s heating up,
            cooling down or pausing appears here once a week of records exists, and sharpens over four weeks.
          </p>
        )}
      </section>

      {market.postingMost.length > 0 && (
        <section aria-labelledby="posting" className="mt-14">
          <h2 id="posting" className="text-xl font-bold tracking-tight">
            Posting the most right now
          </h2>
          <p className="mt-1 text-muted-foreground">Remote roles posted in the last 30 days, by company.</p>
          <ol className="mt-5 grid gap-x-10 lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-5">
            {market.postingMost.map((company, rank) => (
              <li key={company.slug} className="border-b last:border-0 lg:[&:nth-child(5)]:border-0">
                <Link
                  href={`/company-profiles/${company.slug}`}
                  className="group grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span aria-hidden className="row-span-2 text-3xl leading-none font-extrabold tracking-[-0.04em] text-muted-foreground/35 tabular-nums">
                    {rank + 1}
                  </span>
                  <span className="truncate font-semibold group-hover:underline group-hover:underline-offset-4">
                    <span className="sr-only">{rank + 1}. </span>
                    {company.name}
                  </span>
                  <span className="text-sm font-semibold tabular-nums">
                    {number.format(company.count)}
                    <span className="sr-only"> roles posted</span>
                  </span>
                  <span aria-hidden className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-chart-bar" style={{ width: `${(company.count / most) * 100}%` }} />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {report && (
        <section aria-labelledby="last-week" className="mt-14 rounded-3xl bg-muted/50 p-6 sm:p-8 dark:bg-white/[0.03]">
          <h2 id="last-week" className="text-xl font-bold tracking-tight">
            Last week in remote hiring
          </h2>
          <p className="mt-2 max-w-[40rem] text-lg leading-relaxed text-pretty">
            In the week of {weekLabel(report)}, {number.format(report.opened)} remote roles opened and {number.format(report.closed)} closed
            {report.topCompanies[0] && (
              <>
                . {report.topCompanies[0].name} opened the most ({number.format(report.topCompanies[0].count)})
              </>
            )}
            .
          </p>
          <p className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium">
            <Link href={weeklyPath(report.key)} className="inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline">
              Read the report
              <ArrowRightIcon className="size-4" aria-hidden />
            </Link>
            <Link href="/weekly" className="underline-offset-4 hover:underline">
              Every weekly report
            </Link>
            {posts[report.key] && (
              <a href={posts[report.key]} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                On Bluesky<span aria-hidden> ↗</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
          </p>
        </section>
      )}

      <div className="mt-14 max-w-3xl">
        <FaqSection faqs={faqs} />
      </div>
    </div>
  );
}
