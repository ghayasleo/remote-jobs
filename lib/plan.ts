import "server-only";

import { db } from "@/lib/db";
import type { PlanId } from "@/lib/pricing";

// Which paid plan someone has, if any. The job and company data is free for
// everyone, and so are making, importing and matching CVs with an account,
// along with one free tailored CV (lib/ai/credits.ts). More tailoring is paid:
// there are two plans (lib/pricing.ts), AI included, with a set number of
// tailored CVs each billing month on the site's AI, and Own AI key, where
// tailoring runs on the person's own key. Paddle's webhooks keep
// `subscriptions` current (lib/billing/paddle.ts); on localhost the
// development login can also turn a plan on.

export const PAID_ONLY = "AI tailoring is part of the paid plan.";

// A plan gives access while it's active, trialing or past_due: a failed
// renewal keeps it while Paddle retries the payment, and Paddle cancels the
// subscription if the retries fail. A paid period still counts for 2 days
// after it ends, in case a renewal's webhook is late.

export type Subscription = {
  plan: PlanId;
  status: "active" | "trialing" | "past_due";
  provider: string;
  /** The current billing period, in ms since 1970; null for the development login's plans. */
  periodStart: number | null;
  periodEnd: number | null;
  /** When a scheduled cancel takes effect. */
  cancelAt: number | null;
};

/** The person's current paid plan with its billing period, or null. With two at once, AI included wins. */
export async function subscriptionFor(userId: string): Promise<Subscription | null> {
  const [row] = (await db()`
    select plan, status, provider,
      (extract(epoch from current_period_start) * 1000)::float8 as period_start,
      (extract(epoch from current_period_end) * 1000)::float8 as period_end,
      (extract(epoch from cancel_at) * 1000)::float8 as cancel_at
    from subscriptions
    where user_id = ${userId} and status in ('active', 'trialing', 'past_due')
      and (current_period_end is null or current_period_end + interval '2 days' > now())
    order by (plan = 'ai-included') desc, updated_at desc
    limit 1`) as { plan: string; status: Subscription["status"]; provider: string; period_start: number | null; period_end: number | null; cancel_at: number | null }[];
  if (!row) return null;
  return {
    plan: row.plan === "own-key" ? "own-key" : "ai-included",
    status: row.status,
    provider: row.provider,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    cancelAt: row.cancel_at,
  };
}

/** The person's current paid plan, or null. */
export async function planFor(userId: string): Promise<PlanId | null> {
  return (await subscriptionFor(userId))?.plan ?? null;
}

export async function hasPaidPlan(userId: string): Promise<boolean> {
  return (await planFor(userId)) !== null;
}

/** How many people are on AI included now: each one raises the site's monthly AI budget (lib/ai/credits.ts). */
export async function aiIncludedCount(): Promise<number> {
  const [row] = (await db()`
    select count(distinct user_id)::int as count from subscriptions
    where plan = 'ai-included' and provider <> 'dev' and status in ('active', 'trialing', 'past_due')
      and (current_period_end is null or current_period_end + interval '2 days' > now())`) as { count: number }[];
  return row?.count ?? 0;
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
