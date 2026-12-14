import "server-only";

import { getCompany } from "@/lib/data/companies";
import { getJob, getRemoteJobs } from "@/lib/data/jobs";
import { jobPath } from "@/lib/jobs";
import { postingLines } from "@/lib/data/job-boards/sanitize";
import { compareWithRole } from "@/lib/cv/analyze";
import { whereNote, yearsNote, type FitNote } from "@/lib/cv/fit";
import { generateJson } from "@/lib/ai/generate";
import { creditsAccess } from "@/lib/ai/credits";
import { creditsProblem } from "@/lib/ai/credits-model";
import { aiAccessFor, overHourlyLimit, recordUsage } from "@/lib/ai/keys";
import { ProviderError } from "@/lib/ai/providers";
import { db } from "@/lib/db";
import { PAID_ONLY, hasPaidPlan } from "@/lib/plan";
import { cleanCvData, cvPlainText, starterCv, type CvData, type CvRecord } from "./model";
import { TAILOR_SYSTEM, TailorAnswer, applyRewrite, cleanAnalysis, cleanChanges, tailorPrompt } from "./ai-tailor";
import { jobText, tailorCv } from "./tailor";

// A person's CVs in the database: the main one and the ones tailored to saved
// jobs. Shared by the CV API routes and the account MCP server, so both see
// and change the same thing.

type Row = {
  id: string;
  kind: "main" | "tailored";
  job_key: string | null;
  title: string;
  data: unknown;
  gaps: unknown;
  analysis: unknown;
  changes: unknown;
  updated_at: Date | string;
};

