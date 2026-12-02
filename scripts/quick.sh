#!/bin/bash
# Quick health check while iterating: 4 seeds x 5 years in Node, 4 at a time. ~1 minute.
# Prints collapses, unemployment, CPI, homeless, owners, loan rates, startups, and whether money adds up every day.
# usage: scripts/quick.sh [years]
cd "$(dirname "$0")" || exit 1
Y=${1:-5}; O=$(mktemp -d); trap 'rm -rf "$O"' EXIT
t0=$(date +%s)
for s in 1 2 3 4; do   # at most 4 at a time
  while [ "$(jobs -rp | wc -l)" -ge 4 ]; do sleep 1; done
  timeout 600 node --no-warnings run-seed.js "$s" "$Y" "$O/$s.json" 2>>"$O/err.txt" &
done; wait
[ -s "$O/err.txt" ] && { echo "ERRORS:"; head -20 "$O/err.txt"; }
node summarize.js "$O" "$Y" --short
echo "($(( $(date +%s) - t0 ))s)"
