import { COUNTRY_LIST, JOB_REGIONS, countryMatch, jobLocations, jobRegions, locationCountries, type JobListing, type JobRegion } from "@/lib/jobs";

// "Can you apply from where you live?" on every job page, free and without
// signing in. It reads two things and quotes both back: the role's location
// ("Remote - EMEA") and the ad's own sentences about where you must live or be
// allowed to work ("You must be based in the US"). Many roles that only say
// "Remote" or "Worldwide" in their location limit it in the description, so
// the description can turn a yes into a probably-not. When neither says, the
// answer is "not clear" rather than a guess.

export type HomeCountry = { name: string; region: Exclude<JobRegion, "anywhere"> };

export type EligibilityAnswer = "yes" | "likely" | "unlikely" | "no" | "unclear";

export type Eligibility = {
  answer: EligibilityAnswer;
  /** Why, in one short sentence. */
  reason: string;
  /** The role's location, in the ad's words. */
  location: string;
  /** The ad's own sentences behind the answer, or worth checking before applying. */
  quotes: string[];
};

export type EligibilityInput = Pick<JobListing, "title" | "location" | "locations"> & {
  companyName: string;
  /** The company's hiring region from its profile ("worldwide", …). */
  companyRegion: string | null;
  /** The ad's sentences about where you must live, time zones or work authorisation (postingRules). */
  rules: string[];
};

// "the United States", "the Netherlands", but "Pakistan".
export const named = (country: string) =>
  /^(United |Netherlands$|Philippines$|Czech Republic$|Dominican Republic$)/.test(country) ? `the ${country}` : country;

const or = (items: string[]) => new Intl.ListFormat("en", { type: "disjunction" }).format(items);

/** Where a role hires, in words: the countries it names, or else its regions. Null when its location says neither. */
export function hiresIn(job: Pick<JobListing, "location" | "locations">): string | null {
  const countries = [...new Set(jobLocations(job).flatMap(locationCountries))];
  if (countries.length > 0) return or(countries.slice(0, 3).map(named));
  const regions = [...new Set(jobLocations(job).flatMap(jobRegions))].filter((region) => region !== "anywhere");
  return regions.length > 0 ? or(regions.map((region) => JOB_REGIONS[region])) : null;
}

// A rule about where the person lives or may work, as opposed to the hours
// they keep ("overlap with EST"), which the page shows as the role's hours.
const RESIDENCE =
  /\b(located|(?<!-)based|reside\w*|residen\w*|live|lives|living|authori[sz]\w*|work permits?|right to work|citizens?(hip)?|eligible to work|hire|hires|hiring|employ|employment)\b|\bremote\s+(within|in|from)\b|\bopen to\b/i;

const REGION_OF = new Map(COUNTRY_LIST.map((country) => [country.name, country.region]));

type Places = { countries: string[]; regions: JobRegion[] };

/**
 * The countries and regions a sentence names. "Anywhere" and "global" don't
 * count: "colleagues in 70 countries" is about the company, not a rule.
 */
function places(sentence: string): Places {
  // "Join us" isn't the US: only a capital "US" names the country.
  const text = sentence.replace(/\bus\b/g, " ");
  const countries = locationCountries(text);
  // "ANZ" is Australia and New Zealand, not all of Asia Pacific.
  if (/\bANZ\b/.test(text)) countries.push(...["Australia", "New Zealand"].filter((name) => !countries.includes(name)));
  // "the US" also names its region; a region counts only when it's named in its own right ("the US or EMEA").
  const implied = new Set(countries.map((name) => REGION_OF.get(name)));
  const regions = jobRegions(text).filter((region) => region !== "anywhere" && !implied.has(region));
  return { countries, regions };
}

const opens = ({ countries, regions }: Places, country: HomeCountry) => countries.includes(country.name) || regions.includes(country.region);

/** Whether a sentence's places include the country: null when it names none. */
function opensTo(sentence: string, country: HomeCountry): boolean | null {
  const found = places(sentence);
  return found.countries.length === 0 && found.regions.length === 0 ? null : opens(found, country);
}

// "(PST)", "US Shift" or "EMEA hours" in a title is about the hours, not where you live.
const HOURS_IN_TITLE = /\b(?:[PMCE][SD]T|CES?T|GMT|UTC)\b|\b(?:US|UK|EU|EMEA|APAC|AMER|LATAM|Americas|Europe)\s+(?:shift|hours?|time ?zones?)\b/gi;

