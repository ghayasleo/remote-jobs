import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { getCompanyIndex } from "./companies";
import { getCountryIndex } from "./countries";
import { getBoard } from "./job-boards";
import { PROVIDERS } from "./job-boards/providers";
import { getRemoteJobs } from "./jobs";
import { techLabels, type Tech } from "./labels";
import { getMarket } from "./market";
import { getSalaryData } from "./salaries";
import { BOARDS, readSnapshot } from "./snapshot";
import { JOB_CATEGORY_KEYS, jobLocations, jobPath, locationCountries, type JobCategory } from "@/lib/jobs";
import { salaryCategories } from "@/lib/salaries";

/**
 * Everything the homepage shows, from the same hourly snapshot as the rest of
 * the site: real counts, the newest roles, and a taste of each section.
 */
export async function getHomeData() {
  "use cache";
  cacheLife("hours");
  cacheTag("roles", "companies");

  const [jobs, companies, { countries }, salary, market, snapshot] = await Promise.all([
    getRemoteJobs(),
    getCompanyIndex(),
    getCountryIndex(),
    getSalaryData(),
    getMarket(),
    readSnapshot(),
  ]);

  const byCompany = new Map<string, number>();
  for (const job of jobs) byCompany.set(job.company, (byCompany.get(job.company) ?? 0) + 1);
  const profiles = new Map(companies.map((company) => [company.slug, company]));

  // Which hiring system each listed role came from, by its company's board.
  const providerLabel = (slug: string) => {
    const board = getBoard(slug);
    return board ? PROVIDERS[board.provider].label : null;
  };

  const providerCompanies = new Map<string, number>();
  for (const board of Object.values(BOARDS)) {
    const label = PROVIDERS[board.provider].label;
    providerCompanies.set(label, (providerCompanies.get(label) ?? 0) + 1);
  }

  const stackRoles = new Map<Tech, number>();
  for (const job of jobs) {
    for (const tech of job.companyStack ?? []) {
      if (tech in techLabels) stackRoles.set(tech as Tech, (stackRoles.get(tech as Tech) ?? 0) + 1);
    }
  }

  const categories = salaryCategories(salary.roles);

  const byCategory: Partial<Record<JobCategory, number>> = {};
  for (const job of jobs) byCategory[job.category] = (byCategory[job.category] ?? 0) + 1;

  return {
    builtAt: snapshot.builtAt,
    totalJobs: jobs.length,
    hiringCompanies: byCompany.size,
    totalCompanies: companies.length,
    boards: Object.keys(BOARDS).length,
    newest: jobs.slice(0, 7).map((job) => ({ ...job, source: providerLabel(job.company) })),
    // The newest roles that name a country, one per country, to pin on the hero's globe.
    globeRoles: (() => {
      const seen = new Set<string>();
      const pinned = [];
      for (const job of jobs.slice(0, 80)) {
        const country = jobLocations(job).flatMap(locationCountries)[0];
        if (!country || seen.has(country)) continue;
        seen.add(country);
        pinned.push({ key: `${job.company}:${job.id}`, href: jobPath(job), title: job.title, company: job.companyName, domain: job.domain, country, postedAt: job.postedAt });
        if (pinned.length === 6) break;
      }
      return pinned;
    })(),
    postedToday: jobs.filter((job) => job.postedAt && Date.now() - Date.parse(job.postedAt) < 86_400_000).length,
    providers: [...providerCompanies.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    countries: [...countries].sort((a, b) => b.total - a.total).slice(0, 10),
    // The hero's sentence: "Show me [kind] jobs I can do from [country]", with every count it can show.
    finder: {
      categories: JOB_CATEGORY_KEYS.filter((key) => key !== "other" && (byCategory[key] ?? 0) > 0).map((key) => ({ key, total: byCategory[key] ?? 0 })),
      countries: [...countries]
        .sort((a, b) => a.name.localeCompare(b.name, "en"))
        .map(({ slug, name, total, categories: perCategory }) => ({ slug, name, total, categories: perCategory })),
    },
    salaries: {
      published: salary.published,
      remoteRoles: salary.remoteRoles,
      // The same median range the salaries page shows for each kind of work, so the figures match on click-through.
      categories: categories.slice(0, 4).map(({ key, label, count, medianMin, medianMax, medianMid }) => ({ key, label, count, medianMin, medianMax, medianMid })),
    },
    heatingUp: market.heatingUp.slice(0, 8).flatMap((trend) => {
      const company = profiles.get(trend.slug);
      return company ? [{ slug: trend.slug, name: company.name, domain: company.domain, change: trend.change, now: trend.now }] : [];
    }),
    stacks: [...stackRoles.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tech, roles]) => ({ tech, label: techLabels[tech], roles })),
    hiringNow: [...byCompany.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .flatMap(([slug, roles]) => {
        const company = profiles.get(slug);
        return company ? [{ slug, name: company.name, domain: company.domain, roles }] : [];
      }),
  };
}

export type HomeData = Awaited<ReturnType<typeof getHomeData>>;
