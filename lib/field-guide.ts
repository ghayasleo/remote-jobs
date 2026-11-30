// "State of remote hiring" as a job seeker's field guide: facts about the open
// remote roles that no other page shows. Pure, so it's easy to test;
// lib/data/field-guide.ts gathers the inputs.

import { formatCount, type Faq } from "@/lib/faq";
import { roleKey, type HistoryDay } from "@/lib/history";
import { JOB_REGIONS, jobLocations, jobRegions, type JobListing, type JobRegion } from "@/lib/jobs";
import { SENIORITY, SENIORITY_ORDER, seniorityOf, type Seniority } from "@/lib/seniority";

const DAY_MS = 86_400_000;
const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 0 });
const share = (part: number, whole: number) => percent.format(whole ? part / whole : 0);

/** How many open roles ask for each level, from the start of a career to the top. */
export function seniorityMix(jobs: Pick<JobListing, "title">[]) {
  const counts = new Map<Seniority, number>(SENIORITY_ORDER.map((level) => [level, 0]));
  for (const job of jobs) {
    const level = seniorityOf(job.title);
    counts.set(level, counts.get(level)! + 1);
  }
  return SENIORITY_ORDER.map((key) => ({ key, label: SENIORITY[key], count: counts.get(key)! }));
}

export type ReachKey = "worldwide" | Exclude<JobRegion, "anywhere"> | "several" | "unstated";

/**
 * Where people can apply from: open worldwide, open in one region (which),
 * open in several regions, or a bare "Remote" that doesn't say.
 */
export function applyFrom(jobs: Pick<JobListing, "location" | "locations">[]) {
  const counts = new Map<ReachKey, number>();
  const add = (key: ReachKey) => counts.set(key, (counts.get(key) ?? 0) + 1);
  for (const job of jobs) {
    const regions = new Set(jobLocations(job).flatMap(jobRegions));
    const named = [...regions].filter((region) => region !== "anywhere") as Exclude<JobRegion, "anywhere">[];
    if (named.length > 1) add("several");
    else if (named.length === 1) add(named[0]);
    else if (regions.has("anywhere")) add("worldwide");
    else add("unstated");
  }
  const label = (key: ReachKey) =>
    key === "worldwide" ? "Open worldwide" : key === "several" ? "Several regions" : key === "unstated" ? "Just “Remote”" : `Only ${JOB_REGIONS[key]}`;
  const order: ReachKey[] = ["worldwide", "us-canada", "europe", "latin-america", "asia-pacific", "middle-east-africa", "several", "unstated"];
  return order.filter((key) => counts.has(key)).map((key) => ({ key, label: label(key), count: counts.get(key)! }));
}

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** Roles posted in the last `days` days, by weekday (UTC), Monday first. */
export function postingWeekdays(jobs: Pick<JobListing, "postedAt">[], now: number, days = 28) {
  const since = now - days * DAY_MS;
  const counts = WEEKDAYS.map(() => 0);
  for (const job of jobs) {
    if (!job.postedAt) continue;
    const at = Date.parse(job.postedAt);
    if (!(at >= since && at <= now)) continue;
    counts[(new Date(at).getUTCDay() + 6) % 7]++;
  }
  return WEEKDAYS.map((day, index) => ({ day, count: counts[index] }));
}

type LifetimeDay = Pick<HistoryDay, "date" | "baseline" | "closed"> & { opened: Pick<HistoryDay["opened"][number], "company" | "id" | "postedAt">[] };

/**
 * How many days each role that closed had been open: from its posting date
 * (or the day it was first seen, when the board gives none) to the day it
 * closed. Roles from the first, baseline day without a posting date are
 * skipped: when they opened is unknown.
 */
export function roleLifetimes(days: LifetimeDay[]): number[] {
  const start = new Map<string, string | null>();
  const lifetimes: number[] = [];
  for (const day of [...days].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const role of day.opened) {
      const key = roleKey(role);
      if (start.has(key)) continue;
      start.set(key, role.postedAt?.slice(0, 10) ?? (day.baseline ? null : day.date));
    }
    for (const key of day.closed) {
      const from = start.get(key);
      start.delete(key);
      if (!from) continue;
      const span = Math.round((Date.parse(`${day.date}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
      if (span >= 0) lifetimes.push(span);
    }
  }
  return lifetimes;
}

/** Enough closed roles to say how long roles stay open. */
export const MIN_LIFETIMES = 100;

const LIFETIME_BUCKETS: [string, number][] = [
  ["A week or less", 7],
  ["8–14 days", 14],
  ["15–30 days", 30],
  ["31–60 days", 60],
  ["Over 60 days", Infinity],
];

export function lifetimeSummary(lifetimes: number[]) {
  const sorted = [...lifetimes].sort((a, b) => a - b);
  const median = sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : null;
  let low = -1;
  const buckets = LIFETIME_BUCKETS.map(([label, high]) => {
    const count = sorted.filter((days) => days > low && days <= high).length;
    low = high;
    return { label, count };
  });
  return { count: sorted.length, median, buckets, enough: sorted.length >= MIN_LIFETIMES };
}

export type FieldGuide = {
  remoteRoles: number;
  seniority: ReturnType<typeof seniorityMix>;
  reach: ReturnType<typeof applyFrom>;
  weekdays: ReturnType<typeof postingWeekdays>;
  lifetimes: ReturnType<typeof lifetimeSummary>;
};

/** The levels at the start of a career, and at the senior end. */
export const EARLY: Seniority[] = ["intern", "junior"];
export const SENIOR_UP: Seniority[] = ["senior", "staff", "lead", "management"];

/** The questions the field guide answers, from its own numbers. */
export function fieldGuideFaqs(guide: FieldGuide, since: string): Faq[] {
  const count = (keys: Seniority[]) => guide.seniority.filter((level) => keys.includes(level.key)).reduce((sum, level) => sum + level.count, 0);
  const worldwide = guide.reach.find((row) => row.key === "worldwide")?.count ?? 0;
  const busiest = [...guide.weekdays].sort((a, b) => b.count - a.count)[0];
  const faqs: Faq[] = [
    {
      question: "Are there remote jobs for juniors?",
      answer: `Few. Of ${formatCount(guide.remoteRoles)} open remote tech roles, ${formatCount(count(EARLY))} (${share(count(EARLY), guide.remoteRoles)}) say junior, entry level or intern in the title, and ${share(count(SENIOR_UP), guide.remoteRoles)} ask for senior or above. ${share(count(["unstated"]), guide.remoteRoles)} name no level.`,
    },
    {
      question: "Can I apply to remote jobs from anywhere?",
      answer: `Only to some: ${share(worldwide, guide.remoteRoles)} of open remote roles are open worldwide. Most name a region or country you need to live in, most often the US & Canada.`,
    },
  ];
  if (busiest && busiest.count > 0) {
    faqs.push({ question: "What day are most remote jobs posted?", answer: `${busiest.day}: of the roles posted in the last four weeks, more went up on ${busiest.day}s than on any other day (UTC).` });
  }
  if (guide.lifetimes.enough && guide.lifetimes.median !== null) {
    faqs.push({
      question: "How long do remote job postings stay open?",
      answer: `Of the ${formatCount(guide.lifetimes.count)} remote roles that closed since ${since}, half had been open ${guide.lifetimes.median} days or less, counting from their posting date.`,
    });
  }
  return faqs;
}
