import "server-only";

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { get as getBlob, put } from "@vercel/blob";
import boardsFile from "@/data/job-boards.json";
import { NEW_COMPANY_BOARDS } from "./new-companies";
import type { Board } from "./job-boards/providers";
import { buildSnapshot, type Snapshot, type SnapshotStats } from "./snapshot-build";

export type { Snapshot } from "./snapshot-build";

/** Board per company slug: the listed companies' (scripts/find-job-boards.mts), then the new ones' (scripts/find-new-companies.mts). */
export const BOARDS: Record<string, Board> = { ...(boardsFile as { boards: Record<string, Board> }).boards, ...NEW_COMPANY_BOARDS };

const SNAPSHOT_PATH = "snapshot/v1.json";
// How long a server keeps its copy before checking Blob for a newer one. The
// snapshot itself changes hourly.
const FRESH_MS = 5 * 60 * 1000;
// Without a stored snapshot (local development before the first refresh), a
// page builds one itself, so it gets the old per-board deadline.
const LIVE_DEADLINE_MS = 30_000;

// Only a finished snapshot is shared, never a pending download: a "use cache"
// function that waits on a promise another one started can hang (development
// mode reports it as a deadlock).
let memo: { snapshot: Snapshot; loadedAt: number } | null = null;

const blobConfigured = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

// On a host with a lasting disk (Hostinger), SNAPSHOT_DIR keeps the snapshot
// in a file outside the app folder, so deploys don't wipe it. Vercel has no
// lasting disk and uses Blob instead.
const snapshotFile = () => (process.env.SNAPSHOT_DIR ? join(process.env.SNAPSHOT_DIR, "v1.json") : null);

const isSnapshot = (value: unknown): value is Snapshot =>
  (value as Snapshot)?.version === 1 && Array.isArray((value as Snapshot).companies);

async function readSnapshotFile(): Promise<Snapshot | null> {
  const file = snapshotFile();
  if (!file) return null;
  try {
    const snapshot: unknown = JSON.parse(await readFile(file, "utf8"));
    return isSnapshot(snapshot) ? snapshot : null;
  } catch {
    return null;
  }
}

async function downloadBlobSnapshot(): Promise<Snapshot | null> {
  if (!blobConfigured()) return null;
  try {
    const result = await getBlob(SNAPSHOT_PATH, { access: "public" });
    if (!result || result.statusCode !== 200) return null;
    const snapshot: unknown = await new Response(result.stream).json();
    return isSnapshot(snapshot) ? snapshot : null;
  } catch {
    return null;
  }
}

/** The stored snapshot: the file when SNAPSHOT_DIR is set, else (or until the first file) Blob. */
async function downloadSnapshot(): Promise<Snapshot | null> {
  return (await readSnapshotFile()) ?? (await downloadBlobSnapshot());
}

/**
 * The latest snapshot: read from storage (file or Blob) at most every five
 * minutes per server, or built live when none is stored yet.
 */
export async function readSnapshot(): Promise<Snapshot> {
  if (memo && Date.now() - memo.loadedAt < FRESH_MS) return memo.snapshot;
  const snapshot =
    (await downloadSnapshot()) ??
    memo?.snapshot ??
    (await buildSnapshot(BOARDS, null, { deadlineMs: LIVE_DEADLINE_MS })).snapshot;
  memo = { snapshot, loadedAt: Date.now() };
  return snapshot;
}

/** Reads every source again and replaces the stored snapshot. Run by the hourly cron. */
export async function refreshSnapshot(): Promise<SnapshotStats & { builtAt: string }> {
  const file = snapshotFile();
  if (!file && !blobConfigured()) throw new Error("Set SNAPSHOT_DIR or BLOB_READ_WRITE_TOKEN");
  const previous = await downloadSnapshot();
  const { snapshot, stats } = await buildSnapshot(BOARDS, previous);
  if (file) {
    // Write then rename, so a reader never sees a half-written file.
    await mkdir(process.env.SNAPSHOT_DIR!, { recursive: true });
    await writeFile(`${file}.tmp`, JSON.stringify(snapshot));
    await rename(`${file}.tmp`, file);
    memo = { snapshot, loadedAt: Date.now() };
    return { ...stats, builtAt: snapshot.builtAt };
  }
  await put(SNAPSHOT_PATH, JSON.stringify(snapshot), {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    // Servers re-check every few minutes; the CDN may keep a copy for one.
    cacheControlMaxAge: 60,
  });
  memo = { snapshot, loadedAt: Date.now() };
  return { ...stats, builtAt: snapshot.builtAt };
}
