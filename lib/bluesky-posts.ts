// Which Bluesky post shared which weekly report. Pure, so it's easy to test;
// lib/data/bluesky.ts reads the posts from Bluesky's public API.

/** The parts of a post from app.bsky.feed.getAuthorFeed that are read here. */
export type FeedPost = {
  uri: string;
  record: {
    createdAt?: string;
    facets?: { features?: { $type?: string; uri?: string }[] }[];
    embed?: { external?: { uri?: string } };
  };
};

const WEEKLY_LINK = /\/weekly\/(\d{4}-w\d{2})\/?$/;

/** The post's own page on bsky.app: at://did/app.bsky.feed.post/<rkey> → /profile/<handle>/post/<rkey>. */
export const postUrl = (handle: string, uri: string) => `https://bsky.app/profile/${handle}/post/${uri.slice(uri.lastIndexOf("/") + 1)}`;

/** Each weekly report's key, mapped to the earliest post that links to it. */
export function weeklyPosts(posts: FeedPost[], handle: string): Record<string, string> {
  const found: Record<string, { url: string; at: string }> = {};
  for (const post of posts) {
    const links = [
      ...(post.record.facets ?? []).flatMap((facet) => (facet.features ?? []).map((feature) => feature.uri)),
      post.record.embed?.external?.uri,
    ];
    for (const link of links) {
      const key = link?.match(WEEKLY_LINK)?.[1];
      if (!key) continue;
      const at = post.record.createdAt ?? "";
      if (!found[key] || at < found[key].at) found[key] = { url: postUrl(handle, post.uri), at };
    }
  }
  return Object.fromEntries(Object.entries(found).map(([key, { url }]) => [key, url]));
}
