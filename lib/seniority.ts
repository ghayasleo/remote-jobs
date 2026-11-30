// The level a job title asks for, read from its words. Pure, so it's easy to
// test. Titles that name no level stay "unstated": many are mid-level, but the
// title doesn't say so, and the field guide doesn't guess.

export const SENIORITY = {
  intern: "Intern",
  junior: "Junior or entry level",
  unstated: "No level named",
  senior: "Senior",
  staff: "Staff or principal",
  lead: "Lead",
  management: "Manager and above",
} as const;
export type Seniority = keyof typeof SENIORITY;
/** From the start of a career to the top, for charts and legends. */
export const SENIORITY_ORDER = Object.keys(SENIORITY) as Seniority[];

const has = (pattern: string) => new RegExp(`(?:^|[^a-z])(?:${pattern})(?![a-z])`, "i");

// Checked in this order; the first match wins ("Senior Staff Engineer" is staff,
// "Senior Engineering Manager" and "Associate Director" are management).
const RULES: [Seniority, RegExp][] = [
  ["intern", has("intern|internship|trainee|apprentice|working student|werkstudent")],
  // Product, project, account and similar managers are individual roles; only managing people counts.
  ["management", has("director|head of|head,|vp|svp|evp|vice president|chief|cto|ceo|cfo|coo|cpo|ciso|cmo|engineering manager|manager,? engineering|manager of|people manager|general manager|senior manager|group manager|team manager")],
  ["staff", has("staff|principal|distinguished|fellow")],
  ["lead", /(?:^|[^a-z])(?:tech |team )?lead(?![a-z])(?!\s*gen)/i],
  ["senior", has("senior|sr\\.?|iii|iv")],
  ["junior", has("junior|jr\\.?|entry[- ]level|graduate|new grad|associate")],
];

export function seniorityOf(title: string): Seniority {
  const text = title.trim();
  for (const [level, pattern] of RULES) if (pattern.test(text)) return level;
  // "Software Engineer I" is the first rung; a lone "I" elsewhere ("I/O") isn't.
  if (/\sI$/.test(text)) return "junior";
  return "unstated";
}
