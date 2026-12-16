// Finds remote-hiring companies that aren't on the remoteintech list yet,
// reads each one's own job board, and writes data/new-companies.json, which
// the site merges with the list (lib/data/new-companies.ts).
//
// Where names come from:
// - Hacker News "Ask HN: Who is hiring?" threads: top-level posts that say
//   REMOTE, with the company's own links (its website, often its job board).
// - Other remote job sites' public feeds, for company names only. Their jobs
//   are never kept or shown: a company counts only once its own job board is
//   found, and its roles are read from there.
//
// A company is kept only when its job board is confirmed to be that company's
// (the board reports the same name, or a Hacker News post links to it), it
// isn't already on the site (same name, website or board), and it has at
// least one remote role open. Companies kept by an earlier run stay while
// their board still answers.
//
// Run with: npm run companies:find
// Look without writing anything: npm run companies:find -- --dry

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { parse as parseYaml } from "yaml";
import { readTar } from "../lib/data/tar.ts";
import { baseDomain, hostOf, sameName, similar, squash } from "../lib/data/same-company.ts";
import { decodeEntities, detectBoards, PROVIDERS, type Board, type Fetcher, type ProviderId } from "../lib/data/job-boards/providers.ts";

const TARBALL_URL = "https://codeload.github.com/remoteintech/remote-jobs/tar.gz/main";
const BOARDS_FILE = new URL("../data/job-boards.json", import.meta.url);
const OUTPUT = new URL("../data/new-companies.json", import.meta.url);
const HN_THREADS = 3;
const CONCURRENCY = 8;
const TIMEOUT_MS = 10_000;
const HEADERS = { "user-agent": "Mozilla/5.0 (compatible; RemoteJobsCompanyFinder/1.0)" };
const dry = process.argv.includes("--dry");

// Names that aren't one employer: job sites, staffing and talent marketplaces.
const NOT_EMPLOYERS = new Set(
  ["jobgether", "crossover", "toptal", "turing", "braintrust", "andela", "mercor", "outlier", "remotehunter", "lemonio", "proxify", "arc", "hirewithnear", "dataannotation"].map(squash),
);

export type NewCompany = {
  name: string;
  /** Its own website, when known ("" when only its job board is). */
  website: string;
  /** One line from its own website's description, when it has one. */
  description: string;
  board: Board;
  /** Where its name was found: "hacker-news", or a job site's name. */
  source: string;
  /** ISO date it was first found. */
  foundAt: string;
};

type Candidate = { name: string; website: string; boards: Board[]; source: string };

/* ---------- fetching ---------- */

