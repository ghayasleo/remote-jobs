# Remote Jobs

## Deploying

Nothing deploys automatically. Git deploys are off in `vercel.json` (`"git": { "deploymentEnabled": false }`), so pushing or merging to any branch, `main` included, never starts a Vercel build.

- Deploy only when the owner asks for a deploy. Merging a pull request is not a request to deploy.
- Never create preview deployments: no branch deploys, and no `vercel deploy` without `--prod`.
- Always build on this machine and upload the result. Vercel never builds; its build minutes were the largest cost on the bill.
- To deploy, run `sh scripts/deploy.sh` on a clean `main` that matches `origin/main`. It pulls the production settings, builds with `vercel build --prod`, and uploads with `vercel deploy --prebuilt --prod`.
- `vercel build --prod` runs `npm run build`, which applies database migrations to production. To check a change without deploying, use `npx next build`, which doesn't migrate.
- After a deploy, confirm it with `vercel inspect <url>` (status Ready), then report the URL.
- Never print `.vercel/.env.production.local`. It holds production secrets.
- Changes merged to `main`, including the weekly job-board refresh commit, go live only with the next deploy.
