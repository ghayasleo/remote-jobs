import { describe, expect, it } from "vitest";
import { postUrl, weeklyPosts, type FeedPost } from "@/lib/bluesky-posts";

const handle = "remotejobs.ghayasuddin.net";
const post = (rkey: string, createdAt: string, link?: string, card?: string): FeedPost => ({
  uri: `at://did:plc:abc/app.bsky.feed.post/${rkey}`,
  record: {
    createdAt,
    facets: link ? [{ features: [{ $type: "app.bsky.richtext.facet#link", uri: link }] }] : [{ features: [{ $type: "app.bsky.richtext.facet#tag" }] }],
    ...(card && { embed: { external: { uri: card } } }),
  },
});

describe("weekly report posts on Bluesky", () => {
  it("builds the post's bsky.app link from its at:// uri", () => {
    expect(postUrl(handle, "at://did:plc:abc/app.bsky.feed.post/3n3jemg6kzk2s")).toBe(
      "https://bsky.app/profile/remotejobs.ghayasuddin.net/post/3n3jemg6kzk2s",
    );
  });

  it("maps each report to the post that links to it, from a link facet or a link card", () => {
    const posts = [
      post("w48", "2026-11-30T09:00:00Z", "https://remotejobs.ghayasuddin.net/weekly/2026-w48"),
      post("daily", "2026-11-30T09:00:01Z", undefined, "https://remotejobs.ghayasuddin.net/new"),
      post("w47", "2026-11-23T09:00:00Z", undefined, "https://remotejobs.ghayasuddin.net/weekly/2026-w47/"),
    ];
    expect(weeklyPosts(posts, handle)).toEqual({
      "2026-w48": "https://bsky.app/profile/remotejobs.ghayasuddin.net/post/w48",
      "2026-w47": "https://bsky.app/profile/remotejobs.ghayasuddin.net/post/w47",
    });
  });

  it("keeps the first post when a report was shared twice", () => {
    const posts = [
      post("again", "2026-12-02T09:00:00Z", "https://remotejobs.ghayasuddin.net/weekly/2026-w48"),
      post("first", "2026-11-30T09:00:00Z", "https://remotejobs.ghayasuddin.net/weekly/2026-w48"),
    ];
    expect(weeklyPosts(posts, handle)["2026-w48"]).toMatch(/\/post\/first$/);
  });
});
