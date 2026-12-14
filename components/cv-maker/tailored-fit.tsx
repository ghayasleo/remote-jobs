import { ChevronDownIcon } from "lucide-react";
import { surface } from "@/components/ui/surface";
import { modelLabel } from "@/lib/ai/key-format";
import type { CvAnalysis, CvChange } from "@/lib/cv-maker/ai-tailor";
import { applyChange, changeState, wordDiff, type ChangeState } from "@/lib/cv-maker/changes";
import { plainText, type CvData } from "@/lib/cv-maker/model";
import { cn } from "@/lib/utils";
import type { Change } from "./sections";

// On a CV tailored with AI: how the person fits the role, in the model's own
// words but never as a score, and what the rewrite changed, word by word, so
// it can be checked against the main CV, with each change undone or restored
// on its own.

const MET = { yes: "Yes", partly: "Partly", no: "No" } as const;
const STATUS = { ok: "Fine", check: "Check", blocker: "Blocker" } as const;

function Fit({ analysis }: { analysis: CvAnalysis }) {
  const blockers = analysis.eligibility.filter((item) => item.status !== "ok");
  return (
    <section aria-labelledby="fit-heading" className={cn(surface, "grid gap-4 p-5 sm:p-6")}>
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="fit-heading" className="text-lg font-bold tracking-tight">
            Fit for this role
          </h2>
          <p className="text-xs text-muted-foreground">{modelLabel(analysis.model)}</p>
        </div>
        {analysis.summary && <p className="mt-1.5 max-w-[42rem] text-pretty text-foreground/85">{analysis.summary}</p>}
      </div>
      {blockers.length > 0 && (
        <ul className="grid gap-1.5">
          {blockers.map((item) => (
            <li
              key={item.requirement}
              className={cn("rounded-xl px-3.5 py-2.5 text-sm", item.status === "blocker" ? "bg-destructive/10 text-destructive" : "bg-muted")}
            >
              <span className="font-semibold">{STATUS[item.status]}: </span>
              {item.note || item.requirement}
            </li>
          ))}
        </ul>
      )}
      {analysis.mustHaves.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold">Requirements</h3>
          <ul className="mt-2 divide-y rounded-2xl border dark:divide-white/[0.06] dark:border-white/[0.08]">
            {analysis.mustHaves.map((item) => (
              <li key={item.requirement} className="grid grid-cols-[4rem_minmax(0,1fr)] gap-3 px-4 py-2.5 text-sm">
                <span className={cn("font-semibold", item.met === "no" ? "text-destructive" : item.met === "partly" ? "text-muted-foreground" : "")}>
                  {MET[item.met]}
                </span>
                <span className="min-w-0">
                  {item.requirement}
                  {item.evidence && <span className="mt-0.5 block text-muted-foreground">{item.evidence}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** One changed line: the words removed and added, or before and after when little of it stayed. */
function ChangedLine({ change, state }: { change: CvChange; state: ChangeState }) {
  const before = plainText(change.before);
  const after = plainText(change.after);
  if (state === "undone") return <p className="text-pretty">{before}</p>;
  const { parts, kept } = wordDiff(before, after);
  return (
    <>
      <p className="sr-only">
        Before: {before} After: {after}
      </p>
      {kept >= 0.35 ? (
        <p aria-hidden className="text-pretty">
          {parts.map((part, index) =>
            part.kind === "same" ? (
              <span key={index}>{part.text}</span>
            ) : part.kind === "removed" ? (
              <del key={index} className="text-muted-foreground decoration-destructive/60">
                {part.text}
              </del>
            ) : (
              <ins key={index} className="rounded-sm bg-emerald-500/15 no-underline dark:bg-emerald-400/15">
                {part.text}
              </ins>
            ),
          )}
        </p>
      ) : (
        <div aria-hidden className="grid gap-1">
          <p className="text-pretty text-muted-foreground line-through decoration-destructive/60">{before}</p>
          <p className="text-pretty">{after}</p>
        </div>
      )}
    </>
  );
}

const UNDO_LABEL: Record<ChangeState, string> = { applied: "Undo", undone: "Restore", edited: "Edited" };

function Changes({ changes, rejected, cv, onEdit }: { changes: CvChange[]; rejected: number; cv: CvData; onEdit: Change }) {
  return (
    <details open className="group rounded-2xl border p-4 sm:p-5 dark:border-white/[0.08]">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        What the AI changed
        <span className="font-normal text-muted-foreground tabular-nums">{changes.length}</span>
        <ChevronDownIcon className="ml-auto size-4 text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden />
      </summary>
      <p className="mt-2 max-w-[42rem] text-sm text-pretty text-muted-foreground">
        Only wording and order change. Employers, job titles, dates and contact details stay as they are, and every number and
        skill below is already in your main CV.
        {rejected > 0 && ` ${rejected} ${rejected === 1 ? "suggestion that added something new was" : "suggestions that added something new were"} left out.`}
      </p>
      <ol className="mt-2 divide-y dark:divide-white/[0.06]">
        {changes.map((change, index) => {
          const state = changeState(cv, change);
          return (
            <li key={index} className="grid gap-1 py-3 text-sm last:pb-0">
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 truncate text-xs font-medium text-muted-foreground">
                  {change.where}
                  {state === "undone" && " · your wording"}
                </p>
                <button
                  type="button"
                  disabled={state === "edited"}
                  title={state === "edited" ? "You've changed this line since, so it stays as you wrote it." : undefined}
                  onClick={() => onEdit((draft) => applyChange(draft, change, state === "applied" ? "before" : "after"))}
                  className="shrink-0 rounded-md text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 disabled:text-muted-foreground disabled:no-underline"
                >
                  {UNDO_LABEL[state]}
                  <span className="sr-only">{state === "edited" ? ` since: ${change.where}` : ` the change to ${change.where}`}</span>
                </button>
              </div>
              <ChangedLine change={change} state={state} />
            </li>
          );
        })}
      </ol>
    </details>
  );
}

export function TailoredFit({ analysis, changes, cv, onEdit }: { analysis: CvAnalysis | null; changes: CvChange[]; cv: CvData; onEdit: Change }) {
  if (!analysis && changes.length === 0) return null;
  return (
    <div className="mb-8 grid gap-4">
      {analysis && <Fit analysis={analysis} />}
      {changes.length > 0 && <Changes changes={changes} rejected={analysis?.rejected ?? 0} cv={cv} onEdit={onEdit} />}
    </div>
  );
}
