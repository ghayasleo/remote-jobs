"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeftIcon, ArrowUpRightIcon, LoaderCircleIcon } from "lucide-react";
import { toast } from "sonner";
import { CompanyLogo } from "@/components/company/company-logo";
import { Button } from "@/components/ui/button";
import { surface } from "@/components/ui/surface";
import { confirmAction } from "@/lib/confirm";
import { renewDay } from "@/lib/ai/credits-model";
import { PROVIDERS, PROVIDER_KEYS, readKey, type Provider } from "@/lib/ai/key-format";
import { cn } from "@/lib/utils";
import { PaidPlanNote } from "./paid-plan";

// AI tailoring's settings. By default tailoring uses the plan's included
// tailored CVs (on the site's own AI key); adding your own key is optional,
// and then it runs on that instead. The key is only ever sent here, to the
// server; nothing sends it back.

type KeyStatus = { provider: Provider; providerLabel: string; model: string; modelLabel: string; hint: string; addedAt: string; runsThisMonth: number };
type Model = { id: string; label: string };
type Credits = { included: number; used: number; left: number; renewsAt: string; paused: boolean; modelLabel: string };
type Loaded = { key: KeyStatus | null; ready: boolean; paid: boolean; credits: Credits | null; free: Credits | null };

const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" });

async function call(method: "GET" | "POST" | "PATCH" | "DELETE", body?: unknown, query = "") {
  const response = await fetch(`/api/ai/key${query}`, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => null);
  const data = (await response?.json().catch(() => null)) as (Partial<Loaded> & { models?: Model[]; error?: string }) | null;
  return { ok: Boolean(response?.ok), data };
}

const fieldClass =
  "h-11 w-full rounded-xl border bg-background px-3.5 text-sm outline-none transition-shadow duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 dark:border-white/[0.08]";

