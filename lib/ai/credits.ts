import "server-only";

import { db } from "@/lib/db";
import { planFor } from "@/lib/plan";
import { FREE_TAILORED, TAILORED_PER_MONTH, type PlanId } from "@/lib/pricing";
import { CREDITS_MODEL, CREDITS_MODEL_LABEL, CREDITS_PROVIDER, positiveSetting, renewsAt, usageCost, type AiStatus } from "./credits-model";
import { aiAccessFor, keyStatus, type AiAccess } from "./keys";

// Built-in AI credits: tailoring on the site's own Anthropic key, so nobody
// needs an API key of their own. Each person on the AI included plan gets
// TAILORED_PER_MONTH tailored CVs a month (lib/pricing.ts); the Own AI key plan
// gets none. Every account without a plan gets FREE_TAILORED tailored CVs,
// once (recorded as source 'free'). To keep the bill in check, everything on
// the site's key pauses once the month's spending reaches
// AI_CREDITS_MONTHLY_BUDGET_USD, and the free ones pause earlier, once they've
// cost AI_FREE_MONTHLY_BUDGET_USD, so paying users keep the rest. People's own
// keys keep working. Without AI_CREDITS_ANTHROPIC_KEY, credits and free
// tailoring are off and tailoring needs a person's key.

const siteKey = () => process.env.AI_CREDITS_ANTHROPIC_KEY?.trim() || null;
const monthlyBudget = () => positiveSetting(process.env.AI_CREDITS_MONTHLY_BUDGET_USD, 20);
const freeBudget = () => positiveSetting(process.env.AI_FREE_MONTHLY_BUDGET_USD, 5);

export type Credits = { included: number; used: number; left: number; renewsAt: string; paused: boolean };

/** This month's spending on the site's key, in US$: everything, and the free tailorings alone. */
async function siteSpend() {
  const rows = (await db()`
    select source, coalesce(sum(input_tokens), 0)::float8 as input, coalesce(sum(output_tokens), 0)::float8 as output from ai_usage
    where source <> 'own-key' and created_at >= date_trunc('month', now(), 'UTC')
    group by source`) as { source: string; input: number; output: number }[];
  const cost = (row: { input: number; output: number }) => usageCost(row.input, row.output);
  return { total: rows.reduce((sum, row) => sum + cost(row), 0), free: rows.filter((row) => row.source === "free").reduce((sum, row) => sum + cost(row), 0) };
}

/** The included tailored CVs this month for someone on a plan, or null when credits are off or the plan has none. */
async function includedCredits(userId: string, plan: PlanId | null): Promise<Credits | null> {
  if (!siteKey() || plan !== "ai-included") return null;
  const [[mine], spend] = (await Promise.all([
    db()`
      select count(*)::int as used from ai_usage
      where user_id = ${userId} and kind = 'tailor' and ok and source = 'credits'
        and created_at >= date_trunc('month', now(), 'UTC')`,
    siteSpend(),
  ])) as [{ used: number }[], Awaited<ReturnType<typeof siteSpend>>];
  const included = TAILORED_PER_MONTH;
  return { included, used: mine.used, left: Math.max(0, included - mine.used), renewsAt: renewsAt().toISOString(), paused: spend.total >= monthlyBudget() };
}

/** The free tailored CVs for someone without a plan, or null when they have one or credits are off. */
async function freeCredits(userId: string, plan: PlanId | null): Promise<Credits | null> {
  if (!siteKey() || plan) return null;
  const [[mine], spend] = (await Promise.all([
    db()`select count(*)::int as used from ai_usage where user_id = ${userId} and kind = 'tailor' and ok and source = 'free'`,
    siteSpend(),
  ])) as [{ used: number }[], Awaited<ReturnType<typeof siteSpend>>];
  return {
    included: FREE_TAILORED,
    used: mine.used,
    left: Math.max(0, FREE_TAILORED - mine.used),
    renewsAt: renewsAt().toISOString(),
    paused: spend.total >= monthlyBudget() || spend.free >= freeBudget(),
  };
}

/** The person's included tailored CVs this month, or null when credits are off or their plan has none. */
export async function creditsFor(userId: string): Promise<Credits | null> {
  return includedCredits(userId, await planFor(userId));
}

/** The person's free tailored CV, or null when they're on a plan or credits are off. */
export async function freeTailoringFor(userId: string): Promise<Credits | null> {
  return freeCredits(userId, await planFor(userId));
}

const asStatus = (source: "credits" | "free", credits: Credits): AiStatus => ({
  source,
  modelLabel: CREDITS_MODEL_LABEL,
  included: credits.included,
  left: credits.left,
  renewsAt: credits.renewsAt,
  paused: credits.paused,
});

/**
 * What would tailor the person's CVs: on a plan, their own key first, else the
 * included CVs; without one, the free tailored CV (a key they added while on a
 * plan isn't used once the plan ends).
 */
export async function aiStatusFor(userId: string): Promise<AiStatus> {
  const plan = await planFor(userId);
  if (!plan) {
    const free = await freeCredits(userId, plan);
    return free ? asStatus("free", free) : null;
  }
  const key = await keyStatus(userId);
  if (key) return { source: "own-key", providerLabel: key.providerLabel, modelLabel: key.modelLabel };
  const credits = await includedCredits(userId, plan);
  return credits ? asStatus("credits", credits) : null;
}

/**
 * What to tailor one CV with: the person's own key (on a plan), else one of the
 * included or free tailored CVs on the site's key; or the status that says why
 * none can be used (null when there's nothing at all).
 */
export async function tailoringAccess(userId: string): Promise<{ ok: true; access: AiAccess } | { ok: false; status: AiStatus; paid: boolean }> {
  const plan = await planFor(userId);
  if (plan) {
    const own = await aiAccessFor(userId);
    if (own) return { ok: true, access: own };
  }
  const key = siteKey();
  const source = plan ? "credits" : "free";
  const credits = plan ? await includedCredits(userId, plan) : await freeCredits(userId, plan);
  if (!key || !credits) return { ok: false, status: null, paid: Boolean(plan) };
  if (credits.paused || credits.left === 0) return { ok: false, status: asStatus(source, credits), paid: Boolean(plan) };
  return { ok: true, access: { source, provider: CREDITS_PROVIDER, model: CREDITS_MODEL, key } };
}
