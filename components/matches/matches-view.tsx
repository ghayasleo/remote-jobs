"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LoaderCircleIcon } from "lucide-react";
import { toast } from "sonner";
import { CompanyLogo } from "@/components/company/company-logo";
import { ScreenHeading } from "@/components/dashboard/screen-heading";
import { RelativeTime } from "@/components/relative-time";
import { Button } from "@/components/ui/button";
import { surface } from "@/components/ui/surface";
import { pushSupport, subscribeDevice } from "@/lib/alerts-client";
import type { EligibilityAnswer } from "@/lib/eligibility";
import { MATCH_FREQUENCIES, MATCH_FREQUENCY_LABELS, type MatchFrequency, type MatchSettings, type MatchView } from "@/lib/matches/view";
import { cn } from "@/lib/utils";

// The Matches tab: open remote roles that fit the person's main CV, best
// first, each with why; and the notifications for new matches and closed
// saved jobs. A paid extra.

type Loaded =
  | { paid: false }
  | { paid: true; hasCv: false; settings: MatchSettings | null; device: boolean }
  | { paid: true; hasCv: true; country: string | null; matches: MatchView[]; unread: number; settings: MatchSettings | null; device: boolean };

const WHERE_TONE: Record<EligibilityAnswer, string> = {
  yes: "text-emerald-700 dark:text-emerald-400",
  likely: "text-emerald-700 dark:text-emerald-400",
  unlikely: "text-destructive",
  no: "text-destructive",
  unclear: "text-muted-foreground",
};

