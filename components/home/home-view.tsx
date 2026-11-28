import { RelativeTime } from "@/components/relative-time";
import { JobFinder } from "./job-finder";
import { HeroGlobe } from "./hero-globe";
import { HiringStrip } from "./hiring-strip";
import { SourcesFlow } from "./sources-flow";
import { Closing, FindTheFit, HiringNow, Promises } from "./home-sections";
import type { HomeData } from "@/lib/data/home";
import { formatCount } from "@/lib/faq";
import { cn } from "@/lib/utils";

/** The few real logos that sit inside the headline, sized to its letters. */
function LogoStack({ companies }: { companies: HomeData["hiringNow"] }) {
  const shown = companies.filter((company) => company.domain).slice(0, 3);
  return (
    <span aria-hidden className="mx-[0.1em] inline-flex translate-y-[0.08em] align-baseline">
      {shown.map((company, index) => (
        <span
          key={company.slug}
          className={cn(
            "inline-grid size-[0.78em] place-items-center overflow-hidden rounded-[0.2em] border-[0.025em] border-border bg-white p-[0.1em] ring-[0.05em] ring-background",
            index > 0 && "-ml-[0.24em]",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny proxied favicons, already sized */}
          <img src={`/logo/${company.domain}`} alt="" width={64} height={64} className="size-full object-contain" />
        </span>
      ))}
    </span>
  );
}

function Hero({ data }: { data: HomeData }) {
  return (
    <section className="relative isolate overflow-hidden">
      {/* A faint dot field that fades out from the top. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(color-mix(in_oklch,var(--color-foreground)_14%,transparent)_1px,transparent_1.2px)] bg-size-[22px_22px] [mask-image:radial-gradient(ellipse_75%_70%_at_50%_0%,black_35%,transparent_80%)]"
      />
      <div className="relative z-10 mx-auto max-w-6xl px-4 pt-10 text-center sm:px-6 sm:pt-14 lg:pt-16">
        <h1 className="mx-auto max-w-[12.5em] text-[clamp(2.5rem,6.2vw,4.75rem)] leading-none font-extrabold tracking-[-0.04em] text-balance">
          Remote tech jobs, straight from <LogoStack companies={data.hiringNow} /> the companies hiring.
        </h1>
        <div className="mx-auto mt-7 max-w-3xl sm:mt-9">
          <JobFinder finder={data.finder} totalJobs={data.totalJobs} centered />
        </div>
        <p className="mt-5 text-sm text-pretty text-muted-foreground">
          {formatCount(data.totalJobs)} roles open at {formatCount(data.hiringCompanies)} companies, {formatCount(data.postedToday)} new
          today. Checked <RelativeTime iso={data.builtAt} />.
        </p>
      </div>
      <HeroGlobe countries={data.finder.countries} roles={data.globeRoles} />
      <HiringStrip hiringNow={data.hiringNow} heatingUp={data.heatingUp} />
    </section>
  );
}

export function HomeView({ data }: { data: HomeData }) {
  return (
    <>
      <Hero data={data} />
      <SourcesFlow providers={data.providers} totalJobs={data.totalJobs} hiringCompanies={data.hiringCompanies} postedToday={data.postedToday} builtAt={data.builtAt} />
      <FindTheFit data={data} />
      <HiringNow data={data} />
      <Promises />
      <Closing data={data} />
    </>
  );
}