async function fetchJson(url: string): Promise<unknown> {
  try {
    const response = await fetch(url, { headers: { ...HEADERS, accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

async function fetchText(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, { headers: HEADERS, redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) });
    return response.ok ? (await response.text()).slice(0, 1_000_000) : null;
  } catch {
    return null;
  }
}

/** The same fetching the site does, for reading boards. */
const get: Fetcher = async (url, init = {}) => {
  try {
    const response = await fetch(url, {
      method: init.method ?? "GET",
      headers: {
        ...HEADERS,
        accept: init.as === "text" ? "application/rss+xml, application/xml, text/xml, */*" : "application/json",
        ...(init.body !== undefined && { "content-type": "application/json" }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return init.as === "text" ? await response.text() : await response.json();
  } catch {
    return null;
  }
};

/* ---------- what the site already has ---------- */

type Known = { names: string[]; domains: Set<string>; slugs: Set<string>; boards: Set<string> };

const boardKey = (board: Board) => `${board.provider}:${board.token.toLowerCase()}`;

async function loadKnown(): Promise<Known> {
  const response = await fetch(TARBALL_URL);
  if (!response.ok) throw new Error(`Downloading ${TARBALL_URL} failed: ${response.status}`);
  const known: Known = { names: [], domains: new Set(), slugs: new Set(), boards: new Set() };
  readTar(gunzipSync(Buffer.from(await response.arrayBuffer())), (path, content) => {
    const slug = /^[^/]+\/src\/companies\/([^/]+)\.md$/.exec(path)?.[1];
    if (!slug) return;
    const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content.toString("utf8"))?.[1];
    if (!front) return;
    try {
      const data = (parseYaml(front) ?? {}) as Record<string, unknown>;
      known.slugs.add(slug);
      known.names.push(String(data.title ?? slug));
      const host = hostOf(String(data.website ?? ""));
      if (host) known.domains.add(baseDomain(host));
    } catch {
      // an unreadable file isn't a company the site shows
    }
  });
  const boards = (JSON.parse(readFileSync(BOARDS_FILE, "utf8")) as { boards: Record<string, Board> }).boards;
  for (const board of Object.values(boards)) known.boards.add(boardKey(board));
  return known;
}

function previousCompanies(): Record<string, NewCompany> {
  if (!existsSync(OUTPUT)) return {};
  try {
    return (JSON.parse(readFileSync(OUTPUT, "utf8")) as { companies?: Record<string, NewCompany> }).companies ?? {};
  } catch {
    return {};
  }
}

/* ---------- names from Hacker News ---------- */

const ATS_OR_NOISE = /(greenhouse\.io|grnh\.se|lever\.co|ashbyhq\.com|workable\.com|recruitee\.com|smartrecruiters\.com|personio\.|teamtailor\.com|breezy\.hr|bamboohr\.com|rippling\.com|gem\.com|pinpointhq\.com|myworkdayjobs\.com|ycombinator\.com|workatastartup\.com|linkedin\.com|github\.com|twitter\.com|x\.com|calendly\.com|google\.com|notion\.site|wellfound\.com|angel\.co|forms\.|typeform\.com|youtube\.com|medium\.com)/i;

/** A company's name as people write it: no "(YC W21)", ", Inc." or ".com". */
export function cleanName(raw: string) {
  return raw
    .replace(/\((?:[^)]*)\)|\[[^\]]*\]/g, " ")
    .replace(/\bYC\s*'?[A-Z]?\d{2}\b/gi, " ")
    .replace(/,?\s+(inc|llc|ltd|limited|gmbh|corp|plc)\.?$/i, "")
    .replace(/\.com$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** HTML text with every entity decoded, hex ones too ("https:&#x2F;&#x2F;" in Hacker News posts). */
const decodeHtml = (text: string) => decodeEntities(text.replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16))));

/** A post's first line split at "|": "Acme (YC W21) | Senior Engineer | REMOTE (US)". */
export function hnCandidate(html: string): Candidate | null {
  const firstLine = decodeHtml(html.split(/<p>/i)[0].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  if (!/\bremote\b/i.test(firstLine) || /\b(no|not)\s+remote\b|\bon-?site only\b/i.test(firstLine)) return null;
  const name = cleanName(firstLine.split(/\s*\|\s*|\s[•·–—]\s|\s-\s/)[0].replace(/https?:\/\/\S+/g, ""));
  if (name.length < 2 || name.length > 60) return null;
  const links = [...html.matchAll(/href="([^"]+)"/gi)].map((match) => decodeHtml(match[1]));
  const text = `${decodeHtml(html)} ${links.join(" ")}`;
  // The website is a link whose domain looks like the company's name: posts also link blogs, demos and docs.
  const website = links
    .filter((link) => /^https?:\/\//.test(link) && !ATS_OR_NOISE.test(link))
    .map((link) => baseDomain(hostOf(link)))
    .find((domain) => domain && similar(domain.split(".")[0], name));
  const boards = [...new Map(detectBoards(text).map((board) => [boardKey(board), board])).values()];
  return { name, website: website ? `https://${website}` : "", boards, source: "hacker-news" };
}

async function hackerNewsCandidates(): Promise<Candidate[]> {
  const search = (await fetchJson("https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&hitsPerPage=30")) as {
    hits?: { objectID: string; title: string }[];
  } | null;
  const threads = (search?.hits ?? []).filter((hit) => /who is hiring/i.test(hit.title)).slice(0, HN_THREADS);
  const candidates: Candidate[] = [];
  for (const thread of threads) {
    const item = (await fetchJson(`https://hn.algolia.com/api/v1/items/${thread.objectID}`)) as { children?: { text?: string | null }[] } | null;
    for (const post of item?.children ?? []) {
      const candidate = post.text ? hnCandidate(post.text) : null;
      if (candidate) candidates.push(candidate);
    }
    console.log(`  ${thread.title}: ${item?.children?.length ?? 0} posts`);
  }
  return candidates;
}

/* ---------- names from other job sites (names only) ---------- */

async function jobSiteNames(): Promise<Candidate[]> {
  const names: { name: string; source: string }[] = [];
  const remoteOk = (await fetchJson("https://remoteok.com/api")) as { company?: string }[] | null;
  for (const job of remoteOk ?? []) if (job.company) names.push({ name: job.company, source: "remoteok" });
  const remotive = (await fetchJson("https://remotive.com/api/remote-jobs")) as { jobs?: { company_name?: string }[] } | null;
  for (const job of remotive?.jobs ?? []) if (job.company_name) names.push({ name: job.company_name, source: "remotive" });
  const jobicy = (await fetchJson("https://jobicy.com/api/v2/remote-jobs?count=100")) as { jobs?: { companyName?: string }[] } | null;
  for (const job of jobicy?.jobs ?? []) if (job.companyName) names.push({ name: job.companyName, source: "jobicy" });
  const himalayas = (await fetchJson("https://himalayas.app/jobs/api?limit=100")) as { jobs?: { companyName?: string }[] } | null;
  for (const job of himalayas?.jobs ?? []) if (job.companyName) names.push({ name: job.companyName, source: "himalayas" });
  const wwr = await fetchText("https://weworkremotely.com/remote-jobs.rss");
  for (const title of wwr?.match(/<title>([^<]+)<\/title>/g) ?? []) {
    const name = decodeEntities(title.replace(/<\/?title>/g, "")).split(":")[0]?.trim();
    if (name && !/we work remotely/i.test(name)) names.push({ name, source: "weworkremotely" });
  }
  const counts = names.reduce<Record<string, number>>((all, { source }) => ({ ...all, [source]: (all[source] ?? 0) + 1 }), {});
  console.log("  job sites:", counts);
  return names.map(({ name, source }) => ({ name: cleanName(decodeHtml(name)), website: "", boards: [], source }));
}

/* ---------- finding and checking the board ---------- */

/** Board tokens to try for a name: "Acme Labs" → acmelabs, acme-labs. */
export const guesses = (name: string) => {
  const dashed = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return [...new Set([squash(name), dashed].filter((token) => token.length >= 3))];
};

/** The board's data, or null when it didn't answer like a board with roles. */
async function readBoard(board: Board) {
  return (await readRoles(board))?.data ?? null;
}

/** The board's data and its roles; null when it didn't answer like a board with roles. */
async function readRoles(board: Board) {
  const provider = PROVIDERS[board.provider];
  const data = provider.load ? await provider.load(board.token, get) : await get(provider.apiUrl(board.token), { as: provider.format });
  if (data === null || data === undefined) return null;
  try {
    const roles = provider.normalize(data, board.token).filter((role) => role.url);
    return roles.length > 0 ? { data, total: roles.length, remote: roles.filter((role) => role.workplace === "remote").length } : null;
  } catch {
    return null;
  }
}

// "Acme, Inc." and "Acme" are one name; "Pulse Healthcare" and "Pulse" aren't.
const LEGAL = /\b(inc|llc|ltd|limited|gmbh|corp|corporation|co|sa|bv|ag|plc|pty)\b\.?/gi;
const bareName = (name: string) => squash(name.replace(LEGAL, ""));

/**
 * Whether a board's reported name is this company's. A board a Hacker News
 * post links to may add words ("Acme Robotics" for "Acme"); a guessed one must
 * carry exactly the company's name.
 */
export const namesMatch = (boardName: string, name: string, linked: boolean) =>
  bareName(boardName) === bareName(name) || (linked && (sameName(boardName, name) || squash(boardName).includes(squash(name))));

/** How many times the postings say the name as a word of its own. */
export function timesNamed(data: unknown, name: string) {
  const escaped = name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return (JSON.stringify(data).match(new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "gi")) ?? []).length;
}

/**
 * Whether a board is this company's: boards that report a name must report
 * the same one. Others must name the company in their postings; one a Hacker
 * News post links to is enough when its address looks like the company's
 * name or website (a post can link an investor's board of many companies).
 */
async function confirm(board: Board, name: string, linked: boolean, website = ""): Promise<boolean> {
  const provider = PROVIDERS[board.provider];
  // A board whose name lives at its own address is checked by name first, before reading its jobs.
  if (provider.boardName && provider.nameUrl) {
    const boardName = await get(provider.nameUrl(board.token)).then((data) => (data ? provider.boardName!(data) : null));
    if (!boardName || !namesMatch(boardName, name, linked)) return false;
    return (await readBoard(board)) !== null;
  }
  const data = await readBoard(board);
  if (!data) return false;
  if (provider.boardName) {
    const boardName = provider.boardName(data);
    if (boardName) return namesMatch(boardName, name, linked);
  }
  if (linked && looksLike(board.token, name, website)) return true;
  // Boards without a name: the postings must say it, as a word, a few times.
  return !linked && name.length >= 4 && timesNamed(data, name) >= 3;
}

/** Whether a board's address looks like the company's: "acme" for Acme, or for acme.dev. */
export function looksLike(token: string, name: string, website: string) {
  const label = hostOf(website).split(".")[0] ?? "";
  const bare = token.split(/[./]/)[0] ?? token;
  return similar(bare, name) || (label.length >= 3 && similar(bare, label));
}

const GUESSED: ProviderId[] = ["greenhouse", "ashby", "lever", "workable"];

async function findBoard(candidate: Candidate): Promise<Board | null> {
  for (const board of candidate.boards) if (PROVIDERS[board.provider] && (await confirm(board, candidate.name, true, candidate.website))) return board;
  for (const token of guesses(candidate.name)) {
    for (const provider of GUESSED) {
      const board = { provider, token };
      if (await confirm(board, candidate.name, false)) return board;
    }
  }
  return null;
}

/**
 * The company's website from its board, when it hosts its job pages on its
 * own domain (Greenhouse boards often do: lattice.com/careers/…) and that
 * domain looks like its name.
 */
export function websiteFromBoard(data: unknown, name: string): string {
  const jobs = (data as { jobs?: { absolute_url?: string }[] } | null)?.jobs ?? [];
  const domains = jobs.map((job) => baseDomain(hostOf(job.absolute_url ?? ""))).filter((domain) => domain && !ATS_OR_NOISE.test(domain));
  const domain = domains.find((found) => similar(found.split(".")[0], name));
  return domain ? `https://${domain}` : "";
}

/** One line from the company's own site: its meta description. */
async function describe(website: string): Promise<string> {
  if (!website) return "";
  const html = await fetchText(website);
  const meta =
    html?.match(/<meta[^>]+(?:name|property)=["'](?:og:)?description["'][^>]*content=["']([^"']+)["']/i)?.[1] ??
    html?.match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:name|property)=["'](?:og:)?description["']/i)?.[1] ??
    "";
  const text = decodeHtml(meta).replace(/\s+/g, " ").trim();
  if (text.length < 20) return "";
  return text.length <= 200 ? text : `${text.slice(0, 200).replace(/\s+\S*$/, "")}…`;
}

const slugify = (name: string) => name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* ---------- run ---------- */

async function main() {
  console.log("Reading what the site already has…");
  const known = await loadKnown();
  const previous = previousCompanies();
  const onSite = (candidate: Candidate) =>
    known.names.some((name) => sameName(name, candidate.name)) || (candidate.website !== "" && known.domains.has(baseDomain(hostOf(candidate.website))));

  console.log("Collecting names…");
  const all = [...(await hackerNewsCandidates()), ...(await jobSiteNames())];
  // One candidate per name, Hacker News first (it carries links).
  const byName = new Map<string, Candidate>();
  for (const candidate of all) {
    const key = squash(candidate.name);
    if (!key || NOT_EMPLOYERS.has(key)) continue;
    const seen = byName.get(key);
    if (!seen) byName.set(key, candidate);
    else if (!seen.website && candidate.website) byName.set(key, { ...candidate, boards: [...seen.boards, ...candidate.boards] });
  }
  const candidates = [...byName.values()].filter((candidate) => !onSite(candidate) && !Object.values(previous).some((kept) => sameName(kept.name, candidate.name)));
  console.log(`${all.length} names, ${byName.size} distinct, ${candidates.length} not on the site yet. Looking for their boards…`);

  const found = new Map<string, NewCompany>();
  const usedBoards = new Set(known.boards);
  const queue = [...candidates];
  let done = 0;
  const worker = async () => {
    for (let candidate = queue.shift(); candidate; candidate = queue.shift()) {
      const board = await findBoard(candidate);
      if (board && !usedBoards.has(boardKey(board))) {
        usedBoards.add(boardKey(board));
        const roles = await readRoles(board);
        if (roles && roles.remote > 0) {
          const website = candidate.website || websiteFromBoard(roles.data, candidate.name);
          found.set(candidate.name, { name: candidate.name, website, description: await describe(website), board, source: candidate.source, foundAt: new Date().toISOString().slice(0, 10) });
          console.log(`  ✓ ${candidate.name} → ${board.provider}/${board.token} (${roles.remote} remote of ${roles.total}, from ${candidate.source})`);
        }
      }
      if (++done % 100 === 0) console.log(`  … ${done}/${candidates.length}`);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  // Earlier finds stay while their board still answers.
  const companies: Record<string, NewCompany> = {};
  for (const [slug, company] of Object.entries(previous)) {
    const roles = await readRoles(company.board);
    if (!roles) {
      console.log(`  − ${company.name}: its board no longer answers`);
      continue;
    }
    const website = company.website || websiteFromBoard(roles.data, company.name);
    companies[slug] = website === company.website ? company : { ...company, website, description: await describe(website) };
  }
  for (const company of found.values()) {
    let slug = slugify(company.name);
    while (!slug || known.slugs.has(slug) || companies[slug]) slug = `${slug || "company"}-${company.board.token.toLowerCase().replace(/[^a-z0-9]+/g, "")}`.slice(0, 80);
    companies[slug] = company;
  }

  const sorted = Object.fromEntries(Object.entries(companies).sort(([a], [b]) => a.localeCompare(b)));
  console.log(`\n${found.size} new this run, ${Object.keys(sorted).length} in all.`);
  if (dry) {
    console.log("--dry: data/new-companies.json was not changed.");
    return;
  }
  writeFileSync(OUTPUT, `${JSON.stringify({ generatedAt: new Date().toISOString(), companies: sorted }, null, 2)}\n`);
}

// Run as a script; tests import the rules above without running it.
if (import.meta.main) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
