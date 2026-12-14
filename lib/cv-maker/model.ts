// The CV maker's data: what a person writes, kept apart from how it looks.
// The same data is turned into LaTeX (lib/cv-maker/latex.ts) and checked for
// what helps or hurts with hiring systems (lib/cv-maker/suggestions.ts).
// Shared by the browser, the API routes and the account MCP server.

import { z } from "zod";
import type { CvAnalysis, CvChange } from "./ai-tailor";

// The PDF's typeface, serif or sans-serif. Kept under the old layout names so
// saved CVs keep their choice.
export const TEMPLATES = {
  classic: { label: "Serif" },
  modern: { label: "Sans-serif" },
} as const;
export type TemplateId = keyof typeof TEMPLATES;

export const SECTION_TYPES = {
  experience: { label: "Experience", standardTitle: "Experience" },
  education: { label: "Education", standardTitle: "Education" },
  skills: { label: "Skills", standardTitle: "Skills" },
  projects: { label: "Projects", standardTitle: "Projects" },
  certifications: { label: "Certifications", standardTitle: "Certifications" },
  awards: { label: "Awards", standardTitle: "Awards" },
  languages: { label: "Languages", standardTitle: "Languages" },
  volunteering: { label: "Volunteering", standardTitle: "Volunteering" },
  custom: { label: "Other", standardTitle: "Additional Information" },
} as const;
export type SectionType = keyof typeof SECTION_TYPES;

const text = (max: number) => z.string().max(max).catch("");
const id = z.string().min(1).max(40);

const Bullet = z.object({ id, text: text(600) });
const Link = z.object({ id, label: text(60), url: text(300) });

const DatedItem = {
  id,
  start: text(20),
  end: text(20),
  current: z.boolean().catch(false),
  location: text(120),
  bullets: z.array(Bullet).max(20).catch([]),
};

const ExperienceItem = z.object({ ...DatedItem, role: text(140), organisation: text(140) });
const EducationItem = z.object({ ...DatedItem, degree: text(160), organisation: text(160) });
/** A project: its name, a link to it, what it was built with ("React, Node.js, Redis") and its bullets. */
const ProjectItem = z.object({ id, name: text(140), link: text(300), tech: text(200), bullets: z.array(Bullet).max(20).catch([]) });
const SkillGroup = z.object({ id, label: text(60), skills: text(600) });
const LineItem = z.object({ id, text: text(400) });

const sectionBase = { id, title: text(60) };
const Section = z.discriminatedUnion("type", [
  z.object({ ...sectionBase, type: z.literal("experience"), items: z.array(ExperienceItem).max(30) }),
  z.object({ ...sectionBase, type: z.literal("education"), items: z.array(EducationItem).max(15) }),
  z.object({ ...sectionBase, type: z.literal("projects"), items: z.array(ProjectItem).max(20) }),
  z.object({ ...sectionBase, type: z.literal("skills"), groups: z.array(SkillGroup).max(15) }),
  z.object({
    ...sectionBase,
    type: z.enum(["certifications", "awards", "languages", "volunteering", "custom"]),
    items: z.array(LineItem).max(30),
  }),
]);

export const CvDataSchema = z.object({
  version: z.literal(1).catch(1),
  basics: z.object({
    name: text(120),
    headline: text(140),
    email: text(160),
    phone: text(60),
    location: text(120),
    links: z.array(Link).max(6).catch([]),
    summary: text(1200),
  }),
  /** What remote employers ask about first: time zone, hours and where you can work. */
  remote: z.object({
    timezone: text(60),
    hours: text(120),
    authorization: text(240),
    experience: text(400),
  }),
  sections: z.array(Section).max(20),
  design: z.object({
    template: z.enum(["classic", "modern"]).catch("classic"),
    paper: z.enum(["a4", "letter"]).catch("a4"),
    fontSize: z.enum(["10", "10.5", "11"]).catch("10.5"),
  }),
});

export type CvData = z.infer<typeof CvDataSchema>;
export type CvSection = CvData["sections"][number];
export type ExperienceSection = Extract<CvSection, { type: "experience" }>;
export type EducationSection = Extract<CvSection, { type: "education" }>;
export type ProjectsSection = Extract<CvSection, { type: "projects" }>;
export type SkillsSection = Extract<CvSection, { type: "skills" }>;
export type LineSection = Extract<CvSection, { type: "certifications" | "awards" | "languages" | "volunteering" | "custom" }>;
export type CvBullet = z.infer<typeof Bullet>;

