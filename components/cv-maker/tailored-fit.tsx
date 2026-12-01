import { ChevronDownIcon } from "lucide-react";
import { surface } from "@/components/ui/surface";
import { modelLabel } from "@/lib/ai/key-format";
import type { CvAnalysis, CvChange } from "@/lib/cv-maker/ai-tailor";
import { plainText } from "@/lib/cv-maker/model";
import { cn } from "@/lib/utils";

// On a CV tailored with AI: how the person fits the role, in the model's own
// words but never as a score, and what the rewrite changed, line by line, so
// it can be checked against the main CV.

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

function Changes({ changes }: { changes: CvChange[] }) {
  return (
    <details className="group rounded-2xl border p-4 dark:border-white/[0.08]">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        Changes
        <span className="font-normal text-muted-foreground tabular-nums">{changes.length}</span>
        <ChevronDownIcon className="ml-auto size-4 text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden />
      </summary>
      <ol className="mt-4 grid gap-4">
        {changes.map((change, index) => (
          <li key={index} className="grid gap-1 text-sm">
            <p className="text-xs font-medium text-muted-foreground">{change.where}</p>
            <p className="text-pretty text-muted-foreground line-through decoration-muted-foreground/50">{plainText(change.before)}</p>
            <p className="text-pretty">{plainText(change.after)}</p>
          </li>
        ))}
      </ol>
    </details>
  );
}

export function TailoredFit({ analysis, changes }: { analysis: CvAnalysis | null; changes: CvChange[] }) {
  if (!analysis && changes.length === 0) return null;
  return (
    <div className="mb-8 grid gap-4">
      {analysis && <Fit analysis={analysis} />}
      {changes.length > 0 && <Changes changes={changes} />}
    </div>
  );
}
