import { sendAlerts } from "@/lib/alerts";
import { remoteJobsFrom } from "@/lib/data/jobs";
import { readSnapshot } from "@/lib/data/snapshot";

// Development only: sends the job alerts that are due now, as the hourly cron
// (app/api/cron/snapshot) does on Vercel. Localhost has no cron, so without
// this an alert set up here never fires. It reads the current job data and
// never rebuilds or stores it. Open /api/alerts/dev; anywhere else it's a 404.

export async function GET() {
  if (process.env.NODE_ENV !== "development") return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(await sendAlerts(remoteJobsFrom(await readSnapshot())), { headers: { "cache-control": "no-store" } });
}