/** A CV as stored: the main one, or one tailored to a saved job. */
export type CvRecord = {
  id: string;
  kind: "main" | "tailored";
  jobKey: string | null;
  title: string;
  data: CvData;
  /** For a tailored CV: what the posting asks for that the CV doesn't show. */
  gaps: string[];
  /** For a CV tailored with AI: how the person fits the role, and what the rewrite changed. */
  analysis: CvAnalysis | null;
  changes: CvChange[];
  /** For a tailored CV, in lists: the job it's for, as it's listed now. */
  job?: CvJob;
  updatedAt: string;
};

export type CvJob = { title: string; companyName: string; domain: string | null; location: string; open: boolean; href: string };

/** Where a CV opens: the main one at /dashboard/cv/main, a tailored one by its id. The list of them is /dashboard/cv. */
export const cvPath = (cv: Pick<CvRecord, "id" | "kind">) => (cv.kind === "main" ? "/dashboard/cv/main" : `/dashboard/cv/${cv.id}`);

export const newId = () => Math.random().toString(36).slice(2, 10);

export function emptySection(type: SectionType): CvSection {
  const title = SECTION_TYPES[type].standardTitle;
  switch (type) {
    case "experience":
      return { id: newId(), type, title, items: [emptyExperience()] };
    case "education":
      return {
        id: newId(),
        type,
        title,
        items: [{ id: newId(), degree: "", organisation: "", location: "", start: "", end: "", current: false, bullets: [] }],
      };
    case "projects":
      return { id: newId(), type, title, items: [{ id: newId(), name: "", link: "", tech: "", bullets: [] }] };
    case "skills":
      return { id: newId(), type, title, groups: [{ id: newId(), label: "", skills: "" }] };
    default:
      return { id: newId(), type, title, items: [{ id: newId(), text: "" }] };
  }
}

export function emptyExperience(): ExperienceSection["items"][number] {
  return {
    id: newId(),
    role: "",
    organisation: "",
    location: "",
    start: "",
    end: "",
    current: false,
    bullets: [],
  };
}

/** Where a new CV starts: the sections almost every CV needs, in the usual order. */
/** A comma-separated list, split only at commas outside brackets: "Shopify (Liquid, Apps), Redis" is two things. */
export function listItems(text: string): string[] {
  const items: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of text) {
    if (char === "(" || char === "[") depth++;
    else if ((char === ")" || char === "]") && depth > 0) depth--;
    if (char === "," && depth === 0) {
      items.push(current);
      current = "";
    } else current += char;
  }
  items.push(current);
  return items.map((item) => item.trim()).filter(Boolean);
}

export function starterCv(name = "", email = ""): CvData {
  return {
    version: 1,
    basics: { name, headline: "", email, phone: "", location: "", links: [], summary: "" },
    remote: { timezone: "", hours: "", authorization: "", experience: "" },
    sections: [emptySection("experience"), emptySection("education"), emptySection("skills")],
    design: { template: "classic", paper: "a4", fontSize: "10.5" },
  };
}

/** The heading a section prints under: the standard one, or the person's own for an "Other" section. */
export function sectionHeading(section: CvSection): string {
  return section.type === "custom" ? section.title : SECTION_TYPES[section.type].standardTitle;
}

// How many entries each kind of section holds (the schema's own limits).
const MAX_ITEMS: Record<Exclude<SectionType, "skills">, number> = {
  experience: 30,
  education: 15,
  projects: 20,
  certifications: 30,
  awards: 30,
  languages: 30,
  volunteering: 30,
  custom: 30,
};

/**
 * One standard format: every kind of section appears once, under its standard
 * heading (what hiring systems look for), in the order it was first placed. A
 * second section of the same kind is folded into the first. Only "Other"
 * sections, each under the person's own heading, can repeat.
 */
export function standardSections(sections: CvSection[]): CvSection[] {
  const out: CvSection[] = [];
  for (const section of sections) {
    if (section.type === "custom") {
      out.push(section);
      continue;
    }
    const first = out.find((candidate) => candidate.type === section.type);
    if (!first) {
      out.push({ ...section, title: SECTION_TYPES[section.type].standardTitle });
    } else if (first.type === "skills" && section.type === "skills") {
      first.groups = [...first.groups, ...section.groups].slice(0, 15);
    } else if ("items" in first && "items" in section) {
      (first as { items: unknown[] }).items = [...first.items, ...section.items].slice(0, MAX_ITEMS[section.type]);
    }
  }
  return out;
}

