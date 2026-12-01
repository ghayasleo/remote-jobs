import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { ApiError as GoogleApiError, GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { PROVIDERS, type Provider } from "./key-format";

// Talking to the AI company a person's key is for: checking the key and
// listing the models it can use. Each call takes the key for that one call
// and never keeps it, logs it or puts it in an error message. Only the four
// companies' own API addresses are used; a key can't send our server anywhere
// else.

export type ModelOption = { id: string; label: string };

export type ProviderErrorKind = "invalid-key" | "no-credit" | "rate-limited" | "model" | "bad-answer" | "unavailable";

/** A provider failure as something safe to show: never the provider's own text, which can echo the request. */
export class ProviderError extends Error {
  constructor(
    readonly kind: ProviderErrorKind,
    readonly provider: Provider,
    readonly status: number | null = null,
  ) {
    const label = PROVIDERS[provider].label;
    super(
      {
        "invalid-key": `${label} didn't accept this key. Check it, or make a new one.`,
        "no-credit": `Your ${label} account is out of credit. Add some, then try again.`,
        "rate-limited": `${label} is limiting requests on this key right now. Try again in a minute.`,
        model: `This key can't use the model chosen. Pick another one.`,
        "bad-answer": "The model's answer couldn't be used. Try again, or pick another model on your account page.",
        unavailable: `Couldn't reach ${label} just now. Try again in a minute.`,
      }[kind],
    );
    this.name = "ProviderError";
  }
}

const TIMEOUT = 8_000;

function statusOf(error: unknown): number | null {
  if (error instanceof Anthropic.APIError || error instanceof OpenAI.APIError) return typeof error.status === "number" ? error.status : null;
  if (error instanceof GoogleApiError) return error.status;
  return null;
}

/** What went wrong, from the status and, for credit, the wording; nothing from the error goes any further. */
export function classify(error: unknown, provider: Provider): ProviderError {
  if (error instanceof ProviderError) return error;
  const status = statusOf(error);
  const text = error instanceof Error ? error.message : "";
  if (/credit balance|insufficient_quota|billing|payment required|exceeded your current quota/i.test(text) || status === 402) return new ProviderError("no-credit", provider, status);
  if (status === 401 || status === 403) return new ProviderError("invalid-key", provider, status);
  if (status === 400 && provider === "google" && /api key/i.test(text)) return new ProviderError("invalid-key", provider, status);
  if (status === 429) return new ProviderError("rate-limited", provider, status);
  if (status === 404) return new ProviderError("model", provider, status);
  return new ProviderError("unavailable", provider, status);
}

// Explicit options, so nothing is picked up from this server's own environment (ANTHROPIC_*, OPENAI_*, GOOGLE_*).
export const anthropicClient = (key: string, timeout = TIMEOUT) => new Anthropic({ apiKey: key, authToken: null, baseURL: "https://api.anthropic.com", timeout, maxRetries: 0 });
export const openAiClient = (provider: "openai" | "openrouter", key: string, timeout = TIMEOUT) =>
  new OpenAI({
    apiKey: key,
    baseURL: provider === "openrouter" ? "https://openrouter.ai/api/v1" : "https://api.openai.com/v1",
    organization: null,
    project: null,
    timeout,
    maxRetries: 0,
  });
export const googleClient = (key: string, timeout = TIMEOUT) => new GoogleGenAI({ apiKey: key, vertexai: false, httpOptions: { timeout } });

// Claude models the CV tools are written for (adaptive thinking, structured output), best first.
const CLAUDE: ModelOption[] = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 (best)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (cheapest)" },
];

const version = (id: string) => Number(/(\d+(?:\.\d+)?)/.exec(id)?.[1] ?? 0);
const small = (id: string) => /\b(mini|nano|lite|flash-lite)\b|-mini|-nano|-lite/i.test(id);
const newestFirst = (a: string, b: string) => version(b) - version(a) || Number(small(a)) - Number(small(b)) || a.localeCompare(b);

