import type { Metadata } from "next";
import Link from "next/link";
import { SegmentedBar } from "@/components/charts/segmented-bar";
import { Treemap } from "@/components/charts/treemap";
import { Waffle } from "@/components/charts/waffle";
import { FaqSection } from "@/components/faq-section";
import { surface } from "@/components/ui/surface";
import { getLandingTopics } from "@/lib/data/explore-data";
import { getFieldGuide } from "@/lib/data/field-guide";
import { getInsights } from "@/lib/data/insights";
import { providerNames } from "@/lib/data/job-boards/providers";
import { remotePolicyLabels, techLabels, type Tech } from "@/lib/data/labels";
import { EARLY, SENIOR_UP, fieldGuideFaqs, type ReachKey } from "@/lib/field-guide";
import { formatDate } from "@/lib/format";
import { JOB_CATEGORIES } from "@/lib/jobs";
import type { Seniority } from "@/lib/seniority";
import { DEFAULT_OG_IMAGE, OG_BASE, absoluteUrl, jsonLd } from "@/lib/site";
import { insightsDatasetJsonLd } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { HISTORY_START } from "@/lib/weekly";

const number = new Intl.NumberFormat("en");
const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 0 });
const share = (part: number, whole: number) => percent.format(whole ? part / whole : 0);
const month = (iso: string) => new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

export async function generateMetadata(): Promise<Metadata> {
  const guide = await getFieldGuide();
  const title = `State of remote tech hiring, ${month(guide.updatedAt)}: a job seeker’s field guide`;
  const description = `What ${number.format(guide.remoteRoles)} open remote tech roles ask for: how many are for juniors, how many are open worldwide, how long roles stay open, which days they’re posted, and what kind of work they are. Updated hourly.`;
  return { title, description, alternates: { canonical: "/insights" }, openGraph: { ...OG_BASE, title, description, url: "/insights", images: [DEFAULT_OG_IMAGE] } };
}

// From the start of a career to the top: violet deepening with seniority, grey for titles that don't say.
const LEVEL_COLOURS: Record<Seniority, string> = {
  intern: "bg-chart-bar/20",
  junior: "bg-chart-bar/40",
  unstated: "bg-muted-foreground/25",
  senior: "bg-chart-bar/65",
  staff: "bg-chart-bar/85",
  lead: "bg-chart-bar",
  management: "bg-foreground/80",
};

// Region tints mean geography (DESIGN.md).
const REACH_COLOURS: Record<ReachKey, string> = {
  worldwide: "bg-region-worldwide-foreground",
  "us-canada": "bg-region-americas-foreground",
  "latin-america": "bg-region-americas-foreground/55",
  europe: "bg-region-europe-foreground",
  "asia-pacific": "bg-region-asia-pacific-foreground",
  "middle-east-africa": "bg-region-other-foreground",
  several: "bg-muted-foreground/55",
  unstated: "bg-muted-foreground/20",
};

const POLICY_COLOURS: Record<keyof typeof remotePolicyLabels, string> = {
  "fully-remote": "bg-chart-bar",
  "remote-first": "bg-chart-bar/65",
  "remote-friendly": "bg-chart-bar/35",
  hybrid: "bg-muted-foreground/35",
};

const card = cn(surface, "flex flex-col p-6 sm:p-7");

function Card({ id, title, note, className, children }: { id: string; title: React.ReactNode; note: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className={cn(card, className)}>
      <h2 id={id} className="text-xl leading-snug font-bold tracking-tight text-balance sm:text-2xl">
        {title}
      </h2>
      <p className="mt-1.5 text-sm text-pretty text-muted-foreground">{note}</p>
      <div className="mt-6 flex-1">{children}</div>
    </section>
  );
}

