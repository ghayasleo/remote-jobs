import type { CSSProperties } from "react";
import Link from "next/link";
import { AlertTriangleIcon, ArrowRightIcon, ArrowUpRightIcon, CheckCircle2Icon } from "lucide-react";
import { Sun } from "@/components/brand/logo";
import { CompanyLogo } from "@/components/company/company-logo";
import { Button } from "@/components/ui/button";
import type { HomeData } from "@/lib/data/home";
import { formatCount } from "@/lib/faq";
import { CV_CHECK_ENABLED } from "@/lib/features";
import { countryPath } from "@/lib/countries";
import { usd } from "@/lib/salaries";
import { cn } from "@/lib/utils";
import { AnimatedIcon, type IconName } from "./animated-icons";
import { InView } from "./in-view";

// The home page's surfaces: soft, lifted cards on the light page (a hairline
// ring and a long, faint shadow); at night, a faint white wash with a hairline
// and a lit top edge, since shadows don't read on near-black. Sections are set
// apart by space and a faint tint, never by rules.
export const surface =
  "rounded-3xl bg-card ring-1 ring-black/[0.06] shadow-[0_1px_2px_rgb(0_0_0/0.04),0_16px_40px_-20px_rgb(0_0_0/0.14)] dark:bg-transparent dark:bg-[linear-gradient(180deg,rgb(255_255_255/0.05),rgb(255_255_255/0.015))] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)] dark:ring-white/[0.08]";
const tile = cn(surface, "group relative flex flex-col overflow-hidden p-6 transition-[translate,box-shadow] duration-300 ease-out hover:-translate-y-0.5 sm:p-7 dark:hover:ring-white/[0.14]");
const tileLink =
  "mt-auto inline-flex items-center gap-1 pt-6 text-sm font-semibold text-primary outline-none after:absolute after:inset-0 after:rounded-3xl after:content-[''] focus-visible:after:ring-3 focus-visible:after:ring-ring/50";

/** A section's heading and its one-line case, set the same way down the page. */
function SectionHead({ title, intro, center = false }: { title: string; intro?: string; center?: boolean }) {
  return (
    <div className={cn("max-w-2xl", center && "mx-auto text-center")}>
      <h2 className="text-[clamp(1.875rem,4vw,3rem)] leading-[1.05] font-extrabold tracking-[-0.035em] text-balance">{title}</h2>
      {intro && <p className="mt-4 text-lg text-pretty text-muted-foreground">{intro}</p>}
    </div>
  );
}

/** A tile's icon badge, title and line. `order` staggers the icons' drawing as the bento comes into view. */
function TileHead({ icon, order = 0, title, text }: { icon: IconName; order?: number; title: string; text: string }) {
  return (
    <>
      <span className="grid size-10 place-items-center rounded-xl bg-secondary text-secondary-foreground" style={{ "--d": `${order * 90}ms` } as CSSProperties}>
        <AnimatedIcon name={icon} className="size-5" />
      </span>
      <h3 className="mt-5 text-xl font-bold tracking-tight">{title}</h3>
      <p className="mt-1.5 max-w-[30rem] text-sm leading-relaxed text-pretty text-muted-foreground">{text}</p>
    </>
  );
}

