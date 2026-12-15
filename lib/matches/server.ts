import "server-only";

import { getRemoteJobs } from "@/lib/data/jobs";
import { listCvs } from "@/lib/cv-maker/store";
import { db } from "@/lib/db";
import { jobPath } from "@/lib/jobs";
import { MATCH_FREQUENCIES, type MatchFrequency, type MatchSettings, type MatchView } from "./view";
import { rankMatches, seekerFrom, skillsReason } from "./model";
import { getRoleProfiles } from "./profiles";

// The Matches tab: the open remote roles that fit the person's main CV, best
// first, and their notification choices. Paid plans only (checked by callers).

const DAY_MS = 86_400_000;

export type MatchesResult = { hasCv: false } | { hasCv: true; country: string | null; matches: MatchView[]; unread: number };

export async function matchesFor(userId: string, now = Date.now()): Promise<MatchesResult> {
  const [{ main }, jobs, profiles] = await Promise.all([listCvs(userId), getRemoteJobs(), getRoleProfiles()]);
  if (!main) return { hasCv: false };
  const seeker = seekerFrom(main.data);
  const matches = rankMatches(jobs, profiles, seeker, { now }).map(
    (match): MatchView => ({
      key: `${match.job.company}/${match.job.id}`,
      href: jobPath(match.job),
      title: match.job.title,
      companyName: match.job.companyName,
      domain: match.job.domain,
      location: match.job.location,
      postedAt: match.job.postedAt,
      isNew: match.job.postedAt !== null && now - Date.parse(match.job.postedAt) < DAY_MS,
      skills: skillsReason(match),
      where: match.where,
      years: match.years,
    }),
  );
  // Roles whose ads haven't been read yet aren't matched; the hourly refresh reads them a few hundred at a time.
  const unread = jobs.filter((job) => !profiles.has(`${job.company}/${job.id}`)).length;
  return { hasCv: true, country: seeker.country?.name ?? null, matches, unread };
}

export async function matchSettingsFor(userId: string): Promise<MatchSettings | null> {
  const [row] = (await db()`select frequency, closed from match_settings where user_id = ${userId}`) as { frequency: string; closed: boolean }[];
  if (!row) return null;
  return { frequency: MATCH_FREQUENCIES.find((value) => value === row.frequency) ?? "daily", closed: row.closed };
}

/** Saves the choices. Turning match notifications on starts counting new roles from now. */
export async function saveMatchSettings(userId: string, { frequency, closed }: { frequency: MatchFrequency; closed: boolean }) {
  await db()`
    insert into match_settings (user_id, frequency, closed)
    values (${userId}, ${frequency}, ${closed})
    on conflict (user_id) do update set
      frequency = excluded.frequency,
      closed = excluded.closed,
      last_sent_at = case when match_settings.frequency = 'off' and excluded.frequency <> 'off' then now() else match_settings.last_sent_at end,
      updated_at = now()`;
  return matchSettingsFor(userId);
}
