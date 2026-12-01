import type { CvData } from "@/lib/cv-maker/model";
import { parseDate } from "@/lib/cv-maker/suggestions";
import { COUNTRY_LIST, JOB_REGIONS, countryMatch, jobLocations, jobRegions, locationCountries, type JobListing } from "@/lib/jobs";

// How a role lines up with the person, not just their skills: whether they
// can apply from where their CV says they live, and how their years of work
// compare with what the posting asks for. Plain rules, said only when the CV
// and the posting both say enough to tell.

export type FitNote = { tone: "blocker" | "check" | "ok"; text: string };

type Where = Pick<JobListing, "location" | "locations">;

/** The country the CV's location names ("Lahore, Pakistan", "Austin, TX"); null when it names none, or several. */
export function cvCountry(cv: CvData) {
  const names = locationCountries(cv.basics.location);
  return names.length === 1 ? (COUNTRY_LIST.find((country) => country.name === names[0]) ?? null) : null;
}

// "the United States", "the Netherlands", but "Pakistan".
const named = (country: string) => (/^(United |Netherlands$|Philippines$|Czech Republic$|Dominican Republic$)/.test(country) ? `the ${country}` : country);

/** Where a role hires, in words: the countries it names, or else its regions. Null when its location says neither. */
function hiresIn(job: Where): string | null {
  const countries = [...new Set(jobLocations(job).flatMap(locationCountries))];
  if (countries.length > 0) return new Intl.ListFormat("en", { type: "disjunction" }).format(countries.slice(0, 3).map(named));
  const regions = [...new Set(jobLocations(job).flatMap(jobRegions))].filter((region) => region !== "anywhere");
  return regions.length > 0 ? new Intl.ListFormat("en", { type: "disjunction" }).format(regions.map((region) => JOB_REGIONS[region])) : null;
}

export function whereNote(cv: CvData, job: Where, companyRegion?: string | null): FitNote | null {
  const country = cvCountry(cv);
  if (!country) return null;
  if (countryMatch(job, country, companyRegion) !== null) return { tone: "ok", text: `Open to people in ${named(country.name)}.` };
  const where = hiresIn(job);
  return where ? { tone: "blocker", text: `This role hires in ${where}; your CV says you live in ${named(country.name)}.` } : null;
}

const MONTH = 30.44 * 86_400_000;
const ONGOING = /^(present|current|now|today|ongoing)$/i;

/** Years of work the CV's dated roles cover, overlaps counted once. Null without a dated role. */
export function cvYears(cv: CvData, now = Date.now()): number | null {
  const spans: [number, number][] = [];
  for (const section of cv.sections) {
    if (section.type !== "experience") continue;
    for (const item of section.items) {
      const start = parseDate(item.start)?.time;
      if (start === undefined) continue;
      const end = item.current || ONGOING.test(item.end.trim()) ? now : parseDate(item.end)?.time;
      // The end month counts: "Jan 2022 – Jan 2022" is a month of work.
      if (end !== undefined && end >= start) spans.push([start, Math.min(end + MONTH, now)]);
    }
  }
  if (spans.length === 0) return null;
  spans.sort((a, b) => a[0] - b[0]);
  let total = 0;
  let [from, to] = spans[0];
  for (const [start, end] of spans.slice(1)) {
    if (start > to) {
      total += to - from;
      [from, to] = [start, end];
    } else to = Math.max(to, end);
  }
  total += to - from;
  return total / (12 * MONTH);
}

/** The posting's first "N+ years" against the CV's years of work. */
export function yearsNote(cv: CvData, yearsLines: string[], now = Date.now()): FitNote | null {
  const asked = yearsLines.map((line) => /^(\d{1,2})\s*(\+)?/.exec(line)).find((match) => match && Number(match[1]) > 0);
  if (!asked) return null;
  const have = cvYears(cv, now);
  if (have === null) return null;
  const need = Number(asked[1]);
  const shown = have < 1 ? "less than a year" : `about ${Math.floor(have)} ${Math.floor(have) === 1 ? "year" : "years"}`;
  const text = `The posting asks for ${need}${asked[2] ?? ""} years; your CV shows ${shown}.`;
  return { tone: have + 0.5 >= need ? "ok" : "check", text };
}
