"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckIcon, FileCheckIcon, LoaderCircleIcon } from "lucide-react";
import { CompanyLogo } from "@/components/company/company-logo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { openSignIn, useProfile } from "@/lib/auth/client";
import { canTailor, creditsProblem, type AiStatus } from "@/lib/ai/credits-model";
import { tailorCvFor } from "@/lib/cv-maker/client";
import { cn } from "@/lib/utils";
import { ImportDropZone, saveImportAsMain } from "./import-dialog";

// Match my CV: the one CV tool on a job. It shows how the person's main CV
// lines up with the role, then tailors a copy to it with AI: one of the plan's
// included tailored CVs, or the person's own key if they've added one (on its
// own page). It needs an account and the paid plan; without a CV yet, it
// starts with importing one.

type Note = { tone: "blocker" | "check" | "ok"; text: string };
type Match = {
  title: string;
  companyName: string;
  domain: string | null;
  found: string[];
  missing: string[];
  missingMore: number;
  notes: Note[];
  requirements: string[];
  tailoredId: string | null;
  ai: AiStatus;
};
type State =
  | { kind: "loading" }
  | { kind: "match"; match: Match }
  | { kind: "paid" }
  | { kind: "no-cv" }
  | { kind: "error"; message: string };

/** The popup's three parts: a head that stays, a body that scrolls, and the actions. */
function Frame({ title, subtitle, logo, children, footer }: { title: string; subtitle?: string; logo?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <>
      <div className="flex items-center gap-3 border-b px-5 py-4 pr-14 sm:px-6 dark:border-white/[0.06]">
        {logo}
        <div className="min-w-0">
          <DialogTitle className="text-lg leading-snug text-balance">{title}</DialogTitle>
          {subtitle ? <DialogDescription className="mt-0.5">{subtitle}</DialogDescription> : <DialogDescription className="sr-only">{title}</DialogDescription>}
        </div>
      </div>
      <div className="min-h-0 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
      {footer && <div className="border-t px-5 py-4 sm:px-6 dark:border-white/[0.06]">{footer}</div>}
    </>
  );
}

function Skills({ names, have, more = 0 }: { names: string[]; have: boolean; more?: number }) {
  return (
    <ul className="flex flex-wrap items-center gap-1.5">
      {names.map((name) => (
        <li
          key={name}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium",
            have ? "bg-secondary text-secondary-foreground" : "border border-dashed text-muted-foreground dark:border-white/[0.14]",
          )}
        >
          {have && <CheckIcon className="size-3.5" aria-hidden />}
          {name}
        </li>
      ))}
      {more > 0 && <li className="px-1 text-sm text-muted-foreground tabular-nums">+{more} more</li>}
    </ul>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-2.5">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** The actions under a match: open the tailored copy, tailor one, or say why it can't (and where to go). */
