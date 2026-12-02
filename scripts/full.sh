#!/bin/bash
# Full check before finishing: 16 seeds x 20 years in Node, 4 at a time (~35 min; each ~150 MB), then the whole
# DECISIONS.md results table. Raw per-seed JSON stays in OUTDIR (default: a temp dir, deleted afterwards).
# usage: scripts/full.sh [years] [outdir]
cd "$(dirname "$0")" || exit 1
Y=${1:-20}
if [ -n "$2" ]; then O="$2"; mkdir -p "$O"; rm -f "$O"/*.json "$O/err.txt"; else O=$(mktemp -d); trap 'rm -rf "$O"' EXIT; fi
t0=$(date +%s)
for s in $(seq 1 16); do   # at most 4 at a time
  while [ "$(jobs -rp | wc -l)" -ge 4 ]; do sleep 1; done
  timeout 3600 node --no-warnings run-seed.js "$s" "$Y" "$O/$s.json" 2>>"$O/err.txt" &
done; wait
[ -s "$O/err.txt" ] && { echo "ERRORS:"; head -20 "$O/err.txt"; }
node summarize.js "$O" "$Y"
echo "($(( $(date +%s) - t0 ))s)"
