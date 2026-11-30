import type { Metadata } from "next";
import { ArrowUpRightIcon } from "lucide-react";
import { CompanyLogo } from "@/components/company/company-logo";
import { NewsFeed, type NewsItemView } from "@/components/news/news-feed";
import { surface } from "@/components/ui/surface";
import { getExploreData } from "@/lib/data/explore-data";
import { getNews } from "@/lib/data/news";
import { formatDate } from "@/lib/format";
import { NEWS_TAGS, type NewsTag } from "@/lib/news";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/site";
import { cn } from "@/lib/utils";

const title = "Remote work and tech hiring news";
const description =
  "Headlines from the remote-friendly companies on RemoteJobs and from the tech press: hiring, layoffs, funding and remote policy, updated every three hours. Read each story on its own site.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/news" },
  openGraph: { ...OG_BASE, title, description, url: "/news", images: [DEFAULT_OG_IMAGE] },
};

/** About this many go into the page (all the press, then company posts); the timeline shows them 40 at a time. */
const LIMIT = 240;
const DAY_MS = 86_400_000;

export default async function NewsPage() {
  const [news, explore] = await Promise.all([getNews(), getExploreData()]);
  const companies = new Map(explore.companies.map((company) => [company.slug, company]));

  // Every story from the press (there are few), and the newest company posts up to the limit.
  const press = news.items.filter((entry) => entry.company === null);
  const posts = news.items.filter((entry) => entry.company !== null).slice(0, Math.max(0, LIMIT - press.length));
  const chosen = [...press, ...posts].sort((a, b) => b.date.localeCompare(a.date));
  const items: NewsItemView[] = chosen.flatMap((entry) => {
    const company = entry.company ? companies.get(entry.company) : undefined;
    // A company that has left the list since the headlines were collected is dropped.
    if (entry.company && !company) return [];
    return [
      {
        title: entry.title,
        url: entry.url,
        site: entry.site,
        from: company?.name ?? entry.source ?? entry.site,
        logo: company?.domain ?? entry.site,
        date: entry.date,
        excerpt: entry.excerpt,
        tags: entry.tags.filter((tag): tag is NewsTag => tag in NEWS_TAGS).map((tag) => ({ key: tag, label: NEWS_TAGS[tag] })),
        company: company ? { slug: company.slug, openRoles: explore.hiring[company.slug]?.remote ?? 0 } : null,
        industry: entry.company === null,
      },
    ];
  });

  // The lead: the newest story from the tech press in the last week, else the newest about hiring, layoffs,
  // funding or remote work, else the newest of all.
  const weekAgo = new Date(news.generatedAt ? Date.parse(news.generatedAt) - 7 * DAY_MS : 0).toISOString();
  const lead = items.find((item) => item.industry && item.date >= weekAgo) ?? items.find((item) => item.tags.length > 0) ?? items[0];
  const rest = items.filter((item) => item !== lead);

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6 pb-12 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">News</h1>
      <p className="mt-2 max-w-[40rem] leading-relaxed text-foreground/85">
        Headlines from the companies on RemoteJobs and from the tech press, about hiring, layoffs, funding, remote work and what these companies
        build. Every story opens on its own site.
      </p>
      {news.generatedAt && (
        <p className="mt-2 text-xs text-muted-foreground">
          Last collected <time dateTime={news.generatedAt}>{formatDate(news.generatedAt)}</time>; new headlines every three hours.
        </p>
      )}

      {!lead ? (
        <p className="mt-8 rounded-3xl border border-dashed px-6 py-10 text-center text-muted-foreground">
          The first headlines are being collected. Check back in a few hours.
        </p>
      ) : (
        <>
          <article className={cn(surface, "mt-8 p-6 sm:p-8")}>
            <p className="flex items-center gap-3 text-sm text-muted-foreground">
              <CompanyLogo name={lead.from} domain={lead.logo} size="xs" />
              <span className="font-semibold text-foreground">{lead.from}</span>
              <span aria-hidden>·</span>
              <time dateTime={lead.date}>{formatDate(lead.date)}</time>
            </p>
            <h2 className="mt-4 text-2xl leading-tight font-extrabold tracking-[-0.02em] text-balance sm:text-3xl">
              <a href={lead.url} target="_blank" rel="noopener noreferrer" className="group underline-offset-4 outline-none hover:underline focus-visible:underline">
                {lead.title}
                <ArrowUpRightIcon className="ml-1.5 inline size-6 -translate-y-0.5 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-1" aria-hidden />
                <span className="sr-only"> (on {lead.site}, opens in a new tab)</span>
              </a>
            </h2>
            {lead.excerpt && <p className="mt-3 max-w-[40rem] text-lg leading-relaxed text-pretty text-foreground/80">{lead.excerpt}</p>}
            {lead.tags.length > 0 && (
              <p className="mt-4 flex flex-wrap gap-2">
                {lead.tags.map((tag) => (
                  <span key={tag.key} className="inline-flex h-6 items-center rounded-full bg-secondary px-2.5 text-xs font-semibold text-secondary-foreground">
                    {tag.label}
                  </span>
                ))}
              </p>
            )}
          </article>

          <div className="mt-10">
            <NewsFeed items={rest} />
          </div>
        </>
      )}

      <p className="mt-14 max-w-[40rem] text-sm leading-relaxed text-muted-foreground">
        We show each story’s headline and the first lines of its own summary, and link to it; the articles belong to their publishers. Company
        stories come from the blogs of companies on the list, kept when they’re about tech or work.
      </p>
    </div>
  );
}