function toRecord(row: Row): CvRecord {
  return {
    id: row.id,
    kind: row.kind,
    jobKey: row.job_key,
    title: row.title,
    data: cleanCvData(row.data) ?? starterCv(),
    gaps: Array.isArray(row.gaps) ? row.gaps.filter((gap): gap is string => typeof gap === "string") : [],
    analysis: cleanAnalysis(row.analysis),
    changes: cleanChanges(row.changes),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The main CV (null until it's first saved) and the tailored ones, newest first. */
/** Tailored CVs with the job each is for: its title, company and logo, and whether it's still open. */
export async function withJobs(records: CvRecord[]): Promise<CvRecord[]> {
  if (!records.some((record) => record.kind === "tailored" && record.jobKey)) return records;
  const open = new Map<string, Awaited<ReturnType<typeof getRemoteJobs>>[number]>();
  for (const job of await getRemoteJobs()) for (const id of [job.id, ...(job.mergedIds ?? [])]) open.set(`${job.company}/${id}`, job);
  return Promise.all(
    records.map(async (record) => {
      if (record.kind !== "tailored" || !record.jobKey) return record;
      const [slug, ...rest] = record.jobKey.split("/");
      const listing = open.get(record.jobKey);
      const company = listing ? null : await getCompany(slug);
      const companyName = listing?.companyName ?? company?.name ?? slug;
      // Saved as "<role> at <company>" when it was made.
      const title = listing?.title ?? (record.title.endsWith(` at ${companyName}`) ? record.title.slice(0, -` at ${companyName}`.length) : record.title);
      return {
        ...record,
        job: {
          title,
          companyName,
          domain: listing?.domain ?? company?.domain ?? null,
          location: listing?.location ?? "",
          open: Boolean(listing),
          href: jobPath({ company: slug, id: rest.join("/"), title }),
        },
      };
    }),
  );
}

export async function listCvs(userId: string): Promise<{ main: CvRecord | null; tailored: CvRecord[] }> {
  const rows = (await db()`
    select id, kind, job_key, title, data, gaps, analysis, changes, updated_at from cvs
    where user_id = ${userId} order by updated_at desc`) as Row[];
  const records = rows.map(toRecord);
  return { main: records.find((record) => record.kind === "main") ?? null, tailored: records.filter((record) => record.kind === "tailored") };
}

export async function getCv(userId: string, id: string): Promise<CvRecord | null> {
  if (!UUID.test(id)) return null;
  const [row] = (await db()`
    select id, kind, job_key, title, data, gaps, analysis, changes, updated_at from cvs where user_id = ${userId} and id = ${id}`) as Row[];
  return row ? toRecord(row) : null;
}

export async function saveMainCv(userId: string, data: CvData): Promise<CvRecord> {
  const [row] = (await db()`
    insert into cvs (user_id, kind, title, data)
    values (${userId}, 'main', 'Main CV', ${JSON.stringify(data)}::jsonb)
    on conflict (user_id) where kind = 'main'
    do update set data = excluded.data, updated_at = now()
    returning id, kind, job_key, title, data, gaps, analysis, changes, updated_at`) as Row[];
  return toRecord(row);
}

export async function saveCv(userId: string, id: string, data: CvData): Promise<CvRecord | null> {
  if (!UUID.test(id)) return null;
  const [row] = (await db()`
    update cvs set data = ${JSON.stringify(data)}::jsonb, updated_at = now()
    where user_id = ${userId} and id = ${id}
    returning id, kind, job_key, title, data, gaps, analysis, changes, updated_at`) as Row[];
  return row ? toRecord(row) : null;
}

/** Deletes a tailored CV. The main one can't be deleted this way. */
/** Deletes every CV the person has, the main one and the tailored copies. How many went. */
export async function deleteAllCvs(userId: string): Promise<number> {
  const rows = await db()`delete from cvs where user_id = ${userId} returning id`;
  return rows.length;
}

export async function deleteCv(userId: string, id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const rows = await db()`delete from cvs where user_id = ${userId} and id = ${id} and kind = 'tailored' returning id`;
  return rows.length > 0;
}

type Posting = { title: string; companyName: string; domain: string | null; text: string; location: string; locations: string[]; companyRegion: string | null };

/** A job's posting: the live one while it's open, otherwise what was saved with it. Null if it's gone. */
async function postingFor(userId: string, jobKey: string): Promise<Posting | null> {
  const [company, ...rest] = jobKey.split("/");
  const id = rest.join("/");
  if (!company || !id) return null;
  const job = await getJob(company, id);
  if (job?.status === "open") {
    return {
      title: job.role.title,
      companyName: job.company.name,
      domain: job.company.domain,
      text: job.detail ? postingLines(job.detail.html) : "",
      location: job.role.location,
      locations: job.locations,
      companyRegion: job.company.region || null,
    };
  }
  const [saved] = (await db()`select data from tracked_jobs where user_id = ${userId} and job_key = ${jobKey}`) as { data: { title?: string; companyName?: string; location?: string } }[];
  return saved?.data?.title
    ? { title: saved.data.title, companyName: saved.data.companyName ?? company, domain: null, text: "", location: saved.data.location ?? "", locations: [], companyRegion: null }
    : null;
}

const MISSING_SHOWN = 12;
const validKey = (jobKey: string) => /^[^/]+\/.+/.test(jobKey);

export type MatchResult =
  | {
      ok: true;
      title: string;
      companyName: string;
      domain: string | null;
      /** Skills the posting names that the main CV shows, and the ones it doesn't (the most mentioned, with how many more). */
      found: string[];
      missing: string[];
      missingMore: number;
      /** The role against the person: where they can apply from, and their years of work. */
      notes: FitNote[];
      /** Lines from the posting that are often hard filters: years of experience, where you can work from. */
      requirements: string[];
      /** The copy already tailored to this job, if there is one. */
      tailoredId: string | null;
    }
  | { ok: false; status: number; error: string };

/** How the main CV lines up with one job ("company/id"). Paid plan only. */
export async function matchForJob(userId: string, jobKey: string): Promise<MatchResult> {
  if (!validKey(jobKey)) return { ok: false, status: 400, error: "Which job?" };
  if (!(await hasPaidPlan(userId))) return { ok: false, status: 402, error: PAID_ONLY };
  const { main } = await listCvs(userId);
  if (!main) return { ok: false, status: 409, error: "Add your CV first: make it in the CV maker or import the one you have." };
  const posting = await postingFor(userId, jobKey);
  if (!posting) return { ok: false, status: 404, error: "That job isn't on RemoteJobs any more." };
  const comparison = compareWithRole(cvPlainText(main.data), `${posting.title}\n${jobText(posting.text)}`, { company: posting.companyName });
  const years = yearsNote(main.data, comparison.years);
  const notes = [whereNote(main.data, posting, posting.companyRegion), years].filter((note) => note !== null);
  const [copy] = (await db()`select id from cvs where user_id = ${userId} and kind = 'tailored' and job_key = ${jobKey}`) as { id: string }[];
  return {
    ok: true,
    title: posting.title,
    companyName: posting.companyName,
    domain: posting.domain,
    found: comparison.found.map((skill) => skill.name),
    missing: comparison.missing.slice(0, MISSING_SHOWN).map((skill) => skill.name),
    missingMore: Math.max(0, comparison.missing.length - MISSING_SHOWN),
    notes,
    // The years line is already said, against the CV, in the notes.
    requirements: [...(years ? [] : comparison.years), ...comparison.constraints],
    tailoredId: copy?.id ?? null,
  };
}

export type TailorResult =
  | { ok: true; record: CvRecord; created: boolean; matched: string[] }
  | { ok: false; status: number; error: string };

/** 428: there's no AI to tailor with: no key of the person's own, and no included CVs (off, used up or paused). */
export const NEEDS_KEY = "Add your AI key to tailor CVs.";

/**
 * A copy of the main CV tailored to one job ("company/id"). If one already
 * exists for that job it's returned as it is, so edits made to it are never
 * overwritten, unless `again` asks for it to be made afresh. Paid plan only.
 * It runs on the person's own AI key if they've added one, otherwise on one of
 * the plan's included tailored CVs (lib/ai/credits.ts): the model rewrites the headline,
 * summary and bullets toward the role and says how the person fits it, and
 * every line of its answer is checked before it's used (lib/cv-maker/ai-tailor.ts).
 */
export async function tailorForJob(userId: string, jobKey: string, { again = false } = {}): Promise<TailorResult> {
  if (!validKey(jobKey)) return { ok: false, status: 400, error: "Which job?" };
  if (!(await hasPaidPlan(userId))) return { ok: false, status: 402, error: PAID_ONLY };

  if (!again) {
    const [existing] = (await db()`
      select id, kind, job_key, title, data, gaps, analysis, changes, updated_at from cvs
      where user_id = ${userId} and kind = 'tailored' and job_key = ${jobKey}`) as Row[];
    if (existing) return { ok: true, record: toRecord(existing), created: false, matched: [] };
  }

  const { main } = await listCvs(userId);
  if (!main) return { ok: false, status: 409, error: "Make your main CV first; tailored CVs start from it." };
  let access = await aiAccessFor(userId);
  if (!access) {
    const credits = await creditsAccess(userId);
    if (!credits.ok) return { ok: false, status: 428, error: creditsProblem(credits.status) ?? NEEDS_KEY };
    access = credits.access;
  }
  if (await overHourlyLimit(userId, "tailor")) return { ok: false, status: 429, error: "That's a lot of tailoring in an hour. Try again a little later." };
  const posting = await postingFor(userId, jobKey);
  if (!posting) return { ok: false, status: 404, error: "That job isn't on RemoteJobs any more." };

  const cleanPosting = { title: posting.title, companyName: posting.companyName, text: jobText(posting.text) };
  let answer: TailorAnswer;
  try {
    const result = await generateJson(access, { system: TAILOR_SYSTEM, prompt: tailorPrompt(main.data, cleanPosting), schema: TailorAnswer, name: "tailored_cv" });
    answer = result.data;
    await recordUsage(userId, { kind: "tailor", source: access.source, provider: access.provider, model: access.model, ...result.usage, ok: true });
  } catch (error) {
    await recordUsage(userId, { kind: "tailor", source: access.source, provider: access.provider, model: access.model, ok: false });
    // A problem with the person's own key is theirs to fix; one with the site's key isn't, so it isn't named.
    const message = error instanceof ProviderError && access.source === "own-key" ? error.message : "Couldn't tailor your CV just now. Please try again later.";
    return { ok: false, status: 502, error: message };
  }

  // The checked rewrite, then the matching lines and skills moved first, with fresh ids.
  const rewrite = applyRewrite(main.data, answer);
  const tailoring = tailorCv(rewrite.data, { title: posting.title, text: posting.text });
  const analysis = cleanAnalysis({ ...answer.fit, model: access.model, rejected: rewrite.rejected });
  const title = `${posting.title} at ${posting.companyName}`.slice(0, 200);
  // Making it again: the old copy goes only now that the new one can be made.
  if (again) await db()`delete from cvs where user_id = ${userId} and kind = 'tailored' and job_key = ${jobKey}`;

  const [row] = (await db()`
    insert into cvs (user_id, kind, job_key, title, data, gaps, analysis, changes)
    values (${userId}, 'tailored', ${jobKey}, ${title}, ${JSON.stringify(tailoring.data)}::jsonb, ${JSON.stringify(tailoring.gaps)}::jsonb,
      ${analysis ? JSON.stringify(analysis) : null}::jsonb, ${JSON.stringify(rewrite.changes)}::jsonb)
    on conflict (user_id, job_key) where kind = 'tailored' do nothing
    returning id, kind, job_key, title, data, gaps, analysis, changes, updated_at`) as Row[];
  if (!row) return tailorForJob(userId, jobKey);
  return { ok: true, record: toRecord(row), created: true, matched: tailoring.matched };
}
