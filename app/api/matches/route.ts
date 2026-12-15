import { cleanSubscription } from "@/lib/alerts";
import { currentUser, isSameOrigin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { CV_MAKER_ENABLED } from "@/lib/features";
import { matchSettingsFor, matchesFor, saveMatchSettings } from "@/lib/matches/server";
import { MATCH_FREQUENCIES } from "@/lib/matches/view";
import { hasPaidPlan } from "@/lib/plan";
import { hasPushDevice } from "@/lib/push";

const NO_STORE = { "cache-control": "private, no-store" };
const notFound = () => Response.json({ error: "Not found" }, { status: 404 });

/**
 * The Matches tab: open remote roles that fit the signed-in person's main CV,
 * their notification choices, and whether any of their devices can get
 * notifications. Without a paid plan, only { paid: false }.
 */
export async function GET() {
  if (!CV_MAKER_ENABLED) return notFound();
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  if (!(await hasPaidPlan(user.id))) return Response.json({ paid: false }, { headers: NO_STORE });
  const [result, settings, device] = await Promise.all([matchesFor(user.id), matchSettingsFor(user.id), hasPushDevice(user.id)]);
  return Response.json({ paid: true, ...result, settings, device }, { headers: NO_STORE });
}

/**
 * Saves the notification choices: { frequency: "off" | "daily" | "hourly",
 * closed: boolean, subscription? }. A push subscription, when sent, links this
 * device to the account so it gets them. Paid plans only (402).
 */
export async function POST(request: Request) {
  if (!CV_MAKER_ENABLED) return notFound();
  if (!isSameOrigin(request)) return Response.json({ error: "Cross-site request" }, { status: 403 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  if (!(await hasPaidPlan(user.id))) return Response.json({ error: "Match notifications are part of the paid plans." }, { status: 402, headers: NO_STORE });
  const body = (await request.json().catch(() => null)) as { frequency?: unknown; closed?: unknown; subscription?: unknown } | null;
  const frequency = MATCH_FREQUENCIES.find((value) => value === body?.frequency);
  if (!frequency || typeof body?.closed !== "boolean") return Response.json({ error: "Which notifications?" }, { status: 400 });
  if (body.subscription !== undefined) {
    const subscription = cleanSubscription(body.subscription);
    if (!subscription) return Response.json({ error: "Your browser didn't give us a way to notify you." }, { status: 400 });
    await db()`
      insert into push_subscriptions (endpoint, p256dh, auth, user_id)
      values (${subscription.endpoint}, ${subscription.keys.p256dh}, ${subscription.keys.auth}, ${user.id})
      on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, user_id = excluded.user_id`;
  }
  const settings = await saveMatchSettings(user.id, { frequency, closed: body.closed });
  return Response.json({ settings, device: await hasPushDevice(user.id) }, { headers: NO_STORE });
}
