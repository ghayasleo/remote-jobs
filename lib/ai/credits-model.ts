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

/**
 * How much each person on AI included adds to the site's monthly AI budget,
 * in US$: a little more than their TAILORED_PER_MONTH tailored CVs cost at
 * about 9 cents each.
 */
export const BUDGET_PER_SUBSCRIBER_USD = 3;

/** When this month's credits renew: the first moment of next month, UTC. */
export const renewsAt = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

/**
 * When someone's included tailored CVs last renewed and next renew: their
 * current billing period (ms since 1970), or the calendar month when there's
 * none, as for the development login's plans, or once it has ended and the
 * renewal hasn't arrived yet.
 */
export function creditsPeriod(period: { periodStart: number | null; periodEnd: number | null }, now = new Date()) {
  if (period.periodStart !== null && period.periodEnd !== null && period.periodEnd > now.getTime()) {
    return { since: new Date(period.periodStart), renews: new Date(period.periodEnd) };
  }
  return { since: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), renews: renewsAt(now) };
}

/** A setting from the environment, when it's a positive number. */
export function positiveSetting(value: string | undefined, fallback: number) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

/**
 * What tailors the person's CVs: their own key, the plan's included CVs, the
 * free tailored CV every account gets (once, not monthly), or nothing yet.
 */
export type AiStatus =
  | { source: "own-key"; providerLabel: string; modelLabel: string }
  | { source: "credits" | "free"; modelLabel: string; included: number; left: number; renewsAt: string; paused: boolean }
  | null;

export const canTailor = (status: AiStatus) => status !== null && (status.source === "own-key" || (!status.paused && status.left > 0));

const longDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
export const renewDay = (iso: string) => longDay.format(new Date(iso));

/** Why the included or free CVs can't be used right now, or null when they can. */
export function creditsProblem(status: AiStatus): string | null {
  if (!status || status.source === "own-key") return null;
  const day = renewDay(status.renewsAt);
  if (status.source === "free") {
    if (status.left === 0) return "You’ve used your free tailored CV. The paid plans include more.";
    if (status.paused) return `Free tailoring is paused until ${day}.`;
    return null;
  }
  if (status.paused) return `Tailoring with the included CVs is paused until ${day}. Your own AI key works meanwhile.`;
  if (status.left === 0) return `You’ve used your ${status.included} tailored CVs this month. More on ${day}, or use your own AI key.`;
  return null;
}

/** The short state shown beside "AI tailoring". */
export function aiStatusLabel(status: AiStatus) {
  if (!status) return "Off";
  if (status.source === "own-key") return status.providerLabel;
  if (status.source === "free" && status.left === 0) return "Free one used";
  if (status.paused) return "Paused";
  return status.source === "free" ? `${status.left} free` : `${status.left} left`;
}
