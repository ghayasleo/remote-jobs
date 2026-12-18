import { createHmac, timingSafeEqual } from "node:crypto";
import { PLAN_IDS, type PlanId } from "@/lib/pricing";

// The parts of the Paddle integration that don't call Paddle or the database:
// which API a key belongs to, checking a webhook's signature, and turning
// Paddle's subscription into what's stored in `subscriptions`. See
// lib/billing/paddle.ts.

export type PaddleEnvironment = "sandbox" | "production";

/** Which Paddle environment an API key is for, from its prefix, or null when it isn't a Paddle key. */
export const environmentOfKey = (key: string): PaddleEnvironment | null =>
  key.startsWith("pdl_sdbx_") ? "sandbox" : key.startsWith("pdl_live_") ? "production" : null;

export const paddleApiBase = (environment: PaddleEnvironment) =>
  environment === "sandbox" ? "https://sandbox-api.paddle.com" : "https://api.paddle.com";

/** Webhooks older or newer than this, by their signed time, are refused. */
const SIGNATURE_TOLERANCE_SECONDS = 300;

/**
 * Whether a webhook really comes from Paddle: its Paddle-Signature header is
 * "ts=<unix seconds>;h1=<hex>", where h1 is the HMAC-SHA256 of "<ts>:<raw
 * body>" keyed with the notification destination's secret. While a secret is
 * being rotated there can be more than one h1.
 */
export function verifyPaddleSignature(rawBody: string, header: string | null, secret: string, nowSeconds = Date.now() / 1000): boolean {
  if (!header || !secret) return false;
  let ts: string | null = null;
  const signatures: string[] = [];
  for (const part of header.split(";")) {
    const [key, ...rest] = part.split("=");
    const value = rest.join("=").trim();
    if (key.trim() === "ts") ts = value;
    else if (key.trim() === "h1") signatures.push(value);
  }
  if (!ts || !/^\d+$/.test(ts) || signatures.length === 0) return false;
  if (Math.abs(nowSeconds - Number(ts)) > SIGNATURE_TOLERANCE_SECONDS) return false;
  const expected = createHmac("sha256", secret).update(`${ts}:${rawBody}`).digest();
  return signatures.some((signature) => {
    if (!/^[0-9a-f]{64}$/i.test(signature)) return false;
    return timingSafeEqual(Buffer.from(signature, "hex"), expected);
  });
}

type CustomData = Record<string, unknown> | null | undefined;

/** The fields of Paddle's subscription entity used here. */
export type PaddleSubscription = {
  id: string;
  status: string;
  customer_id: string;
  updated_at: string;
  custom_data?: CustomData;
  items: { price: { id: string; custom_data?: CustomData } }[];
  current_billing_period?: { starts_at: string; ends_at: string } | null;
  scheduled_change?: { action: string; effective_at: string } | null;
};

export type SubscriptionFields = {
  subscriptionId: string;
  customerId: string;
  /** The account it was bought for, from the checkout's custom data. */
  userId: string | null;
  status: string;
  /** Null when none of its prices is one of the plans'. */
  plan: PlanId | null;
  priceId: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  /** When a cancel takes effect, if one is scheduled. */
  cancelAt: string | null;
  updatedAt: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isPlan = (value: unknown): value is PlanId => typeof value === "string" && (PLAN_IDS as string[]).includes(value);

/**
 * Which plan a Paddle subscription is for: its price's custom data, set by
 * scripts/paddle-setup.mts, or else the price IDs the site is configured with.
 */
export function planOfSubscription(subscription: PaddleSubscription, priceIds: Partial<Record<PlanId, string>>) {
  for (const { price } of subscription.items) {
    const tagged = price.custom_data?.remotejobs_plan;
    if (isPlan(tagged)) return { plan: tagged, priceId: price.id };
    const configured = PLAN_IDS.find((plan) => priceIds[plan] === price.id);
    if (configured) return { plan: configured, priceId: price.id };
  }
  return { plan: null, priceId: subscription.items[0]?.price.id ?? null };
}

export function subscriptionFields(subscription: PaddleSubscription, priceIds: Partial<Record<PlanId, string>>): SubscriptionFields {
  const userId = subscription.custom_data?.user_id;
  const { plan, priceId } = planOfSubscription(subscription, priceIds);
  const change = subscription.scheduled_change;
  return {
    subscriptionId: subscription.id,
    customerId: subscription.customer_id,
    userId: typeof userId === "string" && UUID.test(userId) ? userId : null,
    status: subscription.status,
    plan,
    priceId,
    periodStart: subscription.current_billing_period?.starts_at ?? null,
    periodEnd: subscription.current_billing_period?.ends_at ?? null,
    cancelAt: change?.action === "cancel" ? change.effective_at : null,
    updatedAt: subscription.updated_at,
  };
}
