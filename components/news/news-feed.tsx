"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowUpRightIcon } from "lucide-react";
import { CompanyLogo } from "@/components/company/company-logo";
import { cn } from "@/lib/utils";

export type NewsItemView = {
  title: string;
  url: string;
  site: string;
  /** Who published it: the publication, or the company. */
  from: string;
  /** A domain for the logo: the company's, or the publication's site. */
  logo: string;
  date: string;
  excerpt: string | null;
  tags: { key: string; label: string }[];
  company: { slug: string; openRoles: number } | null;
  industry: boolean;
};

type Topic = { key: string; label: string; test: (item: NewsItemView) => boolean };

const TOPICS: Topic[] = [
  { key: "all", label: "All", test: () => true },
  { key: "hiring", label: "Hiring", test: (item) => item.tags.some((tag) => tag.key === "hiring") },
  { key: "layoffs", label: "Layoffs", test: (item) => item.tags.some((tag) => tag.key === "layoffs") },
  { key: "funding", label: "Funding", test: (item) => item.tags.some((tag) => tag.key === "funding" || tag.key === "ipo") },
  { key: "remote", label: "Remote policy", test: (item) => item.tags.some((tag) => tag.key === "remote") },
  { key: "acquisition", label: "Acquisitions", test: (item) => item.tags.some((tag) => tag.key === "acquisition") },
  { key: "industry", label: "Tech press", test: (item) => item.industry },
  { key: "companies", label: "Company blogs", test: (item) => !item.industry },
];

const PAGE = 40;
const number = new Intl.NumberFormat("en");
// Days in UTC, so the server's HTML and the browser agree.
const dayLabel = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const timeLabel = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });

function Item({ item }: { item: NewsItemView }) {
  return (
    <li className="relative grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-4 pb-8 last:pb-2">
      {/* The day's rail: a dot per story, joined by a hairline. */}
      <span aria-hidden className="absolute top-12 bottom-0 left-[1.375rem] w-px bg-border" />
      <CompanyLogo name={item.from} domain={item.logo} />
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
          {item.company ? (
            <Link href={`/company-profiles/${item.company.slug}`} className="font-semibold text-foreground underline-offset-4 hover:underline">
              {item.from}
            </Link>
          ) : (
            <span className="font-semibold text-foreground">{item.from}</span>
          )}
          {/* Feeds that give only a date say midnight; no time is better than a wrong one. */}
          {!item.date.includes("T00:00:00") && (
            <>
              <span aria-hidden>·</span>
              <time dateTime={item.date}>{timeLabel.format(new Date(item.date))} UTC</time>
            </>
          )}
        </p>
        <h3 className="mt-1 text-lg leading-snug font-semibold text-pretty">
          <a href={item.url} target="_blank" rel="noopener noreferrer" className="group underline-offset-4 outline-none hover:underline focus-visible:underline">
            {item.title}
            <ArrowUpRightIcon className="ml-1 inline size-4 -translate-y-0.5 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-1" aria-hidden />
            <span className="sr-only"> (on {item.site}, opens in a new tab)</span>
          </a>
        </h3>
        {item.excerpt && <p className="mt-1.5 line-clamp-3 max-w-[40rem] text-pretty text-foreground/80">{item.excerpt}</p>}
        {(item.tags.length > 0 || (item.company && item.company.openRoles > 0)) && (
          <p className="mt-2.5 flex flex-wrap items-center gap-2 text-sm">
            {item.tags.map((tag) => (
              <span key={tag.key} className="inline-flex h-6 items-center rounded-full bg-secondary px-2.5 text-xs font-semibold text-secondary-foreground">
                {tag.label}
              </span>
            ))}
            {item.company && item.company.openRoles > 0 && (
              <Link href={`/company-profiles/${item.company.slug}`} className="inline-flex h-6 items-center gap-1.5 rounded-full bg-hiring px-2.5 text-xs font-semibold text-hiring-foreground">
                <span aria-hidden className="size-1.5 rounded-full bg-sun" />
                Hiring · {number.format(item.company.openRoles)} remote {item.company.openRoles === 1 ? "role" : "roles"}
              </Link>
            )}
          </p>
        )}
      </div>
    </li>
  );
}

/**
 * The news as a timeline, a day at a time, with topic chips that filter it
 * (kept in ?topic= so a filtered view can be shared). Every headline opens
 * the article on its own site.
 */
const onPopState = (change: () => void) => {
  addEventListener("popstate", change);
  return () => removeEventListener("popstate", change);
};
const topicInUrl = () => new URLSearchParams(location.search).get("topic");

export function NewsFeed({ items }: { items: NewsItemView[] }) {
  // A shared link's ?topic= applies once the page is running (the server's HTML shows everything); a chip picked here wins.
  const fromUrl = useSyncExternalStore(onPopState, topicInUrl, () => null);
  const [picked, setPicked] = useState<string | null>(null);
  const topic = [picked, fromUrl].find((key) => key && TOPICS.some((t) => t.key === key)) ?? "all";
  const [shown, setShown] = useState(PAGE);

  const pick = (key: string) => {
    setPicked(key);
    setShown(PAGE);
    const url = new URL(location.href);
    if (key === "all") url.searchParams.delete("topic");
    else url.searchParams.set("topic", key);
    history.replaceState(history.state, "", url);
  };

  const counts = useMemo(() => Object.fromEntries(TOPICS.map((t) => [t.key, items.filter(t.test).length])), [items]);
  const current = TOPICS.find((t) => t.key === topic) ?? TOPICS[0];
  const filtered = items.filter(current.test);
  const visible = filtered.slice(0, shown);
  const days = new Map<string, NewsItemView[]>();
  for (const item of visible) {
    const day = item.date.slice(0, 10);
    days.set(day, [...(days.get(day) ?? []), item]);
  }

  return (
    <div>
      <div role="group" aria-label="Show news about" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {TOPICS.filter((t) => counts[t.key] > 0).map((t) => (
          <button
            key={t.key}
            type="button"
            aria-pressed={topic === t.key}
            onClick={() => pick(t.key)}
            className={cn(
              "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors duration-150 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              topic === t.key ? "border-transparent bg-secondary text-secondary-foreground" : "hover:bg-muted dark:border-white/[0.08]",
            )}
          >
            {t.label}
            <span className="text-muted-foreground tabular-nums">{number.format(counts[t.key])}</span>
          </button>
        ))}
      </div>

      <div className="mt-8 space-y-10">
        {[...days].map(([day, list]) => (
          <section key={day} aria-labelledby={`day-${day}`}>
            <h2 id={`day-${day}`} className="sticky top-14 z-10 -mx-4 mb-4 bg-background/95 px-4 py-2 text-sm font-bold backdrop-blur-sm md:top-16 sm:mx-0 sm:px-0">
              {dayLabel.format(new Date(`${day}T00:00:00Z`))}
            </h2>
            <ol className="grid">
              {list.map((item) => (
                <Item key={item.url} item={item} />
              ))}
            </ol>
          </section>
        ))}
      </div>

      {filtered.length > shown && (
        <button
          type="button"
          onClick={() => setShown((count) => count + PAGE)}
          className="mt-6 inline-flex h-11 items-center rounded-full border px-5 text-sm font-medium transition-colors duration-150 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 dark:border-white/[0.08]"
        >
          Show {number.format(Math.min(PAGE, filtered.length - shown))} more
        </button>
      )}
    </div>
  );
}