function Countries({ data }: { data: HomeData }) {
  const top = data.countries[0]?.total ?? 1;
  return (
    <div className={cn(tile, "lg:col-span-4 lg:row-span-2")}>
      <TileHead
        icon="globe"
        title="Open to people where you live"
        text="Plenty of “remote” roles only hire in one country. We read each location so you see the ones you can actually apply for."
      />
      <ol className="relative z-10 mt-6 grid gap-0.5">
        {data.countries.map((country, index) => (
          <li key={country.slug}>
            <Link
              href={countryPath(country)}
              className="grid grid-cols-[1.25rem_minmax(0,8.5rem)_1fr_auto] items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/70 focus-visible:bg-muted/70 dark:hover:bg-white/[0.05] dark:focus-visible:bg-white/[0.05] focus-visible:outline-none"
            >
              <span className="text-xs text-muted-foreground tabular-nums">{index + 1}</span>
              <span className="truncate font-medium">{country.name}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-muted dark:bg-white/[0.07]" aria-hidden>
                <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(5, (country.total / top) * 100)}%` }} />
              </span>
              <span className="w-20 text-right text-sm text-muted-foreground tabular-nums">{formatCount(country.total)} roles</span>
            </Link>
          </li>
        ))}
      </ol>
      <Link href="/remote/in" className={tileLink}>
        Find your country
        <ArrowRightIcon className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </div>
  );
}

const PAY_AXIS_MAX = 300_000;

function Pay({ data }: { data: HomeData }) {
  const { categories, published, remoteRoles } = data.salaries;
  const share = remoteRoles ? Math.round((published / remoteRoles) * 100) : 0;
  return (
    <div className={cn(tile, "lg:col-span-2")}>
      <TileHead icon="banknote" order={1} title="What remote roles pay" text={`The middle half of published ranges, in US dollars a year. Only ${share}% of listings show pay.`} />
      <ul className="mt-6 grid gap-4">
        {categories.slice(0, 3).map((category) => {
          const left = (category.p25 / PAY_AXIS_MAX) * 100;
          const width = Math.max(4, ((category.p75 - category.p25) / PAY_AXIS_MAX) * 100);
          return (
            <li key={category.key}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-medium">{category.label}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {usd(category.p25)}–{usd(category.p75)}
                </span>
              </div>
              <div className="relative mt-2 h-1.5 rounded-full bg-muted dark:bg-white/[0.07]" aria-hidden>
                <span className="absolute inset-y-0 rounded-full bg-primary" style={{ left: `${Math.min(left, 96)}%`, width: `${Math.min(width, 100 - left)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 flex justify-between text-xs text-muted-foreground tabular-nums" aria-hidden>
        <span>$0</span>
        <span>$150K</span>
        <span>$300K</span>
      </p>
      <Link href="/salaries" className={tileLink}>
        Salaries by kind of work
        <ArrowRightIcon className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </div>
  );
}

function Momentum({ data }: { data: HomeData }) {
  if (data.heatingUp.length === 0) return null;
  return (
    <div className={cn(tile, "lg:col-span-2")}>
      <TileHead icon="trending-up" order={2} title="Who’s hiring more" text="Remote roles added over the last few weeks." />
      <ul className="mt-6 grid gap-3">
        {data.heatingUp.slice(0, 3).map((company) => (
          <li key={company.slug} className="flex items-center gap-3">
            <CompanyLogo name={company.name} domain={company.domain} size="xs" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{company.name}</span>
            <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-hiring px-2.5 text-xs font-semibold text-hiring-foreground tabular-nums">
              +{company.change}
            </span>
          </li>
        ))}
      </ul>
      <Link href="/market" className={tileLink}>
        The hiring market
        <ArrowRightIcon className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </div>
  );
}

function Stacks({ data }: { data: HomeData }) {
  return (
    // Full width when the CV check is hidden, so the tiles below still pair up.
    <div className={cn(surface, "group p-6 sm:p-7", CV_CHECK_ENABLED ? "lg:col-span-3" : "lg:col-span-6")}>
      <TileHead icon="code" order={3} title="Filter by what you build with" text="Open remote roles at companies using each." />
      <ul className="mt-6 flex flex-wrap gap-2">
        {data.stacks.map(({ tech, label, roles }) => (
          <li key={tech}>
            <Link
              href={`/jobs?stack=${tech}`}
              className="flex h-9 items-center gap-2 rounded-full bg-muted/70 px-3.5 text-sm font-medium dark:bg-white/[0.06] transition-colors duration-150 hover:bg-secondary hover:text-secondary-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none pointer-coarse:h-11"
            >
              {label}
              <span className="text-muted-foreground tabular-nums">{formatCount(roles)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function WithAi() {
  return (
    <div className={cn(tile, "lg:col-span-3")}>
      <TileHead icon="bot" order={4} title="Search from Claude or ChatGPT" text="Connect RemoteJobs to your AI assistant and ask for roles in plain words." />
      <div className="mt-6 grid gap-2" aria-label="An example question">
        <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm leading-relaxed text-pretty text-primary-foreground">
          Find senior backend roles open to people in Germany that publish pay.
        </p>
        <p className="flex w-fit items-center gap-1 rounded-2xl rounded-bl-md bg-muted px-4 py-3 dark:bg-white/[0.06]" aria-hidden>
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className="size-1.5 rounded-full bg-muted-foreground/70 motion-safe:animate-pulse"
              style={{ animationDelay: `${dot * 180}ms` }}
            />
          ))}
        </p>
      </div>
      <Link href="/ai" className={tileLink}>
        Set it up in a minute
        <ArrowRightIcon className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </div>
  );
}

const EXAMPLE_CHECKS = [
  { ok: true, text: "The text can be read" },
  { ok: false, text: "Two columns: some systems mix them up" },
  { ok: true, text: "Dates on every role" },
];

function CvCheckTile() {
  return (
    <div className={cn(tile, "lg:col-span-3")}>
      <TileHead
        icon="file-check"
        order={5}
        title="Check your CV before you apply"
        text="See how hiring systems read it, and which of a role’s skills it mentions. Free, and your CV never leaves your device."
      />
      <div className="mt-6 rounded-2xl bg-muted/60 p-4 dark:bg-white/[0.04]" aria-label="An example result">
        <ul className="grid gap-2 text-sm">
          {EXAMPLE_CHECKS.map(({ ok, text }) => (
            <li key={text} className="flex items-center gap-2">
              {ok ? <CheckCircle2Icon className="size-4 shrink-0" aria-hidden /> : <AlertTriangleIcon className="size-4 shrink-0 text-hiring-foreground" aria-hidden />}
              {text}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">Example result</p>
      </div>
      <Link href="/cv-check" className={tileLink}>
        Check my CV
        <ArrowRightIcon className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </div>
  );
}

const EXAMPLE_BOARD = [
  // The board's own status colours (components/saved/tracker-view.tsx).
  { status: "Saved", count: 6, dot: "bg-violet-500" },
  { status: "Applied", count: 3, dot: "bg-sky-500" },
  { status: "Interviewing", count: 1, dot: "bg-amber-400" },
];

function TrackerTile() {
  return (
    <div className={cn(tile, "lg:col-span-3")}>
      <TileHead
        icon="kanban"
        order={6}
        title="Keep track of every application"
        text="Save roles, move them from Applied to Offer, and keep notes, all on one dashboard. Sign in with Google to start."
      />
      <div className="mt-6 grid grid-cols-3 gap-2" aria-label="An example board">
        {EXAMPLE_BOARD.map(({ status, count, dot }) => (
          <div key={status} className="rounded-2xl bg-muted/60 p-2.5 dark:bg-white/[0.04]">
            <p className="flex items-center gap-1.5 text-xs font-semibold">
              <span className={cn("size-1.5 rounded-full", dot)} aria-hidden />
              {status}
              <span className="ml-auto font-medium text-muted-foreground tabular-nums">{count}</span>
            </p>
            <div className="mt-2 grid gap-1.5" aria-hidden>
              {Array.from({ length: Math.min(count, 2) }, (_, index) => (
                <span key={index} className="block h-7 rounded-lg bg-card ring-1 ring-black/[0.05] dark:bg-white/[0.06] dark:ring-white/[0.06]" />
              ))}
            </div>
          </div>
        ))}
      </div>
      <Link href="/dashboard/jobs" className={tileLink}>
        Open your saved jobs
        <ArrowRightIcon className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </div>
  );
}

export function FindTheFit({ data }: { data: HomeData }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
      <SectionHead
        title="Narrow it down to the roles that fit your life."
        intro="Every role is read for where it can be done from, what it pays and who’s behind it, so the filters mean what they say."
      />
      <InView className="mt-12 grid gap-4 lg:grid-cols-6 lg:gap-5">
        <Countries data={data} />
        <Pay data={data} />
        <Momentum data={data} />
        <Stacks data={data} />
        <WithAi />
        {CV_CHECK_ENABLED && <CvCheckTile />}
        <TrackerTile />
      </InView>
    </section>
  );
}

export function HiringNow({ data }: { data: HomeData }) {
  return (
    <section className="home-band">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHead
            title={`${formatCount(data.hiringCompanies)} companies are hiring remotely today`}
            intro="The ones with the most open roles right now. Each profile shows where they hire, what they build with and every open role."
          />
          <Button asChild variant="outline" className="h-11 rounded-full bg-card px-5 dark:bg-white/[0.04]">
            <Link href="/companies?hiring=true">
              See them all
              <ArrowRightIcon aria-hidden />
            </Link>
          </Button>
        </div>
        <ul className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
          {data.hiringNow.map((company) => (
            <li key={company.slug}>
              <Link
                href={`/company-profiles/${company.slug}`}
                className={cn(
                  surface,
                  "group flex h-full items-center gap-3.5 rounded-2xl p-3.5 outline-none transition-[translate] duration-300 hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-4",
                )}
              >
                <CompanyLogo name={company.name} domain={company.domain} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{company.name}</span>
                  <span className="block text-sm text-muted-foreground tabular-nums">
                    {company.roles} <span className="hidden sm:inline">remote </span>
                    {company.roles === 1 ? "role" : "roles"}
                  </span>
                </span>
                <ArrowUpRightIcon
                  className="hidden size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100 sm:block"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const PROMISES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "hand-coins",
    title: "Free to see, for good",
    text: "Every job, company, salary and country page is free, with no paywall and no sign-up wall.",
  },
  {
    icon: "shield-check",
    title: "Only real, open roles",
    text: "Each role comes from the employer’s own job board and links to it. Placeholders and duplicates are filtered out.",
  },
  {
    icon: "lock",
    title: "Private by default",
    text: CV_CHECK_ENABLED
      ? "Browsing never needs an account. Your CV is checked on your device and never uploaded, and we never sell your data."
      : "Browsing never needs an account, and we never sell your data.",
  },
];

export function Promises() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
      <SectionHead title="A job search that’s on your side." />
      <InView>
      <dl className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
        {PROMISES.map(({ icon, title, text }, order) => (
          <div key={title} className="group">
            <dt>
              <span className="grid size-10 place-items-center rounded-xl bg-secondary text-secondary-foreground" style={{ "--d": `${order * 120}ms` } as CSSProperties}>
                <AnimatedIcon name={icon} className="size-5" />
              </span>
              <span className="mt-5 block text-lg font-bold tracking-tight">{title}</span>
            </dt>
            <dd className="mt-2 text-pretty text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
      </InView>
    </section>
  );
}

/** Two ways in, side by side: browse on the web, or ask an AI assistant. */
export function Closing({ data }: { data: HomeData }) {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:pb-32">
      <SectionHead
        center
        title="Your next remote team is hiring this week."
        intro={`${formatCount(data.totalJobs)} open roles at ${formatCount(data.hiringCompanies)} companies, checked every hour.`}
      />
      <div className="mt-12 grid gap-4 lg:grid-cols-2 lg:gap-5">
        <div className={cn(surface, "flex flex-col p-8 sm:p-10")}>
          <h3 className="text-2xl font-extrabold tracking-[-0.03em] text-balance sm:text-3xl">Browse on the web</h3>
          <p className="mt-3 max-w-[26rem] text-pretty text-muted-foreground">
            Free, with no sign-up. Filter by where you live, what you build with and what it pays, then apply on the
            company’s own page.
          </p>
          <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-10">
            <Button asChild className="h-12 rounded-full px-6 text-base">
              <Link href="/jobs">
                Browse remote jobs
                <ArrowRightIcon aria-hidden />
              </Link>
            </Button>
            <Link href="/companies" className="text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Or explore {formatCount(data.totalCompanies)} companies
            </Link>
          </div>
        </div>

        <div className="relative isolate flex flex-col overflow-hidden rounded-3xl bg-[oklch(0.19_0.035_292)] p-8 text-white ring-1 ring-white/10 sm:p-10">
          {/* The sunrise behind the card: the brand's sun coming up over its lower edge. */}
          <div aria-hidden className="absolute -right-24 -bottom-40 -z-10 size-[28rem] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--color-sun)_45%,transparent),transparent)]" />
          <Sun className="pointer-events-none absolute -right-8 -bottom-16 -z-10 size-56 opacity-90" />
          <h3 className="text-2xl font-extrabold tracking-[-0.03em] text-balance sm:text-3xl">Or ask your AI assistant</h3>
          <p className="mt-3 max-w-[24rem] text-pretty text-white/75">
            Connect RemoteJobs to Claude, ChatGPT, VS Code or Cursor and search in plain words, from wherever you already work.
          </p>
          <div className="mt-auto pt-10">
            <Button asChild className="h-12 rounded-full bg-white px-6 text-base text-[oklch(0.19_0.035_292)] hover:bg-white/90">
              <Link href="/ai">
                Set it up in a minute
                <ArrowRightIcon aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