function MatchRow({ match }: { match: MatchView }) {
  return (
    <li className="grid gap-2 px-4 py-4 sm:px-5">
      <div className="flex items-start gap-3">
        <CompanyLogo name={match.companyName} domain={match.domain} />
        <div className="min-w-0 flex-1">
          <Link href={match.href} className="font-semibold text-pretty underline-offset-4 hover:underline">
            {match.title}
          </Link>
          <p className="text-sm text-muted-foreground">
            {match.companyName}
            {match.location && ` · ${match.location}`}
            {match.postedAt && (
              <>
                {" · "}
                <RelativeTime iso={match.postedAt} />
              </>
            )}
            {match.isNew && <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">New</span>}
          </p>
        </div>
      </div>
      <ul className="grid gap-1 text-sm text-pretty sm:pl-14">
        <li>{match.skills}</li>
        {match.where && <li className={WHERE_TONE[match.where.answer]}>{match.where.text}.</li>}
        {match.years && <li className={match.years.tone === "check" ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"}>{match.years.text}</li>}
      </ul>
    </li>
  );
}

function Notifications({ settings, device, onSaved }: { settings: MatchSettings | null; device: boolean; onSaved: (settings: MatchSettings, device: boolean) => void }) {
  const current = settings ?? { frequency: "off" as MatchFrequency, closed: false };
  const [busy, setBusy] = useState(false);

  const save = async (next: MatchSettings) => {
    setBusy(true);
    try {
      // Turning something on from a device that can't be notified yet links this one first.
      const wantsPush = next.frequency !== "off" || next.closed;
      let subscription: PushSubscriptionJSON | undefined;
      if (wantsPush && !device) {
        const support = pushSupport();
        if (support === "ios-install") throw new Error("On iPhone and iPad, add RemoteJobs to your Home Screen first, then turn notifications on from there.");
        if (support !== "supported") throw new Error("This browser can't show notifications from websites.");
        subscription = (await subscribeDevice()).toJSON();
      }
      const response = await fetch("/api/matches", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...next, subscription }),
      });
      const body = (await response.json().catch(() => null)) as { settings?: MatchSettings; device?: boolean; error?: string } | null;
      if (!response.ok || !body?.settings) throw new Error(body?.error ?? "Couldn't save that just now.");
      onSaved(body.settings, Boolean(body.device));
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="notify-heading" className={cn(surface, "grid gap-4 p-5 sm:p-6")}>
      <div>
        <h2 id="notify-heading" className="font-semibold">
          Notifications
        </h2>
        <p className="mt-0.5 text-sm text-pretty text-muted-foreground">
          {device ? "Sent to every device where you've turned on notifications." : "Turning one on asks this browser to allow notifications."}
        </p>
      </div>
      <fieldset disabled={busy} className="grid gap-2">
        <legend className="text-sm font-medium">New jobs that match your CV</legend>
        <div className="flex flex-wrap gap-2">
          {MATCH_FREQUENCIES.map((frequency) => (
            <label
              key={frequency}
              className={cn(
                "cursor-pointer rounded-full border px-3.5 py-1.5 text-sm transition-colors duration-150 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 dark:border-white/[0.08]",
                current.frequency === frequency ? "border-primary bg-primary/5 font-semibold dark:border-primary" : "hover:bg-muted/60",
              )}
            >
              <input
                type="radio"
                name="match-frequency"
                value={frequency}
                checked={current.frequency === frequency}
                onChange={() => save({ ...current, frequency })}
                className="sr-only"
              />
              {MATCH_FREQUENCY_LABELS[frequency]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2.5 text-sm">
        <input type="checkbox" checked={current.closed} disabled={busy} onChange={(event) => save({ ...current, closed: event.target.checked })} className="size-4 accent-primary" />
        When a job I saved, applied to or am interviewing for closes
        {busy && <LoaderCircleIcon className="size-4 animate-spin text-muted-foreground" aria-hidden />}
      </label>
    </section>
  );
}

export function MatchesView() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/matches")
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const body = (await response.json()) as Loaded;
        if (!cancelled) setLoaded(body);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) return <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">Couldn&apos;t load your matches.</p>;
  if (!loaded) return <div className="h-96" aria-busy="true" />;

  if (!loaded.paid) {
    return (
      <>
        <ScreenHeading title="Matches" detail="Open jobs that fit your CV, best first, with why each one fits." />
        <div className="rounded-2xl border border-dashed p-4 text-sm text-pretty">
          <p className="font-semibold">Matches are part of the paid plans</p>
          <p className="mt-0.5 text-muted-foreground">
            A list of open jobs that fit your main CV, updated every hour, a notification when a new one opens, and a notice
            when a job you saved closes. Paid plans aren&apos;t open yet.{" "}
            <Link href="/pricing" className="font-medium text-primary underline-offset-4 hover:underline">
              See prices
            </Link>
          </p>
        </div>
      </>
    );
  }

  const onSaved = (settings: MatchSettings, device: boolean) => setLoaded((current) => (current?.paid ? { ...current, settings, device } : current));

  return (
    <div className="grid gap-8">
      <ScreenHeading className="mb-0" title="Matches" detail="Open jobs that fit your main CV, best first. Updated every hour." />
      <Notifications settings={loaded.settings} device={loaded.device} onSaved={onSaved} />
      {!loaded.hasCv ? (
        <div className="grid justify-items-center gap-4 rounded-3xl border border-dashed px-6 py-12 text-center">
          <p className="max-w-sm text-pretty text-muted-foreground">Matches start from your main CV. Make it or import the one you have.</p>
          <Button asChild className="h-10 rounded-full px-4">
            <Link href="/dashboard/cv">Your CVs</Link>
          </Button>
        </div>
      ) : (
        <section aria-labelledby="matches-heading" className="grid gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="matches-heading" className="text-lg font-bold tracking-tight">
              {loaded.matches.length > 0 ? `${loaded.matches.length} matching ${loaded.matches.length === 1 ? "job" : "jobs"}` : "No matching jobs yet"}
            </h2>
            {!loaded.country && (
              <p className="text-sm text-muted-foreground">
                Add where you live to your{" "}
                <Link href="/dashboard/cv/main" className="font-medium text-primary underline-offset-4 hover:underline">
                  main CV
                </Link>{" "}
                to leave out jobs you can&apos;t apply for.
              </p>
            )}
          </div>
          {loaded.matches.length > 0 ? (
            <ul className={cn(surface, "divide-y overflow-hidden dark:divide-white/[0.06]")}>
              {loaded.matches.map((match) => (
                <MatchRow key={match.key} match={match} />
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed p-6 text-sm text-pretty text-muted-foreground">
              No open job asks for enough of the skills on your CV right now. Skills only count when your CV names them, so check
              your skills section lists what you use.
            </p>
          )}
          {loaded.unread > 0 && (
            <p className="text-sm text-muted-foreground">
              The ads of {loaded.unread.toLocaleString("en")} open {loaded.unread === 1 ? "job haven’t" : "jobs haven’t"} been read yet.
              They&apos;re added to your matches over the next few hours.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
