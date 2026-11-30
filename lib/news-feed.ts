// The site's news hub (/news): headlines from the listed companies' own blogs
// and a few industry sources, merged into one list. Pure and free of path
// aliases, so scripts/collect-news.mts can run it with Node and tests can
// check the rules. Only a headline, a short excerpt and a link are kept: the
// articles stay on their own sites.

export type NewsEntry = {
  title: string;
  url: string;
  /** The article's host, without "www.". */
  site: string;
  /** The publication's name for industry sources; null for a company's own blog. */
  source: string | null;
  /** The listed company whose blog it came from, if any. */
  company: string | null;
  date: string;
  excerpt: string | null;
  tags: string[];
};

export type NewsFile = { generatedAt: string; items: NewsEntry[] };

const DAY_MS = 86_400_000;
export const NEWS_DAYS = 30;
export const NEWS_MAX = 400;
/** No one source floods the page: a few a day, and a cap over the month (industry sources, picked for relevance, get more). */
export const PER_SOURCE_PER_DAY = 2;
export const PER_COMPANY = 4;
export const PER_INDUSTRY = 20;

// Company blogs also post recipes, cartoons and trade-show lists. A company
// post is kept when its headline or excerpt is about tech or work.
const WORK_NEWS = new RegExp(
  `(?:^|[^a-z])(?:${[
    "engineer\\w*", "developers?", "software", "code", "coding", "programming", "open[- ]source", "apis?", "sdks?", "cloud", "kubernetes", "docker",
    "devops", "databases?", "data", "ai", "llms?", "machine learning", "models?", "agents?", "security", "vulnerabilit\\w*", "privacy", "infrastructure",
    "platform", "release[sd]?", "launch\\w*", "introducing", "announcing", "features?", "product\\w*", "startups?", "funding", "raises?", "raised",
    "series [a-f]", "acqui\\w*", "hiring", "hires?", "careers?", "interviews?", "remote", "layoffs?", "ceo", "cto", "leadership",
    "web", "apps?", "mobile", "ios", "android", "javascript", "typescript", "python", "rust", "golang", "react", "frontend", "backend", "design systems?",
    "ux", "saas", "analytics", "observability", "incidents?", "outages?", "latency", "scal\\w*", "architecture", "git\\w*", "deploy\\w*",
    "testing", "crypto", "blockchain", "fintech", "payments?", "compliance", "automation", "workflows?",
  ].join("|")})(?![a-z])`,
  "i",
);

/** Whether a company post is about tech or work (industry sources are picked for that already). */
export const isWorkNews = (entry: Pick<NewsEntry, "title" | "excerpt" | "tags">) => entry.tags.length > 0 || WORK_NEWS.test(`${entry.title} ${entry.excerpt ?? ""}`);

/** The same story whatever the tracking parameters, trailing slash or "www.". */
export const sameStory = (url: string) => url.replace(/[?#].*$/, "").replace(/\/+$/, "").replace(/^https?:\/\/(www\.)?/, "").toLowerCase();

/**
 * One list from every source: the last 30 days only (undated items can't be
 * placed), company posts only when they're about tech or work, one entry per
 * story, newest first, with per-source caps applied from the newest down.
 * Company posts stop at NEWS_MAX; the few industry sources always make it in.
 */
export function mergeNews(entries: NewsEntry[], now: number): NewsEntry[] {
  const since = new Date(now - NEWS_DAYS * DAY_MS).toISOString();
  const future = new Date(now + DAY_MS).toISOString();
  const seen = new Set<string>();
  const perSource = new Map<string, number>();
  const perDay = new Map<string, number>();
  const out: NewsEntry[] = [];
  let companyPosts = 0;
  for (const entry of [...entries].sort((a, b) => b.date.localeCompare(a.date))) {
    if (!entry.date || entry.date < since || entry.date > future) continue;
    if (entry.company && (companyPosts >= NEWS_MAX || !isWorkNews(entry))) continue;
    const story = sameStory(entry.url);
    if (seen.has(story)) continue;
    const source = entry.company ?? entry.source ?? entry.site;
    const day = `${source}|${entry.date.slice(0, 10)}`;
    const cap = entry.company ? PER_COMPANY : PER_INDUSTRY;
    if ((perSource.get(source) ?? 0) >= cap || (perDay.get(day) ?? 0) >= PER_SOURCE_PER_DAY) continue;
    seen.add(story);
    perSource.set(source, (perSource.get(source) ?? 0) + 1);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
    out.push(entry);
    if (entry.company) companyPosts++;
  }
  return out;
}
