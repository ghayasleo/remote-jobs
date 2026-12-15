import { remoteJobsFrom } from "@/lib/data/jobs";
import { readSnapshot } from "@/lib/data/snapshot";
import { sendClosedNotices, sendMatchNotifications } from "@/lib/matches/notify";
import { readRoleProfiles, refreshRoleProfiles } from "@/lib/matches/profiles";

// Development only: does what the hourly cron (app/api/cron/snapshot) does for
// matches, on the current job data, without rebuilding or storing it: reads
// up to ?read= role ads that haven't been read (default 100), then sends the
// match and closed-job notifications that are due. Anywhere else it's a 404.

export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "development") return Response.json({ error: "Not found" }, { status: 404 });
  const asked = new URL(request.url).searchParams.get("read");
  const read = Math.min(Math.max(asked === null ? 100 : Number(asked) || 0, 0), 1000);
  const snapshot = await readSnapshot();
  const jobs = remoteJobsFrom(snapshot);
  const profiles = await refreshRoleProfiles(jobs, { perRun: read });
  const matches = await sendMatchNotifications(jobs, await readRoleProfiles());
  const closed = await sendClosedNotices(snapshot);
  return Response.json({ profiles, matches, closed }, { headers: { "cache-control": "no-store" } });
}
