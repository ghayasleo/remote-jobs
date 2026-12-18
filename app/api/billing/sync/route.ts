import { currentUser, isSameOrigin } from "@/lib/auth/session";
import { syncCheckout } from "@/lib/billing/paddle";
import { CV_MAKER_ENABLED } from "@/lib/features";

const NO_STORE = { "cache-control": "private, no-store" };

/**
 * Called right after Paddle's checkout finishes, with its transaction ID
 * ({ transactionId: "txn_…" }), so the plan is on at once rather than when the
 * webhook arrives. { status: "pending" } means try again in a moment.
 */
export async function POST(request: Request) {
  if (!CV_MAKER_ENABLED) return Response.json({ error: "Not found" }, { status: 404 });
  if (!isSameOrigin(request)) return Response.json({ error: "Cross-site request" }, { status: 403 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  const body = (await request.json().catch(() => null)) as { transactionId?: unknown } | null;
  const transactionId = typeof body?.transactionId === "string" ? body.transactionId : "";
  if (!/^txn_[a-z0-9]{10,40}$/.test(transactionId)) return Response.json({ error: "Not a Paddle transaction" }, { status: 400, headers: NO_STORE });
  try {
    const status = await syncCheckout(user.id, transactionId);
    if (status === "not-yours") return Response.json({ error: "That payment isn't for this account" }, { status: 403, headers: NO_STORE });
    return Response.json({ status }, { headers: NO_STORE });
  } catch (error) {
    console.error("[billing] sync failed", error);
    return Response.json({ error: "Couldn't reach Paddle" }, { status: 502, headers: NO_STORE });
  }
}