function Actions({ jobKey, match }: { jobKey: string; match: Match }) {
  const router = useRouter();
  const [ai, setAi] = useState(match.ai);
  const [tailoring, setTailoring] = useState(false);

  const tailor = async () => {
    setTailoring(true);
    const outcome = await tailorCvFor(jobKey, (href) => router.push(href));
    setTailoring(false);
    // The key went away, or the included CVs ran out, since the popup opened.
    if (outcome === "needs-key") setAi(null);
  };

  const editMain = (
    <Button asChild variant="ghost" className="h-10 rounded-full px-4">
      <Link href="/dashboard/cv/main">Edit main CV</Link>
    </Button>
  );

  const ownKeyLink = (label: string) => (
    <Button asChild className="h-10 rounded-full px-4">
      <Link href={`/dashboard/cv/ai?next=${encodeURIComponent(`/jobs/${jobKey}`)}`}>{label}</Link>
    </Button>
  );

  let note: string | null;
  let primary: React.ReactNode;
  if (match.tailoredId) {
    note = null;
    primary = (
      <Button asChild className="h-10 rounded-full px-4">
        <Link href={`/dashboard/cv/${match.tailoredId}`}>Open tailored CV</Link>
      </Button>
    );
  } else if (ai && canTailor(ai)) {
    note = tailoring
      ? "Takes about a minute."
      : ai.source === "own-key"
        ? `With ${ai.modelLabel}, on your ${ai.providerLabel} key.`
        : `Uses 1 of your ${ai.left} tailored ${ai.left === 1 ? "CV" : "CVs"} left this month.`;
    primary = (
      <Button className="h-10 rounded-full px-4" disabled={tailoring} onClick={tailor}>
        {tailoring && <LoaderCircleIcon className="animate-spin" aria-hidden />}
        {tailoring ? "Tailoring…" : "Tailor my CV"}
      </Button>
    );
  } else if (ai) {
    // The included CVs are used up, or paused for the month.
    note = creditsProblem(ai);
    primary = ownKeyLink("Use your own key");
  } else {
    note = "Tailoring rewrites your CV for this job with AI, using your own API key.";
    primary = ownKeyLink("Set up AI tailoring");
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      {note && (
        <p className="min-w-0 flex-1 basis-56 text-sm text-pretty text-muted-foreground" aria-live="polite">
          {note}
        </p>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {editMain}
        {primary}
      </div>
    </div>
  );
}

/** What the popup shows. Mounted only while it's open, so each opening asks afresh. */
function MatchBody({ jobKey, onClose }: { jobKey: string; onClose: () => void }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/cv/match?job=${encodeURIComponent(jobKey)}`)
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as (Match & { error?: string }) | null;
        if (cancelled) return;
        if (response.ok && body) setState({ kind: "match", match: body });
        else if (response.status === 402) setState({ kind: "paid" });
        else if (response.status === 409) setState({ kind: "no-cv" });
        else setState({ kind: "error", message: body?.error ?? "Couldn't match your CV just now." });
      })
      .catch(() => !cancelled && setState({ kind: "error", message: "Couldn't match your CV just now." }));
    return () => {
      cancelled = true;
    };
  }, [jobKey, attempt]);

  const again = () => {
    setState({ kind: "loading" });
    setAttempt((n) => n + 1);
  };

  if (state.kind === "loading") {
    return (
      <Frame title="Matching your CV">
        <div className="grid min-h-48 place-items-center" aria-busy="true">
          <LoaderCircleIcon className="size-6 animate-spin text-muted-foreground" aria-hidden />
        </div>
      </Frame>
    );
  }

  if (state.kind === "paid") {
    return (
      <Frame
        title="Match my CV"
        footer={
          <Button variant="outline" className="ml-auto flex h-10 rounded-full px-4" onClick={onClose}>
            Close
          </Button>
        }
      >
        <p className="text-pretty text-muted-foreground">
          Matching and tailoring CVs are part of the paid plan, which isn&apos;t open yet.{" "}
          <Link href="/pricing" className="font-medium text-primary underline-offset-4 hover:underline">
            See prices
          </Link>
        </p>
      </Frame>
    );
  }

  if (state.kind === "no-cv") {
    return (
      <Frame title="Add your CV first" subtitle="Import the CV you have, and it's matched with this job.">
        <div className="grid gap-4">
          <ImportDropZone
            onRead={async (result) => {
              setState({ kind: "loading" });
              if (await saveImportAsMain(result)) again();
              else setState({ kind: "error", message: "Couldn't save your CV just now. Please try again." });
            }}
          />
          <p className="text-center text-sm text-muted-foreground">
            Or{" "}
            <Link href="/dashboard/cv/main" className="font-medium text-foreground underline-offset-4 hover:underline">
              create it from scratch
            </Link>
            .
          </p>
        </div>
      </Frame>
    );
  }

  if (state.kind === "error") {
    return (
      <Frame
        title="Match my CV"
        footer={
          <Button variant="outline" className="ml-auto flex h-10 rounded-full px-4" onClick={again}>
            Try again
          </Button>
        }
      >
        <p className="text-muted-foreground">{state.message}</p>
      </Frame>
    );
  }

  const { match } = state;
  const named = match.found.length + match.missing.length + match.missingMore;
  return (
    <Frame
      title={match.title}
      subtitle={match.companyName}
      logo={<CompanyLogo name={match.companyName} domain={match.domain} />}
      footer={<Actions jobKey={jobKey} match={match} />}
    >
      <div className="grid gap-6">
        <p className="text-lg font-semibold tracking-tight text-balance tabular-nums">
          {named === 0 ? "The posting doesn't name skills we know." : `${match.found.length} of ${named} skills in the posting are on your CV`}
        </p>
        {match.notes.length > 0 && (
          <ul className="-mt-2 grid gap-1.5">
            {match.notes.map((note) => (
              <li key={note.text} className={cn("rounded-xl px-3.5 py-2.5 text-sm text-pretty", note.tone === "blocker" ? "bg-destructive/10 text-destructive" : "bg-muted")}>
                {note.text}
              </li>
            ))}
          </ul>
        )}
        {match.found.length > 0 && (
          <Section title="On your CV">
            <Skills names={match.found} have />
          </Section>
        )}
        {match.missing.length > 0 && (
          <Section title="Not on your CV">
            <Skills names={match.missing} have={false} more={match.missingMore} />
          </Section>
        )}
        {match.requirements.length > 0 && (
          <Section title="Before you apply">
            <ul className="grid divide-y rounded-2xl border text-sm dark:divide-white/[0.06] dark:border-white/[0.08]">
              {match.requirements.map((line) => (
                <li key={line} className="px-3.5 py-2.5 text-pretty">
                  {line}
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </Frame>
  );
}

export function MatchCvDialog({ jobKey, open, onOpenChange }: { jobKey: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88dvh] max-w-xl grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0">
        {open && <MatchBody jobKey={jobKey} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

/**
 * "Match my CV" on a job's page: a button beside Apply, or on phones a card
 * under the description. Signed out, it asks the person to sign in first.
 */
export function MatchCvButton({ jobKey, variant = "button" }: { jobKey: string; variant?: "button" | "card" }) {
  const profile = useProfile();
  const [open, setOpen] = useState(false);
  const start = () => (profile ? setOpen(true) : openSignIn("Sign in to match your CV to this role."));
  return (
    <>
      {variant === "button" ? (
        <Button variant="outline" size="lg" className="h-11 rounded-full px-4" onClick={start}>
          <FileCheckIcon aria-hidden />
          Match my CV
        </Button>
      ) : (
        <button
          type="button"
          onClick={start}
          className="mt-8 flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none md:hidden"
        >
          <FileCheckIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0">
            <span className="block font-semibold">Match my CV to this role</span>
            <span className="block text-sm text-muted-foreground">See which of its skills your CV shows, and tailor a copy to it</span>
          </span>
        </button>
      )}
      <MatchCvDialog jobKey={jobKey} open={open} onOpenChange={setOpen} />
    </>
  );
}
