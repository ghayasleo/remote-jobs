import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { getBoard, readRoleDetails } from "@/lib/data/job-boards";
import { postingLines } from "@/lib/data/job-boards/sanitize";
import { db, hasDatabase } from "@/lib/db";
import type { JobListing } from "@/lib/jobs";
import { roleProfileFrom, type RoleProfile } from "./model";

// Role profiles: what each open remote role's ad asks for (lib/matches/model.ts),
// read from the ad once and kept in role_profiles. The hourly snapshot cron
// reads the newest roles without one, a bounded number a run so it stays
// gentle with the job boards, and removes those of roles that closed.

const PER_RUN = 300;
const BOARDS_AT_ONCE = 6;
const TIME_BUDGET_MS = 90_000;

const keyOf = (job: Pick<JobListing, "company" | "id">) => `${job.company}/${job.id}`;

/** Reads profiles for open roles that haven't got one, newest first, and forgets closed roles'. */
export async function refreshRoleProfiles(jobs: JobListing[], { perRun = PER_RUN, budgetMs = TIME_BUDGET_MS } = {}) {
  if (!hasDatabase()) return { skipped: "No database" };
  const sql = db();
  const keys = jobs.map(keyOf);
  // Closed roles first, so the table only ever holds open ones.
  const removed = keys.length > 0 ? ((await sql`delete from role_profiles where not (job_key = any(${keys}::text[])) returning job_key`) as unknown[]).length : 0;

  const have = new Set(((await sql`select job_key from role_profiles`) as { job_key: string }[]).map((row) => row.job_key));
  const missing = jobs.filter((job) => !have.has(keyOf(job))).slice(0, perRun); // jobs are newest first
  const byBoard = new Map<string, JobListing[]>();
  for (const job of missing) byBoard.set(job.company, [...(byBoard.get(job.company) ?? []), job]);

  const deadline = Date.now() + budgetMs;
  const queue = [...byBoard.entries()];
  let read = 0;
  const worker = async () => {
    for (let next = queue.shift(); next && Date.now() < deadline; next = queue.shift()) {
      const [slug, roles] = next;
      const board = getBoard(slug);
      if (!board) continue;
      const details = await readRoleDetails(board, roles.map((role) => role.id)).catch(() => new Map());
      const rows = roles.map((role) => {
        const detail = details.get(role.id);
        // Without the ad, the title alone still says something; the role is read again only if it reopens.
        const profile = roleProfileFrom(role.title, detail ? postingLines(detail.html) : "", role.companyName);
        return { job_key: keyOf(role), ...profile };
      });
      await sql`
        insert into role_profiles (job_key, skills, years, rules)
        select item->>'job_key', item->'skills', item->'years', item->'rules'
        from jsonb_array_elements(${JSON.stringify(rows)}::jsonb) as item
        on conflict (job_key) do nothing`;
      read += rows.length;
    }
  };
  await Promise.all(Array.from({ length: BOARDS_AT_ONCE }, worker));
  return { profiles: have.size + read, read, removed, left: Math.max(0, jobs.length - have.size - read) };
}

/** Every stored role profile, by job key. Changes with the hourly snapshot. */
export async function getRoleProfiles(): Promise<Map<string, RoleProfile>> {
  "use cache";
  cacheLife("hours");
  cacheTag("roles");
  return readRoleProfiles();
}

/** The same, uncached, for the cron that just refreshed them. */
export async function readRoleProfiles(): Promise<Map<string, RoleProfile>> {
  if (!hasDatabase()) return new Map();
  const rows = (await db()`select job_key, skills, years, rules from role_profiles`) as ({ job_key: string } & RoleProfile)[];
  return new Map(rows.map(({ job_key, skills, years, rules }) => [job_key, { skills, years, rules }]));
}
