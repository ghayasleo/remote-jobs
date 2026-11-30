// Reads a CV someone already has (its lines of text, from lib/cv/extract.ts)
// into the CV maker's fields, with rules rather than AI: find the section
// headings, take contact details from the top, split each section into its
// entries by their dates, and sort each entry's lines into title,
// organisation, place and bullet points. It can't be perfect, so the person
// reviews the result in the editor before relying on it.

import { findSkills } from "@/lib/cv/skills";
import { emptySection, newId, standardSections, starterCv, type CvData, type CvSection, type LineSection, type SectionType } from "./model";

export type ImportLine = { text: string; size: number };

export type ImportResult = {
  data: CvData;
  /** What was found, in words: "3 roles", "18 skills". */
  found: string[];
};

type Kind = SectionType | "summary" | "remote";

// Headings people use for each part of a CV.
const HEADINGS: [Kind, RegExp][] = [
  ["summary", /^(professional |career |personal )?(summary|profile|statement|objective|overview)$|^about( me)?$/],
  ["remote", /^remote( work)?$/],
  ["experience", /^((work|professional|relevant|employment|career) )?(experience|history)$|^employment$|^experience$/],
  ["education", /^education( (and|&) training)?$|^academic (background|history)$|^qualifications$/],
  ["skills", /^((technical|core|key|professional) )?skills( (and|&) (tools|technologies))?$|^technologies$|^tech stack$|^(core )?competencies$|^expertise$|^tools$/],
  ["projects", /^((personal|side|selected|key|open source) )?projects$|^open source$/],
  ["certifications", /^(licenses?( (and|&) certifications?)?|certifications?|certificates|courses|training)$/],
  ["awards", /^(awards?( (and|&) (honou?rs|achievements))?|honou?rs( (and|&) awards)?|achievements)$/],
  ["languages", /^languages?$/],
  ["volunteering", /^(volunteering|volunteer (experience|work))$/],
];

// Other headings people use, kept as sections under their own name.
const OWN_HEADINGS =
  /^(interests|hobbies( (and|&) interests)?|publications|references|activities|extra-?curricular( activities)?|leadership|research|conferences|talks|patents|memberships|affiliations|additional information)$/;

const BULLET = /^[•●▪■◦‣∙·*►▸✓✔\-–—]\s+/;
const MONTH = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?`;
const DATE = String.raw`(?:${MONTH}\s*'?\d{2,4}|\d{1,2}[/.]\d{4}|\d{4})`;
const RANGE = new RegExp(String.raw`(${DATE})\s*(?:-|–|—|to|until)\s*(${DATE}|present|current|now|today|ongoing)`, "i");
const SINGLE_DATE = new RegExp(String.raw`(?:expected\s+|graduated\s+|class of\s+)?(${DATE})\b`, "i");
const PRESENT = /^(present|current|now|today|ongoing)$/i;

const EMAIL = /[\w.%+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/i;
const PHONE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?)?\d[\d\s.-]{6,}\d/;
const URL = /\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|dev|me|co|ai|app|in|pk|uk|de|xyz|tech|site|page|so|sh|gg|cv|info|biz)(?:\/[^\s|,;]*)?/i;

const TITLE_WORDS =
  /\b(engineer|developer|programmer|manager|designer|lead|head|intern|analyst|consultant|director|architect|specialist|scientist|officer|coordinator|administrator|founder|co-founder|cto|ceo|cfo|coo|vp|president|writer|editor|marketer|owner|associate|assistant|executive|representative|technician|teacher|lecturer|researcher|tester|qa|devops|sre|support|recruiter|accountant|strategist|producer|advisor|adviser|contractor|freelancer|trainee|apprentice|principal|staff)\b/i;
const DEGREE_WORDS =
  /\b(bachelor'?s?|master'?s?|b\.?sc|m\.?sc|b\.?s\.?|m\.?s\.?|b\.?a\.?|m\.?a\.?|b\.?e\.?|m\.?e\.?|b\.?tech|m\.?tech|ph\.?d|mba|bba|diploma|degree|certificate|associate|a-?levels?|o-?levels?|matric(ulation)?|intermediate|f\.?sc|high school|gcse|hsc|ssc)\b/i;
const SCHOOL_WORDS = /\b(university|college|institute|school|academy|polytechnic|universit[éa]t?)\b/i;
const PLACE = /\b(remote|hybrid|on-?site|in-?office)\b/i;
const WORK_TYPE = /^(full[- ]?time|part[- ]?time|contract(or)?|freelance|internship|temporary|permanent|self[- ]employed)$/i;

