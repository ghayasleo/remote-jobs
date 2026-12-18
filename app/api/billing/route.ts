import { currentUser } from "@/lib/auth/session";
import type { BillingPlan, BillingState } from "@/lib/billing/model";
import { checkoutConfig } from "@/lib/billing/paddle";
import { hasDatabase } from "@/lib/db";
import { CV_MAKER_ENABLED } from "@/lib/features";
import { subscriptionFor } from "@/lib/plan";

const NO_STORE = { "cache-control": "private, no-store" };

const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());

/**
 * The signed-in person's paid plan, if any, and what Paddle's checkout needs
 * (null until Paddle is set up). Signed-out visitors get the checkout part only.
 */
export async function GET() {
  if (!CV_MAKER_ENABLED) return Response.json({ error: "Not found" }, { status: 404 });
  const user = await currentUser();
  const subscription = user && hasDatabase() ? await subscriptionFor(user.id) : null;
  const plan: BillingPlan | null = subscription && {
    id: subscription.plan,
    status: subscription.status,
    renewsAt: subscription.cancelAt ? null : iso(subscription.periodEnd),
    endsAt: iso(subscription.cancelAt),
    paddle: subscription.provider === "paddle",
  };
  const state: BillingState = { signedIn: Boolean(user), userId: user?.id ?? null, email: user?.email ?? null, plan, checkout: checkoutConfig() };
  return Response.json(state, { headers: NO_STORE });
}
