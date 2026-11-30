import type { Metadata } from "next";
import Link from "next/link";
import { getWeeklyPosts } from "@/lib/data/bluesky";
import { getWeeklyReports } from "@/lib/data/weekly";
import { BLUESKY_URL, DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/site";
import { weekLabel, weeklyPath } from "@/lib/weekly";

const number = new Intl.NumberFormat("en");
const title = "Weekly reports on remote tech hiring";
const description = "Every week: how many remote roles opened and closed, who hired most, what kind of work and the best-paid new roles.";

export async function generateMetadata(): Promise<Metadata> {
  const reports = await getWeeklyReports();
  return {
    title,
    description,
    alternates: { canonical: "/weekly" },
    openGraph: { ...OG_BASE, title, description, url: "/weekly", images: [DEFAULT_OG_IMAGE] },
    // Nothing to index until the first week is done.
    ...(reports.length === 0 && { robots: { index: false } }),
  };
}

export default async function WeeklyReportsPage() {
  const [reports, posts] = await Promise.all([getWeeklyReports(), getWeeklyPosts()]);
  return (
    <div className="mx-auto max-w-3xl pb-12">
      <header className="px-4 pt-6 pb-5 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">Weekly reports</h1>
        <p className="mt-2 max-w-[36rem] leading-relaxed text-foreground/85">
          {description} Each one is also shared on{" "}
          <a href={BLUESKY_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-4">
            Bluesky
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          .
        </p>
      </header>
      {reports.length === 0 ? (
        <p className="mx-4 rounded-2xl border border-dashed px-5 py-8 text-center text-muted-foreground sm:mx-6">
          The first report comes out on Monday, Nov 24, once a full week has been recorded.
        </p>
      ) : (
        <ul className="divide-y border-y sm:mx-6 sm:rounded-2xl sm:border">
          {reports.map((report) => (
            <li
              key={report.key}
              className="relative flex items-start justify-between gap-4 px-4 py-3.5 transition-colors duration-150 hover:bg-muted/60 has-[a:focus-visible]:bg-muted/60 sm:px-5"
            >
              <div className="min-w-0">
                <h2 className="font-semibold">
                  <Link
                    href={weeklyPath(report.key)}
                    className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline"
                  >
                    Week of {weekLabel(report)}
                  </Link>
                </h2>
                <p className="text-sm text-muted-foreground">
                  {number.format(report.opened)} roles opened · {number.format(report.closed)} closed
                  {report.openAtEnd !== null && <> · {number.format(report.openAtEnd)} open at the end</>}
                </p>
              </div>
              {posts[report.key] && (
                // Above the row's stretched link, so it opens the post rather than the report.
                <a
                  href={posts[report.key]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative z-10 shrink-0 rounded-sm pt-0.5 text-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  On Bluesky<span aria-hidden> ↗</span>
                  <span className="sr-only">: the post for the week of {weekLabel(report)} (opens in a new tab)</span>
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
