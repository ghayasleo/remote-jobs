import "server-only";

import { chmod, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Hostinger's cron jobs call the scheduled routes with curl, sending CRON_SECRET
// from a header file (curl -H @file), so the secret is never written into the
// crontab. The app keeps that file in SNAPSHOT_DIR, readable only by the
// hosting account, and rewrites it when CRON_SECRET changes.

/** The header file's path, or null where there's no SNAPSHOT_DIR (anywhere but Hostinger). */
export const cronHeaderPath = (dir = process.env.SNAPSHOT_DIR) => (dir ? join(dir, "cron-auth") : null);

/** Writes "Authorization: Bearer <CRON_SECRET>" to the header file, unless it already says that. */
export async function writeCronHeaderFile(dir = process.env.SNAPSHOT_DIR, secret = process.env.CRON_SECRET) {
  const path = cronHeaderPath(dir);
  if (!path || !secret) return false;
  const content = `Authorization: Bearer ${secret}\n`;
  const current = await readFile(path, "utf8").catch(() => null);
  if (current !== content) await writeFile(path, content, { mode: 0o600 });
  await chmod(path, 0o600);
  return true;
}
