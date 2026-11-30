import { XMLParser } from "fast-xml-parser";

// Reads RSS 2.0, RSS 1.0 (RDF) and Atom feeds into plain items. No path
// aliases, so the feed finder script can run it with Node directly.

/** `excerpt` is a short lead-in (200 characters at most) from the feed's own summary, never the article itself. */
export type FeedItem = { title: string; url: string; date: string | null; excerpt: string | null };

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@",
  textNodeName: "#text",
  processEntities: true,
  htmlEntities: true,
});

type Node = string | number | { "#text"?: string | number; "@href"?: string; "@rel"?: string } | undefined;

const list = <T,>(value: T | T[] | undefined): T[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
const text = (value: Node): string =>
  typeof value === "string" || typeof value === "number" ? String(value) : value?.["#text"] !== undefined ? String(value["#text"]) : "";
const clean = (value: string) =>
  value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** An Atom entry's link: the "alternate" one, or the first with an href. */
function atomLink(links: Node | Node[]): string {
  const all = list(links);
  const preferred = all.find((link) => typeof link === "object" && link?.["@href"] && (!link["@rel"] || link["@rel"] === "alternate"));
  const any = preferred ?? all.find((link) => typeof link === "object" && link?.["@href"]);
  return typeof any === "object" && any?.["@href"] ? any["@href"] : text(all[0]);
}

// Entities the XML parser leaves behind in summaries that were HTML escaped twice.
const ENTITIES: Record<string, string> = { amp: "&", nbsp: " ", hellip: "…", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", quot: '"', apos: "'", lt: "<", gt: ">" };
const decode = (value: string) =>
  value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);

/**
 * A short lead-in from a feed's summary: plain text, without the "The post …
 * appeared first on …" and "Read more" tails blogs add, cut at a sentence
 * (or a word) to `max` characters at most. Null when there's nothing useful.
 */
export function excerptOf(raw: string, title = "", max = 200): string | null {
  const text = clean(decode(clean(decode(raw))))
    .replace(/\s*The post .{0,300}? appeared first on .{0,160}$/i, "")
    .replace(/\s*(?:Continue reading|Read more|Read the full (?:story|post|article)|\[(?:…|\.\.\.)\]).*$/i, "")
    .trim();
  // Too short to say anything, the title again, or a stamp ("An article created on 2026-11-30 15:27:20").
  if (text.length < 30 || text.toLowerCase() === title.toLowerCase() || /\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(text)) return null;
  if (text.length <= max) return text;
  // The last sentence end that fits, counted from the very start ("the U.S. and abroad" can end early; it never skips ahead).
  let end = -1;
  for (const match of text.matchAll(/[.!?]["’”)]*(?=\s|$)/g)) {
    const at = match.index + match[0].length;
    if (at > max) break;
    end = at;
  }
  if (end >= 60) return text.slice(0, end);
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:–—-]+$/, "")}…`;
}

function isoDate(value: Node): string | null {
  const parsed = Date.parse(text(value));
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

/** A feed's items, newest first; null if it isn't a feed. */
export function parseFeed(xml: string): FeedItem[] | null {
  let document: Record<string, Record<string, unknown> | undefined>;
  try {
    document = parser.parse(xml);
  } catch {
    return null;
  }
  const rss = document.rss as { channel?: { item?: unknown } } | undefined;
  const rdf = document["rdf:RDF"] as { item?: unknown } | undefined;
  const atom = document.feed as { entry?: unknown } | undefined;
  if (!rss && !rdf && !atom) return null;

  const items = list((rss?.channel?.item ?? rdf?.item ?? atom?.entry) as Record<string, Node | Node[]>[] | undefined);
  return items
    .map((item) => {
      const title = clean(text(item.title as Node));
      return {
        title,
        url: (atom ? atomLink(item.link) : text(item.link as Node) || text(item.guid as Node)).trim(),
        date: isoDate((item.pubDate ?? item.published ?? item.updated ?? item["dc:date"]) as Node),
        excerpt: excerptOf(text((item.description ?? item.summary ?? item["content:encoded"] ?? item.content) as Node), title),
      };
    })
    .filter((item) => item.title && /^https?:\/\//.test(item.url))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}