async function anthropicModels(key: string): Promise<ModelOption[]> {
  const ids = new Set<string>();
  for await (const model of anthropicClient(key).models.list({ limit: 100 })) ids.add(model.id);
  return CLAUDE.filter((model) => ids.has(model.id));
}

// Text models only: no audio, realtime, image, embedding or moderation models, and no dated snapshots.
const OPENAI_SKIP = /(audio|realtime|tts|transcribe|search|image|embed|instruct|moderation|dall-e|whisper|codex|chat-latest|\d{4}-\d{2}-\d{2})/i;

async function openAiModels(key: string): Promise<ModelOption[]> {
  const ids: string[] = [];
  for await (const model of openAiClient("openai", key).models.list()) if (/^(gpt-\d|o\d)/.test(model.id) && !OPENAI_SKIP.test(model.id)) ids.push(model.id);
  return ids.sort(newestFirst).slice(0, 30).map((id) => ({ id, label: id }));
}

const GEMINI_SKIP = /(embedding|image|tts|live|audio|aqa|native|robotics|computer-use|-exp)/i;
// Google's aliases follow its newest models, so they never go stale here.
const GEMINI_ALIASES = ["gemini-pro-latest", "gemini-flash-latest"];

async function geminiModels(key: string): Promise<ModelOption[]> {
  const ids: string[] = [];
  for await (const model of await googleClient(key).models.list({ config: { pageSize: 200 } })) {
    const id = (model.name ?? "").replace(/^models\//, "");
    if (id.startsWith("gemini-") && model.supportedActions?.includes("generateContent") && !GEMINI_SKIP.test(id)) ids.push(id);
  }
  const aliases = GEMINI_ALIASES.filter((alias) => ids.includes(alias));
  const rest = ids.filter((id) => !aliases.includes(id)).sort(newestFirst);
  return [...aliases, ...rest].slice(0, 30).map((id) => ({ id, label: id }));
}

type OpenRouterModel = { id: string; name?: string; supported_parameters?: string[] };

async function openRouterModels(key: string): Promise<ModelOption[]> {
  // The model list is public, so the key is checked on its own first.
  const check = await fetch("https://openrouter.ai/api/v1/key", { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(TIMEOUT) });
  if (!check.ok) throw new ProviderError(check.status === 401 || check.status === 403 ? "invalid-key" : check.status === 402 ? "no-credit" : "unavailable", "openrouter", check.status);
  const response = await fetch("https://openrouter.ai/api/v1/models", { signal: AbortSignal.timeout(TIMEOUT) });
  if (!response.ok) throw new ProviderError("unavailable", "openrouter", response.status);
  const { data } = (await response.json()) as { data: OpenRouterModel[] };
  // Only models that can answer in a set JSON shape, which the CV tools rely on.
  return data
    .filter((model) => model.supported_parameters?.includes("structured_outputs"))
    .slice(0, 300)
    .map((model) => ({ id: model.id, label: model.name ? `${model.name} (${model.id})` : model.id }));
}

/** The models this key can use for the CV tools, best first. Throws a ProviderError, never the provider's own. */
export async function listModels(provider: Provider, key: string): Promise<ModelOption[]> {
  try {
    const models = await { anthropic: anthropicModels, openai: openAiModels, google: geminiModels, openrouter: openRouterModels }[provider](key);
    if (models.length === 0) throw new ProviderError("model", provider);
    return models;
  } catch (error) {
    throw classify(error, provider);
  }
}

/** The model to start with: the best of what the key can use (for OpenRouter, Claude's best if it's there). */
export function defaultModel(provider: Provider, models: ModelOption[]): string {
  const ids = models.map((model) => model.id);
  if (provider === "openai") return ids.find((id) => !small(id)) ?? ids[0];
  if (provider === "openrouter") {
    const claude = ids.filter((id) => id.startsWith("anthropic/claude-opus")).sort(newestFirst);
    const gpt = ids.filter((id) => id.startsWith("openai/gpt-") && !small(id)).sort(newestFirst);
    return claude[0] ?? gpt[0] ?? ids[0];
  }
  return ids[0];
}
