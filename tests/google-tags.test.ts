import { describe, expect, it } from "vitest";
import { CONSENT_KEY, TAGS_DELAY_MS, googleTagsScript, parseClarityId, parseGaId, parseGtmId } from "@/lib/google-tags";

describe("tag IDs", () => {
  it("accepts real-looking IDs and normalizes case", () => {
    expect(parseGtmId(" gtm-ab12cd3 ")).toBe("GTM-AB12CD3");
    expect(parseGaId("G-ABC123DEF4")).toBe("G-ABC123DEF4");
  });

  it("rejects anything else, so nothing odd lands in the inline script", () => {
    expect(parseGtmId(undefined)).toBeNull();
    expect(parseGtmId("")).toBeNull();
    expect(parseGtmId("G-ABC123DEF4")).toBeNull();
    expect(parseGaId("UA-12345-1")).toBeNull();
    expect(parseGaId("G-ABC');alert(1);//")).toBeNull();
    expect(parseClarityId(" ZOWO24UBXE ")).toBe("zowo24ubxe");
    expect(parseClarityId("abc');alert(1)//")).toBeNull();
  });
});

describe("googleTagsScript", () => {
  const script = googleTagsScript({ gtmId: "GTM-AB12CD3", gaId: "G-ABC123DEF4" });

  it("is valid JavaScript", () => {
    expect(() => new Function(script)).not.toThrow();
  });

  it("sets consent defaults and the saved choice before loading any tag", () => {
    const regional = script.indexOf("region:");
    const general = script.indexOf("analytics_storage:'granted'");
    const saved = script.indexOf(CONSENT_KEY);
    const ga = script.indexOf("gtag/js?id=G-ABC123DEF4");
    const gtm = script.indexOf("gtm.js?id=GTM-AB12CD3");
    expect(regional).toBeGreaterThan(-1);
    expect(Math.max(regional, general, saved)).toBeLessThan(Math.min(ga, gtm));
    expect(script).toContain('"GB"');
    expect(script).toContain("ad_storage:'denied'");
  });

  it("waits for the first interaction or a timeout before loading tags", () => {
    const start = script.indexOf("function start(){");
    expect(start).toBeGreaterThan(-1);
    expect(script.indexOf("gtm.js?id=")).toBeGreaterThan(start);
    expect(script).toContain("addEventListener(e,start");
    expect(script).toContain(`setTimeout(start,${TAGS_DELAY_MS})`);
  });

  it("loads only what's configured", () => {
    const gtmOnly = googleTagsScript({ gtmId: "GTM-AB12CD3", gaId: null });
    expect(gtmOnly).toContain("gtm.js?id=GTM-AB12CD3");
    expect(gtmOnly).not.toContain("gtag/js");
    expect(gtmOnly).not.toContain("gtag('config'");
  });

  it("loads Clarity after the consent defaults, with the same choice", () => {
    const withClarity = googleTagsScript({ gtmId: "GTM-AB12CD3", gaId: null, clarityId: "zowo24ubxe" });
    expect(() => new Function(withClarity)).not.toThrow();
    const consent = withClarity.indexOf("clarity('consentv2'");
    const start = withClarity.indexOf("function start(){");
    expect(consent).toBeGreaterThan(-1);
    expect(consent).toBeLessThan(start);
    expect(withClarity.indexOf("clarity.ms/tag/zowo24ubxe")).toBeGreaterThan(start);
    expect(script).not.toContain("clarity");
  });
});

describe("the admin's browser", () => {
  // Runs the tag script against a fake page and reports what it set up.
  async function run(cookie: string, stored: Record<string, string> = {}) {
    const { runInNewContext } = await import("node:vm");
    const { NOT_COUNTED_KEY } = await import("@/lib/google-tags");
    const storage = new Map(Object.entries(stored));
    const page: Record<string, unknown> = {
      document: { cookie, createElement: () => ({}), head: { appendChild: () => {} } },
      localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) },
      addEventListener: () => {},
      setTimeout: () => {},
      Intl,
    };
    page.window = page;
    runInNewContext(googleTagsScript({ gtmId: "GTM-AB12CD3", gaId: null, clarityId: "zowo24ubxe" }), page);
    return { tagsSetUp: "dataLayer" in page || "clarity" in page, flag: storage.get(NOT_COUNTED_KEY) ?? null };
  }
  const profile = (value: object) => `theme=dark; rj_user=${encodeURIComponent(JSON.stringify(value))}`;

  it("loads nothing for the admin, and remembers the browser", async () => {
    expect(await run(profile({ name: "Admin", picture: null, admin: true }))).toEqual({ tagsSetUp: false, flag: "1" });
  });

  it("keeps a browser the admin used uncounted after signing out", async () => {
    const { NOT_COUNTED_KEY } = await import("@/lib/google-tags");
    expect(await run("theme=dark", { [NOT_COUNTED_KEY]: "1" })).toEqual({ tagsSetUp: false, flag: "1" });
  });

  it("counts everyone else", async () => {
    expect(await run(profile({ name: "Ada", picture: null, admin: false }))).toEqual({ tagsSetUp: true, flag: null });
    expect(await run("")).toEqual({ tagsSetUp: true, flag: null });
  });
});
