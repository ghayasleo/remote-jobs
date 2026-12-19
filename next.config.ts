import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hostinger runs Next's standalone server (.next/standalone/server.js), so
  // `npm run build:standalone` builds that; Vercel builds stay as they were.
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}),

  // 'use cache' + cacheLife instead of route-level revalidate, and links that
  // prefetch each route's shared App Shell for instant navigation.
  cacheComponents: true,
  partialPrefetching: true,

  turbopack: {
    resolveAlias: {
      // The CV maker's LaTeX engine optionally imports blake3-wasm, whose
      // WebAssembly import doesn't bundle; a stub makes it use its built-in hash.
      "blake3-wasm/browser.js": "./lib/cv-maker/no-blake3.js",
    },
  },

  experimental: {
    // Offline navigations wait and retry instead of failing; see useOffline().
    useOffline: true,
    // The stylesheet ships inside the HTML, so the first paint doesn't wait
    // on a separate request.
    inlineCss: true,
  },

  // User agents that get a blocking, uncached render so they find metadata in
  // <head>. Ours is always in <head>, even on a page's first render, so the
  // list matches nobody (\b\B can't match): Bingbot, PageSpeed and link-preview
  // bots (Facebook, X, LinkedIn, Slack, WhatsApp) get the cached page in well
  // under a second like everyone else, instead of a 2–10 s render every time.
  htmlLimitedBots: /\b\B/,

  async redirects() {
    return [
      // Where the CV tools are off (lib/features.ts: on under `next dev`, and in
      // a build with NEXT_PUBLIC_CV_TOOLS=on), the CV list sends people back to
      // the dashboard: its page sits inside the dashboard's client frame, where
      // notFound() can't set a 404.
      ...(process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_CV_TOOLS === "on"
        ? []
        : [{ source: "/dashboard/cv", destination: "/dashboard", permanent: false }]),
      // The company list moved from / to /companies when / became the home
      // page. Links with its filters (e.g. /?hiring=true) still land on it.
      ...["q", "region", "policy", "stack", "size", "hiring", "recent", "sort"].map((key) => ({
        source: "/",
        has: [{ type: "query" as const, key }],
        destination: "/companies",
        permanent: true,
      })),
      // Saved became the dashboard.
      { source: "/saved", destination: "/dashboard/jobs", permanent: true },
      { source: "/account", destination: "/dashboard/account", permanent: true },
      { source: "/alerts", destination: "/dashboard/alerts", permanent: true },
      // A news page lived here briefly (December 2026); it was mostly company marketing posts.
      { source: "/news", destination: "/market", permanent: true },
      // Links from the first version of this site ended in ".md".
      {
        source: "/company-profiles/:slug([a-zA-Z0-9-]+)\\.md",
        destination: "/company-profiles/:slug",
        permanent: true,
      },
    ];
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      {
        // Always check for a new service worker.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
