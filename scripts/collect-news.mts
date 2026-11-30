// Collects the headlines for /news: the newest posts from the listed
// companies' own blogs (data/company-feeds.json) and a few industry sources
// (data/news-feeds.json), merged by lib/news-feed.ts, written to
// <out>/news/latest.json. The "Collect news" workflow runs it every three
// hours onto the "data" branch, so fetching hundreds of feeds costs the site
// nothing. Only a headline, a short excerpt and a link are kept.
//
//   node scripts/collect-news.mts <out-dir>     (default: ./.news)

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseFeed } from "../lib/feeds.ts";
import { mergeNews, type NewsEntry, type NewsFile } from "../lib/news-feed.ts";
import { newsTags } from "../lib/news.ts";

const OUT = process.argv[2] ?? ".news";
const CONCURRENCY = 16;
const TIMEOUT_MS = 8_000;
const MAX_BYTES = 3_000_000;
const HEADERS = {
  "user-agent": "Mozilla/5.0 (compatible; RemoteJobs/1.0; +https://remotejobs.ghayasuddin.net)",
  accept: "application/rss+xml,application/atom+xml,application/xml,text/xml;q=0.9,*/*;q=0.8",
};

type Source = { url: string; source: string | null; company: string | null };

const companyFeeds = (JSON.parse(readFileSync(new URL("../data/company-feeds.json", import.meta.url), "utf8")) as { feeds: Record<string, string> }).feeds;
const industryFeeds = (JSON.parse(readFileSync(new URL("../data/news-feeds.json", import.meta.url), "utf8")) as { feeds: { name: string; url: string }[] }).feeds;
const sources: Source[] = [
  ...industryFeeds.map((feed) => ({ url: feed.url, source: feed.name, company: null })),
  ...Object.entries(companyFeeds).map(([slug, url]) => ({ url, source: null, company: slug })),
];

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

async function read(source: Source): Promise<NewsEntry[]> {
  try {
    const response = await fetch(source.url, { headers: HEADERS, redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return [];
    const body = await response.text();
    if (body.length > MAX_BYTES) return [];
    return (parseFeed(body) ?? [])
      .filter((item) => item.date)
      .map((item) => ({
        title: item.title,
        url: item.url,
        site: host(item.url) || host(source.url),
        source: source.source,
        company: source.company,
        date: item.date!,
        excerpt: item.excerpt,
        tags: newsTags(item.title),
      }));
  } catch {
    return [];
  }
}

const started = Date.now();
const queue = [...sources];
const entries: NewsEntry[] = [];
let failed = 0;
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    for (let source = queue.shift(); source; source = queue.shift()) {
      const items = await read(source);
      if (items.length === 0) failed++;
      entries.push(...items);
    }
  }),
);

const items = mergeNews(entries, Date.now());
const file: NewsFile = { generatedAt: new Date().toISOString(), items };
mkdirSync(join(OUT, "news"), { recursive: true });
writeFileSync(join(OUT, "news", "latest.json"), `${JSON.stringify(file)}\n`);
const companies = new Set(items.map((item) => item.company).filter(Boolean)).size;
console.log(
  `News: ${items.length} items (${items.filter((item) => item.source).length} industry, ${companies} companies) from ${sources.length} feeds, ${failed} empty or failed, in ${Math.round((Date.now() - started) / 1000)}s.`,
);
