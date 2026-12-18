import { currentUser, isSameOrigin } from "@/lib/auth/session";
import { portalUrl } from "@/lib/billing/paddle";
import { CV_MAKER_ENABLED } from "@/lib/features";

const NO_STORE = { "cache-control": "private, no-store" };

/** A short-lived link to Paddle's customer portal: cancel, change card, invoices. */
export async function POST(request: Request) {
  if (!CV_MAKER_ENABLED) return Response.json({ error: "Not found" }, { status: 404 });
  if (!isSameOrigin(request)) return Response.json({ error: "Cross-site request" }, { status: 403 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  try {
    const url = await portalUrl(user.id);
    if (!url) return Response.json({ error: "No payments yet" }, { status: 404, headers: NO_STORE });
    return Response.json({ url }, { headers: NO_STORE });
  } catch (error) {
    console.error("[billing] portal failed", error);
    return Response.json({ error: "Couldn't reach Paddle" }, { status: 502, headers: NO_STORE });
  }
}
