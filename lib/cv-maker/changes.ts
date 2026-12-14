import type { ChangeKind, CvChange } from "./ai-tailor";
import { listItems, type CvData } from "./model";

// "What the AI changed" on a tailored CV: where each change is in the copy now
// (still the AI's wording, put back to the person's own, or edited since), a
// way to undo or restore it, and the words it changed, so it can be checked
// against the main CV line by line.

const normal = (text: string) => text.replace(/\s+/g, " ").trim();
const itemKey = (items: string[]) => items.map((item) => normal(item).toLowerCase()).sort().join("\n");

/** The kind of a change; copies made before changes said so are told apart by where they are. */
export function changeKind(change: CvChange): ChangeKind {
  if (change.kind) return change.kind;
  if (change.where === "Headline") return "headline";
  if (change.where === "Summary") return "summary";
  if (change.where === "Skills" || change.where.startsWith("Skills: ")) return "skills";
  return "bullet";
}

type Slot = { get: () => string; set: (text: string) => void };

/** The places in the CV a change of this kind can be. */
function slots(cv: CvData, kind: ChangeKind): Slot[] {
  if (kind === "headline") return [{ get: () => cv.basics.headline, set: (text) => (cv.basics.headline = text) }];
  if (kind === "summary") return [{ get: () => cv.basics.summary, set: (text) => (cv.basics.summary = text) }];
  const found: Slot[] = [];
  for (const section of cv.sections) {
    if (kind === "bullet" && (section.type === "experience" || section.type === "projects")) {
      for (const item of section.items) for (const bullet of item.bullets) found.push({ get: () => bullet.text, set: (text) => (bullet.text = text) });
    } else if (kind === "skills" && section.type === "skills") {
      for (const group of section.groups) found.push({ get: () => group.skills, set: (text) => (group.skills = text) });
    }
  }
  return found;
}

export type ChangeState = "applied" | "undone" | "edited";

/**
 * Where the change is in the copy now, and the line it's on. Skills match on
 * the same set of skills in any order, since the copy also moves the ones the
 * job wants first.
 */
function locate(cv: CvData, change: CvChange): { state: ChangeState; slot: Slot | null } {
  const kind = changeKind(change);
  const candidates = slots(cv, kind);
  if (kind === "skills") {
    const before = normal(change.before);
    const slot = candidates.find((candidate) => itemKey(listItems(candidate.get())) === itemKey(listItems(change.before))) ?? null;
    if (!slot) return { state: "edited", slot: null };
    return { state: normal(slot.get()) === before ? "undone" : "applied", slot };
  }
  const applied = candidates.find((candidate) => normal(candidate.get()) === normal(change.after));
  if (applied) return { state: "applied", slot: applied };
  const undone = candidates.find((candidate) => normal(candidate.get()) === normal(change.before));
  if (undone) return { state: "undone", slot: undone };
  return { state: "edited", slot: null };
}

export const changeState = (cv: CvData, change: CvChange): ChangeState => locate(cv, change).state;

/** Puts the line back to the person's own wording ("before") or the AI's ("after"). False when it's been edited since. */
export function applyChange(cv: CvData, change: CvChange, to: "before" | "after"): boolean {
  const { slot, state } = locate(cv, change);
  if (!slot || state === "edited") return false;
  slot.set(to === "before" ? change.before : change.after);
  return true;
}

export type DiffPart = { kind: "same" | "removed" | "added"; text: string };

const words = (text: string) => text.match(/\S+\s*/g) ?? [];
const bare = (word: string) => word.trim().toLowerCase();

/**
 * The words one line has that the other doesn't, in order, and how much of it
 * stayed the same (0 to 1). A rewrite that keeps little of the line reads
 * better as before and after than as a patchwork.
 */
export function wordDiff(before: string, after: string): { parts: DiffPart[]; kept: number } {
  const a = words(before);
  const b = words(after);
  // Longest common subsequence of words, from the end.
  const table = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = bare(a[i]) === bare(b[j]) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const parts: DiffPart[] = [];
  const push = (kind: DiffPart["kind"], text: string) => {
    const last = parts.at(-1);
    if (last?.kind === kind) last.text += text;
    else parts.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (bare(a[i]) === bare(b[j])) {
      push("same", b[j]);
      i++;
      j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) push("removed", a[i++]);
    else push("added", b[j++]);
  }
  while (i < a.length) push("removed", a[i++]);
  while (j < b.length) push("added", b[j++]);
  // A line's last word has no space after it; one that's replaced still needs one before what replaces it.
  for (const [index, part] of parts.entries()) if (part.kind === "removed" && index < parts.length - 1 && !/\s$/.test(part.text)) part.text += " ";
  return { parts, kept: Math.max(a.length, b.length) === 0 ? 1 : table[0][0] / Math.max(a.length, b.length) };
}
