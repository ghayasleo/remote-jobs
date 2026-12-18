import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { creditsPeriod } from "@/lib/ai/credits-model";
import { planStatusLine, type BillingPlan } from "@/lib/billing/model";
import { environmentOfKey, paddleApiBase, planOfSubscription, subscriptionFields, verifyPaddleSignature, type PaddleSubscription } from "@/lib/billing/paddle-model";

const SECRET = "pdl_ntfset_01abcdefghijklmnopqrstuvwxyz_abcdefghijklmnopqrstuvwxyz012345";
const sign = (body: string, ts: number, secret = SECRET) => createHmac("sha256", secret).update(`${ts}:${body}`).digest("hex");

describe("Paddle webhook signatures", () => {
  const body = JSON.stringify({ event_id: "evt_1", event_type: "subscription.updated", data: {} });
  const now = 1_800_000_000;

  it("accept Paddle's own", () => {
    expect(verifyPaddleSignature(body, `ts=${now};h1=${sign(body, now)}`, SECRET, now)).toBe(true);
    // A second h1, as while a secret is being rotated.
    expect(verifyPaddleSignature(body, `ts=${now};h1=${"0".repeat(64)};h1=${sign(body, now)}`, SECRET, now + 10)).toBe(true);
  });

  it("refuse a changed body, another secret, an old one or a malformed header", () => {
    expect(verifyPaddleSignature(`${body} `, `ts=${now};h1=${sign(body, now)}`, SECRET, now)).toBe(false);
    expect(verifyPaddleSignature(body, `ts=${now};h1=${sign(body, now, "other")}`, SECRET, now)).toBe(false);
    expect(verifyPaddleSignature(body, `ts=${now};h1=${sign(body, now)}`, SECRET, now + 3600)).toBe(false);
    expect(verifyPaddleSignature(body, `h1=${sign(body, now)}`, SECRET, now)).toBe(false);
    expect(verifyPaddleSignature(body, `ts=${now};h1=nothex`, SECRET, now)).toBe(false);
    expect(verifyPaddleSignature(body, null, SECRET, now)).toBe(false);
    expect(verifyPaddleSignature(body, `ts=${now};h1=${sign(body, now)}`, "", now)).toBe(false);
  });
});

describe("Paddle keys", () => {
  it("say which environment, and so which API, they're for", () => {
    expect(environmentOfKey("pdl_sdbx_apikey_01abc")).toBe("sandbox");
    expect(environmentOfKey("pdl_live_apikey_01abc")).toBe("production");
    expect(environmentOfKey("sk-ant-123")).toBeNull();
    expect(paddleApiBase("sandbox")).toBe("https://sandbox-api.paddle.com");
    expect(paddleApiBase("production")).toBe("https://api.paddle.com");
  });
});

const USER = "3f2b8c4e-1d2a-4b5c-8d9e-0f1a2b3c4d5e";
const subscription = (overrides: Partial<PaddleSubscription> = {}): PaddleSubscription => ({
  id: "sub_01",
  status: "active",
  customer_id: "ctm_01",
  updated_at: "2026-12-18T10:00:00Z",
  custom_data: { user_id: USER },
  items: [{ price: { id: "pri_ai", custom_data: { remotejobs_plan: "ai-included" } } }],
  current_billing_period: { starts_at: "2026-12-18T10:00:00Z", ends_at: "2027-01-18T10:00:00Z" },
  scheduled_change: null,
  ...overrides,
});

describe("Paddle subscriptions", () => {
  it("become a row for the account in the checkout's custom data", () => {
    expect(subscriptionFields(subscription(), {})).toEqual({
      subscriptionId: "sub_01",
      customerId: "ctm_01",
      userId: USER,
      status: "active",
      plan: "ai-included",
      priceId: "pri_ai",
      periodStart: "2026-12-18T10:00:00Z",
      periodEnd: "2027-01-18T10:00:00Z",
      cancelAt: null,
      updatedAt: "2026-12-18T10:00:00Z",
    });
  });

  it("know the plan from the price's tag, or else the configured price IDs", () => {
    expect(planOfSubscription(subscription({ items: [{ price: { id: "pri_own", custom_data: null } }] }), { "own-key": "pri_own" })).toEqual({
      plan: "own-key",
      priceId: "pri_own",
    });
    expect(planOfSubscription(subscription({ items: [{ price: { id: "pri_other", custom_data: { remotejobs_plan: "gold" } } }] }), {})).toEqual({
      plan: null,
      priceId: "pri_other",
    });
  });

  it("keep a scheduled cancel, and ignore a user ID that isn't one", () => {
    const fields = subscriptionFields(
      subscription({ scheduled_change: { action: "cancel", effective_at: "2027-01-18T10:00:00Z" }, custom_data: { user_id: "1; drop table users" } }),
      {},
    );
    expect(fields.cancelAt).toBe("2027-01-18T10:00:00Z");
    expect(fields.userId).toBeNull();
    expect(subscriptionFields(subscription({ scheduled_change: { action: "pause", effective_at: "2027-01-18T10:00:00Z" } }), {}).cancelAt).toBeNull();
  });

  it("have no billing period once cancelled", () => {
    const fields = subscriptionFields(subscription({ status: "canceled", current_billing_period: null }), {});
    expect(fields.status).toBe("canceled");
    expect(fields.periodEnd).toBeNull();
  });
});

describe("included tailored CVs", () => {
  const now = new Date("2026-12-20T00:00:00Z");

  it("renew with each payment", () => {
    const period = creditsPeriod({ periodStart: Date.parse("2026-12-18T10:00:00Z"), periodEnd: Date.parse("2027-01-18T10:00:00Z") }, now);
    expect(period.since.toISOString()).toBe("2026-12-18T10:00:00.000Z");
    expect(period.renews.toISOString()).toBe("2027-01-18T10:00:00.000Z");
  });

  it("renew on the 1st without a billing period, or while a renewal is late", () => {
    for (const period of [{ periodStart: null, periodEnd: null }, { periodStart: Date.parse("2026-11-18T10:00:00Z"), periodEnd: Date.parse("2026-12-18T10:00:00Z") }]) {
      const { since, renews } = creditsPeriod(period, now);
      expect(since.toISOString()).toBe("2026-12-01T00:00:00.000Z");
      expect(renews.toISOString()).toBe("2027-01-01T00:00:00.000Z");
    }
  });
});

describe("the plan's status line", () => {
  const plan = (overrides: Partial<BillingPlan>): BillingPlan => ({ id: "ai-included", status: "active", renewsAt: "2027-01-18T10:00:00Z", endsAt: null, paddle: true, ...overrides });

  it("says when it renews, ends, or that a payment failed", () => {
    expect(planStatusLine(plan({}))).toBe("Renews on 18 January.");
    expect(planStatusLine(plan({ renewsAt: null, endsAt: "2027-01-18T10:00:00Z" }))).toBe("Cancelled. It stays on until 18 January.");
    expect(planStatusLine(plan({ status: "past_due" }))).toMatch(/^The last payment didn’t go through/);
    expect(planStatusLine(plan({ paddle: false }))).toBe("Turned on by the development login.");
  });
});
