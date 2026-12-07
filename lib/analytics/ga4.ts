import "server-only";

import { cacheLife } from "next/cache";
import { googlePost, hasGoogleAccess } from "./google";
import { datesBetween, periods, type RangeKey } from "./range";

// Google Analytics 4, read with the Data API as the read-only service account
// (lib/analytics/google.ts). GA_PROPERTY_ID is the property's number, from
// Analytics → Admin → Property details.

export type Ranked = { label: string; value: number };
export type GaTotals = {
  users: number;
  newUsers: number;
  sessions: number;
  views: number;
  engagementRate: number;
  avgSessionSeconds: number;
  keyEvents: number;
};
export type GaDay = { date: string; users: number; sessions: number; views: number };
export type GaReport = {
  totals: GaTotals;
  previous: GaTotals;
  days: GaDay[];
  pages: Ranked[];
  channels: Ranked[];
  sources: Ranked[];
  countries: Ranked[];
  devices: Ranked[];
  events: Ranked[];
};

const propertyId = () => {
  const id = process.env.GA_PROPERTY_ID?.trim();
  return id && /^\d+$/.test(id) ? id : null;
};

export const gaConfigured = () => propertyId() !== null && hasGoogleAccess();

type Row = { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] };
type Report = { rows?: Row[] };

const TOTAL_METRICS = ["activeUsers", "newUsers", "sessions", "screenPageViews", "engagementRate", "averageSessionDuration", "keyEvents"];

const toTotals = (row: Row | undefined): GaTotals => {
  const value = (index: number) => Number(row?.metricValues?.[index]?.value ?? 0) || 0;
  return {
    users: value(0),
    newUsers: value(1),
    sessions: value(2),
    views: value(3),
    engagementRate: value(4),
    avgSessionSeconds: value(5),
    keyEvents: value(6),
  };
};

const ranked = (report: Report | undefined, rename: (label: string) => string = (label) => label): Ranked[] =>
  (report?.rows ?? []).map((row) => ({
    label: rename(row.dimensionValues?.[0]?.value ?? ""),
    value: Number(row.metricValues?.[0]?.value ?? 0) || 0,
  }));

/** One dimension's top rows by one metric. */
const top = (dimension: string, metric: string, limit: number) => ({
  dimensions: [{ name: dimension }],
  metrics: [{ name: metric }],
  orderBys: [{ metric: { metricName: metric }, desc: true }],
  limit,
});

/** GA's "(not set)" and "(other)" rows, in words. */
const plain = (label: string) => (label === "(not set)" ? "Unknown" : label === "(other)" ? "Other" : label);

/** Everything the analytics screen shows from GA for a range. Cached for 15 minutes. */
export async function gaReport(range: RangeKey): Promise<GaReport> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 3600 });

  const id = propertyId();
  if (!id) throw new Error("GA_PROPERTY_ID is not set");
  const { current, previous } = periods(range);
  const dateRanges = [{ startDate: current.start, endDate: current.end }];
  const url = `https://analyticsdata.googleapis.com/v1beta/properties/${id}:batchRunReports`;

  const [first, second] = await Promise.all([
    googlePost<{ reports?: Report[] }>(url, {
      requests: [
        {
          dateRanges: [
            { startDate: current.start, endDate: current.end, name: "current" },
            { startDate: previous.start, endDate: previous.end, name: "previous" },
          ],
          metrics: TOTAL_METRICS.map((name) => ({ name })),
        },
        {
          dateRanges,
          dimensions: [{ name: "date" }],
          metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "screenPageViews" }],
          orderBys: [{ dimension: { dimensionName: "date" } }],
          keepEmptyRows: true,
          limit: 400,
        },
        { dateRanges, ...top("pagePath", "screenPageViews", 10) },
        { dateRanges, ...top("sessionDefaultChannelGroup", "sessions", 8) },
        { dateRanges, ...top("country", "activeUsers", 10) },
      ],
    }),
    googlePost<{ reports?: Report[] }>(url, {
      requests: [
        { dateRanges, ...top("deviceCategory", "activeUsers", 5) },
        { dateRanges, ...top("eventName", "eventCount", 15) },
        { dateRanges, ...top("sessionSource", "sessions", 10) },
      ],
    }),
  ]);

  const [totalsReport, dailyReport, pages, channels, countries] = first.reports ?? [];
  const [devices, events, sources] = second.reports ?? [];

  // With two date ranges GA adds a dateRange dimension holding each range's name.
  const totalsRow = (name: string) => totalsReport?.rows?.find((row) => row.dimensionValues?.at(-1)?.value === name);

  const byDate = new Map(
    (dailyReport?.rows ?? []).map((row) => {
      const raw = row.dimensionValues?.[0]?.value ?? "";
      const date = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
      const value = (index: number) => Number(row.metricValues?.[index]?.value ?? 0) || 0;
      return [date, { date, users: value(0), sessions: value(1), views: value(2) }] as const;
    }),
  );

  return {
    totals: toTotals(totalsRow("current")),
    previous: toTotals(totalsRow("previous")),
    days: datesBetween(current.start, current.end).map((date) => byDate.get(date) ?? { date, users: 0, sessions: 0, views: 0 }),
    pages: ranked(pages),
    channels: ranked(channels, plain),
    sources: ranked(sources, (label) => (label === "(direct)" ? "Direct" : plain(label))),
    countries: ranked(countries, plain),
    devices: ranked(devices, (label) => plain(label.charAt(0).toUpperCase() + label.slice(1))),
    events: ranked(events),
  };
}

/** People on the site in the last 30 minutes. Not cached. */
export async function gaActiveNow(): Promise<number> {
  const id = propertyId();
  if (!id) throw new Error("GA_PROPERTY_ID is not set");
  const report = await googlePost<Report>(`https://analyticsdata.googleapis.com/v1beta/properties/${id}:runRealtimeReport`, {
    metrics: [{ name: "activeUsers" }],
  });
  return Number(report.rows?.[0]?.metricValues?.[0]?.value ?? 0) || 0;
}
