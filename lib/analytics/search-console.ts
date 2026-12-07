import "server-only";

import { feature } from "@rapideditor/country-coder";
import { cacheLife } from "next/cache";
import { googlePost, hasGoogleAccess } from "./google";
import { datesBetween, periods, type RangeKey } from "./range";
import type { Ranked } from "./ga4";

// Google Search Console's search analytics, read as the read-only service
// account (lib/analytics/google.ts). SEARCH_CONSOLE_SITE is the property, as
// Search Console names it: "https://example.com/" for a URL-prefix property or
// "sc-domain:example.com" for a domain property.

export type SearchTotals = { clicks: number; impressions: number; ctr: number; position: number };
export type SearchDay = { date: string } & SearchTotals;
export type SearchReport = {
  totals: SearchTotals;
  previous: SearchTotals;
  days: SearchDay[];
  /** Ranked by impressions: on a young site most searches don't get a click yet. */
  queries: (Ranked & { clicks: number; position: number })[];
  pages: (Ranked & { clicks: number })[];
  countries: Ranked[];
  devices: Ranked[];
};

const site = () => process.env.SEARCH_CONSOLE_SITE?.trim() || null;

export const searchConsoleConfigured = () => site() !== null && hasGoogleAccess();

type Row = { keys?: string[]; clicks?: number; impressions?: number; ctr?: number; position?: number };

const totalsOf = (row: Row | undefined): SearchTotals => ({
  clicks: row?.clicks ?? 0,
  impressions: row?.impressions ?? 0,
  ctr: row?.ctr ?? 0,
  position: row?.position ?? 0,
});

// Search Console's three-letter country codes (usa, pak), as names.
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (code: string) => {
  const alpha2 = feature(code.toUpperCase())?.properties.iso1A2;
  return (alpha2 && regionNames.of(alpha2)) || code.toUpperCase();
};

const DEVICES: Record<string, string> = { DESKTOP: "Desktop", MOBILE: "Mobile", TABLET: "Tablet" };

const byImpressions = (rows: Row[]) => [...rows].sort((a, b) => (b.impressions ?? 0) - (a.impressions ?? 0)).slice(0, 10);
const withClicks = (rows: Row[]) => rows.filter((row) => (row.clicks ?? 0) > 0);

/** Everything the analytics screen shows from Search Console for a range. Cached for 15 minutes. */
export async function searchReport(range: RangeKey): Promise<SearchReport> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 3600 });

  const property = site();
  if (!property) throw new Error("SEARCH_CONSOLE_SITE is not set");
  const { current, previous } = periods(range);
  const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`;
  // "all" includes the last day or two, which Google is still filling in.
  const query = (body: Record<string, unknown>, period = current) =>
    googlePost<{ rows?: Row[] }>(url, { startDate: period.start, endDate: period.end, dataState: "all", ...body }).then(
      (result) => result.rows ?? [],
    );

  const [totals, before, daily, queries, pages, countries, devices] = await Promise.all([
    query({}),
    query({}, previous),
    query({ dimensions: ["date"], rowLimit: 400 }),
    // The API sorts by clicks; fetch plenty and rank by impressions here.
    query({ dimensions: ["query"], rowLimit: 500 }),
    query({ dimensions: ["page"], rowLimit: 500 }),
    query({ dimensions: ["country"], rowLimit: 10 }),
    query({ dimensions: ["device"], rowLimit: 5 }),
  ]);

  const byDate = new Map(daily.map((row) => [row.keys?.[0] ?? "", row]));
  const origin = property.startsWith("http") ? property.replace(/\/$/, "") : null;

  return {
    totals: totalsOf(totals[0]),
    previous: totalsOf(before[0]),
    days: datesBetween(current.start, current.end).map((date) => ({ date, ...totalsOf(byDate.get(date)) })),
    queries: byImpressions(queries).map((row) => ({
      label: row.keys?.[0] ?? "",
      value: row.impressions ?? 0,
      clicks: row.clicks ?? 0,
      position: row.position ?? 0,
    })),
    // Paths read better than full URLs on the site's own property.
    pages: byImpressions(pages).map((row) => {
      const page = row.keys?.[0] ?? "";
      return { label: origin && page.startsWith(origin) ? page.slice(origin.length) || "/" : page, value: row.impressions ?? 0, clicks: row.clicks ?? 0 };
    }),
    countries: withClicks(countries).map((row) => ({ label: countryName(row.keys?.[0] ?? ""), value: row.clicks ?? 0 })),
    devices: withClicks(devices).map((row) => ({ label: DEVICES[row.keys?.[0] ?? ""] ?? row.keys?.[0] ?? "", value: row.clicks ?? 0 })),
  };
}