export default async function InsightsPage() {
  const [guide, insights, landing] = await Promise.all([getFieldGuide(), getInsights(), getLandingTopics()]);
  const pages = new Set(landing.map((page) => page.path));
  const total = guide.remoteRoles;
  const levels = (keys: Seniority[]) => guide.seniority.filter((level) => keys.includes(level.key)).reduce((sum, level) => sum + level.count, 0);
  const worldwide = guide.reach.find((row) => row.key === "worldwide")?.count ?? 0;
  const topRegion = guide.reach.filter((row) => !["worldwide", "several", "unstated"].includes(row.key)).sort((a, b) => b.count - a.count)[0];
  const [firstKind] = insights.categories.filter((category) => category.key !== "other");
  const busiest = [...guide.weekdays].sort((a, b) => b.count - a.count)[0];
  const weekMax = Math.max(1, ...guide.weekdays.map((day) => day.count));
  const lifeMax = Math.max(1, ...guide.lifetimes.buckets.map((bucket) => bucket.count));
  const topTen = insights.topCompanies.reduce((sum, company) => sum + company.remote, 0);
  const policyCount = (key: string) => insights.policies.find((policy) => policy.key === key)?.count ?? 0;
  const stackMax = Math.max(1, ...insights.stacks.map((stack) => stack.count));
  const since = formatDate(HISTORY_START);

  return (
    <div className="mx-auto max-w-5xl px-4 pt-6 pb-12 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(insightsDatasetJsonLd(insights, guide.updatedAt))} />
      <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">State of remote hiring</h1>
      <p className="mt-2 max-w-[40rem] leading-relaxed text-foreground/85">
        A field guide to the {number.format(total)} open remote tech roles: who they’re for, where you can apply from, how long they stay open
        and when they go up. Recounted every hour; last on <time dateTime={guide.updatedAt}>{formatDate(guide.updatedAt)}</time>.
      </p>

      <div className="mt-8 grid gap-5 md:grid-cols-6">
        <Card
          id="levels"
          className="md:col-span-3"
          title={<>{share(levels(EARLY), total)} of remote roles are for juniors or interns</>}
          note={
            <>
              {share(levels(SENIOR_UP), total)} ask for senior or above, and {share(levels(["unstated"]), total)} name no level in the title. Read from
              each title’s words.
            </>
          }
        >
          <Waffle
            caption="Open remote roles by the level in their title"
            unit="roles"
            parts={guide.seniority.map((level) => ({ key: level.key, label: level.label, value: level.count, className: LEVEL_COLOURS[level.key] }))}
          />
        </Card>

        <Card
          id="reach"
          className="md:col-span-3"
          title={<>{share(worldwide, total)} of remote roles are open worldwide</>}
          note={<>The rest ask you to live in a region{topRegion && <>, most often {topRegion.label.replace(/^Only /, "the ")}</>}, or just say “Remote”.</>}
        >
          <Waffle
            caption="Open remote roles by where you can apply from"
            unit="roles"
            parts={guide.reach.map((row) => ({ key: row.key, label: row.label, value: row.count, className: REACH_COLOURS[row.key] }))}
          />
        </Card>

        {firstKind && (
          <Card
            id="kinds"
            className="md:col-span-6"
            title={
              <>
                {JOB_CATEGORIES[firstKind.key]} is {share(firstKind.count, insights.remoteRoles)} of all remote roles
              </>
            }
            note="Every open remote role by kind of work, each tile sized by its share. Pick one to see its roles."
          >
            <Treemap
              caption="Open remote roles by kind of work"
              unit="roles"
              items={insights.categories.map(({ key, count }) => ({
                key,
                label: JOB_CATEGORIES[key],
                value: count,
                href: key === "other" ? "/jobs" : `/jobs?category=${key}`,
              }))}
            />
          </Card>
        )}

        <Card
          id="lifetimes"
          className="md:col-span-4"
          title={
            guide.lifetimes.enough && guide.lifetimes.median !== null ? (
              <>Half the roles that closed were open {guide.lifetimes.median} days or less</>
            ) : (
              <>How long roles stay open</>
            )
          }
          note={
            guide.lifetimes.enough ? (
              <>
                {number.format(guide.lifetimes.count)} remote roles closed since {since}, each counted from its posting date to the day it closed.
              </>
            ) : (
              <>
                Collecting: {number.format(guide.lifetimes.count)} roles with a known start have closed since {since}. This shows once there are 100.
              </>
            )
          }
        >
          {guide.lifetimes.enough && (
            <ol aria-label="Closed remote roles by how long they were open" className="grid h-full min-h-44 grid-cols-5 items-end gap-2 sm:gap-3">
              {guide.lifetimes.buckets.map((bucket) => (
                <li key={bucket.label} className="flex h-full flex-col justify-end text-center">
                  <span className="text-sm font-semibold tabular-nums">{number.format(bucket.count)}</span>
                  <span aria-hidden className="mt-1 rounded-t-md bg-chart-bar" style={{ height: `${Math.max(2, (bucket.count / lifeMax) * 100)}%`, minHeight: "0.25rem" }} />
                  <span className="mt-2 text-xs leading-tight text-balance text-muted-foreground">{bucket.label}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card
          id="weekdays"
          className="md:col-span-2"
          title={busiest && busiest.count > 0 ? <>Most roles go up on {busiest.day}s</> : <>When roles go up</>}
          note="Roles posted in the last four weeks, by day (UTC)."
        >
          <ol aria-label="Remote roles posted in the last four weeks by weekday" className="grid h-full min-h-36 grid-cols-7 gap-1.5">
            {guide.weekdays.map((day) => {
              const depth = Math.round(8 + 84 * (day.count / weekMax));
              return (
                <li key={day.day} className="flex h-full flex-col items-center gap-1.5">
                  <span
                    className={cn("grid min-h-16 w-full flex-1 place-items-center rounded-lg text-xs font-semibold tabular-nums", depth >= 80 ? "text-white" : "text-foreground")}
                    style={{ background: `color-mix(in oklch, var(--chart-bar) ${depth}%, var(--card))` }}
                  >
                    {number.format(day.count)}
                    <span className="sr-only"> roles on {day.day}</span>
                  </span>
                  <span aria-hidden className="text-xs text-muted-foreground">
                    {day.day.slice(0, 2)}
                  </span>
                </li>
              );
            })}
          </ol>
        </Card>

        <Card
          id="concentration"
          className="md:col-span-3"
          title={<>Ten companies hold {share(topTen, insights.remoteRoles)} of remote roles</>}
          note={
            <>
              {insights.topCompanies.slice(0, 10).map((company, index, list) => (
                <span key={company.slug}>
                  <Link href={`/company-profiles/${company.slug}`} className="text-foreground underline-offset-4 hover:underline">
                    {company.name}
                  </Link>
                  {index < list.length - 2 ? ", " : index === list.length - 2 ? " and " : ""}
                </span>
              ))}
              . The other {number.format(Math.max(0, insights.hiringCompanies - insights.topCompanies.length))} companies hiring share the rest.
            </>
          }
        >
          <SegmentedBar
            caption="Open remote roles: the ten biggest hirers and everyone else"
            unit="roles"
            segments={[
              { key: "top", label: "The ten biggest hirers", value: topTen, className: "bg-chart-bar" },
              { key: "rest", label: "Every other company", value: Math.max(0, insights.remoteRoles - topTen), className: "bg-muted-foreground/25" },
            ]}
          />
        </Card>

        <Card
          id="policies"
          className="md:col-span-3"
          title={<>{share(policyCount("fully-remote"), insights.companies)} of companies are fully remote</>}
          note={<>All {number.format(insights.companies)} companies on the list, by how they describe working remotely.</>}
        >
          <SegmentedBar
            caption="Companies by remote policy"
            unit="companies"
            segments={insights.policies.map(({ key, count }) => ({
              key,
              label: remotePolicyLabels[key],
              value: count,
              className: POLICY_COLOURS[key],
              href: `/companies?policy=${key}`,
            }))}
          />
        </Card>

        {insights.stacks[0] && (
          <Card
            id="stacks"
            className="md:col-span-6"
            title={<>{techLabels[insights.stacks[0].key as Tech]} leads the stacks at companies hiring now</>}
            note={<>How many of the {number.format(insights.hiringCompanies)} companies hiring right now use each, set in proportion.</>}
          >
            <ul className="flex flex-wrap items-baseline gap-x-5 gap-y-3">
              {insights.stacks.map(({ key, count }) => {
                const size = 0.875 + 1.25 * (count / stackMax);
                const label = (
                  <>
                    <span className="font-bold tracking-tight">{techLabels[key as Tech]}</span>{" "}
                    <span className="text-sm font-normal text-muted-foreground tabular-nums">
                      {number.format(count)}
                      <span className="sr-only"> companies</span>
                    </span>
                  </>
                );
                return (
                  <li key={key} style={{ fontSize: `${size}rem` }} className="leading-none">
                    {pages.has(`/remote/${key}`) ? (
                      <Link href={`/remote/${key}`} className="underline-offset-4 hover:underline">
                        {label}
                      </Link>
                    ) : (
                      label
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>

      <div className="mt-14 max-w-3xl space-y-8">
        <FaqSection faqs={fieldGuideFaqs(guide, since)} />

        <section className="rounded-3xl border p-6 text-sm leading-relaxed dark:border-white/[0.08]">
          <h2 className="text-base font-bold">How we count</h2>
          <p className="mt-2 max-w-[40rem] text-foreground/85">
            Companies come from the community-run remoteintech/remote-jobs list, and others found through their own job boards. Open roles are read hourly from the public job boards of the
            companies that use {providerNames("or")}; a role counts as remote when the board says so or its location does, and a role posted more
            than once, or once per country, counts once. Levels come from the words in each title (“Senior”, “Staff”, “Intern”…); where you can
            apply from comes from the location the board gives. How long roles stay open is measured from the daily records we keep since {since},
            from each role’s posting date to the day it closed.
          </p>
          <p className="mt-3 max-w-[40rem] text-foreground/85">
            You’re welcome to quote these numbers. Please link to{" "}
            <Link href="/insights" className="font-medium text-primary underline underline-offset-4">
              {absoluteUrl("/insights")}
            </Link>
            . The{" "}
            <a href="https://github.com/ghayasleo/remote-jobs/tree/data/history" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-4">
              daily history
            </a>{" "}
            behind them is free to download.
          </p>
        </section>
      </div>
    </div>
  );
}
