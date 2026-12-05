#!/bin/bash
# The full self-test, fast: every section in its own headless Chrome, JOBS at a time (default 4, ~1 GB each), at
# 1280x800; the page-layout section (the only one that depends on window size) also at 1680x1050.
# Same checks as `scripts/selftest.sh` with no ONLY, which runs them one after another at both sizes (~2.5 h).
# usage: scripts/selftest-all.sh            prints one line per section, then ALL PASS or the failing sections
cd "$(dirname "$0")/.." || exit 1
O=$(mktemp -d); trap 'rm -rf "$O"' EXIT
keys=$(python3 -c "import re;print('\n'.join(re.findall(r'\n  sec\(\[\"(\w+)\"', open('selftest.js').read())))")
t0=$(date +%s)
{ echo "$keys" | sed 's/$/ 1280,800/'; echo "deterministic 1680,1050"; } |
  xargs -P "${JOBS:-4}" -L 1 sh -c 'ONLY=$0 SIZES=$1 scripts/selftest.sh > "'"$O"'/$0.$1" 2>&1; echo "$(tail -n +1 "'"$O"'/$0.$1" | head -3 | tr "\n" " ") [$0]"'
echo "total $(( $(date +%s) - t0 ))s"
if grep -L "ALL PASS" "$O"/* | grep -q .; then echo "FAIL:"; for f in $(grep -L "ALL PASS" "$O"/*); do echo "--- $(basename "$f")"; cat "$f"; done; exit 1; fi
echo "ALL PASS"
