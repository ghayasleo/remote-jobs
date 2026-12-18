import type { PlanId } from "@/lib/pricing";
import type { PaddleEnvironment } from "./paddle-model";

// What the browser is told about billing (GET /api/billing): the person's
// plan, if any, and what Paddle's checkout needs, once Paddle is set up.

export type BillingPlan = {
  id: PlanId;
  status: "active" | "trialing" | "past_due";
  /** When it renews, unless a cancel is scheduled. */
  renewsAt: string | null;
  /** When a scheduled cancel takes effect. */
  endsAt: string | null;
  /** True for a Paddle subscription; false for the development login's. */
  paddle: boolean;
};

export type CheckoutConfig = { environment: PaddleEnvironment; clientToken: string; prices: Record<PlanId, string> };

export type BillingState = {
  signedIn: boolean;
  /** The account's own ID, which the checkout sends to Paddle so the subscription is linked to it. */
  userId: string | null;
  email: string | null;
  plan: BillingPlan | null;
  /** Null until Paddle is set up: then the plans can't be bought yet. */
  checkout: CheckoutConfig | null;
};

const longDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

/** One line about the state of a plan, for the account page. */
export function planStatusLine(plan: BillingPlan): string {
  if (!plan.paddle) return "Turned on by the development login.";
  if (plan.status === "past_due") return "The last payment didn’t go through. Paddle will try again; update your card in Manage billing.";
  if (plan.endsAt) return `Cancelled. It stays on until ${longDay.format(new Date(plan.endsAt))}.`;
  if (plan.renewsAt) return `Renews on ${longDay.format(new Date(plan.renewsAt))}.`;
  return "On.";
}
