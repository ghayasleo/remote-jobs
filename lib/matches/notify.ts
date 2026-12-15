import "server-only";

import { cleanCvData } from "@/lib/cv-maker/model";
import { BOARDS, type Snapshot } from "@/lib/data/snapshot";
import { boardKey } from "@/lib/data/job-boards/open-roles";
import { db, hasDatabase } from "@/lib/db";
import { jobPath, type JobListing } from "@/lib/jobs";
import { pushReady, pushToUser } from "@/lib/push";
import { postingClosed, rankMatches, seekerFrom, type RoleProfile } from "./model";

// The paid notifications, sent by the hourly snapshot cron right after it
// refreshes the roles and their profiles:
// - new roles that match a person's main CV, within the hour or once a day;
// - a saved job (Saved, Applied or Interviewing) that's no longer listed.
// Both go to every device linked to the person's account.

const DAY_MS = 23 * 60 * 60 * 1000; // "once a day" with an hour of slack for cron timing
const NOTIFIED_MATCHES = 10;

// People on a paid plan right now.
const PAID = (userId: string) => db()`
  select exists (
    select 1 from subscriptions s where s.user_id = ${userId} and s.status in ('active', 'trialing')
      and (s.current_period_end is null or s.current_period_end > now())
  ) as paid`;

async function isPaid(userId: string) {
  const [row] = (await PAID(userId)) as { paid: boolean }[];
  return Boolean(row?.paid);
}

/** Sends each due person the new roles that match their CV. */
export async function sendMatchNotifications(jobs: JobListing[], profiles: Map<string, RoleProfile>, now = new Date()) {
  if (!hasDatabase() || !pushReady()) return { skipped: "Push or database isn't set up" };
  const sql = db();
  const rows = (await sql`
    select m.user_id, m.frequency, m.last_sent_at, c.data
    from match_settings m join cvs c on c.user_id = m.user_id and c.kind = 'main'
    where m.frequency in ('daily', 'hourly')
      and exists (select 1 from push_subscriptions p where p.user_id = m.user_id)`) as {
    user_id: string;
    frequency: "daily" | "hourly";
    last_sent_at: string | Date;
    data: unknown;
  }[];
  let sent = 0;
  for (const row of rows) {
    const since = new Date(row.last_sent_at).toISOString();
    if (row.frequency === "daily" && now.getTime() - Date.parse(since) < DAY_MS) continue;
    const cv = cleanCvData(row.data);
    if (!cv || !(await isPaid(row.user_id))) continue;
    const fresh = jobs.filter((job) => job.postedAt !== null && job.postedAt > since);
    const matches = rankMatches(fresh, profiles, seekerFrom(cv), { limit: NOTIFIED_MATCHES, now: now.getTime() });
    if (matches.length === 0) continue;
    const count = matches.length;
    const shown = matches.slice(0, 3).map((match) => `${match.job.title} at ${match.job.companyName}`);
    const delivered = await pushToUser(row.user_id, {
      title: count === 1 ? "A new job matches your CV" : `${count} new jobs match your CV`,
      body: shown.join("\n") + (count > shown.length ? `\n…and ${count - shown.length} more` : ""),
      url: count === 1 ? jobPath(matches[0].job) : "/dashboard/matches",
      tag: `matches-${row.user_id}`,
    });
    if (delivered > 0) {
      await sql`update match_settings set last_sent_at = ${now.toISOString()} where user_id = ${row.user_id}`;
      sent++;
    }
  }
  return { people: rows.length, sent };
}

/** Whether a saved job ("company/id") is closed, from the snapshot's boards; null when it can't be told. */
function savedJobClosed(jobKey: string, boards: Snapshot["boards"]): boolean | null {
  const [company, ...rest] = jobKey.split("/");
  const board = BOARDS[company];
  return postingClosed(board ? boards[boardKey(board)] : undefined, rest.join("/"));
}

/** Tells people when a job they saved, applied to or are interviewing for is no longer listed. */
export async function sendClosedNotices(snapshot: Snapshot) {
  if (!hasDatabase() || !pushReady()) return { skipped: "Push or database isn't set up" };
  const sql = db();
  const rows = (await sql`
    select t.user_id, t.job_key, t.data->>'title' as title, t.data->>'companyName' as company_name
    from tracked_jobs t join match_settings m on m.user_id = t.user_id and m.closed
    where coalesce(t.data->>'deleted', 'false') <> 'true'
      and t.data->>'status' in ('saved', 'applied', 'interviewing')
      and exists (select 1 from push_subscriptions p where p.user_id = t.user_id)
      and not exists (select 1 from closed_notices n where n.user_id = t.user_id and n.job_key = t.job_key)`) as {
    user_id: string;
    job_key: string;
    title: string | null;
    company_name: string | null;
  }[];
  const closedByUser = new Map<string, typeof rows>();
  for (const row of rows) {
    if (savedJobClosed(row.job_key, snapshot.boards) === true) closedByUser.set(row.user_id, [...(closedByUser.get(row.user_id) ?? []), row]);
  }
  let sent = 0;
  for (const [userId, closed] of closedByUser) {
    if (!(await isPaid(userId))) continue;
    const named = closed.map((job) => (job.title ? `${job.title}${job.company_name ? ` at ${job.company_name}` : ""}` : "A saved job"));
    const delivered = await pushToUser(userId, {
      title: closed.length === 1 ? "A saved job closed" : `${closed.length} saved jobs closed`,
      body:
        named.slice(0, 3).join("\n") +
        (named.length > 3 ? `\n…and ${named.length - 3} more` : "") +
        (closed.length === 1 ? "\nIt’s no longer on the company’s job board." : "\nThey’re no longer on the companies’ job boards."),
      url: "/dashboard/jobs",
      tag: `closed-${userId}`,
    });
    if (delivered === 0) continue;
    await sql`
      insert into closed_notices (user_id, job_key)
      select ${userId}, unnest(${closed.map((job) => job.job_key)}::text[])
      on conflict do nothing`;
    sent++;
  }
  return { checked: rows.length, sent };
}
