import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRightIcon } from "lucide-react";
import { ScreenHeading } from "@/components/dashboard/screen-heading";
import { BarList } from "@/components/site-analytics/bar-list";
import { NotCountedNote } from "@/components/site-analytics/not-counted-note";
import { StatTiles } from "@/components/site-analytics/stat-tiles";
import { TrendChart } from "@/components/site-analytics/trend-chart";
import { currentAdmin } from "@/lib/auth/admin";
import { clarityConfigured, clarityDays } from "@/lib/analytics/clarity";
import { summarizeClarity } from "@/lib/analytics/clarity-model";
import { formatCount, formatValue } from "@/lib/analytics/format";
import { gaActiveNow, gaConfigured, gaReport } from "@/lib/analytics/ga4";
import { RANGES, parseRange, periods, type RangeKey } from "@/lib/analytics/range";
import { searchConsoleConfigured, searchReport } from "@/lib/analytics/search-console";
import { CLARITY_ID } from "@/lib/google-tags";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Site analytics", robots: { index: false, follow: false } };

const RANGE_LABELS: Record<RangeKey, string> = { "7d": "7 days", "28d": "28 days", "90d": "90 days" };
const dayFormat = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });
const dayLabel = (date: string) => dayFormat.format(new Date(`${date}T00:00:00Z`));

function SectionHeading({ title, source, href }: { title: string; source: string; href: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="text-xl font-bold tracking-tight">
        {title} <span className="text-base font-normal text-muted-foreground">· {source}</span>
      </h2>
      <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline">
        Open {source}
        <ArrowUpRightIcon className="size-3.5" aria-hidden />
      </a>
    </div>
  );
}

function Problem({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">{children}</p>;
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : "Unknown error");

/** A load that can't throw: the value, or the error to show in its place. */
const settle = <T,>(promise: Promise<T>) =>
  promise.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  );

async function ActiveNow() {
  const users = await gaActiveNow().catch(() => null);
  if (users === null) return null;
  return (
    <p className="text-sm text-muted-foreground">
      <span className="font-semibold text-foreground">{formatCount(users)}</span> on the site in the last 30 minutes
    </p>
  );
}

