// A relative import, so scripts run outside Next (scripts/refresh-snapshot.mts) can load it too.
import newCompaniesFile from "../../data/new-companies.json";
import { PROVIDERS, type Board } from "./job-boards/providers";
import { domainOf, type CompanyProfile } from "./parse";

// Companies that aren't on the remoteintech list, found through Hacker News
// "Who is hiring" posts and other job sites' company names, each confirmed by
// its own job board (scripts/find-new-companies.mts writes
// data/new-companies.json). They get a short profile from their own pages: the
// name, website and a line from the site's description. Where they hire,
// their remote policy, size and stack aren't known, so those stay blank.

type NewCompany = { name: string; website: string; description: string; board: Board; source: string; foundAt: string };

const companies = (newCompaniesFile as { companies: Record<string, NewCompany> }).companies;

/** Their job boards, by slug, read like the listed companies' boards. */
export const NEW_COMPANY_BOARDS: Record<string, Board> = Object.fromEntries(
  Object.entries(companies)
    .filter(([, company]) => PROVIDERS[company.board.provider])
    .map(([slug, company]) => [slug, company.board]),
);

/** Their profiles, marked as not on the list. */
export function newCompanyProfiles(): CompanyProfile[] {
  return Object.entries(companies)
    .filter(([, company]) => PROVIDERS[company.board.provider])
    .map(([slug, company]) => ({
      slug,
      name: company.name,
      website: company.website,
      domain: company.website ? domainOf(company.website) : null,
      careersUrl: PROVIDERS[company.board.provider].boardUrl(company.board.token),
      region: "other",
      remotePolicy: "",
      companySize: null,
      technologies: [],
      addedAt: company.foundAt,
      updatedAt: company.foundAt,
      blurb: company.description,
      aliases: [],
      sections: company.description ? [{ id: "blurb" as const, title: "About", markdown: company.description }] : [],
      unlisted: true,
    }));
}
