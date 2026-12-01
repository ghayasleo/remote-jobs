"use client";

import { useEffect, useState } from "react";
import { LoaderCircleIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { surface } from "@/components/ui/surface";
import { confirmAction } from "@/lib/confirm";
import { PROVIDERS, readKey, type Provider } from "@/lib/ai/key-format";
import { cn } from "@/lib/utils";

// The person's own AI key, which tailoring a CV runs on. The key goes to the
// server once and is never sent back: this only ever shows which company it's
// for, its model and its last four characters.

export type KeyStatus = { provider: Provider; providerLabel: string; model: string; hint: string; addedAt: string; runsThisMonth: number };
type Model = { id: string; label: string };

const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" });

async function call(method: "GET" | "POST" | "PATCH" | "DELETE", body?: unknown, query = "") {
  const response = await fetch(`/api/ai/key${query}`, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => null);
  const data = (await response?.json().catch(() => null)) as { key?: KeyStatus | null; models?: Model[]; ready?: boolean; error?: string } | null;
  return { ok: Boolean(response?.ok), data };
}

export function KeyForm({ onSaved, onCancel }: { onSaved: (key: KeyStatus, models: Model[]) => void; onCancel?: () => void }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const read = value.trim() ? readKey(value) : null;

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!read?.ok) {
      setError(read?.reason ?? "Paste your API key.");
      return;
    }
    setBusy(true);
    setError(null);
    const { ok, data } = await call("POST", { key: value });
    // The field is cleared either way: the key isn't kept in the page.
    setValue("");
    setBusy(false);
    if (ok && data?.key) onSaved(data.key, data.models ?? []);
    else setError(data?.error ?? "Couldn't save the key just now.");
  };

  return (
    <form onSubmit={save} className="mt-4 grid gap-2">
      <label htmlFor="ai-key" className="text-sm font-medium">
        API key
      </label>
      <input
        id="ai-key"
        type="password"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setError(null);
        }}
        autoComplete="off"
        spellCheck={false}
        data-1p-ignore
        data-lpignore="true"
        className="h-11 w-full rounded-xl border bg-background px-3.5 font-mono text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:border-white/[0.08]"
      />
      <p className={cn("min-h-5 text-sm", error ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
        {error ?? (read?.ok ? `${PROVIDERS[read.provider].label} key` : "")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-10 rounded-full px-4" disabled={busy || !value.trim()}>
          {busy && <LoaderCircleIcon className="animate-spin" aria-hidden />}
          {busy ? "Checking the key…" : "Save key"}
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

export function AiKeyPanel() {
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(true);
  const [key, setKey] = useState<KeyStatus | null>(null);
  const [models, setModels] = useState<Model[]>([]);
  const [replacing, setReplacing] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await call("GET");
      if (cancelled) return;
      setReady(data?.ready ?? false);
      setKey(data?.key ?? null);
      setLoaded(true);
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

  const changeModel = async (model: string) => {
    setBusy(true);
    const { ok, data } = await call("PATCH", { model });
    setBusy(false);
    if (ok && data?.key) setKey(data.key);
    else toast.error(data?.error ?? "Couldn't change the model just now.");
  };

  const remove = async () => {
    const ok = await confirmAction({
      title: "Remove your AI key?",
      description: "It's deleted from your account. Tailoring CVs needs a key again after this.",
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
    } else toast.error("Couldn't remove the key just now.");
  };

  const saved = (next: KeyStatus, options: Model[]) => {
    setKey(next);
    setModels(options);
    setReplacing(false);
    toast("Key saved");
  };

  return (
    <section className={cn(surface, "p-5 sm:p-6")} aria-labelledby="ai-key-heading">
      <h2 id="ai-key-heading" className="text-lg font-bold">
        AI key
      </h2>
      <p className="mt-1 text-muted-foreground">
        Tailoring a CV runs on your own key from Anthropic, OpenAI, Google Gemini or OpenRouter, so you pay them directly
        for what you use. It&apos;s stored encrypted and never shown again.
      </p>

      {!loaded ? (
        <div className="h-24" aria-busy="true" />
      ) : !ready ? (
        <p className="mt-4 text-sm text-muted-foreground">AI keys can&apos;t be saved on this server yet.</p>
      ) : key && !replacing ? (
        <div className="mt-4 grid gap-3">
          <p className="text-sm">
            <span className="font-semibold">{key.providerLabel}</span> key ending{" "}
            <span className="font-mono">{key.hint}</span>
            <span className="text-muted-foreground"> · added {day.format(new Date(key.addedAt))}</span>
          </p>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Model</span>
            <select
              value={key.model}
              disabled={busy || models.length === 0}
              onChange={(event) => changeModel(event.target.value)}
              className="h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:border-white/[0.08]"
            >
              {(models.some((model) => model.id === key.model) ? models : [{ id: key.model, label: key.model }, ...models]).map((model) => (
                <option key={model.id} value={model.id}>
                  {model.label}
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm text-muted-foreground">
            {key.runsThisMonth === 0 ? "No CVs tailored with it this month." : `${key.runsThisMonth} ${key.runsThisMonth === 1 ? "CV" : "CVs"} tailored with it this month.`}{" "}
            Setting a spending limit with {key.providerLabel} caps what it can cost.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="h-10 rounded-full px-4" disabled={busy} onClick={() => setReplacing(true)}>
              Replace key
            </Button>
            <Button variant="ghost" className="h-10 rounded-full px-4 hover:text-destructive" disabled={busy} onClick={remove}>
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <>
          <KeyForm onSaved={saved} onCancel={key ? () => setReplacing(false) : undefined} />
          <p className="mt-3 text-sm text-muted-foreground">
            Get one from{" "}
            {(Object.keys(PROVIDERS) as Provider[]).map((provider, index, all) => (
              <span key={provider}>
                <a href={PROVIDERS[provider].keysAt} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">
                  {PROVIDERS[provider].label}
                </a>
                {index < all.length - 2 ? ", " : index === all.length - 2 ? " or " : "."}
              </span>
            ))}
          </p>
        </>
      )}
    </section>
  );
}
