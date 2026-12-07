import { afterEach, describe, expect, it, vi } from "vitest";

const post = (url: string, origin: string | null) =>
  new Request(url, { method: "POST", headers: origin ? { origin } : {} });

describe("isSameOrigin", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("accepts the site's public address behind a proxy that rewrites request.url", async () => {
    vi.stubEnv("SITE_URL", "https://remotejobs.example");
    const { isSameOrigin } = await import("@/lib/auth/session");
    // Hostinger hands the app https://0.0.0.0:3000/... while the browser sends the real origin.
    expect(isSameOrigin(post("https://0.0.0.0:3000/api/auth/google", "https://remotejobs.example"))).toBe(true);
  });

  it("still accepts the request's own origin, as on localhost", async () => {
    const { isSameOrigin } = await import("@/lib/auth/session");
    expect(isSameOrigin(post("http://localhost:3000/api/auth/google", "http://localhost:3000"))).toBe(true);
  });

  it("rejects other sites and requests without an Origin", async () => {
    vi.stubEnv("SITE_URL", "https://remotejobs.example");
    const { isSameOrigin } = await import("@/lib/auth/session");
    expect(isSameOrigin(post("https://0.0.0.0:3000/api/auth/google", "https://evil.example"))).toBe(false);
    expect(isSameOrigin(post("https://0.0.0.0:3000/api/auth/google", "http://remotejobs.example"))).toBe(false);
    expect(isSameOrigin(post("https://0.0.0.0:3000/api/auth/google", null))).toBe(false);
  });
});