const clean = (value: string) => value.replace(/\s+/g, " ").trim();
// "Tech stack:", "Built with:" and the like, before a project's list of tools.
const TECH_LABEL = /^(?:(?:tech(?:nolog(?:y|ies))?|tech stack|stack|tools|built with|made with)\s*:\s*)/i;
/** A list of tools: names a known skill, or is a comma-separated list of short names. */
const isToolList = (text: string) =>
  findSkills(text).length > 0 || (text.includes(",") && text.split(",").every((piece) => piece.trim() && words(piece) <= 3));
const words = (value: string) => clean(value).split(" ").filter(Boolean).length;
const isBullet = (line: string) => BULLET.test(line);
const unbullet = (line: string) => clean(line.replace(BULLET, ""));

function headingKind(line: string): Kind | null {
  const text = clean(line.replace(/\t/g, " ")).replace(/[:.]$/, "").toLowerCase();
  if (!text || words(text) > 5) return null;
  for (const [kind, pattern] of HEADINGS) if (pattern.test(text)) return kind;
  return null;
}

const titleCase = (text: string) => text.toLowerCase().replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase());

/** A heading of the person's own: a known one ("Publications"), or a short line in capitals. */
function ownHeading(line: string): string | null {
  const text = clean(line.replace(/\t/g, " ")).replace(/:$/, "");
  if (OWN_HEADINGS.test(text.toLowerCase())) return titleCase(text);
  if (words(text) > 4 || text.length < 3 || /[\d@/]/.test(text) || text !== text.toUpperCase() || !/[A-Z]/.test(text)) return null;
  return titleCase(text);
}

/** A web address: anything with a path or a scheme, or a lower-case domain ("ASP.NET" isn't one). */
function findUrl(text: string): string | null {
  const pattern = new RegExp(URL.source, "gi");
  for (const match of text.matchAll(pattern)) {
    const found = match[0];
    if (/\/|^https?:|^www\./i.test(found) || found === found.toLowerCase()) return found;
  }
  return null;
}

/** Takes a date range (or, for education, a single date) out of a line. */
function takeDates(line: string, single: boolean): { rest: string; start: string; end: string; current: boolean } | null {
  const range = line.match(RANGE);
  if (range) {
    const end = range[2];
    return { rest: line.replace(range[0], " "), start: clean(range[1]), end: PRESENT.test(end) ? "" : clean(end), current: PRESENT.test(end) };
  }
  if (!single) return null;
  const date = line.match(SINGLE_DATE);
  if (!date || words(line) > 8) return null;
  return { rest: line.replace(date[0], " "), start: "", end: clean(date[1]), current: false };
}

/** Splits a header line into its parts at tabs and the usual separators. */
const parts = (line: string) =>
  line
    .split(/\t|\s+[|·•—–]\s+|\s+-\s+|\s{3,}/)
    .map((part) => clean(part).replace(/^[,|·•\-–—]+|[,|·•\-–—]+$/g, "").trim())
    .filter(Boolean);

const isPlace = (part: string) => PLACE.test(part) || /^[\p{Lu}][\p{L}.' -]+,\s*[\p{Lu}][\p{L}.' -]+$/u.test(part);

type Block = { kind: Kind; title: string; lines: string[] };

function splitBlocks(lines: string[]): { header: string[]; blocks: Block[] } {
  const header: string[] = [];
  const blocks: Block[] = [];
  for (const line of lines) {
    const kind = headingKind(line);
    if (kind) {
      blocks.push({ kind, title: "", lines: [] });
      continue;
    }
    const own = blocks.length > 0 && !isBullet(line) ? ownHeading(line) : null;
    if (own) {
      blocks.push({ kind: "custom", title: own, lines: [] });
      continue;
    }
    if (blocks.length === 0) header.push(line);
    else blocks.at(-1)!.lines.push(line);
  }
  return { header, blocks };
}

/**
 * Joins lines that wrapped onto the next one back into the item they belong
 * to: a line starting in lower case always continues the one above; in a
 * bulleted list, so does a line under an item that hasn't ended; otherwise a
 * line continues one that ran the full width.
 */