/** Validates CV data from outside (the browser, an MCP client), dropping anything it doesn't recognise, in the standard format. */
export function cleanCvData(value: unknown): CvData | null {
  const parsed = CvDataSchema.safeParse(value);
  return parsed.success ? { ...parsed.data, sections: standardSections(parsed.data.sections) } : null;
}

/**
 * Bold, the one emphasis the CV allows: **like this**, in summaries, bullets
 * and list items. Italic and underline are left out on purpose: the layout
 * already uses italics for places, and underlined words read as links.
 */
export const BOLD = /\*\*(?=\S)([\s\S]+?)(?<=\S)\*\*/g;

/** Text without its bold markers: what the words are, for matching and checks. */
export const plainText = (value: string) => value.replace(BOLD, "$1");

/**
 * Bold on or off for the selected text (from start to end): wraps it in
 * markers, or takes them away when it's already bold. With nothing selected it
 * opens an empty pair to type into. Returns the new text and the new selection.
 */
export function toggleBold(value: string, start: number, end: number): [string, number, number] {
  // Spaces at the edges of a selection stay outside the markers.
  while (start < end && /\s/.test(value[start])) start++;
  while (end > start && /\s/.test(value[end - 1])) end--;
  if (start === end && value.slice(start - 2, start + 2) === "****") return [value.slice(0, start - 2) + value.slice(start + 2), start - 2, start - 2];
  if (start === end) return [`${value.slice(0, start)}****${value.slice(end)}`, start + 2, start + 2];
  if (value.slice(start - 2, start) === "**" && value.slice(end, end + 2) === "**") {
    return [value.slice(0, start - 2) + value.slice(start, end) + value.slice(end + 2), start - 2, end - 2];
  }
  const picked = value.slice(start, end);
  if (picked.length > 4 && picked.startsWith("**") && picked.endsWith("**")) return [value.slice(0, start) + picked.slice(2, -2) + value.slice(end), start, end - 4];
  return [`${value.slice(0, start)}**${picked}**${value.slice(end)}`, start + 2, end + 2];
}

/** Whether nothing has been written in the CV yet: a fresh start. */
export function isEmptyCv(cv: CvData): boolean {
  const { links, ...basics } = cv.basics;
  if (links.length > 0 || Object.values(basics).some((value) => value.trim())) return false;
  if (Object.values(cv.remote).some((value) => value.trim())) return false;
  const blank = (bullets: { text: string }[]) => bullets.every((bullet) => !bullet.text.trim());
  return cv.sections.every((section) => {
    if (section.type === "skills") return section.groups.every((group) => !group.label.trim() && !group.skills.trim());
    if (section.type === "experience") return section.items.every((item) => !item.role.trim() && !item.organisation.trim() && blank(item.bullets));
    if (section.type === "education") return section.items.every((item) => !item.degree.trim() && !item.organisation.trim() && blank(item.bullets));
    if (section.type === "projects") return section.items.every((item) => !item.name.trim() && !item.tech.trim() && blank(item.bullets));
    return section.items.every((item) => !item.text.trim());
  });
}

/** All the CV's words, for matching against a job posting. */
export function cvPlainText(cv: CvData): string {
  const parts: string[] = [cv.basics.headline, plainText(cv.basics.summary), plainText(cv.remote.experience)];
  for (const section of cv.sections) {
    parts.push(sectionHeading(section));
    if (section.type === "experience" || section.type === "education") {
      for (const item of section.items) {
        parts.push("role" in item ? item.role : item.degree, item.organisation, ...item.bullets.map((b) => plainText(b.text)));
      }
    } else if (section.type === "projects") {
      for (const item of section.items) parts.push(item.name, item.tech, ...item.bullets.map((b) => plainText(b.text)));
    } else if (section.type === "skills") {
      for (const group of section.groups) parts.push(group.label, group.skills);
    } else {
      for (const item of section.items) parts.push(plainText(item.text));
    }
  }
  return parts.filter(Boolean).join("\n");
}
