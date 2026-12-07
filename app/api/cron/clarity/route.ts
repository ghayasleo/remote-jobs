import { clarityConfigured, fetchClarityLastDay, hasClarityDay, saveClarityDay } from "@/lib/analytics/clarity";
import { dayTraffic } from "@/lib/analytics/clarity-model";
import { isoDate } from "@/lib/analytics/range";

// Run once a day, just after midnight UTC, by the scheduled workflow
// (.github/workflows/crons.yml), which sends CRON_SECRET as a bearer token.
// Stores Clarity's last 24 hours as yesterday's numbers. A day already stored
// is left alone (Clarity allows ten calls a day), unless ?force=1.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!clarityConfigured()) return Response.json({ skipped: "Clarity isn't set up on this server." });

  const day = isoDate(Date.now() - 24 * 60 * 60 * 1000);
  const force = new URL(request.url).searchParams.get("force") === "1";
  if (!force && (await hasClarityDay(day))) return Response.json({ day, skipped: "Already stored." });

  const data = await fetchClarityLastDay();
  await saveClarityDay(day, data);
  return Response.json({ day, ...dayTraffic(data) });
}