function ProviderPicker({ value, onChange }: { value: Provider; onChange: (provider: Provider) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">Provider</legend>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PROVIDER_KEYS.map((provider) => (
          <label
            key={provider}
            className={cn(
              "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition-colors duration-150 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 dark:border-white/[0.08]",
              value === provider ? "border-primary bg-primary/5 font-semibold dark:border-primary" : "hover:bg-muted/60",
            )}
          >
            <input type="radio" name="provider" value={provider} checked={value === provider} onChange={() => onChange(provider)} className="sr-only" />
            <CompanyLogo name={PROVIDERS[provider].label} domain={PROVIDERS[provider].domain} size="xs" />
            {PROVIDERS[provider].label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function AddKey({ onSaved, onCancel }: { onSaved: (key: KeyStatus, models: Model[]) => void; onCancel?: () => void }) {
  const [provider, setProvider] = useState<Provider>("anthropic");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const details = PROVIDERS[provider];

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const read = readKey(value);
    if (!read.ok) return setError(read.reason);
    setBusy(true);
    setError(null);
    const { ok, data } = await call("POST", { key: value });
    // Cleared either way: the key isn't kept in the page.
    setValue("");
    setBusy(false);
    if (ok && data?.key) onSaved(data.key, data.models ?? []);
    else setError(data?.error ?? "Couldn't save the key just now.");
  };

  return (
    <form onSubmit={save} className="grid gap-5">
      <ProviderPicker value={provider} onChange={setProvider} />
      <div className="grid gap-2">
        <label htmlFor="ai-key" className="text-sm font-medium">
          {details.label} API key
        </label>
        <input
          id="ai-key"
          type="password"
          value={value}
          onChange={(event) => {
            const next = event.target.value;
            setValue(next);
            setError(null);
            // A pasted key names its own provider.
            const read = readKey(next);
            if (read.ok) setProvider(read.provider);
          }}
          autoComplete="off"
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
          className={fieldClass}
          aria-describedby="ai-key-help"
          aria-invalid={error ? true : undefined}
        />
        <p id="ai-key-help" className={cn("text-sm", error ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
          {error ?? (
            <a href={details.keysAt} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline-offset-4 hover:text-foreground hover:underline">
              Create a key in the {details.keysWhere}
              <ArrowUpRightIcon className="size-3.5" aria-hidden />
            </a>
          )}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-10 rounded-full px-5" disabled={busy || !value.trim()}>
          {busy && <LoaderCircleIcon className="animate-spin" aria-hidden />}
          {busy ? "Checking…" : "Save"}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" className="h-10 rounded-full px-4" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

/** The plan's included tailored CVs this month. */
function IncludedCvs({ credits, ownKey }: { credits: Credits; ownKey: boolean }) {
  const day = renewDay(credits.renewsAt);
  return (
    <section aria-labelledby="included-heading" className={cn(surface, "grid gap-2 p-5 sm:p-6")}>
      <h2 id="included-heading" className="font-semibold">
        Included with your plan
      </h2>
      <p className="text-2xl font-bold tracking-tight tabular-nums">
        {credits.left} of {credits.included} tailored CVs left
      </p>
      <p className="text-sm text-pretty text-muted-foreground">
        {ownKey
          ? "Your own key is used instead, so these stay untouched."
          : credits.paused
            ? `Paused until ${day}. Your own key works meanwhile.`
            : `This month, with ${credits.modelLabel}. More on ${day}.`}
      </p>
    </section>
  );
}

function FreeCv({ free }: { free: Credits }) {
  const day = renewDay(free.renewsAt);
  return (
    <section aria-labelledby="free-heading" className={cn(surface, "grid gap-2 p-5 sm:p-6")}>
      <h2 id="free-heading" className="font-semibold">
        Free with your account
      </h2>
      <p className="text-2xl font-bold tracking-tight tabular-nums">
        {free.left > 0 ? `${free.left} free tailored ${free.left === 1 ? "CV" : "CVs"} left` : "Free tailored CV used"}
      </p>
      <p className="text-sm text-pretty text-muted-foreground">
        {free.left === 0
          ? "It stays in your CVs to edit and download."
          : free.paused
            ? `Free tailoring is paused until ${day}.`
            : `With ${free.modelLabel}. Open Match my CV on a job to use it.`}
      </p>
    </section>
  );
}

function CurrentKey({ status, models, busy, onModel, onReplace, onRemove }: {
  status: KeyStatus;
  models: Model[];
  busy: boolean;
  onModel: (model: string) => void;
  onReplace: () => void;
  onRemove: () => void;
}) {
  const options = models.some((model) => model.id === status.model) ? models : [{ id: status.model, label: status.modelLabel }, ...models];
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <CompanyLogo name={status.providerLabel} domain={PROVIDERS[status.provider].domain} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{status.providerLabel}</p>
          <p className="text-sm text-muted-foreground">
            Key ending <span className="font-mono tabular-nums">{status.hint}</span> · added {day.format(new Date(status.addedAt))}
          </p>
        </div>
        <Button variant="outline" className="h-10 rounded-full px-4" disabled={busy} onClick={onReplace}>
          Replace key
        </Button>
      </div>
      <label className="grid gap-2 text-sm">
        <span className="font-medium">Model</span>
        <select value={status.model} disabled={busy || models.length === 0} onChange={(event) => onModel(event.target.value)} className={fieldClass}>
          {options.map((model) => (
            <option key={model.id} value={model.id}>
              {model.label}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm dark:border-white/[0.06]">
        <p className="text-muted-foreground tabular-nums">
          {status.runsThisMonth === 0 ? "No CVs tailored this month" : `${status.runsThisMonth} ${status.runsThisMonth === 1 ? "CV" : "CVs"} tailored this month`}
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={onRemove}
          className="rounded-md font-medium text-muted-foreground outline-none hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
        >
          Remove key
        </button>
      </div>
    </div>
  );
}

export function AiSettings({ next }: { next: string | null }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [models, setModels] = useState<Model[]>([]);
  const [replacing, setReplacing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await call("GET");
      if (cancelled) return;
      setLoaded({ key: data?.key ?? null, ready: data?.ready ?? false, paid: data?.paid ?? false, credits: data?.credits ?? null, free: data?.free ?? null });
      // The models are asked of the provider, so they come after.
      if (data?.key) {
        const withModels = await call("GET", undefined, "?models=1");
        if (!cancelled) setModels(withModels.data?.models ?? []);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!loaded) return <div className="h-96" aria-busy="true" />;
  const { key, ready, paid, credits, free } = loaded;
  const provider = key ? PROVIDERS[key.provider].label : "your AI provider";

  const setKey = (next: KeyStatus | null) => setLoaded((current) => current && { ...current, key: next });

  const changeModel = async (model: string) => {
    setBusy(true);
    const { ok, data } = await call("PATCH", { model });
    setBusy(false);
    if (ok && data?.key) setKey(data.key);
    else toast.error(data?.error ?? "Couldn't change the model just now.");
  };

  const remove = async () => {
    const ok = await confirmAction({
      title: "Remove your API key?",
      description: credits
        ? "Tailoring goes back to your plan's included CVs. CVs you've already tailored stay as they are."
        : "AI tailoring stops until you add a key again. CVs you've already tailored stay as they are.",
      confirmLabel: "Remove key",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    const result = await call("DELETE");
    setBusy(false);
    if (result.ok) {
      setKey(null);
      setModels([]);
      setJustSaved(false);
    } else toast.error("Couldn't remove the key just now.");
  };

  return (
    <div className="mx-auto grid max-w-2xl gap-8">
      <header>
        <Link
          href="/dashboard/cv"
          className="mb-1 inline-flex items-center gap-1 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ArrowLeftIcon className="size-4" aria-hidden />
          Your CVs
        </Link>
        <h1 className="text-[clamp(1.75rem,3.5vw,2.25rem)] leading-tight font-extrabold tracking-[-0.03em]">AI tailoring</h1>
        <p className="mt-2 max-w-[36rem] text-pretty text-foreground/85">
          {!paid
            ? free
              ? "Rewrites your CV for a specific job with an AI model. Every account gets one tailored CV free."
              : "Rewrites your CV for a specific job with an AI model."
            : credits
              ? "Rewrites your CV for a specific job with an AI model. Your plan includes tailored CVs every month, so you don't need an API key."
              : "Rewrites your CV for a specific job with an AI model. It runs on your own API key, so your AI provider bills you directly."}
        </p>
      </header>

      {paid && credits && <IncludedCvs credits={credits} ownKey={Boolean(key)} />}
      {!paid && free && <FreeCv free={free} />}

      {!paid ? (
        <PaidPlanNote />
      ) : !ready ? (
        credits ? null : <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">AI tailoring isn&apos;t available yet.</p>
      ) : credits && !key && !adding ? (
        <section aria-labelledby="own-key-heading" className="grid gap-2">
          <h2 id="own-key-heading" className="font-semibold">
            Your own API key
          </h2>
          <p className="max-w-[36rem] text-sm text-pretty text-muted-foreground">
            Optional. Tailoring then runs on your key, billed by your AI provider, and doesn&apos;t use your included CVs.
          </p>
          <Button variant="outline" className="mt-1 h-10 w-fit rounded-full px-4" onClick={() => setAdding(true)}>
            Add your own key
          </Button>
        </section>
      ) : (
        <section aria-label="Provider and key" className={cn(surface, "p-5 sm:p-6")}>
          {key && !replacing ? (
            <CurrentKey status={key} models={models} busy={busy} onModel={changeModel} onReplace={() => setReplacing(true)} onRemove={remove} />
          ) : (
            <AddKey
              onCancel={key ? () => setReplacing(false) : credits ? () => setAdding(false) : undefined}
              onSaved={(saved, options) => {
                setKey(saved);
                setModels(options);
                setReplacing(false);
                setAdding(false);
                setJustSaved(true);
              }}
            />
          )}
        </section>
      )}

      {justSaved && next && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-muted px-4 py-3 text-sm">
          <p>AI tailoring is on.</p>
          <Button asChild className="h-9 rounded-full px-4">
            <Link href={next}>Back to the job</Link>
          </Button>
        </div>
      )}

      {paid && (
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[7rem_minmax(0,1fr)]">
          <dt className="font-semibold">Cost</dt>
          <dd className="text-muted-foreground">
            {credits && !key ? "Included in your plan." : `Billed to your account by ${provider}, usually a few cents per CV.`}
          </dd>
          <dt className="font-semibold">What&apos;s sent</dt>
          <dd className="text-muted-foreground">
            Your CV and the job posting, only when you tailor a CV, to {key ? provider : credits ? "Anthropic" : provider}. Never your name, email, phone or links.
          </dd>
          <dt className="font-semibold">Your key</dt>
          <dd className="text-muted-foreground">Encrypted on our servers and used only for tailoring. Remove it any time.</dd>
        </dl>
      )}
    </div>
  );
}
