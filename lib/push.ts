import "server-only";

import { sendNotification, setVapidDetails } from "web-push";
import type { AlertPayload } from "./alerts-model";
import { alertsConfigured } from "./alerts";
import { db } from "./db";

// Browser notifications to a signed-in person's devices: every push
// subscription linked to their account (made when they turned on alerts or
// match notifications on that device). Devices that unsubscribed are forgotten.

let ready = false;

/** Whether push can be sent at all (the VAPID keys are set). */
export function pushReady() {
  if (!alertsConfigured()) return false;
  if (!ready) {
    setVapidDetails(process.env.VAPID_SUBJECT!, process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
    ready = true;
  }
  return true;
}

/** Sends one notification to each of the person's devices; how many got it. */
export async function pushToUser(userId: string, payload: AlertPayload): Promise<number> {
  if (!pushReady()) return 0;
  const sql = db();
  const devices = (await sql`select endpoint, p256dh, auth from push_subscriptions where user_id = ${userId}`) as { endpoint: string; p256dh: string; auth: string }[];
  let sent = 0;
  for (const device of devices) {
    try {
      await sendNotification({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } }, JSON.stringify(payload), { TTL: 86_400, urgency: "normal" });
      sent++;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await sql`delete from push_subscriptions where endpoint = ${device.endpoint}`;
    }
  }
  return sent;
}

/** Whether the person has a device that can get notifications. */
export async function hasPushDevice(userId: string) {
  const [row] = (await db()`select 1 as one from push_subscriptions where user_id = ${userId} limit 1`) as unknown[];
  return Boolean(row);
}