async function Visitors({ range }: { range: RangeKey }) {
  if (!gaConfigured()) return <Problem>Google Analytics isn&apos;t connected: set GA_PROPERTY_ID and GOOGLE_SERVICE_ACCOUNT_KEY.</Problem>;
  const result = await settle(gaReport(range));
  if (!result.ok) return <Problem>Couldn&apos;t load Google Analytics: {errorText(result.error)}</Problem>;
  const report = result.value;
  const { totals, previous } = report;
  const period = `the ${RANGE_LABELS[range]} before`;
  return (
    <div className="grid gap-4">
      <Suspense fallback={<p className="text-sm text-muted-foreground">&nbsp;</p>}>
        <ActiveNow />
      </Suspense>
      <StatTiles
        period={period}
        stats={[
          { label: "Users", value: totals.users, previous: previous.users },
          { label: "New users", value: totals.newUsers, previous: previous.newUsers },
          { label: "Sessions", value: totals.sessions, previous: previous.sessions },
          { label: "Page views", value: totals.views, previous: previous.views },
          { label: "Engaged sessions", value: totals.engagementRate, previous: previous.engagementRate, kind: "percent" },
          { label: "Time per session", value: totals.avgSessionSeconds, previous: previous.avgSessionSeconds, kind: "seconds" },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <TrendChart
          caption="Users per day"
          points={report.days.map((day) => ({ date: day.date, value: day.users }))}
          total={`${formatCount(totals.users)} users in ${RANGE_LABELS[range]}`}
        />
        <TrendChart
          caption="Page views per day"
          points={report.days.map((day) => ({ date: day.date, value: day.views }))}
          total={`${formatCount(totals.views)} page views in ${RANGE_LABELS[range]}`}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <BarList title="Top pages" unit="views" rows={report.pages} />
        <BarList title="How people arrive" unit="sessions" rows={report.channels} />
        <BarList title="Sources" unit="sessions" rows={report.sources} />
        <BarList title="Countries" unit="users" rows={report.countries} />
        <BarList title="Devices" unit="users" rows={report.devices} />
        <BarList title="Events" unit="times" rows={report.events} />
      </div>
    </div>
  );
}

async function Search({ range }: { range: RangeKey }) {
  if (!searchConsoleConfigured()) return <Problem>Search Console isn&apos;t connected: set SEARCH_CONSOLE_SITE and GOOGLE_SERVICE_ACCOUNT_KEY.</Problem>;
  const result = await settle(searchReport(range));
  if (!result.ok) return <Problem>Couldn&apos;t load Search Console: {errorText(result.error)}</Problem>;
  const report = result.value;
  const { totals, previous } = report;
  const period = `the ${RANGE_LABELS[range]} before`;
  return (
    <div className="grid gap-4">
      <StatTiles
        period={period}
        stats={[
          { label: "Clicks from Google", value: totals.clicks, previous: previous.clicks },
          { label: "Impressions", value: totals.impressions, previous: previous.impressions },
          { label: "Click-through rate", value: totals.ctr, previous: previous.ctr, kind: "percent" },
          { label: "Average position", value: totals.position, previous: previous.position, kind: "decimal", lowerIsBetter: true },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <TrendChart
          caption="Clicks per day"
          points={report.days.map((day) => ({ date: day.date, value: day.clicks }))}
          total={`${formatCount(totals.clicks)} clicks in ${RANGE_LABELS[range]}`}
        />
        <TrendChart
          caption="Impressions per day"
          points={report.days.map((day) => ({ date: day.date, value: day.impressions }))}
          total={`${formatCount(totals.impressions)} impressions in ${RANGE_LABELS[range]}`}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <BarList
          title="Searches"
          unit="impressions"
          rows={report.queries.map((row) => ({
            ...row,
            detail: `${formatCount(row.clicks)} ${row.clicks === 1 ? "click" : "clicks"} · position ${formatValue(row.position, "decimal")}`,
          }))}
        />
        <BarList
          title="Pages"
          unit="impressions"
          rows={report.pages.map((row) => ({ ...row, detail: `${formatCount(row.clicks)} ${row.clicks === 1 ? "click" : "clicks"}` }))}
        />
        <BarList title="Countries" unit="clicks" rows={report.countries} />
        <BarList title="Devices" unit="clicks" rows={report.devices} />
      </div>
      <p className="text-xs text-muted-foreground">Google takes a day or two to fill in its search numbers, so the last days may still rise.</p>
    </div>
  );
}

async function Behaviour({ range }: { range: RangeKey }) {
  if (!clarityConfigured()) return <Problem>Clarity isn&apos;t connected: set CLARITY_API_TOKEN.</Problem>;
  const { current } = periods(range);
  const result = await settle(clarityDays(current));
  if (!result.ok) return <Problem>Couldn&apos;t read Clarity&apos;s stored days: {errorText(result.error)}</Problem>;
  const days = result.value;
  if (days.length === 0) {
    return (
      <Problem>
        No Clarity numbers are stored for this period yet. A daily job stores the day before just after midnight UTC; the
        first one is 7 December 2026. Recordings and heatmaps are in Clarity already.
      </Problem>
    );
  }
  const summary = summarizeClarity(days);
  const covered = summary.days < RANGES[range] ? `${summary.days} of ${RANGE_LABELS[range]}, since ${dayLabel(days[0].day)}` : RANGE_LABELS[range];
  return (
    <div className="grid gap-4">
      <StatTiles
        period=""
        stats={[
          { label: "Sessions", value: summary.sessions, note: `${formatCount(summary.botSessions)} bot sessions left out` },
          { label: "Pages per session", value: summary.pagesPerSession, kind: "decimal" },
          { label: "Scroll depth", value: summary.scrollDepth / 100, kind: "percent", note: "how far down a page, on average" },
          { label: "Active time", value: summary.activeSeconds, kind: "seconds", note: `of ${formatValue(summary.totalSeconds, "seconds")} on the page` },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <TrendChart
          caption="Sessions per day"
          points={summary.daily.map((day) => ({ date: day.day, value: day.sessions }))}
          total={`${formatCount(summary.sessions)} sessions in ${covered}`}
        />
        <BarList
          title="Frustration signs"
          unit="share of sessions"
          kind="percent"
          whole={1}
          rows={summary.signals.map((signal) => ({ label: signal.label, value: signal.share, detail: signal.hint }))}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <BarList title="Popular pages" unit="visits" rows={summary.breakdowns.pages} />
        <BarList title="Referrers" unit="sessions" rows={summary.breakdowns.referrers} />
        <BarList title="Countries" unit="sessions" rows={summary.breakdowns.countries} />
        <BarList title="Devices" unit="sessions" rows={summary.breakdowns.devices} />
        <BarList title="Browsers" unit="sessions" rows={summary.breakdowns.browsers} />
        <BarList title="Operating systems" unit="sessions" rows={summary.breakdowns.os} />
      </div>
    </div>
  );
}

function SectionFallback() {
  return <div className="h-64 animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" />;
}

async function SiteAnalytics({ searchParams }: { searchParams: PageProps<"/dashboard/analytics">["searchParams"] }) {
  const admin = await currentAdmin();
  if (!admin) return <p className="text-muted-foreground">This page is only for the site&apos;s admin.</p>;
  const range = parseRange((await searchParams).range);
  const { current } = periods(range);

  return (
    <>
      <nav aria-label="Period" className="mb-8 flex flex-wrap items-center gap-2">
        {(Object.keys(RANGES) as RangeKey[]).map((key) => (
          <Link
            key={key}
            href={key === "28d" ? "/dashboard/analytics" : `/dashboard/analytics?range=${key}`}
            scroll={false}
            aria-current={key === range ? "page" : undefined}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              key === range ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            Last {RANGE_LABELS[key]}
          </Link>
        ))}
        <span className="text-sm text-muted-foreground">
          {dayLabel(current.start)} – {dayLabel(current.end)}, compared with the {RANGE_LABELS[range]} before
        </span>
      </nav>
      <NotCountedNote />

      <div className="grid gap-12">
        <section>
          <SectionHeading
            title="Visitors"
            source="Google Analytics"
            href={`https://analytics.google.com/analytics/web/#/p${process.env.GA_PROPERTY_ID ?? ""}/reports/intelligenthome`}
          />
          <Suspense key={`ga-${range}`} fallback={<SectionFallback />}>
            <Visitors range={range} />
          </Suspense>
        </section>
        <section>
          <SectionHeading
            title="Google Search"
            source="Search Console"
            href={`https://search.google.com/search-console/performance/search-analytics?resource_id=${encodeURIComponent(process.env.SEARCH_CONSOLE_SITE ?? "")}`}
          />
          <Suspense key={`sc-${range}`} fallback={<SectionFallback />}>
            <Search range={range} />
          </Suspense>
        </section>
        <section>
          <SectionHeading
            title="Behaviour"
            source="Microsoft Clarity"
            href={CLARITY_ID ? `https://clarity.microsoft.com/projects/view/${CLARITY_ID}/dashboard` : "https://clarity.microsoft.com/projects"}
          />
          <Suspense key={`clarity-${range}`} fallback={<SectionFallback />}>
            <Behaviour range={range} />
          </Suspense>
        </section>
      </div>
    </>
  );
}

export default function SiteAnalyticsPage({ searchParams }: PageProps<"/dashboard/analytics">) {
  return (
    <>
      <ScreenHeading title="Site analytics" detail="Visitors, Google Search and behaviour on the site, for admins only." />
      <Suspense fallback={<SectionFallback />}>
        <SiteAnalytics searchParams={searchParams} />
      </Suspense>
    </>
  );
}
