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

# Load the env file into the build's environment (Node's --env-file isn't
# passed on to Next's build workers).
python3 -I - "$ENV_FILE" <<'EOF'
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
zip -qr -y "$ZIP" . -x 'node_modules/*' -x '.env*' -x '*.DS_Store'
echo "$ZIP"
