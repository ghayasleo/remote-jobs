import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { weeklyPosts, type FeedPost } from "@/lib/bluesky-posts";
import { BLUESKY_HANDLE } from "@/lib/site";

// Bluesky's public API: no account or key needed, and free to read.
const AUTHOR_FEED = "https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed";

/**
 * The Bluesky post that shared each weekly report, by report key ("2026-w48").
 * Read from the account's own posts, newest 100, so nothing has to be stored
 * when a post goes out. Empty when Bluesky can't be reached.
 */
export async function getWeeklyPosts(): Promise<Record<string, string>> {
  "use cache";
  cacheTag("bluesky");
  try {
    const url = `${AUTHOR_FEED}?actor=${BLUESKY_HANDLE}&filter=posts_no_replies&limit=100`;
    const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
    if (!response.ok) throw new Error(`Bluesky ${response.status}`);
    const { feed } = (await response.json()) as { feed?: { post: FeedPost }[] };
    cacheLife("hours");
    return weeklyPosts((feed ?? []).map((item) => item.post), BLUESKY_HANDLE);
  } catch {
    // Try again soon rather than keeping "no posts" for hours.
    cacheLife("minutes");
    return {};
  }
}
