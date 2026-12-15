import "server-only";

import { db } from "@/lib/db";
import { planFor } from "@/lib/plan";
import { TAILORED_PER_MONTH } from "@/lib/pricing";
import { CREDITS_MODEL, CREDITS_MODEL_LABEL, CREDITS_PROVIDER, positiveSetting, renewsAt, usageCost, type AiStatus } from "./credits-model";
import { keyStatus, type AiAccess } from "./keys";

// Built-in AI credits: tailoring on the site's own Anthropic key, so nobody
// needs an API key of their own. Each person on the AI included plan gets
// TAILORED_PER_MONTH tailored CVs a month (lib/pricing.ts); the Own AI key plan
// gets none. To keep the bill in check, the credits pause for everyone once
// the month's spending reaches AI_CREDITS_MONTHLY_BUDGET_USD; people's own
// keys keep working. Without AI_CREDITS_ANTHROPIC_KEY, credits are off and
// tailoring needs a person's key.

const siteKey = () => process.env.AI_CREDITS_ANTHROPIC_KEY?.trim() || null;
const monthlyBudget = () => positiveSetting(process.env.AI_CREDITS_MONTHLY_BUDGET_USD, 20);

export type Credits = { included: number; used: number; left: number; renewsAt: string; paused: boolean };

/** The person's included tailored CVs this month, or null when credits are off or their plan has none. */
export async function creditsFor(userId: string): Promise<Credits | null> {
  if (!siteKey()) return null;
  const [plan, [mine], [site]] = (await Promise.all([
    planFor(userId),
    db()`
      select count(*)::int as used from ai_usage
      where user_id = ${userId} and kind = 'tailor' and ok and source = 'credits'
        and created_at >= date_trunc('month', now(), 'UTC')`,
    db()`
      select coalesce(sum(input_tokens), 0)::float8 as input, coalesce(sum(output_tokens), 0)::float8 as output from ai_usage
      where source = 'credits' and created_at >= date_trunc('month', now(), 'UTC')`,
  ])) as [Awaited<ReturnType<typeof planFor>>, { used: number }[], { input: number; output: number }[]];
  if (plan !== "ai-included") return null;
  const included = TAILORED_PER_MONTH;
  return {
    included,
    used: mine.used,
    left: Math.max(0, included - mine.used),
    renewsAt: renewsAt().toISOString(),
    paused: usageCost(site.input, site.output) >= monthlyBudget(),
  };
}

const asStatus = (credits: Credits): AiStatus => ({
  source: "credits",
  modelLabel: CREDITS_MODEL_LABEL,
  included: credits.included,
  left: credits.left,
  renewsAt: credits.renewsAt,
  paused: credits.paused,
});

/** What would tailor the person's CVs: their own key first, else the included CVs. */
export async function aiStatusFor(userId: string): Promise<AiStatus> {
  const key = await keyStatus(userId);
  if (key) return { source: "own-key", providerLabel: key.providerLabel, modelLabel: key.modelLabel };
  const credits = await creditsFor(userId);
  return credits ? asStatus(credits) : null;
}

/** Access to the site's key for one tailoring, or the status that says why not. */
export async function creditsAccess(userId: string): Promise<{ ok: true; access: AiAccess } | { ok: false; status: AiStatus }> {
  const key = siteKey();
  const credits = await creditsFor(userId);
  if (!key || !credits) return { ok: false, status: null };
  if (credits.paused || credits.left === 0) return { ok: false, status: asStatus(credits) };
  return { ok: true, access: { source: "credits", provider: CREDITS_PROVIDER, model: CREDITS_MODEL, key } };
}
