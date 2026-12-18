import { db, hasDatabase } from "@/lib/db";
import { handlePaddleEvent, webhookSecret } from "@/lib/billing/paddle";
import { verifyPaddleSignature } from "@/lib/billing/paddle-model";

/**
 * Paddle's webhooks: subscription events keep `subscriptions` current
 * (lib/billing/paddle.ts). The signature is checked against
 * PADDLE_WEBHOOK_SECRET before anything is read, and each event is handled
 * once (Paddle may deliver one more than once). Paddle wants a 200 within 5
 * seconds and retries anything else.
 */
export async function POST(request: Request) {
  const secret = webhookSecret();
  if (!secret || !hasDatabase()) return Response.json({ error: "Not set up" }, { status: 503 });
  const raw = await request.text();
  if (!verifyPaddleSignature(raw, request.headers.get("paddle-signature"), secret)) {
    return Response.json({ error: "Bad signature" }, { status: 401 });
  }
  const event = JSON.parse(raw) as { event_id?: string; event_type?: string; data?: unknown };
  if (typeof event.event_id !== "string" || typeof event.event_type !== "string") return Response.json({ error: "Not an event" }, { status: 400 });
  const sql = db();
  const fresh = (await sql`
    insert into billing_events (event_id, event_type) values (${event.event_id}, ${event.event_type})
    on conflict (event_id) do nothing returning event_id`) as unknown[];
  if (fresh.length === 0) return Response.json({ ok: true, duplicate: true });
  try {
    await handlePaddleEvent({ event_type: event.event_type, data: event.data });
  } catch (error) {
    // Let Paddle send it again.
    await sql`delete from billing_events where event_id = ${event.event_id}`;
    console.error(`[billing] webhook ${event.event_type} failed`, error);
    return Response.json({ error: "Failed" }, { status: 500 });
  }
  return Response.json({ ok: true });
}
