// Built-in AI credits, the parts that don't touch the database: which model
// they run on, what a request costs, when a month's credits renew, and how the
// state is put into words. lib/ai/credits.ts does the counting.

export const CREDITS_PROVIDER = "anthropic" as const;
export const CREDITS_MODEL = "claude-sonnet-5-5";
export const CREDITS_MODEL_LABEL = "Claude Sonnet 5.5";

/** Anthropic's price for the credits model, US$ per million tokens. */
export const CREDITS_PRICE = { input: 2, output: 10 };

/** What a request cost the site, in US$. */
export const usageCost = (inputTokens: number, outputTokens: number) =>
  (inputTokens * CREDITS_PRICE.input + outputTokens * CREDITS_PRICE.output) / 1_000_000;

/** When this month's credits renew: the first moment of next month, UTC. */
export const renewsAt = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

/** A setting from the environment, when it's a positive number. */
export function positiveSetting(value: string | undefined, fallback: number) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

/** What tailors the person's CVs: their own key, the plan's included CVs, or nothing yet. */
export type AiStatus =
  | { source: "own-key"; providerLabel: string; modelLabel: string }
  | { source: "credits"; modelLabel: string; included: number; left: number; renewsAt: string; paused: boolean }
  | null;

export const canTailor = (status: AiStatus) => status !== null && (status.source === "own-key" || (!status.paused && status.left > 0));

const longDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
export const renewDay = (iso: string) => longDay.format(new Date(iso));

/** Why the included CVs can't be used right now, or null when they can. */
export function creditsProblem(status: AiStatus): string | null {
  if (status?.source !== "credits") return null;
  const day = renewDay(status.renewsAt);
  if (status.paused) return `Tailoring with the included CVs is paused until ${day}. Your own AI key works meanwhile.`;
  if (status.left === 0) return `You’ve used your ${status.included} tailored CVs this month. More on ${day}, or use your own AI key.`;
  return null;
}

/** The short state shown beside "AI tailoring". */
export function aiStatusLabel(status: AiStatus) {
  if (!status) return "Off";
  if (status.source === "own-key") return status.providerLabel;
  if (status.paused) return "Paused";
  return `${status.left} left`;
}
