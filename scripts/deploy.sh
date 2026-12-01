#!/bin/sh
# Puts the site live from a build made on this machine. Vercel never builds:
# automatic Git deploys are off (vercel.json), and this uploads the finished
# output. Run it only when the owner asks for a deploy (see CLAUDE.md).
set -eu
cd "$(dirname "$0")/.."

git fetch --quiet origin main
if [ "$(git rev-parse --abbrev-ref HEAD)" != main ]; then
  echo "Deploy from main." >&2
  exit 1
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "Commit or stash your changes first." >&2
  exit 1
fi
if [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]; then
  echo "main isn't the same as origin/main. Pull or push first." >&2
  exit 1
fi

# Production settings and environment variables, into .vercel/ (git-ignored).
vercel pull --yes --environment=production

# Vercel's system variables aren't set in a local build, and the pages need
# the site's own address (lib/site.ts).
VERCEL_PROJECT_PRODUCTION_URL=remotejobs.ghayasuddin.net vercel build --prod

vercel deploy --prebuilt --prod --archive=tgz
