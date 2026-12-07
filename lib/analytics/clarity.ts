import "server-only";

import { db, hasDatabase } from "@/lib/db";
import { isClarityAnswer, type ClarityDay, type ClarityMetric } from "./clarity-model";
import type { Period } from "./range";

// Microsoft Clarity's Data Export API: the last 24 hours, with every metric
// and breakdown in one answer. A project gets 10 calls a day, so only the
// daily job calls it (app/api/cron/clarity); the analytics screen reads the
// stored days. CLARITY_API_TOKEN comes from Clarity → Settings → Data export.

export const clarityConfigured = () => Boolean(process.env.CLARITY_API_TOKEN?.trim()) && hasDatabase();

/** The last 24 hours, as Clarity sums them. */
export async function fetchClarityLastDay(): Promise<ClarityMetric[]> {
  const token = process.env.CLARITY_API_TOKEN?.trim();
  if (!token) throw new Error("CLARITY_API_TOKEN is not set");
  const response = await fetch("https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays=1", {
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Clarity answered ${response.status}`);
  const body: unknown = await response.json();
  if (!isClarityAnswer(body)) throw new Error("Clarity's answer wasn't a list of metrics");
  return body;
}

export async function saveClarityDay(day: string, data: ClarityMetric[]) {
  await db()`
    insert into clarity_days (day, data) values (${day}, ${JSON.stringify(data)}::jsonb)
    on conflict (day) do update set data = excluded.data, fetched_at = now()`;
}

export async function hasClarityDay(day: string) {
  const found = await db()`select 1 from clarity_days where day = ${day}`;
  return found.length > 0;
}

/** The stored days in a period, oldest first. */
export async function clarityDays({ start, end }: Period): Promise<ClarityDay[]> {
  const found = (await db()`
    select to_char(day, 'YYYY-MM-DD') as day, data from clarity_days
    where day between ${start} and ${end} order by day`) as { day: string; data: unknown }[];
  return found.filter((row) => isClarityAnswer(row.data)).map((row) => ({ day: row.day, data: row.data as ClarityMetric[] }));
}
