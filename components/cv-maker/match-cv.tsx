"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckIcon, FileCheckIcon, LoaderCircleIcon } from "lucide-react";
import { KeyForm } from "@/components/auth/ai-key-panel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { openSignIn, useProfile } from "@/lib/auth/client";
import { tailorCvFor } from "@/lib/cv-maker/client";
import { cn } from "@/lib/utils";
import { ImportDropZone, saveImportAsMain } from "./import-dialog";

// Match my CV: the one CV tool on a job. It shows how the person's main CV
// lines up with the role (the skills the posting names that the CV shows and
// doesn't, and the lines that are often hard filters), then makes a copy
// tailored to it. It needs an account and the paid plan; without a CV yet, it
// starts with importing one.

type Note = { tone: "blocker" | "check" | "ok"; text: string };
type Match = {
  title: string;
  companyName: string;
  found: string[];
  missing: string[];
  missingMore: number;
  notes: Note[];
  requirements: string[];
  tailoredId: string | null;
};
type State =
  | { kind: "loading" }
  | { kind: "match"; match: Match }
  | { kind: "paid" }
  | { kind: "no-cv" }
  | { kind: "error"; message: string };

function Head({ title, description }: { title: string; description?: string }) {
  return (
    <div className="grid gap-1.5 pr-8">
      <DialogTitle>{title}</DialogTitle>
      {description ? <DialogDescription>{description}</DialogDescription> : <DialogDescription className="sr-only">{title}</DialogDescription>}
    </div>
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
            have ? "bg-secondary text-secondary-foreground" : "border border-dashed text-muted-foreground",
          )}
        >
          {have && <CheckIcon className="size-3.5" aria-hidden />}
          {name}
        </li>
      ))}
      {more > 0 && <li className="px-1 text-sm text-muted-foreground">+{more} more</li>}
    </ul>
  );
}

/** What the popup shows. Mounted only while it's open, so each opening asks afresh. */
function MatchBody({ jobKey, onClose }: { jobKey: string; onClose: () => void }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [tailoring, setTailoring] = useState(false);
  // Tailoring runs on the person's own AI key; without one, it's asked for here and tailoring carries on.
  const [needsKey, setNeedsKey] = useState(false);

  const tailor = async () => {
    setNeedsKey(false);
    setTailoring(true);
    const outcome = await tailorCvFor(jobKey, (href) => router.push(href));
    setTailoring(false);
    if (outcome === "needs-key") setNeedsKey(true);
  };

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
      <>
        <Head title="Matching your CV" />
        <div className="grid min-h-40 place-items-center" aria-busy="true">
          <LoaderCircleIcon className="size-6 animate-spin text-muted-foreground" aria-hidden />
        </div>
      </>
    );
  }

  if (state.kind === "paid") {
    return (
      <>
        <Head title="Match my CV is part of the paid plan" />
        <p className="text-sm text-pretty text-muted-foreground">
          It shows which of a role&apos;s skills your CV has and which it&apos;s missing, and makes a copy of your CV tailored to
          the role. Paid plans aren&apos;t open yet.
        </p>
        <Button variant="outline" className="h-10 justify-self-end rounded-full px-4" onClick={onClose}>
          Close
        </Button>
      </>
    );
  }

  if (state.kind === "no-cv") {
    return (
      <>
        <Head title="Add your CV first" description="Import the CV you have and it's matched with this role." />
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
      </>
    );
  }

  if (state.kind === "error") {
    return (
      <>
        <Head title="Match my CV" />
        <p className="text-sm text-muted-foreground">{state.message}</p>
        <Button variant="outline" className="h-10 justify-self-end rounded-full px-4" onClick={again}>
          Try again
        </Button>
      </>
    );
  }

  const { match } = state;
  const named = match.found.length + match.missing.length + match.missingMore;
  return (
    <>
      <Head title="How your CV matches" description={`${match.title} at ${match.companyName}`} />
      <p className="text-sm text-pretty">
        {named === 0
          ? "The posting doesn't name skills we recognise."
          : `The posting names ${named} ${named === 1 ? "skill" : "skills"} we recognise. Your main CV shows ${match.found.length} of them.`}
      </p>
      {match.notes.length > 0 && (
        <ul className="grid gap-1.5">
          {match.notes.map((note) => (
            <li
              key={note.text}
              className={cn("rounded-xl px-3.5 py-2.5 text-sm", note.tone === "blocker" ? "bg-destructive/10 text-destructive" : "bg-muted")}
            >
              {note.text}
            </li>
          ))}
        </ul>
      )}
      {match.found.length > 0 && (
        <section className="grid gap-2">
          <h3 className="text-sm font-semibold">In your CV</h3>
          <Skills names={match.found} have />
        </section>
      )}
      {match.missing.length > 0 && (
        <section className="grid gap-2">
          <h3 className="text-sm font-semibold">Not in your CV</h3>
          <Skills names={match.missing} have={false} more={match.missingMore} />
        </section>
      )}
      {match.requirements.length > 0 && (
        <section className="grid gap-2">
          <h3 className="text-sm font-semibold">Check these before you apply</h3>
          <ul className="grid gap-1.5">
            {match.requirements.map((line) => (
              <li key={line} className="rounded-xl bg-muted px-3.5 py-2.5 text-sm">
                {line}
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-2 border-t pt-4">
        {needsKey && (
          <section className="grid gap-1" aria-labelledby="add-key-heading">
            <h3 id="add-key-heading" className="text-sm font-semibold">
              Add your AI key
            </h3>
            <p className="text-sm text-pretty text-muted-foreground">
              Tailoring runs on your own key from Anthropic, OpenAI, Google Gemini or OpenRouter. It&apos;s stored encrypted
              and never shown again.
            </p>
            <KeyForm onSaved={tailor} onCancel={() => setNeedsKey(false)} />
          </section>
        )}
        <div className={cn("flex flex-wrap items-center justify-end gap-2", needsKey && "hidden")}>
          <Button asChild variant="ghost" className="h-10 rounded-full px-4">
            <Link href="/dashboard/cv/main">Edit main CV</Link>
          </Button>
          {match.tailoredId ? (
            <Button asChild className="h-10 rounded-full px-4">
              <Link href={`/dashboard/cv/${match.tailoredId}`}>Open your tailored copy</Link>
            </Button>
          ) : (
            <Button className="h-10 rounded-full px-4" disabled={tailoring} onClick={tailor}>
              {tailoring && <LoaderCircleIcon className="animate-spin" aria-hidden />}
              {tailoring ? "Tailoring…" : "Make a tailored copy"}
            </Button>
          )}
        </div>
        {!match.tailoredId && !needsKey && (
          <p className="text-right text-xs text-muted-foreground" aria-live="polite">
            {tailoring
              ? "Rewriting your CV for this role. It can take a minute."
              : "It rewrites your CV toward this role, using only what's in it."}
          </p>
        )}
      </div>
    </>
  );
}

export function MatchCvDialog({ jobKey, open, onOpenChange }: { jobKey: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] max-w-lg overflow-y-auto">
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
            <span className="block text-sm text-muted-foreground">See which of its skills your CV shows, and make a copy tailored to it</span>
          </span>
        </button>
      )}
      <MatchCvDialog jobKey={jobKey} open={open} onOpenChange={setOpen} />
    </>
  );
}
