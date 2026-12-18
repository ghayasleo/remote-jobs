import Link from "next/link";
import { ArrowUpRightIcon } from "lucide-react";
import { CookieChoicesButton } from "@/components/analytics/cookie-choices-button";
import { Wordmark } from "@/components/brand/logo";
import { UPSTREAM_REPO_URL } from "@/lib/data/companies";
import { topicCopy, topicPath, type Topic } from "@/lib/landing";
import { CV_MAKER_ENABLED } from "@/lib/features";
import { MAKER } from "@/lib/maker";
import { BLUESKY_URL, REPOSITORY_URL } from "@/lib/site";
import { MAIN_ITEMS, MORE_GROUPS } from "./nav-items";
import { FooterWordmark } from "./footer-wordmark";

type Group = { title: string; links: { href: string; label: string }[] };

const linkClass = "text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground";

// Big, stable region and stack pages, linked from every page. A fixed list:
// the footer is in every page's render, so it must not wait on live data.
const POPULAR: Topic[] = [
  { region: "worldwide" },
  { region: "europe" },
  { region: "americas" },
  { stack: "javascript" },
  { stack: "python" },
  { stack: "go" },
];

const external = [
  { href: BLUESKY_URL, label: "Bluesky" },
  { href: REPOSITORY_URL, label: "GitHub" },
];

/**
 * The site footer: the brand and what it is, four columns of links, a slim
 * closing line, and the wordmark set huge and faint as the page's last word.
 */
export function SiteFooter() {
  const groups: Group[] = [
    {
      title: "Find work",
      links: [
        ...MAIN_ITEMS.filter(({ href }) => href !== "/dashboard").map(({ href, label }) => ({ href, label: href === "/jobs" ? "Remote jobs" : label })),
        ...(MORE_GROUPS.find((group) => group.title === "Find work")?.items ?? []).map(({ href, label }) => ({ href, label })),
      ],
    },
    {
      title: "The market",
      links: (MORE_GROUPS.find((group) => group.title === "The market")?.items ?? []).map(({ href, label }) => ({ href, label })),
    },
    { title: "Popular", links: POPULAR.map((topic) => ({ href: topicPath(topic), label: topicCopy(topic).searchTitle })) },
    {
      title: "RemoteJobs",
      links: [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/ai", label: "Use with AI" },
        { href: "/suggest", label: "Suggest a company" },
        { href: "/about", label: "About" },
      ],
    },
  ];

  return (
    // Phones get the app-style tab bar and More sheet instead.
    <footer className="site-footer relative hidden overflow-hidden md:block">
      <div className="mx-auto max-w-6xl px-6 pt-16">
        <div className="grid grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))] gap-x-8">
          <div className="max-w-xs">
            <Link href="/" className="-mx-1 inline-block rounded-lg px-1 py-1">
              <Wordmark />
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Remote-friendly tech companies and the roles they’re hiring for, read straight from their own job boards every
              hour. Companies from the community-run{" "}
              <a href={UPSTREAM_REPO_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground hover:underline">
                remoteintech/remote-jobs
                <span className="sr-only"> (opens in a new tab)</span>
              </a>{" "}
              list, and others found through their own job boards.
            </p>
            <ul className="mt-6 flex gap-2">
              {external.map(({ href, label }) => (
                <li key={href}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1 rounded-full bg-card px-3.5 text-sm font-medium ring-1 ring-black/[0.06] transition-colors duration-150 hover:text-primary dark:bg-white/[0.04] dark:ring-white/[0.08]"
                  >
                    {label}
                    <ArrowUpRightIcon className="size-3.5 text-muted-foreground" aria-hidden />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          {groups.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h2 className="text-sm font-semibold">{title}</h2>
              <ul className="mt-4 space-y-3">
                {links.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href} className={linkClass}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm text-muted-foreground">
          <p>
            © RemoteJobs · Built by{" "}
            <a href={MAKER.portfolio} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground hover:underline">
              {MAKER.name}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
          <p className="flex items-center gap-5">
            <Link href="/privacy" className={linkClass}>
              Privacy
            </Link>
            <Link href="/terms" className={linkClass}>
              Terms
            </Link>
            {CV_MAKER_ENABLED && (
              <Link href="/terms#paid-plans" className={linkClass}>
                Refunds
              </Link>
            )}
            <CookieChoicesButton className={linkClass} />
          </p>
        </div>
      </div>

      {/* The wordmark as the page's last word, as wide as the page's content. */}
      <FooterWordmark />
    </footer>
  );
}
