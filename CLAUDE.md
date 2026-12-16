# Remote Jobs

## Deploying

Since 2026-12-06 the live site runs on **Hostinger**: the company's Cloud plan (account `u658209105`), site `remotejobs.ghayasuddin.net`. Vercel no longer serves the domain. Nothing deploys automatically: pushing or merging to any branch, `main` included, never deploys.

- Deploy only when the owner asks for a deploy. Merging a pull request is not a request to deploy.
- Hostinger can't build this app (Turbopack's CSS worker can't start on its servers), so always build on this machine and upload the result:
  1. Make an env file (mode 600, outside the repo) with the same variables as the Hostinger site. Never print it.
  2. Run `sh scripts/build-hostinger.sh <env-file> <work-dir>` on a clean `main` that matches `origin/main`. It reads every job board first (the prerendered pages show the data they're built from; Vercel Blob is no longer updated; if that fails it warns and builds from the stored copy, and then the snapshot cron and a CDN clear are needed after the deploy), builds Next's standalone server, swaps in Linux `sharp` and prints the zip's path.
  3. Upload the zip with the Hostinger MCP tool `hosting_deploy`: domain `remotejobs.ghayasuddin.net`, type `nodejs`, appType `next`, nodeVersion 24, buildScript `null`, and a `message`.
  4. Poll `hosting_get-deployment` until it's completed, then check the live site with one request per page and `hosting_nodejs_runtime-logs` for errors.
- Hostinger's CDN caches pages for up to an hour (`s-maxage=3600`), and `revalidateTag` doesn't purge it. `hosting_cache_clear` with scope `cdn` does.
- The build doesn't migrate the database. When a change adds a migration, run `node --env-file=.env.local scripts/migrate.mts` first (`.env.local` points at the live database).
- Environment variables live on the Hostinger site (`hosting_nodejs_replace-environment-variables`, a full replace). `NEXT_PUBLIC_*` values are baked in at build time, so they must be in the build's env file too.
- The hourly snapshot is a file in `SNAPSHOT_DIR` (`/home/u658209105/remotejobs-data`), outside the app, so deploys keep it.
- Scheduled jobs run from `.github/workflows/crons.yml` with the `CRON_SECRET` repository secret: the hourly snapshot, IndexNow, the Bluesky post and, just after midnight UTC, yesterday's Microsoft Clarity numbers (Clarity's API only covers the last three days, ten calls a day, so each day is stored in the `clarity_days` table).
- Site analytics (`/dashboard/analytics`) is for the emails in `ADMIN_EMAILS` only. It reads GA4 (`GA_PROPERTY_ID`) and Search Console (`SEARCH_CONSOLE_SITE`) as the read-only service account `analytics-reader@remotejobs-516011.iam.gserviceaccount.com` (`GOOGLE_SERVICE_ACCOUNT_KEY`, base64 JSON), and Clarity's stored days (`CLARITY_API_TOKEN`). Clarity's tag (`NEXT_PUBLIC_CLARITY_PROJECT_ID`) follows the same cookie choice as GA.
- Two paid plans, priced in `lib/pricing.ts` (US$ a month, lower in the regions listed there): AI included ($9, or $5) and Own AI key ($5, or $3). `subscriptions.plan` says which one someone has (`lib/plan.ts`).
- CV tailoring on AI included runs on built-in AI credits: the site's own Anthropic key (`AI_CREDITS_ANTHROPIC_KEY`, Claude Sonnet 5.5), `TAILORED_PER_MONTH` tailored CVs a month (30), paused for everyone once the month's spend reaches `AI_CREDITS_MONTHLY_BUDGET_USD` (default 20). A person's own key, if they add one, is used instead (`lib/ai/credits.ts`); on Own AI key, it's the only way to tailor.
- Making, importing and matching CVs are free with an account, and every account gets `FREE_TAILORED` (1) tailored CV on the same credits (`ai_usage.source = 'free'`), paused once the month's free ones cost `AI_FREE_MONTHLY_BUDGET_USD` (default 5) or the whole budget is spent.
- Companies not on the remoteintech list come from `data/new-companies.json`, written by `npm run companies:find` (also run in the Monday workflow): names from Hacker News "Who is hiring" remote posts and other job sites' company names (never their jobs), each kept only once its own job board is confirmed and has remote roles open. They get a short profile (`unlisted: true`, region "other"; `lib/data/new-companies.ts`) and are merged into BOARDS and every snapshot.
- Paid extras (`lib/matches/`): the Matches tab ranks open remote roles against the main CV with plain rules, from each role's ad read once into `role_profiles` by the hourly cron (300 a run); people choose match notifications off, daily or within the hour, and a notice when a saved job closes (`match_settings`, `closed_notices`), sent to their devices by push after each snapshot. On localhost, `/api/matches/dev?read=N` does the cron's part.
- `ghayasuddin.net` belongs to the owner's personal Hostinger account and is shared with the company account (domain and DNS only), which is why the company plan can serve the subdomain.
- Changes merged to `main`, including the weekly job-board refresh commit, go live only with the next deploy.