/** The places a job title names ("Solutions Architect (Singapore)", "SRE — UK"), and those places in words; null when none. */
function titlePlaces(title: string) {
  const found = places(title.replace(HOURS_IN_TITLE, " "));
  if (found.countries.length === 0 && found.regions.length === 0) return null;
  return { ...found, words: or([...found.countries.map(named), ...found.regions.map((region) => JOB_REGIONS[region])]) };
}

// Sentences that name no place are worth quoting only when they limit who can apply
// ("must be authorised to work…"), not when they describe the company.
const RESTRICTS = /\b(must|only|required|requires|need|needs|authori[sz]\w*|visa|sponsor\w*|citizens?(hip)?|eligible|cannot|can't|unable|not able)\b/i;

const MAX_QUOTES = 3;
const MAX_LOCATIONS = 4;

/** The role's locations as the ad writes them; a long list is cut short. */
function locationText(job: Pick<JobListing, "location" | "locations">) {
  const all = jobLocations(job).filter(Boolean);
  if (all.length === 0) return "Remote";
  const shown = all.slice(0, MAX_LOCATIONS).join("; ");
  return all.length > MAX_LOCATIONS ? `${shown} and ${all.length - MAX_LOCATIONS} more` : shown;
}

/** Whether someone living in a country can apply, from the role's location and the ad's own rules. */
export function eligibility(job: EligibilityInput, country: HomeCountry): Eligibility {
  const here = named(country.name);
  const location = locationText(job);
  const rules = [...new Set(job.rules)].filter((rule) => RESIDENCE.test(rule));
  const against: string[] = [];
  const naming: string[] = [];
  const unplaced: string[] = [];
  for (const rule of rules) {
    const opensHere = opensTo(rule, country);
    if (opensHere === null) {
      if (RESTRICTS.test(rule)) unplaced.push(rule);
    } else (opensHere ? naming : against).push(rule);
  }
  const result = (answer: EligibilityAnswer, reason: string, quotes: string[]): Eligibility => ({
    answer,
    reason,
    location,
    quotes: [...new Set(quotes)].slice(0, MAX_QUOTES),
  });

  const match = countryMatch(job, country, job.companyRegion);
  if (match === "named") return result("yes", `The location names ${here}.`, [...against, ...unplaced]);
  if (match === null) {
    const hires = hiresIn(job);
    if (hires) return result("no", `It hires in ${hires}.`, against);
  }
  // A "Remote" role whose title names somewhere else.
  const title = titlePlaces(job.title);
  const titleOpens = title !== null && opens(title, country);
  if (title && !titleOpens) return result("unlikely", `The job title says ${title.words}.`, [...against, ...naming]);
  // A "Remote" or "Worldwide" role whose ad asks for someone who lives elsewhere: "… only" settles it.
  const only = against.filter((rule) => /\bonly\b/i.test(rule));
  if (only.length > 0 || (against.length > 0 && naming.length === 0)) return result("unlikely", "The ad asks for someone who lives elsewhere.", against);
  const namesCountry = naming.filter((rule) => places(rule).countries.includes(country.name));
  if (namesCountry.length > 0) return result("yes", `The ad names ${here}.`, [...namesCountry, ...unplaced]);
  if (title?.countries.includes(country.name)) return result("yes", `The job title says ${title.words}.`, unplaced);
  if (match === "regional") return result("likely", `The location says ${JOB_REGIONS[country.region]}.`, [...naming, ...unplaced]);
  if (naming.length > 0) return result("likely", `The ad names ${JOB_REGIONS[country.region]}.`, [...naming, ...unplaced]);
  if (title && titleOpens) return result("likely", `The job title says ${title.words}.`, unplaced);
  if (match === "worldwide") {
    const saysAnywhere = jobLocations(job).some((place) => jobRegions(place).includes("anywhere"));
    return saysAnywhere
      ? result("yes", "The location is open worldwide.", unplaced)
      : result("likely", `The location only says Remote, and ${job.companyName} hires worldwide.`, unplaced);
  }
  return result("unclear", "Neither the location nor the ad says where you can live.", unplaced);
}

/** The answer as a heading. */
export function eligibilityHeading(answer: EligibilityAnswer, country: string) {
  const here = `people in ${named(country)}`;
  return {
    yes: `Open to ${here}`,
    likely: `Probably open to ${here}`,
    unlikely: `Probably not open to ${here}`,
    no: `Not open to ${here}`,
    unclear: `Not clear if it’s open to ${here}`,
  }[answer];
}
