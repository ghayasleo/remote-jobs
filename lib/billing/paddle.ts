import "server-only";

import { db } from "@/lib/db";
import { PLAN_IDS, type PlanId } from "@/lib/pricing";
import type { CheckoutConfig } from "./model";
import { environmentOfKey, paddleApiBase, subscriptionFields, type PaddleSubscription, type SubscriptionFields } from "./paddle-model";

// Paddle, the merchant of record that sells the paid plans. Checkout runs in
// the browser on Paddle.js (lib/billing/client.ts); Paddle's webhooks
// (app/api/paddle/webhook) keep `subscriptions` current. Settings, all on the
// server, from the Paddle dashboard or scripts/paddle-setup.mts:
//   PADDLE_API_KEY         a sandbox (pdl_sdbx_…) or live (pdl_live_…) API key
//   PADDLE_CLIENT_TOKEN    the client-side token for Paddle.js (test_… or live_…)
//   PADDLE_WEBHOOK_SECRET  the notification destination's secret (pdl_ntfset_…)
//   PADDLE_PRICE_AI_INCLUDED, PADDLE_PRICE_OWN_KEY  each plan's price (pri_…)
// Until all of them are set, the plans can't be bought.

const setting = (name: string) => process.env[name]?.trim() || null;

const apiKey = () => setting("PADDLE_API_KEY");

export const webhookSecret = () => setting("PADDLE_WEBHOOK_SECRET");

const PRICE_SETTINGS: Record<PlanId, string> = { "ai-included": "PADDLE_PRICE_AI_INCLUDED", "own-key": "PADDLE_PRICE_OWN_KEY" };

export const priceIds = (): Partial<Record<PlanId, string>> =>
  Object.fromEntries(PLAN_IDS.flatMap((plan) => (setting(PRICE_SETTINGS[plan]) ? [[plan, setting(PRICE_SETTINGS[plan])]] : [])));

/** What Paddle.js needs to open a checkout, or null while Paddle isn't fully set up. */
export function checkoutConfig(): CheckoutConfig | null {
  const key = apiKey();
  const environment = key ? environmentOfKey(key) : null;
  const clientToken = setting("PADDLE_CLIENT_TOKEN");
  const prices = priceIds();
  if (!environment || !clientToken || !webhookSecret() || !prices["ai-included"] || !prices["own-key"]) return null;
  return { environment, clientToken, prices: prices as Record<PlanId, string> };
}

export class PaddleError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    detail: string,
  ) {
    super(`Paddle ${status} ${code}: ${detail}`);
  }
}

