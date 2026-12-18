import { currentUser, isSameOrigin } from "@/lib/auth/session";
import { changePlan, PaddleError } from "@/lib/billing/paddle";
import { CV_MAKER_ENABLED } from "@/lib/features";
import { PLAN_IDS, type PlanId } from "@/lib/pricing";

const NO_STORE = { "cache-control": "private, no-store" };

const PROBLEMS = {
  "no-plan": [404, "There's no paid plan to switch."],
  "same-plan": [409, "You're already on that plan."],
  "past-due": [409, "The last payment didn't go through. Update your card in Manage billing first."],
  "not-configured": [503, "Paid plans aren't open yet."],
} as const;

/** Switches the signed-in person's Paddle subscription to the other plan: { plan: "ai-included" | "own-key" }. */
export async function POST(request: Request) {
  if (!CV_MAKER_ENABLED) return Response.json({ error: "Not found" }, { status: 404 });
  if (!isSameOrigin(request)) return Response.json({ error: "Cross-site request" }, { status: 403 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  const body = (await request.json().catch(() => null)) as { plan?: unknown } | null;
  const plan = PLAN_IDS.find((id) => id === body?.plan) as PlanId | undefined;
  if (!plan) return Response.json({ error: "Unknown plan" }, { status: 400, headers: NO_STORE });
  try {
    const result = await changePlan(user.id, plan);
    if (result === "ok") return Response.json({ ok: true }, { headers: NO_STORE });
    const [status, error] = PROBLEMS[result];
    return Response.json({ error }, { status, headers: NO_STORE });
  } catch (error) {
    console.error("[billing] plan change failed", error);
    // Paddle refuses the change when the payment for the difference fails.
    const message = error instanceof PaddleError && error.status === 400 ? "Paddle couldn't take the payment for the difference, so your plan wasn't changed." : "Couldn't reach Paddle. Please try again.";
    return Response.json({ error: message }, { status: 502, headers: NO_STORE });
  }
}
