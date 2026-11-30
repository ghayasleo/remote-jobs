import { describe, expect, it } from "vitest";
import { annualUsd, isPlausibleAnnual, midpoint, parsePayText, salaryCategories, salaryFaqs, salaryStats, usd, usdRange, type SalaryRole } from "@/lib/salaries";

const role = (min: number | null, max: number | null, category: SalaryRole["category"] = "engineering"): SalaryRole => ({
  company: "acme",
  companyName: "Acme",
  id: `${min}-${max}`,
  title: "Engineer",
  location: "Remote - US",
  category,
  min,
  max,
});

describe("salary helpers", () => {
  it("rejects ranges that can't be annual", () => {
    expect(isPlausibleAnnual(120_000, 160_000)).toBe(true);
    expect(isPlausibleAnnual(8_000, 9_000)).toBe(false);
    expect(isPlausibleAnnual(null, null)).toBe(false);
  });

  it("takes a range's middle, or its one end", () => {
    expect(midpoint(role(100_000, 150_000))).toBe(125_000);
    expect(midpoint(role(null, 90_000))).toBe(90_000);
  });

  it("formats compact US-dollar ranges", () => {
    expect(usd(145_400)).toBe("$145K");
    expect(usdRange(role(120_000, 160_000))).toBe("$120K–$160K");
    expect(usdRange(role(150_000, 150_000))).toBe("$150K");
  });

  it("summarises ranges", () => {
    const roles = [role(100_000, 140_000), role(120_000, 160_000), role(140_000, 180_000)];
    const stats = salaryStats(roles);
    expect(stats.count).toBe(3);
    expect(stats.medianMin).toBe(120_000);
    expect(stats.medianMax).toBe(160_000);
    expect(stats.medianMid).toBe(140_000);
  });

  it("only ranks kinds of work with enough ranges", () => {
    const roles = [...Array(5).fill(role(150_000, 200_000)), ...Array(4).fill(role(90_000, 110_000, "sales"))];
    expect(salaryCategories(roles).map((c) => c.key)).toEqual(["engineering"]);
  });

  it("answers what remote jobs pay, from the numbers", () => {
    const roles = [role(100_000, 140_000), role(120_000, 160_000), role(140_000, 180_000)];
    const [first] = salaryFaqs({ label: "Engineering", stats: salaryStats(roles), top: roles, asOf: "Nov 18, 2026" });
    expect(first.question).toBe("How much do remote engineering jobs pay?");
    expect(first.answer).toContain("$120K–$160K a year");
  });

  it("reads pay from board text", () => {
    expect(parsePayText("$130K – $290K • Offers Equity")).toEqual({ min: 130_000, max: 290_000, currency: "USD", unit: "YEAR" });
    expect(parsePayText("$267,551 – $292,583 • Offers Bonus")).toEqual({ min: 267_551, max: 292_583, currency: "USD", unit: "YEAR" });
    expect(parsePayText("$126K – $214.9K")).toEqual({ min: 126_000, max: 214_900, currency: "USD", unit: "YEAR" });
    expect(parsePayText("$199K • L3 Manager level")).toEqual({ min: 199_000, max: 199_000, currency: "USD", unit: "YEAR" });
    expect(parsePayText("CA$200K – CA$250K • Offers Equity")?.currency).toBe("CAD");
    expect(parsePayText("£110K – £115.1K")?.currency).toBe("GBP");
    expect(parsePayText("HUF\u00a01.9M – HUF\u00a02.1M per month")).toEqual({ min: 1_900_000, max: 2_100_000, currency: "HUF", unit: "MONTH" });
    expect(parsePayText("$140 – $160 per hour")?.unit).toBe("HOUR");
    expect(parsePayText("Competitive")).toBeNull();
  });

  it("keeps only believable annual US-dollar ranges", () => {
    expect(annualUsd({ pay: null, salary: "$130K – $290K • Offers Equity" })).toEqual({ min: 130_000, max: 290_000 });
    expect(annualUsd({ pay: null, salary: "$140 – $160 per hour" })).toBeNull();
    expect(annualUsd({ pay: null, salary: "CA$200K – CA$250K" })).toBeNull();
  });
});

describe("salary charts", () => {
  let next = 0;
  const at = (mid: number, location = "Remote - US", company = `co-${next++ % 3}`): SalaryRole => ({ ...role(mid - 10_000, mid + 10_000), id: `${mid}-${location}-${next}`, location, company });

  it("buckets midpoints like a ruler, empty steps kept, the top 2% in one open-ended bucket", async () => {
    const { salaryHistogram } = await import("@/lib/salaries");
    const roles = [...Array.from({ length: 98 }, (_, i) => at(100_000 + (i % 4) * 30_000)), at(600_000), at(900_000)];
    const buckets = salaryHistogram(roles);
    // Steps with nothing in them stay: $100k and $160k leave $125k–$150k (and $175k–$200k) empty.
    expect(salaryHistogram([at(100_000), at(160_000)]).map((bucket) => bucket.count)).toEqual([1, 0, 1, 0]);
    expect(buckets[0]).toEqual({ from: 100_000, to: 125_000, count: 25 });
    // 130k, 160k and 190k land in their own steps. The 98th percentile (~$198k) rounds up to a $200k cap,
    // and the two very high ranges share the open-ended bucket from there.
    expect(buckets.map((bucket) => bucket.from)).toEqual([100_000, 125_000, 150_000, 175_000, 200_000]);
    expect(buckets.at(-1)).toEqual({ from: 200_000, to: null, count: 2 });
    expect(buckets.reduce((sum, bucket) => sum + bucket.count, 0)).toBe(100);
    expect(salaryHistogram([])).toEqual([]);
  });

  it("splits pay by where roles are open, counting a role in each region it names", async () => {
    const { salaryByRegion } = await import("@/lib/salaries");
    const roles = [
      ...Array.from({ length: 5 }, () => at(200_000, "Remote - US")),
      ...Array.from({ length: 5 }, () => at(120_000, "Remote, Europe")),
      ...Array.from({ length: 4 }, () => at(150_000, "Worldwide")),
      at(160_000, "Remote - US or Europe"),
    ];
    const regions = salaryByRegion(roles);
    expect(regions.map((region) => [region.key, region.count])).toEqual([
      ["us-canada", 6],
      ["europe", 6],
    ]);
  });

  it("never lets one company's postings stand for a region", async () => {
    const { salaryByRegion } = await import("@/lib/salaries");
    const one = Array.from({ length: 11 }, (_, i) => at(150_000 + i * 10_000, "Americas", "revenuecat"));
    expect(salaryByRegion(one).map((region) => region.key)).toEqual([]);
  });
});
