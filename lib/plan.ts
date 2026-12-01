import "server-only";

import { db } from "@/lib/db";

// Whether someone has the paid plan. The job and company data is free for
// everyone; the CV tools (making and importing CVs, matching one to a role,
// tailoring a copy) are paid. Reading, downloading and deleting the CVs
// someone already made stay open to them without it. Subscriptions are stored by the payment
// provider's webhooks (see db/migrations/0007_subscriptions.sql); there's no
// checkout yet, so for now only the development login can turn one on.

export const PAID_ONLY = "Making, matching and tailoring CVs are part of the paid plan.";

export async function hasPaidPlan(userId: string): Promise<boolean> {
  const rows = await db()`
    select 1 from subscriptions
    where user_id = ${userId} and status in ('active', 'trialing') and (current_period_end is null or current_period_end > now())
    limit 1`;
  return rows.length > 0;
}

/** Development only: turns the paid plan on or off for a test account. */
export async function setDevPlan(userId: string, paid: boolean) {
  if (paid) {
    await db()`
      insert into subscriptions (user_id, provider, provider_subscription_id, status)
      values (${userId}, 'dev', ${`dev:${userId}`}, 'active')
      on conflict (provider, provider_subscription_id) do update set status = 'active', updated_at = now()`;
  } else {
    await db()`delete from subscriptions where user_id = ${userId} and provider = 'dev'`;
  }
}
