#!/bin/bash
# Headless-Chrome self-test at 1280x800 and 1680x1050. Prints ALL PASS or the failing checks per size.
# usage: scripts/selftest.sh [path/to/index.html]   (default: this repo's index.html)
#   ONLY=key1,key2 scripts/selftest.sh   runs just the sections that set those result keys (fast, for iterating)
#   SIZES=1280,800 scripts/selftest.sh   one size only;  RAW=file saves the last raw result JSON
# Chrome rules: own temp profile (deleted on exit), muted, only our own PID is ever killed. Never pkill/killall Chrome.
cd "$(dirname "$0")/.." || exit 1
PAGE="$(cd "$(dirname "${1:-index.html}")" && pwd)/$(basename "${1:-index.html}")"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
D=$(mktemp -d); P=; W=
trap '[ -n "$P" ] && kill "$P" 2>/dev/null; [ -n "$W" ] && kill "$W" 2>/dev/null; rm -rf "$D"' EXIT INT TERM
rc=0
for size in ${SIZES:-1280,800 1680,1050}; do
  t0=$(date +%s)
  "$CHROME" --headless=new --mute-audio --disable-gpu --no-first-run --no-default-browser-check \
    --user-data-dir="$D/p$size" --window-size=$size --virtual-time-budget=900000 \
    --dump-dom "file://$PAGE#selftest${ONLY:+=$ONLY}" > "$D/out.html" 2>/dev/null &
  P=$!
  # Watchdog: kills Chrome after 2 hours (one size of the full suite takes ~73 min). Its sleep is its own child, killed with it (a TERM trap), and it writes to
  # /dev/null, so a leftover sleep can't hold a pipe open ("selftest.sh | tail" used to wait the full 15 minutes).
  ( exec >/dev/null 2>&1; sleep 7200 & s=$!; trap 'kill $s 2>/dev/null; exit 0' TERM; wait $s; kill "$P" ) & W=$!
  wait "$P"; P=; kill "$W" 2>/dev/null; wait "$W" 2>/dev/null; W=
  secs=$(( $(date +%s) - t0 ))
  python3 - "$D/out.html" "$size" "$secs" "${RAW:-}" <<'PY' || rc=1
import re, html, json, sys
f, size, secs, raw = sys.argv[1:]
s = open(f, encoding="utf-8", errors="replace").read()
m = re.search(r'<pre id="selftest"[^>]*>(.*?)</pre>', s, re.S)
t = html.unescape(m.group(1)).strip() if m else ""
if raw: open(raw, "w").write(t)
head = f"{size.replace(',', 'x')} ({secs}s):"
if not t: print(head, "NO RESULT (page did not finish or crashed)"); sys.exit(1)
if t.startswith("ALL PASS"): print(head, "ALL PASS"); sys.exit(0)
if t.startswith("FAIL"):
    j = json.loads(t[t.index("{"):]) if "{" in t else {}
    bad = [k for k, v in j.items() if v is False or (isinstance(v, list) and v)]
    print(head, "FAIL", ", ".join(bad))
    for k in bad:
        if isinstance(j[k], list): print("   ", k, json.dumps(j[k])[:300])
    sys.exit(1)
print(head, t[:1500]); sys.exit(1)
PY
done
exit $rc
