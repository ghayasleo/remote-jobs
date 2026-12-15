import { compareWithRole, postingRules } from "@/lib/cv/analyze";
import { cvCountry, yearsNote, type FitNote } from "@/lib/cv/fit";
import { findSkills } from "@/lib/cv/skills";
import { cvPlainText, type CvData } from "@/lib/cv-maker/model";
import { jobText } from "@/lib/cv-maker/tailor";
import { eligibility, eligibilityHeading, type EligibilityAnswer, type HomeCountry } from "@/lib/eligibility";
import { findRole } from "@/lib/data/job-boards/dedupe";
import type { OpenRoles } from "@/lib/data/job-boards/open-roles";
import { jobCategory, type JobCategory, type JobListing } from "@/lib/jobs";

// Jobs that fit a person's main CV, a paid extra: every open remote role is
// scored against the CV with plain rules (no AI), from what the role's ad
// asks for (its RoleProfile, read once per role). A role counts as a match
// when it's in the same line of work as the CV, the CV shows enough of the
// skills the ad names, and the ad isn't closed to where the CV says the
// person lives. Each match says why, in the CV's and the ad's own terms.

/** What a role's ad asks for, kept so it isn't read again. */
export type RoleProfile = {
  /** Skills the ad names, most mentioned first. */
  skills: { name: string; count: number }[];
  /** "5+ years of experience…" lines. */
  years: string[];
  /** Sentences about where you must live, time zones or work authorisation. */
  rules: string[];
};

const PROFILE_SKILLS = 25;
/** How many of the ad's skills are weighed: the ones it names most. */
const WEIGHED_SKILLS = 12;
const MIN_FOUND = 2;
const MIN_COVERAGE = 0.3;
export const MATCHES_SHOWN = 30;
/** At most this many roles from one company, so one big employer doesn't fill the list. */
const PER_COMPANY = 3;
const DAY_MS = 86_400_000;

/** A role's profile from its title and the ad's text (plain lines). */
export function roleProfileFrom(title: string, text: string, companyName: string): RoleProfile {
  const body = jobText(text);
  const roleText = `${title}\n${body}`;
  return {
    skills: findSkills(roleText).slice(0, PROFILE_SKILLS),
    years: compareWithRole("", roleText, { company: companyName }).years,
    rules: postingRules(body, 8),
  };
}

/** What a CV brings to matching: its skills, its lines of work, where it says the person lives. */
export type Seeker = { cv: CvData; skills: Set<string>; categories: Set<JobCategory>; country: HomeCountry | null };

export function seekerFrom(cv: CvData): Seeker {
  const roles = cv.sections.flatMap((section) => (section.type === "experience" ? section.items.map((item) => item.role) : [])).slice(0, 3);
  const categories = new Set([cv.basics.headline, ...roles].filter((title) => title.trim()).map((title) => jobCategory(title, null)));
  categories.delete("other");
  return { cv, skills: new Set(findSkills(cvPlainText(cv)).map((skill) => skill.name)), categories, country: cvCountry(cv) };
}

export type JobMatch = {
  job: JobListing;
  score: number;
  /** The ad's skills the CV shows, most mentioned first, out of `weighed`. */
  found: string[];
  weighed: number;
  /** Whether the person can apply from where their CV says they live; null when it doesn't say. */
  where: { answer: EligibilityAnswer; text: string } | null;
  years: FitNote | null;
};

const WHERE_POINTS: Record<EligibilityAnswer, number> = { yes: 12, likely: 6, unclear: 0, unlikely: 0, no: 0 };

/** How one role fits the CV, or null when it isn't a match. */
export function matchJob(job: JobListing, profile: RoleProfile, seeker: Seeker, now = Date.now()): JobMatch | null {
  if (seeker.categories.size > 0 && !seeker.categories.has(job.category)) return null;
  const wanted = profile.skills.slice(0, WEIGHED_SKILLS);
  if (wanted.length === 0) return null;
  const found = wanted.filter((skill) => seeker.skills.has(skill.name));
  const coverage = found.reduce((sum, skill) => sum + skill.count, 0) / wanted.reduce((sum, skill) => sum + skill.count, 0);
  if (found.length < Math.min(MIN_FOUND, wanted.length) || coverage < MIN_COVERAGE) return null;

  let where: JobMatch["where"] = null;
  if (seeker.country) {
    const answer = eligibility({ ...job, companyName: job.companyName, companyRegion: job.companyRegion ?? null, rules: profile.rules }, seeker.country);
    if (answer.answer === "no" || answer.answer === "unlikely") return null;
    where = { answer: answer.answer, text: eligibilityHeading(answer.answer, seeker.country.name) };
  }
  const years = yearsNote(seeker.cv, profile.years, now);
  const fresh = job.postedAt !== null && now - Date.parse(job.postedAt) < 3 * DAY_MS;
  const score = coverage * 100 + found.length * 4 + (where ? WHERE_POINTS[where.answer] : 0) - (years?.tone === "check" ? 15 : 0) + (fresh ? 5 : 0);
  return { job, score, found: found.map((skill) => skill.name), weighed: wanted.length, where, years };
}

/** The best matches among these roles, best first, a few per company. Roles without a profile yet are left out. */
export function rankMatches(jobs: JobListing[], profiles: Map<string, RoleProfile>, seeker: Seeker, { limit = MATCHES_SHOWN, now = Date.now() } = {}) {
  const matches: JobMatch[] = [];
  for (const job of jobs) {
    const profile = profiles.get(`${job.company}/${job.id}`);
    const match = profile && matchJob(job, profile, seeker, now);
    if (match) matches.push(match);
  }
  const perCompany = new Map<string, number>();
  return matches
    .sort((a, b) => b.score - a.score)
    .filter((match) => {
      const count = (perCompany.get(match.job.company) ?? 0) + 1;
      perCompany.set(match.job.company, count);
      return count <= PER_COMPANY;
    })
    .slice(0, limit);
}

/** "React, TypeScript and Node.js". */
export const listNames = (names: string[]) => (names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** Why it's a match, in one line about skills. */
export const skillsReason = (match: Pick<JobMatch, "found" | "weighed">) =>
  `Your CV shows ${listNames(match.found.slice(0, 4))}${match.found.length > 4 ? ` and ${match.found.length - 4} more` : ""}: ${match.found.length} of the ${match.weighed} skills the ad names most.`;

/**
 * Whether a posting is closed: its board was read and the posting isn't on it.
 * null when that can't be told: the board wasn't read, or its list was cut
 * short (remote roles first) before the posting could appear.
 */
export function postingClosed(open: OpenRoles | null | undefined, id: string): boolean | null {
  if (!open || !id) return null;
  if (findRole(open.roles, id)) return false;
  const complete = open.roles.length >= open.total || open.remote < open.roles.length;
  return complete ? true : null;
}