function items(lines: string[]): string[] {
  const out: string[] = [];
  const bulleted = lines.some(isBullet);
  let last = "";
  for (const line of lines) {
    const text = clean(line.replace(/\t/g, " "));
    if (!text) continue;
    const previous = out.at(-1);
    const wrapped =
      previous !== undefined &&
      !isBullet(line) &&
      (/^[\p{Ll}(&,]/u.test(text) || (bulleted ? !/[.!?:)]$/.test(previous) : last.length >= 70 && !/[.!?:]$/.test(last)));
    if (wrapped) out[out.length - 1] = `${previous} ${text}`;
    else out.push(unbullet(text));
    last = text;
  }
  return out.filter(Boolean);
}

type RawEntry = { header: string[]; content: string[] };

/**
 * Splits a section into entries. A new entry starts at a line with a date
 * range, or one or two lines above one, once the entry before has content.
 * Projects usually have no dates (undated): there a new entry starts at a
 * heading row, one with a wide gap in it ("Name link<tab>React, Node.js"),
 * or, among bullets, a short line that starts after a finished sentence.
 */
function entries(lines: string[], single: boolean, undated = false): RawEntry[] {
  const out: RawEntry[] = [];
  const bulleted = lines.some(isBullet);
  const dated = (index: number) => index < lines.length && !isBullet(lines[index]) && takeDates(lines[index], single) !== null;
  const heading = (index: number) =>
    undated &&
    !isBullet(lines[index]) &&
    !TECH_LABEL.test(lines[index]) &&
    (lines[index].includes("\t") || (bulleted && /^[\p{Lu}\p{N}]/u.test(lines[index]) && /[.!?]$/.test(lines[index - 1] ?? "") && words(lines[index]) <= 12));
  const startsEntry = (index: number) =>
    heading(index) ||
    dated(index) ||
    (dated(index + 1) && words(lines[index]) <= 12) ||
    (dated(index + 2) && !isBullet(lines[index + 1] ?? "") && words(lines[index]) <= 10 && words(lines[index + 1] ?? "") <= 10);
  // The rest of a wrapped bullet: starts in lower case, or finishes a line that ran the full width.
  const continues = (index: number) =>
    !dated(index) &&
    !heading(index) &&
    (/^[\p{Ll}(&,]/u.test(lines[index]) || ((lines[index - 1] ?? "").length >= 70 && (/[.!?]$/.test(lines[index]) || words(lines[index]) > 6)));
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    let current = out.at(-1);
    if (current && current.content.length > 0 && !isBullet(line) && continues(index)) {
      current.content.push(line);
      continue;
    }
    if (isBullet(line)) {
      if (!current) out.push((current = { header: [], content: [] }));
      current.content.push(line);
      continue;
    }
    if (!current || (current.content.length > 0 && startsEntry(index)) || (current.header.some((header) => takeDates(header, single)) && dated(index))) {
      out.push({ header: [line], content: [] });
      continue;
    }
    // Still in the entry's heading lines, until its content starts.
    if (current.content.length === 0 && current.header.length < 4 && words(line) <= 14 && !/[.!?]$/.test(line)) current.header.push(line);
    else current.content.push(line);
  }
  return out;
}

