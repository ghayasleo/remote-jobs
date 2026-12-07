// Microsoft Clarity's Data Export API answers with the last 1–3 days only, so
// a daily job (app/api/cron/clarity) stores each day's answer and the
// analytics screen adds the days up. These pure helpers read those answers.
//
// The answer is a list of metrics, each with rows of figures:
//   [{ metricName: "Traffic", information: [{ totalSessionCount, totalBotSessionCount,
//      distinctUserCount, pagesPerSessionPercentage }] },
//    { metricName: "DeadClickCount", information: [{ sessionsCount,
//      sessionsWithMetricPercentage, sessionsWithoutMetricPercentage, pagesViews, subTotal }] },
//    { metricName: "ScrollDepth", information: [{ averageScrollDepth }] },
//    { metricName: "EngagementTime", information: [{ totalTime, activeTime }] },
//    { metricName: "Device" | "Browser" | "OS" | "Country" | "PageTitle" | "ReferrerUrl" | "PopularPages",
//      information: [{ <name>, <count> }] }, ...]
// Numbers sometimes come as strings, and Microsoft's own example spells some
// fields differently (distantUserCount, PagesPerSessionPercentage), so every
// read is forgiving.

export type ClarityMetric = { metricName: string; information: Record<string, unknown>[] };
export type ClarityDay = { day: string; data: ClarityMetric[] };
export type Ranked = { label: string; value: number };

export const CLARITY_SIGNALS = [
  { metric: "DeadClickCount", label: "Dead clicks", hint: "clicks that did nothing" },
  { metric: "RageClickCount", label: "Rage clicks", hint: "fast repeated clicks in one spot" },
  { metric: "QuickbackClick", label: "Quick backs", hint: "left a page right after opening it" },
  { metric: "ExcessiveScroll", label: "Excessive scrolling", hint: "scrolled more than they read" },
  { metric: "ScriptErrorCount", label: "JavaScript errors", hint: "sessions with an error in the page" },
  { metric: "ErrorClickCount", label: "Error clicks", hint: "clicks followed by an error" },
] as const;

export const CLARITY_BREAKDOWNS = {
  pages: "PopularPages",
  referrers: "ReferrerUrl",
  devices: "Device",
  browsers: "Browser",
  os: "OS",
  countries: "Country",
} as const;

const toNumber = (value: unknown) => {
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  return Number.isFinite(number) ? number : 0;
};

const pick = (row: Record<string, unknown> | undefined, ...keys: string[]) => {
  for (const key of keys) if (row && row[key] !== undefined && row[key] !== null) return toNumber(row[key]);
  return 0;
};

/** True when the value is a metric list as the API returns it. */
export function isClarityAnswer(value: unknown): value is ClarityMetric[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === "object" && item !== null && typeof item.metricName === "string" && Array.isArray(item.information))
  );
}

const rows = (data: ClarityMetric[], name: string) => data.find((metric) => metric.metricName === name)?.information ?? [];

export function dayTraffic(data: ClarityMetric[]) {
  const row = rows(data, "Traffic")[0];
  return {
    sessions: pick(row, "totalSessionCount"),
    botSessions: pick(row, "totalBotSessionCount"),
    users: pick(row, "distinctUserCount", "distantUserCount"),
    pagesPerSession: pick(row, "pagesPerSessionPercentage", "PagesPerSessionPercentage"),
  };
}

// Keys that name the row in a breakdown, most specific first; failing those,
// the first text field that isn't a number.
const LABEL_KEYS = ["url", "Url", "URL", "pageUrl", "name", "Name", "title", "pageTitle", "PageTitle", "referrerUrl", "ReferrerUrl", "Device", "Browser", "OS", "Country", "Country/Region"];
const COUNT_KEYS = ["visitsCount", "sessionsCount", "totalSessionCount", "sessions", "count", "pageViews", "pagesViews"];

function rowLabel(row: Record<string, unknown>) {
  for (const key of LABEL_KEYS) if (typeof row[key] === "string" && row[key]) return row[key] as string;
  const text = Object.values(row).find((value) => typeof value === "string" && value.trim() !== "" && !Number.isFinite(Number(value)));
  return typeof text === "string" ? text : null;
}

