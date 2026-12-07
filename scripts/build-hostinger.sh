#!/bin/sh
# Builds the zip that Hostinger runs, on this machine: Hostinger's servers
# can't run Turbopack's CSS worker, so the site is built here and uploaded.
#
#   sh scripts/build-hostinger.sh <env-file> <work-dir>
#
# <env-file> holds the production variables (the same set as on the Hostinger
# site: SITE_URL, SITE_ENV, SNAPSHOT_DIR, DATABASE_URL, NEXT_PUBLIC_* ...). It
# is read, never printed. Prints the zip's path; upload it with the Hostinger
# MCP tool hosting_deploy (type nodejs, appType next, nodeVersion 24,
# buildScript null). This doesn't migrate the database.
set -eu

ENV_FILE=$1
WORK=$2
REPO=$(cd "$(dirname "$0")/.." && pwd)

rm -rf "$WORK" && mkdir -p "$WORK"
git -C "$REPO" archive main | tar -x -C "$WORK"
cd "$WORK"
npm ci --no-audit --no-fund

# The pages prerendered by the build show the data they're built from. The
# server's snapshot lives on Hostinger (SNAPSHOT_DIR) and Vercel Blob is no
# longer updated, so read every board now and build from that.
# A board or GitHub can time out now and then, so it tries three times; if
# all three fail it builds from the stored snapshot instead and says so.
mkdir -p "$WORK/.snapshot"
FRESH=""
for attempt in 1 2 3; do
  if npm run --silent snapshot:refresh -- --dry "$WORK/.snapshot/v1.json" > "$WORK/.snapshot/log" 2>&1 \
    && [ -s "$WORK/.snapshot/v1.json" ]; then
    FRESH="$WORK/.snapshot"
    grep -E "remoteRoles|failed:" "$WORK/.snapshot/log"
    break
  fi
  echo "Reading the job boards failed (attempt $attempt of 3):"
  grep -m1 -E "^Error|Error:" "$WORK/.snapshot/log" || tail -3 "$WORK/.snapshot/log"
  if [ "$attempt" -lt 3 ]; then sleep 10; fi
done
if [ -z "$FRESH" ]; then
  echo "WARNING: building from the stored snapshot, which may be old. After deploying, run the"
  echo "Crons workflow with /api/cron/snapshot and clear the CDN (hosting_cache_clear, scope cdn)."
fi

# Load the env file into the build's environment (Node's --env-file isn't
# passed on to Next's build workers), with SNAPSHOT_DIR pointing at that fresh
# snapshot for the build only.
python3 -I - "$ENV_FILE" "$FRESH" <<'EOF'
import os, sys
env = dict(os.environ)
for line in open(sys.argv[1], encoding="utf-8"):
    line = line.rstrip("\n")
    if "=" not in line or line.lstrip().startswith("#"):
        continue
    key, value = line.split("=", 1)
    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] == '"':
        value = value[1:-1].replace("\\n", "\n")
    env[key.strip()] = value
env["NODE_ENV"] = "production"
if sys.argv[2]:
    env["SNAPSHOT_DIR"] = sys.argv[2]
os.execvpe("npm", ["npm", "run", "build:standalone"], env)
EOF

# The standalone server's own modules were installed for this Mac; swap the
# one native package (sharp) for its Linux x64 build of the same version.
SHARP=$(node -p "require('./.next/standalone/node_modules/sharp/package.json').version")
mkdir -p .sharp-linux && (cd .sharp-linux && echo '{"name":"x","version":"1.0.0"}' > package.json \
  && npm install --no-audit --no-fund --os=linux --cpu=x64 --libc=glibc "sharp@$SHARP" > /dev/null)
rm -rf .next/standalone/node_modules/@img/sharp-darwin-* .next/standalone/node_modules/@img/sharp-libvips-darwin-*
cp -R .sharp-linux/node_modules/@img/sharp-linux-x64 .sharp-linux/node_modules/@img/sharp-libvips-linux-x64 \
  .next/standalone/node_modules/@img/
rm -rf .sharp-linux

# The standalone folder has its own copy of the pages; drop the duplicate and
# the build cache, then zip without the root node_modules or any .env file.
rm -rf .next/server .next/cache
ZIP="$WORK.zip"
rm -f "$ZIP"
zip -qr -y "$ZIP" . -x 'node_modules/*' -x '.env*' -x '.snapshot/*' -x '*.DS_Store'
echo "$ZIP"
