import { revalidateTag } from "next/cache";
import { sendAlerts } from "@/lib/alerts";
import { writeCronHeaderFile } from "@/lib/cron-header";
import { remoteJobsFrom } from "@/lib/data/jobs";
import { readSnapshot, refreshSnapshot } from "@/lib/data/snapshot";
import { sendClosedNotices, sendMatchNotifications } from "@/lib/matches/notify";
import { readRoleProfiles, refreshRoleProfiles } from "@/lib/matches/profiles";

// Reading every job board takes a minute or two.
export const maxDuration = 300;

// Run every hour by the cron in vercel.json: reads the company list and every
// job board once, stores the result in Blob, then marks the pages built from
// the old data as stale. Pages rebuild from the new snapshot on their next
// visit, so the sitemap, lists and job pages follow the boards within the hour.
// The scheduler (Hostinger's cron jobs, or .github/workflows/crons.yml by
// hand) sends CRON_SECRET as a bearer token, so nobody else can trigger it.
// Each run also keeps the header file the cron jobs send it from up to date
// (lib/cron-header.ts).
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  await writeCronHeaderFile().catch((error) => console.error("[cron] header file", error));
  const stats = await refreshSnapshot();
  revalidateTag("roles", "max");
  // Company profiles change a few times a week; their pages keep their cache otherwise.
  if (stats.companiesChanged) revalidateTag("companies", "max");
  const snapshot = await readSnapshot();
  const jobs = remoteJobsFrom(snapshot);
  const failed = (error: Error) => ({ error: error.message });
  // Job alerts: new roles from the snapshot just built.
  const alerts = await sendAlerts(jobs).catch(failed);
  // Paid extras: read new roles' ads for matching, then tell people about new matches and closed saved jobs.
  const profiles = await refreshRoleProfiles(jobs).catch(failed);
  const matches = await readRoleProfiles()
    .then((map) => sendMatchNotifications(jobs, map))
    .catch(failed);
  const closed = await sendClosedNotices(snapshot).catch(failed);
  return Response.json({ ...stats, alerts, profiles, matches, closed });
}
