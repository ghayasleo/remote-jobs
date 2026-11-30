import { describe, expect, it } from "vitest";
import { toWhole } from "@/lib/chart";
import { seniorityOf } from "@/lib/seniority";
import { treemap } from "@/lib/treemap";

describe("seniorityOf", () => {
  it.each([
    ["Senior Software Engineer", "senior"],
    ["Sr. Data Analyst, Compliance", "senior"],
    ["Senior Staff Engineer", "staff"],
    ["Principal Database Engineer", "staff"],
    ["Engineering Manager, Security", "management"],
    ["Senior Engineering Manager", "management"],
    ["Associate Director, Finance", "management"],
    ["VP, Communication", "management"],
    ["Head of Sales", "management"],
    ["Senior Product Manager, Analytics", "senior"],
    ["Product Manager", "unstated"],
    ["Tech Lead, Payments", "lead"],
    ["Lead Generation Specialist", "unstated"],
    ["Software Engineering Intern (Summer 2027)", "intern"],
    ["Junior Frontend Developer", "junior"],
    ["Associate Product Manager", "junior"],
    ["Software Engineer I", "junior"],
    ["Software Engineer II", "unstated"],
    ["Software Engineer III", "senior"],
    ["I/O Platform Engineer", "unstated"],
    ["Full Stack Engineer", "unstated"],
  ])("%s → %s", (title, level) => {
    expect(seniorityOf(title)).toBe(level);
  });
});

describe("toWhole", () => {
  it("rounds shares to whole cells that add up exactly", () => {
    expect(toWhole([1, 1, 1])).toEqual([34, 33, 33]);
    expect(toWhole([2410, 0, 7]).reduce((a, b) => a + b, 0)).toBe(100);
    expect(toWhole([0, 0])).toEqual([0, 0]);
  });
});

describe("treemap", () => {
  it("fills the box with one tile per value, areas in proportion", () => {
    const values = [6, 6, 4, 3, 2, 2, 1];
    const tiles = treemap(values, (v) => v, 6, 4);
    expect(tiles).toHaveLength(values.length);
    const area = tiles.reduce((sum, t) => sum + t.width * t.height, 0);
    expect(area).toBeCloseTo(24);
    for (const tile of tiles) {
      expect(tile.width * tile.height).toBeCloseTo(tile.item);
      expect(tile.x).toBeGreaterThanOrEqual(-1e-9);
      expect(tile.y).toBeGreaterThanOrEqual(-1e-9);
      expect(tile.x + tile.width).toBeLessThanOrEqual(6 + 1e-9);
      expect(tile.y + tile.height).toBeLessThanOrEqual(4 + 1e-9);
    }
  });

  it("drops zero values and handles an empty list", () => {
    expect(treemap([0, 5], (v) => v, 10, 10)).toHaveLength(1);
    expect(treemap([], (v: number) => v, 10, 10)).toEqual([]);
  });
});

describe("field guide numbers", () => {
  it("counts where people can apply from", async () => {
    const { applyFrom } = await import("@/lib/field-guide");
    const rows = applyFrom([{ location: "Worldwide" }, { location: "Remote - US" }, { location: "Remote, Europe" }, { location: "US or Europe" }, { location: "Remote" }]);
    expect(Object.fromEntries(rows.map((row) => [row.key, row.count]))).toEqual({ worldwide: 1, "us-canada": 1, europe: 1, several: 1, unstated: 1 });
    expect(rows[0].label).toBe("Open worldwide");
  });

  it("counts postings by weekday in UTC, Monday first, inside the window", async () => {
    const { postingWeekdays } = await import("@/lib/field-guide");
    const now = Date.parse("2026-11-30T12:00:00Z"); // a Monday
    const days = postingWeekdays([{ postedAt: "2026-11-24T08:00:00Z" }, { postedAt: "2026-11-24T23:00:00Z" }, { postedAt: "2026-11-29T00:00:00Z" }, { postedAt: "2026-09-01T00:00:00Z" }, { postedAt: null }], now);
    expect(days.map((d) => d.count)).toEqual([0, 2, 0, 0, 0, 0, 1]);
  });

  it("measures how long closed roles were open, skipping unknown starts", async () => {
    const { roleLifetimes, lifetimeSummary } = await import("@/lib/field-guide");
    const lifetimes = roleLifetimes([
      { date: "2026-11-18", baseline: true, closed: [], opened: [{ company: "a", id: "1", postedAt: "2026-11-08T10:00:00Z" }, { company: "a", id: "2", postedAt: null }] },
      { date: "2026-11-20", baseline: false, closed: ["a/2"], opened: [{ company: "b", id: "3", postedAt: null }] },
      { date: "2026-11-25", baseline: false, closed: ["a/1", "b/3", "z/9"], opened: [] },
    ]);
    // a/1: posted Nov 8, closed Nov 25 → 17. a/2: baseline without a date → skipped. b/3: first seen Nov 20 → 5. z/9: never seen → skipped.
    expect(lifetimes.sort((x, y) => x - y)).toEqual([5, 17]);
    const summary = lifetimeSummary(lifetimes);
    expect(summary).toMatchObject({ count: 2, median: 5, enough: false });
    expect(summary.buckets.map((b) => b.count)).toEqual([1, 0, 1, 0, 0]);
  });
});
