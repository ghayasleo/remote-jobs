import "server-only";

import { readFile } from "node:fs/promises";
import { cacheLife, cacheTag } from "next/cache";
import type { NewsFile } from "@/lib/news-feed";

// Written every three hours by the "Collect news" workflow onto the data branch.
const NEWS_URL = "https://raw.githubusercontent.com/ghayasleo/remote-jobs/data/news/latest.json";

/** The /news headlines, newest first; empty when the file can't be read yet. */
export async function getNews(): Promise<NewsFile> {
  "use cache";
  cacheTag("news");
  try {
    // In development, a local run of the collector (node scripts/collect-news.mts, into .news/) wins.
    if (process.env.NODE_ENV === "development") {
      const local = await readFile(".news/news/latest.json", "utf8").catch(() => null);
      if (local) {
        cacheLife("minutes");
        return JSON.parse(local) as NewsFile;
      }
    }
    const response = await fetch(NEWS_URL, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`News ${response.status}`);
    const file = (await response.json()) as NewsFile;
    cacheLife("hours");
    return file;
  } catch {
    // Try again soon rather than keeping an empty page for hours.
    cacheLife("minutes");
    return { generatedAt: "", items: [] };
  }
}
