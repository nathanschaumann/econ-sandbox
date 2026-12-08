#!/bin/bash
# Stamps index.html's links to style.css, sim.js and ui.js with a hash of their contents (?v=...), so a browser never
# runs a cached old script next to a new one after a deploy (the host caches scripts for hours, the page for minutes).
# Run by the git pre-commit hook; safe to run by hand.
cd "$(dirname "$0")/.." || exit 1
for f in style.css sim.js ui.js; do
  v=$(shasum "$f" | cut -c1-10)
  sed -i '' -E "s#(href|src)=\"$f(\?v=[0-9a-f]*)?\"#\1=\"$f?v=$v\"#" index.html
done
git add index.html 2>/dev/null || true