/** Calls Paddle's API. Only from the server: the API key must never reach a browser. */
async function paddle<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const key = apiKey();
  const environment = key ? environmentOfKey(key) : null;
  if (!key || !environment) throw new PaddleError(0, "not_configured", "PADDLE_API_KEY is missing or isn't a Paddle API key");
  const response = await fetch(`${paddleApiBase(environment)}${path}`, {
    method: init.method ?? "GET",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  const body = (await response.json().catch(() => null)) as { data?: T; error?: { code?: string; detail?: string } } | null;
  if (!response.ok || !body?.data) {
    throw new PaddleError(response.status, body?.error?.code ?? "unknown", body?.error?.detail ?? response.statusText);
  }
  return body.data;
}

/**
 * Stores a subscription as Paddle describes it. An older description never
 * replaces a newer one (webhooks can arrive out of order). It's linked to the
 * account named in the checkout's custom data, or to the one it's already
 * linked to. Returns false when it can't be linked to an account.
 */
export async function storeSubscription(fields: SubscriptionFields): Promise<boolean> {
  const sql = db();
  const [existing] = (await sql`
    select user_id from subscriptions where provider = 'paddle' and provider_subscription_id = ${fields.subscriptionId}`) as { user_id: string }[];
  let userId = existing?.user_id ?? null;
  if (!userId && fields.userId) {
    const [user] = (await sql`select id from users where id = ${fields.userId}`) as { id: string }[];
    userId = user?.id ?? null;
  }
  if (!userId) {
    console.error(`[billing] Paddle subscription ${fields.subscriptionId} has no account to link to`);
    return false;
  }
  if (!fields.plan) console.error(`[billing] Paddle subscription ${fields.subscriptionId} is on price ${fields.priceId}, which isn't one of the plans`);
  await sql`
    insert into subscriptions (
      user_id, provider, provider_subscription_id, provider_customer_id, status, plan, price_id,
      current_period_start, current_period_end, cancel_at, provider_updated_at
    ) values (
      ${userId}, 'paddle', ${fields.subscriptionId}, ${fields.customerId}, ${fields.status}, ${fields.plan ?? "ai-included"}, ${fields.priceId},
      ${fields.periodStart}, ${fields.periodEnd}, ${fields.cancelAt}, ${fields.updatedAt}
    )
    on conflict (provider, provider_subscription_id) do update set
      provider_customer_id = excluded.provider_customer_id,
      status = excluded.status,
      plan = coalesce(${fields.plan}, subscriptions.plan),
      price_id = excluded.price_id,
      current_period_start = coalesce(excluded.current_period_start, subscriptions.current_period_start),
      current_period_end = coalesce(excluded.current_period_end, subscriptions.current_period_end),
      cancel_at = excluded.cancel_at,
      provider_updated_at = excluded.provider_updated_at,
      updated_at = now()
    where subscriptions.provider_updated_at is null or subscriptions.provider_updated_at <= excluded.provider_updated_at`;
  return true;
}

/** Handles one verified webhook event. Only subscription events change anything here. */
export async function handlePaddleEvent(event: { event_type: string; data: unknown }) {
  if (!event.event_type.startsWith("subscription.")) return;
  await storeSubscription(subscriptionFields(event.data as PaddleSubscription, priceIds()));
}

/**
 * Turns the plan on as soon as the checkout finishes, without waiting for the
 * webhook: reads the checkout's transaction and its subscription from Paddle.
 * The transaction must have been made by this account. "pending" while Paddle
 * hasn't made the subscription yet.
 */
export async function syncCheckout(userId: string, transactionId: string): Promise<"ok" | "pending" | "not-yours"> {
  const transaction = await paddle<{ subscription_id: string | null; custom_data?: Record<string, unknown> | null }>(
    `/transactions/${encodeURIComponent(transactionId)}`,
  );
  if (transaction.custom_data?.user_id !== userId) return "not-yours";
  if (!transaction.subscription_id) return "pending";
  const subscription = await paddle<PaddleSubscription>(`/subscriptions/${encodeURIComponent(transaction.subscription_id)}`);
  const fields = subscriptionFields(subscription, priceIds());
  await storeSubscription({ ...fields, userId });
  return "ok";
}

type PaddleRow = { provider_subscription_id: string; provider_customer_id: string | null; status: string; plan: string; cancel_at: string | null };

/** The person's current Paddle subscription, if any. */
async function currentPaddleSubscription(userId: string): Promise<PaddleRow | null> {
  const [row] = (await db()`
    select provider_subscription_id, provider_customer_id, status, plan, cancel_at::text as cancel_at from subscriptions
    where user_id = ${userId} and provider = 'paddle' and status in ('active', 'trialing', 'past_due', 'paused')
    order by updated_at desc limit 1`) as PaddleRow[];
  return row ?? null;
}

/**
 * A link to Paddle's customer portal, where the person can cancel, change
 * their card and download invoices. The link works for a short time only.
 */
export async function portalUrl(userId: string): Promise<string | null> {
  const [row] = (await db()`
    select provider_customer_id, provider_subscription_id from subscriptions
    where user_id = ${userId} and provider = 'paddle' and provider_customer_id is not null
    order by (status in ('active', 'trialing', 'past_due', 'paused')) desc, updated_at desc limit 1`) as {
    provider_customer_id: string;
    provider_subscription_id: string;
  }[];
  if (!row) return null;
  const session = await paddle<{ urls: { general: { overview: string } } }>(
    `/customers/${encodeURIComponent(row.provider_customer_id)}/portal-sessions`,
    { method: "POST", body: { subscription_ids: [row.provider_subscription_id] } },
  );
  return session.urls.general.overview;
}

export type ChangeResult = "ok" | "no-plan" | "same-plan" | "past-due" | "not-configured";

/**
 * Moves the person's subscription to the other plan. Paddle charges or credits
 * the difference for the rest of the billing month at once; if that payment
 * fails the plan stays as it was. A scheduled cancel is undone, since
 * switching means keeping a plan.
 */
export async function changePlan(userId: string, plan: PlanId): Promise<ChangeResult> {
  const price = priceIds()[plan];
  if (!price || !checkoutConfig()) return "not-configured";
  const row = await currentPaddleSubscription(userId);
  if (!row || row.status === "paused") return "no-plan";
  if (row.plan === plan) return "same-plan";
  if (row.status === "past_due") return "past-due";
  const subscription = await paddle<PaddleSubscription>(`/subscriptions/${encodeURIComponent(row.provider_subscription_id)}`, {
    method: "PATCH",
    body: {
      items: [{ price_id: price, quantity: 1 }],
      proration_billing_mode: "prorated_immediately",
      on_payment_failure: "prevent_change",
      ...(row.cancel_at ? { scheduled_change: null } : {}),
    },
  });
  await storeSubscription({ ...subscriptionFields(subscription, priceIds()), userId });
  return "ok";
}

/**
 * Cancels the person's Paddle subscriptions at once, before their account is
 * deleted, so nobody keeps paying for an account that's gone. Throws when
 * Paddle can't be reached: then the account must not be deleted yet.
 */
export async function cancelBeforeDeletion(userId: string) {
  const rows = (await db()`
    select provider_subscription_id from subscriptions
    where user_id = ${userId} and provider = 'paddle' and status in ('active', 'trialing', 'past_due', 'paused')`) as {
    provider_subscription_id: string;
  }[];
  for (const row of rows) {
    await paddle(`/subscriptions/${encodeURIComponent(row.provider_subscription_id)}/cancel`, {
      method: "POST",
      body: { effective_from: "immediately" },
    });
  }
}
