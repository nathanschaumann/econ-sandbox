#!/bin/sh
# Copy the app and its design log to the public site repo and push (this updates nschaumann.com/econ-sandbox/).
# Every file the page needs is listed here; the script tags get ?v=<commit> so visitors never mix old and new files.
set -e
src="$(cd "$(dirname "$0")" && pwd)"
dst="$src/../../Public/econ-sandbox"
v="$(cd "$src" && git rev-parse --short HEAD)"
cp "$src/sim.js" "$src/ui.js" "$src/selftest.js" "$src/style.css" "$src/DECISIONS.md" "$dst/"
sed -e "s#href=\"style.css\"#href=\"style.css?v=$v\"#" -e "s#src=\"sim.js\"#src=\"sim.js?v=$v\"#" -e "s#src=\"ui.js\"#src=\"ui.js?v=$v\"#" "$src/index.html" > "$dst/index.html"
sed -i '' "s#s.src = \"selftest.js\"#s.src = \"selftest.js?v=$v\"#" "$dst/ui.js"
cd "$dst"
git add -A
git diff --cached --quiet && { echo "nothing new to publish"; exit 0; }
git commit -qm "Update from econ-sandbox $v"
git push -q origin main
echo "published"