function rowCount(row: Record<string, unknown>) {
  for (const key of COUNT_KEYS) if (row[key] !== undefined) return toNumber(row[key]);
  const first = Object.values(row).find((value) => typeof value === "number" || (typeof value === "string" && Number.isFinite(Number(value)) && value.trim() !== ""));
  return toNumber(first);
}

export type ClaritySummary = {
  days: number;
  daily: { day: string; sessions: number }[];
  sessions: number;
  botSessions: number;
  /** Each day's distinct users, added up: someone who came on two days counts twice. */
  userDays: number;
  pagesPerSession: number;
  scrollDepth: number;
  activeSeconds: number;
  totalSeconds: number;
  signals: { metric: string; label: string; hint: string; share: number; count: number }[];
  breakdowns: Record<keyof typeof CLARITY_BREAKDOWNS, Ranked[]>;
};

/** The stored days added up: totals, averages weighted by each day's sessions, and merged breakdowns. */
export function summarizeClarity(days: ClarityDay[]): ClaritySummary {
  let sessions = 0;
  let botSessions = 0;
  let userDays = 0;
  const weighted = { pages: 0, scroll: 0, active: 0, total: 0 };
  const weights = { pages: 0, scroll: 0, time: 0 };
  const signals = CLARITY_SIGNALS.map((signal) => ({ ...signal, weightedShare: 0, weight: 0, count: 0 }));
  const merged = Object.fromEntries(Object.keys(CLARITY_BREAKDOWNS).map((key) => [key, new Map<string, number>()])) as Record<
    keyof typeof CLARITY_BREAKDOWNS,
    Map<string, number>
  >;

  for (const { data } of days) {
    const traffic = dayTraffic(data);
    sessions += traffic.sessions;
    botSessions += traffic.botSessions;
    userDays += traffic.users;
    if (traffic.sessions > 0) {
      weighted.pages += traffic.pagesPerSession * traffic.sessions;
      weights.pages += traffic.sessions;
      const scroll = rows(data, "ScrollDepth")[0];
      if (scroll && scroll.averageScrollDepth !== null && scroll.averageScrollDepth !== undefined) {
        weighted.scroll += pick(scroll, "averageScrollDepth") * traffic.sessions;
        weights.scroll += traffic.sessions;
      }
      const time = rows(data, "EngagementTime")[0];
      if (time && (time.activeTime !== null || time.totalTime !== null)) {
        weighted.active += pick(time, "activeTime") * traffic.sessions;
        weighted.total += pick(time, "totalTime") * traffic.sessions;
        weights.time += traffic.sessions;
      }
      for (const signal of signals) {
        const row = rows(data, signal.metric)[0];
        if (!row) continue;
        signal.weightedShare += pick(row, "sessionsWithMetricPercentage") * traffic.sessions;
        signal.weight += traffic.sessions;
        signal.count += pick(row, "subTotal");
      }
    }
    for (const [key, metric] of Object.entries(CLARITY_BREAKDOWNS) as [keyof typeof CLARITY_BREAKDOWNS, string][]) {
      for (const row of rows(data, metric)) {
        const label = rowLabel(row);
        if (!label) continue;
        merged[key].set(label, (merged[key].get(label) ?? 0) + rowCount(row));
      }
    }
  }

  const average = (sum: number, weight: number) => (weight > 0 ? sum / weight : 0);
  const ranked = (map: Map<string, number>) =>
    [...map].map(([label, value]) => ({ label, value })).filter((row) => row.value > 0).sort((a, b) => b.value - a.value).slice(0, 10);

  return {
    days: days.length,
    daily: days.map(({ day, data }) => ({ day, sessions: dayTraffic(data).sessions })),
    sessions,
    botSessions,
    userDays,
    pagesPerSession: average(weighted.pages, weights.pages),
    scrollDepth: average(weighted.scroll, weights.scroll),
    activeSeconds: average(weighted.active, weights.time),
    totalSeconds: average(weighted.total, weights.time),
    signals: signals.map(({ metric, label, hint, weightedShare, weight, count }) => ({
      metric,
      label,
      hint,
      share: average(weightedShare, weight) / 100,
      count,
    })),
    breakdowns: Object.fromEntries(Object.entries(merged).map(([key, map]) => [key, ranked(map)])) as ClaritySummary["breakdowns"],
  };
}
