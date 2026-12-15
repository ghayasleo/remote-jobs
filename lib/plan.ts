import "server-only";

import { db } from "@/lib/db";
import type { PlanId } from "@/lib/pricing";

// Which paid plan someone has, if any. The job and company data is free for
// everyone; the CV tools (making and importing CVs, matching one to a role,
// tailoring a copy) are paid. Reading, downloading and deleting the CVs
// someone already made stay open to them without it. There are two plans
// (lib/pricing.ts): AI included, with a set number of tailored CVs a month on
// the site's AI, and Own AI key. Subscriptions are stored by the payment
// provider's webhooks (see db/migrations/0007_subscriptions.sql); there's no
// checkout yet, so for now only the development login can turn one on.

export const PAID_ONLY = "Making, matching and tailoring CVs are part of the paid plan.";

/** The person's current paid plan, or null. With two at once, AI included wins. */
export async function planFor(userId: string): Promise<PlanId | null> {
  const [row] = (await db()`
    select plan from subscriptions
    where user_id = ${userId} and status in ('active', 'trialing') and (current_period_end is null or current_period_end > now())
    order by (plan = 'ai-included') desc
    limit 1`) as { plan: string }[];
  if (!row) return null;
  return row.plan === "own-key" ? "own-key" : "ai-included";
}

export async function hasPaidPlan(userId: string): Promise<boolean> {
  return (await planFor(userId)) !== null;
}

/** Development only: gives a test account one of the plans, or none. */
export async function setDevPlan(userId: string, plan: PlanId | null) {
  if (plan) {
    await db()`
      insert into subscriptions (user_id, provider, provider_subscription_id, status, plan)
      values (${userId}, 'dev', ${`dev:${userId}`}, 'active', ${plan})
      on conflict (provider, provider_subscription_id) do update set status = 'active', plan = excluded.plan, updated_at = now()`;
  } else {
    await db()`delete from subscriptions where user_id = ${userId} and provider = 'dev'`;
  }
}
