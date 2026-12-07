import { describe, expect, it } from "vitest";
import { dayTraffic, isClarityAnswer, summarizeClarity, type ClarityMetric } from "@/lib/analytics/clarity-model";
import { formatChange, formatCount, formatDuration } from "@/lib/analytics/format";
import { change, datesBetween, parseRange, periods } from "@/lib/analytics/range";

const day = (sessions: number, extra: ClarityMetric[] = []): ClarityMetric[] => [
  { metricName: "Traffic", information: [{ totalSessionCount: String(sessions), totalBotSessionCount: 2, distinctUserCount: sessions - 1, pagesPerSessionPercentage: 2 }] },
  { metricName: "DeadClickCount", information: [{ sessionsCount: sessions, sessionsWithMetricPercentage: 10, sessionsWithoutMetricPercentage: 90, pagesViews: 0, subTotal: 3 }] },
  { metricName: "ScrollDepth", information: [{ averageScrollDepth: 50 }] },
  { metricName: "EngagementTime", information: [{ totalTime: 100, activeTime: 40 }] },
  ...extra,
];

describe("ranges", () => {
  it("falls back to 28 days for anything unknown", () => {
    expect(parseRange("7d")).toBe("7d");
    expect(parseRange("1y")).toBe("28d");
    expect(parseRange(undefined)).toBe("28d");
  });

  it("ends yesterday and compares with the same number of days before", () => {
    const now = Date.parse("2026-12-07T15:00:00Z");
    expect(periods("7d", now)).toEqual({
      days: 7,
      current: { start: "2026-11-30", end: "2026-12-06" },
      previous: { start: "2026-11-23", end: "2026-11-29" },
    });
    expect(datesBetween("2026-11-30", "2026-12-06")).toHaveLength(7);
  });

  it("has no change to show against zero", () => {
    expect(change(5, 0)).toBeNull();
    expect(formatChange(change(150, 100))).toBe("+50%");
    expect(formatChange(change(80, 100))).toBe("−20%");
  });
});

describe("formats", () => {
  it("keeps small counts whole and compacts large ones", () => {
    expect(formatCount(1284)).toBe("1,284");
    expect(formatCount(12_900)).toBe("12.9K");
  });

  it("writes durations as minutes and seconds", () => {
    expect(formatDuration(45)).toBe("45s");
    expect(formatDuration(83)).toBe("1m 23s");
  });
});

describe("Clarity", () => {
  it("recognizes the API's answer", () => {
    expect(isClarityAnswer(day(1))).toBe(true);
    expect(isClarityAnswer({ error: "Exceeded daily limit" })).toBe(false);
  });

  it("reads numbers sent as text, and the documented spellings", () => {
    expect(dayTraffic(day(10))).toEqual({ sessions: 10, botSessions: 2, users: 9, pagesPerSession: 2 });
    expect(dayTraffic([{ metricName: "Traffic", information: [{ totalSessionCount: "5", distantUserCount: "4", PagesPerSessionPercentage: 1.5 }] }])).toMatchObject({
      users: 4,
      pagesPerSession: 1.5,
    });
  });

  it("adds days up, weighting averages by each day's sessions", () => {
    const summary = summarizeClarity([
      { day: "2026-12-07", data: day(10, [{ metricName: "Device", information: [{ name: "Mobile", sessionsCount: "6" }, { name: "PC", sessionsCount: 4 }] }]) },
      { day: "2026-12-08", data: day(30, [{ metricName: "Device", information: [{ name: "Mobile", sessionsCount: 20 }] }]) },
    ]);
    expect(summary.sessions).toBe(40);
    expect(summary.pagesPerSession).toBe(2);
    expect(summary.scrollDepth).toBe(50);
    expect(summary.activeSeconds).toBe(40);
    expect(summary.signals.find((signal) => signal.metric === "DeadClickCount")).toMatchObject({ share: 0.1, count: 6 });
    expect(summary.breakdowns.devices).toEqual([
      { label: "Mobile", value: 26 },
      { label: "PC", value: 4 },
    ]);
    expect(summary.daily).toEqual([
      { day: "2026-12-07", sessions: 10 },
      { day: "2026-12-08", sessions: 30 },
    ]);
  });

  it("handles days with no traffic", () => {
    const empty: ClarityMetric[] = [
      { metricName: "Traffic", information: [{ totalSessionCount: 0, totalBotSessionCount: 0, distinctUserCount: 0, pagesPerSessionPercentage: null }] },
      { metricName: "ScrollDepth", information: [{ averageScrollDepth: null }] },
      { metricName: "PopularPages", information: [] },
    ];
    const summary = summarizeClarity([{ day: "2026-12-07", data: empty }]);
    expect(summary.sessions).toBe(0);
    expect(summary.scrollDepth).toBe(0);
    expect(summary.breakdowns.pages).toEqual([]);
  });
});
