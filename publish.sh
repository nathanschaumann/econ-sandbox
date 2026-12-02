#!/bin/sh
# Copy the app and its design log to the public site repo and push (this updates nschaumann.com/econ-sandbox/).
set -e
src="$(cd "$(dirname "$0")" && pwd)"
dst="$src/../../Public/econ-sandbox"
cp "$src/index.html" "$src/DECISIONS.md" "$dst/"
cd "$dst"
git add -A
git diff --cached --quiet && { echo "nothing new to publish"; exit 0; }
git commit -qm "Update from econ-sandbox $(cd "$src" && git rev-parse --short HEAD)"
git push -q origin main
echo "published"
