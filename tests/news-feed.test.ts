import { describe, expect, it } from "vitest";
import { excerptOf, parseFeed } from "@/lib/feeds";
import { PER_COMPANY, isWorkNews, mergeNews, type NewsEntry } from "@/lib/news-feed";

describe("excerptOf", () => {
  it("keeps a short summary as it is, in plain text", () => {
    expect(excerptOf("<p>Canva is cutting <b>1,200</b> jobs as growth slows.</p>")).toBe("Canva is cutting 1,200 jobs as growth slows.");
  });

  it("drops the tails blogs add and cuts at a sentence", () => {
    const long = `${"We rebuilt our deploy pipeline from scratch this quarter. ".repeat(3)}It now ships in minutes rather than hours, which changed how often we release. The post How we ship appeared first on Acme Blog.`;
    const excerpt = excerptOf(long)!;
    expect(excerpt.length).toBeLessThanOrEqual(200);
    expect(excerpt.endsWith(".")).toBe(true);
    expect(excerpt).not.toContain("appeared first");
  });

  it("never skips the opening when an abbreviation ends a word early", () => {
    const excerpt = excerptOf(`Find the biggest trade shows in the U.S. and abroad with dates and locations. ${"More detail follows here. ".repeat(10)}`)!;
    expect(excerpt.startsWith("Find the biggest")).toBe(true);
  });

  it("cuts a single long sentence at a word, with an ellipsis", () => {
    const excerpt = excerptOf(`An unusually long opening sentence ${"that keeps going ".repeat(20)}without a stop`)!;
    expect(excerpt.length).toBeLessThanOrEqual(200);
    expect(excerpt.endsWith("…")).toBe(true);
  });

  it("decodes entities, even escaped twice, and skips summaries that only repeat the title", () => {
    expect(excerptOf("&lt;p&gt;Remote work isn&amp;#8217;t going anywhere, says the survey of 2,000 managers.&lt;/p&gt;")).toBe(
      "Remote work isn’t going anywhere, says the survey of 2,000 managers.",
    );
    expect(excerptOf("Short", "Short")).toBeNull();
    expect(excerptOf("An article created on 2026-11-30 15:27:20 by the editors of the journal")).toBeNull();
  });

  it("is read from RSS descriptions and Atom summaries", () => {
    const rss = `<rss><channel><item><title>Hiring 50 engineers</title><link>https://a.example/p</link><pubDate>Mon, 30 Nov 2026 10:00:00 GMT</pubDate><description><![CDATA[<p>We are hiring fifty remote engineers across Europe this winter.</p>]]></description></item></channel></rss>`;
    expect(parseFeed(rss)![0].excerpt).toBe("We are hiring fifty remote engineers across Europe this winter.");
    const atom = `<feed><entry><title>Funding</title><link href="https://b.example/f"/><updated>2026-11-29T10:00:00Z</updated><summary>Our Series B lets us double the remote team next year.</summary></entry></feed>`;
    expect(parseFeed(atom)![0].excerpt).toBe("Our Series B lets us double the remote team next year.");
  });
});

describe("mergeNews", () => {
  const now = Date.parse("2026-12-01T12:00:00Z");
  const entry = (n: number, overrides: Partial<NewsEntry> = {}): NewsEntry => ({
    title: `Story ${n}: our new data platform`,
    url: `https://acme.example/blog/${n}`,
    site: "acme.example",
    source: null,
    company: "acme",
    date: new Date(now - n * 3_600_000 * 13).toISOString(),
    excerpt: null,
    tags: [],
    ...overrides,
  });

  it("keeps the last 30 days, newest first, one entry per story", () => {
    const merged = mergeNews(
      [entry(1), entry(2, { url: "https://www.acme.example/blog/1/?utm_source=rss" }), entry(3, { date: "2026-10-01T00:00:00Z", company: "b" })],
      now,
    );
    expect(merged.map((e) => e.url)).toEqual(["https://acme.example/blog/1"]);
  });

  it("caps each company, and each source per day, so no blog floods the page", () => {
    const many = Array.from({ length: 30 }, (_, i) => entry(i + 1));
    const merged = mergeNews(many, now);
    expect(merged).toHaveLength(PER_COMPANY);
    const perDay = new Map<string, number>();
    for (const e of merged) perDay.set(e.date.slice(0, 10), (perDay.get(e.date.slice(0, 10)) ?? 0) + 1);
    expect(Math.max(...perDay.values())).toBeLessThanOrEqual(2);
  });

  it("lets industry sources through more often than a single company", () => {
    const industry = Array.from({ length: 30 }, (_, i) => entry(i + 1, { company: null, source: "TechCrunch", site: "techcrunch.com", url: `https://techcrunch.com/${i}` }));
    expect(mergeNews(industry, now).length).toBeGreaterThan(PER_COMPANY);
  });
});

describe("isWorkNews", () => {
  it("keeps company posts about tech or work and drops the rest", () => {
    const post = (title: string, excerpt: string | null = null, tags: string[] = []) => ({ title, excerpt, tags });
    expect(isWorkNews(post("How we cut our Kubernetes bill in half"))).toBe(true);
    expect(isWorkNews(post("We're hiring", null, ["hiring"]))).toBe(true);
    expect(isWorkNews(post("A note from our new CEO"))).toBe(true);
    expect(isWorkNews(post("What Is Doomed Yaoi & Which Couples Are Most Popular?"))).toBe(false);
    expect(isWorkNews(post("32 Old-School Cartoon Characters We Still Love"))).toBe(false);
    expect(isWorkNews(post("2027 Trucking Conferences & Trade Shows Fleet Managers Should Attend", "With dates, locations and where to meet the Fleetio team in the U.S."))).toBe(false);
  });
});
