import sanitizeHtml from "sanitize-html";

// Postings are written by companies on third-party boards: keep structure and
// links, drop everything else (scripts, styles, inline handlers, images).
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ["p", "br", "ul", "ol", "li", "strong", "b", "em", "i", "h2", "h3", "h4", "blockquote", "a", "hr"],
  // target and rel are always set by the transform below, overriding the posting's own.
  allowedAttributes: { a: ["href", "target", "rel"] },
  allowedSchemes: ["http", "https", "mailto"],
  transformTags: {
    h1: "h2",
    h5: "h4",
    h6: "h4",
    a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer nofollow" }),
  },
  exclusiveFilter: (frame) => ["p", "li", "h2", "h3", "h4"].includes(frame.tag) && !frame.text.trim(),
};

export function sanitizePosting(html: string) {
  return sanitizeHtml(html, OPTIONS).trim();
}

// sanitize-html escapes the text it keeps ("&" becomes "&amp;"), and some
// boards escape their postings twice; plain text wants the characters back.
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decodeOnce = (text: string) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (!code.startsWith("#")) return ENTITIES[code.toLowerCase()] ?? match;
    const point = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : match;
  });
const plain = (html: string) => decodeOnce(decodeOnce(sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })));

/** Plain text, e.g. for meta descriptions. */
export function postingText(html: string) {
  const spaced = html.replace(/<\/(p|li|h[1-6]|div)>|<br\s*\/?>/gi, " ");
  return plain(spaced).replace(/\s+/g, " ").trim();
}

/** The same text with one line per paragraph, list item or heading, so a list item never runs into the next. */
export function postingLines(html: string) {
  const broken = html.replace(/<\/(p|li|h[1-6]|div)>|<br\s*\/?>/gi, "\n");
  return plain(broken)
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n[\s]*/g, "\n")
    .trim();
}
