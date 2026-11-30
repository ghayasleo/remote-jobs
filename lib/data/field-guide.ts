import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { applyFrom, lifetimeSummary, postingWeekdays, roleLifetimes, seniorityMix, type FieldGuide } from "@/lib/field-guide";
import type { HistoryDay } from "@/lib/history";
import { HISTORY_START, datesBetween } from "@/lib/weekly";
import { getHistoryDay } from "./history";
import { getRemoteJobs } from "./jobs";

/** The field guide's numbers: today's open remote roles, plus every recorded day for how long roles stay open. */
export async function getFieldGuide(): Promise<FieldGuide & { updatedAt: string }> {
  "use cache";
  cacheLife("hours");
  cacheTag("roles", "companies", "history");

  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  const [jobs, days] = await Promise.all([getRemoteJobs(), Promise.all(datesBetween(HISTORY_START, today).map(getHistoryDay))]);
  return {
    updatedAt: new Date(now).toISOString(),
    remoteRoles: jobs.length,
    seniority: seniorityMix(jobs),
    reach: applyFrom(jobs),
    weekdays: postingWeekdays(jobs, now),
    lifetimes: lifetimeSummary(roleLifetimes(days.filter((day): day is HistoryDay => day !== null))),
  };
}