function datedEntry(raw: RawEntry, education: boolean) {
  let start = "";
  let end = "";
  let current = false;
  const pieces: string[] = [];
  for (const line of raw.header) {
    const dates: ReturnType<typeof takeDates> = start || end || current ? null : takeDates(line, education);
    if (dates) ({ start, end, current } = dates);
    for (const part of parts(dates ? dates.rest : line)) {
      const at = part.match(/^(.+?)\s+at\s+(.+)$/i);
      if (at && !education) pieces.push(at[1], at[2]);
      else if (!WORK_TYPE.test(part)) pieces.push(part);
    }
  }
  const lead = education ? DEGREE_WORDS : TITLE_WORDS;
  const other = education ? SCHOOL_WORDS : null;
  let place = pieces.find((piece) => isPlace(piece) && !lead.test(piece) && !other?.test(piece)) ?? "";
  // "NED University, Karachi": the school, then its city.
  if (education && !place) {
    const index = pieces.findIndex((piece) => SCHOOL_WORDS.test(piece) && /,\s*\p{Lu}[\p{L} .'-]+$/u.test(piece));
    if (index >= 0) {
      const at = pieces[index].lastIndexOf(",");
      place = clean(pieces[index].slice(at + 1));
      pieces[index] = clean(pieces[index].slice(0, at));
    }
  }
  const rest = pieces.filter((piece) => piece !== place);
  const title = rest.find((piece) => lead.test(piece)) ?? (other ? rest.find((piece) => !other.test(piece)) : undefined) ?? rest[0] ?? "";
  const organisation = rest.find((piece) => piece !== title && (!other || other.test(piece))) ?? rest.find((piece) => piece !== title) ?? "";
  // A short piece left over, like the city pushed to the right edge, is the place.
  if (!place) place = rest.find((piece) => piece !== title && piece !== organisation && words(piece) <= 4 && !lead.test(piece) && !/\d/.test(piece)) ?? "";
  return {
    id: newId(),
    title,
    organisation,
    location: place,
    start,
    end,
    current,
    bullets: items(raw.content)
      .slice(0, 20)
      .map((text) => ({ id: newId(), text })),
  };
}

function contactDetails(header: string[], lines: ImportLine[]) {
  const basics = { name: "", headline: "", email: "", phone: "", location: "", links: [] as { id: string; label: string; url: string }[], summary: "" };
  const used = new Set<number>();
  header.forEach((line, index) => {
    const email = line.match(EMAIL)?.[0];
    let rest = line;
    if (email) {
      basics.email ||= email;
      rest = rest.replace(email, " ");
    }
    for (let url = findUrl(rest); url; url = findUrl(rest)) {
      if (basics.links.length < 6) basics.links.push({ id: newId(), label: "", url: url.replace(/[.)]$/, "") });
      rest = rest.replace(url, " ");
    }
    const phone = rest.match(PHONE)?.[0];
    if (phone && phone.replace(/\D/g, "").length >= 8) {
      basics.phone ||= clean(phone);
      rest = rest.replace(phone, " ");
    }
    if (email || phone || rest !== line) {
      used.add(index);
      // What's left on a contact line is usually the place: "Lahore, Pakistan".
      const place = parts(rest.replace(/\b(email|e-mail|phone|tel|mobile|linkedin|github|website|portfolio)\s*:/gi, " ")).find((part) => /\p{L}/u.test(part) && words(part) <= 6);
      if (place && !basics.location) basics.location = place;
    }
  });

  // The name: the biggest text at the top, or else the first short line that isn't a contact detail.
  const candidates = header
    .map((line, index) => ({ line: clean(line.replace(/\t/g, " ")), index }))
    .filter(({ line, index }) => !used.has(index) && words(line) <= 5 && /\p{L}/u.test(line) && !/^(curriculum vitae|cv|r[ée]sum[ée])$/i.test(line));
  const sizeOfLine = (index: number) => lines.find((entry) => entry.text === header[index])?.size ?? 0;
  const biggest = candidates.reduce<{ line: string; index: number } | undefined>((best, candidate) => (!best || sizeOfLine(candidate.index) > sizeOfLine(best.index) ? candidate : best), undefined);
  const name = biggest && sizeOfLine(biggest.index) > 0 ? biggest : candidates[0];
  if (name) {
    basics.name = name.line;
    used.add(name.index);
  }
  // The headline: the next short line under the name.
  const after = header.findIndex((line, index) => index > (name?.index ?? -1) && !used.has(index) && words(line) <= 14);
  if (after >= 0) {
    basics.headline = clean(header[after].replace(/\t/g, " "));
    used.add(after);
  }
  // Longer lines left at the top are an untitled summary.
  basics.summary = header
    .filter((line, index) => !used.has(index) && words(line) > 6)
    .map((line) => clean(line.replace(/\t/g, " ")))
    .join(" ");
  return basics;
}

function skillGroups(lines: string[]) {
  const groups: { id: string; label: string; skills: string }[] = [];
  const loose: string[] = [];
  for (const line of items(lines)) {
    const labelled = line.match(/^([^:]{2,40}):\s*(.+)$/);
    if (labelled) groups.push({ id: newId(), label: clean(labelled[1]), skills: labelled[2].split(/\s*[,|•·;]\s*/).filter(Boolean).join(", ") });
    else loose.push(...line.split(/\s*[,|•·;]\s*/).filter(Boolean));
  }
  if (loose.length > 0) groups.push({ id: newId(), label: "", skills: loose.join(", ") });
  return groups.slice(0, 15);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Reads a CV's lines into CV maker data, and says what it found. */
export function importCv(lines: ImportLine[]): ImportResult {
  const kept = lines
    .map((line) => ({ text: line.text.replace(/[  ]+/g, " ").replace(/ *\t */g, "\t").trim(), size: line.size }))
    .filter((line) => line.text && !/^(page\s+)?\d{1,3}(\s*(of|\/)\s*\d{1,3})?$/i.test(line.text));
  const { header, blocks } = splitBlocks(kept.map((line) => line.text));
  const data = starterCv();
  data.sections = [];
  data.basics = contactDetails(header, kept);

  for (const block of blocks) {
    if (block.kind === "summary") {
      data.basics.summary = [data.basics.summary, ...items(block.lines)].filter(Boolean).join(" ");
    } else if (block.kind === "remote") {
      const other: string[] = [];
      for (const line of items(block.lines)) {
        const field = line.match(/^(time ?zone|working hours|hours|work authori[sz]ation|where (i|you) can work|authori[sz]ation)\s*:\s*(.+)$/i);
        if (!field) other.push(line);
        else if (/zone/i.test(field[1])) data.remote.timezone = field[3];
        else if (/hours/i.test(field[1])) data.remote.hours = field[3];
        else data.remote.authorization = field[3];
      }
      data.remote.experience = other.join(" ");
    } else if (block.kind === "experience" || block.kind === "education" || block.kind === "volunteering") {
      const education = block.kind === "education";
      const found = entries(block.lines, education).map((raw) => datedEntry(raw, education));
      if (block.kind === "volunteering") {
        const section = emptySection("volunteering") as LineSection;
        section.items = found.map((entry) => ({ id: newId(), text: [entry.title, entry.organisation].filter(Boolean).join(", ") }));
        data.sections.push(section);
      } else if (education) {
        const section = emptySection("education") as Extract<CvSection, { type: "education" }>;
        section.items = found.map(({ title, ...entry }) => ({ ...entry, degree: title })).slice(0, 15);
        data.sections.push(section);
      } else {
        const section = emptySection("experience") as Extract<CvSection, { type: "experience" }>;
        section.items = found.map(({ title, ...entry }) => ({ ...entry, role: title })).slice(0, 30);
        data.sections.push(section);
      }
    } else if (block.kind === "projects") {
      const section = emptySection("projects") as Extract<CvSection, { type: "projects" }>;
      section.items = entries(block.lines, false, true)
        .map((raw) => {
          const head = raw.header.map((line) => takeDates(line, true)?.rest ?? line).join("\t");
          const link = findUrl(head) ?? "";
          const [name = "", ...rest] = parts(head.replace(link, " "));
          // What it was built with: on the heading row ("Name<tab>React, Node.js"), or a "Tech stack: …" line under it.
          const tech = rest.map((part) => part.replace(TECH_LABEL, "")).filter(isToolList);
          const content = raw.content.filter((line) => {
            const text = unbullet(line);
            const listed = TECH_LABEL.test(text) && isToolList(text.replace(TECH_LABEL, ""));
            if (listed) tech.push(text.replace(TECH_LABEL, ""));
            return !listed;
          });
          const bullets = items(content);
          return { id: newId(), name, link, tech: tech.join(", ").slice(0, 200), bullets: bullets.slice(0, 20).map((text) => ({ id: newId(), text })) };
        })
        .slice(0, 20);
      data.sections.push(section);
    } else if (block.kind === "skills") {
      const section = emptySection("skills") as Extract<CvSection, { type: "skills" }>;
      section.groups = skillGroups(block.lines);
      data.sections.push(section);
    } else {
      const section = emptySection(block.kind) as LineSection;
      if (block.kind === "custom") section.title = block.title;
      const found = items(block.lines);
      // "English (fluent), Urdu (native)" on one line is a list.
      const listed = block.kind === "languages" ? found.flatMap((line) => line.split(/\s*[,;|•·]\s*/)) : found;
      section.items = listed.filter(Boolean).slice(0, 30).map((text) => ({ id: newId(), text }));
      data.sections.push(section);
    }
  }
  data.sections = standardSections(data.sections.filter((section) => ("items" in section ? section.items.length > 0 : section.groups.length > 0)));

  const found: string[] = [];
  for (const section of data.sections) {
    if (section.type === "experience") found.push(plural(section.items.length, "role", "roles"));
    else if (section.type === "education") found.push(plural(section.items.length, "education entry", "education entries"));
    else if (section.type === "projects") found.push(plural(section.items.length, "project", "projects"));
    else if (section.type === "skills") found.push(plural(section.groups.reduce((sum, group) => sum + group.skills.split(",").filter((skill) => skill.trim()).length, 0), "skill", "skills"));
    else if (section.type === "languages") found.push(plural(section.items.length, "language", "languages"));
    else if (section.type === "certifications") found.push(plural(section.items.length, "certification", "certifications"));
    else if (section.type === "awards") found.push(plural(section.items.length, "award", "awards"));
    else found.push(`${section.type === "custom" ? section.title : "Volunteering"} (${section.items.length})`);
  }
  return { data, found };
}
