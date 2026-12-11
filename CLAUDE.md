# Econ Sandbox

A small-town economy simulation in the browser (served at nschaumann.com/econ-sandbox by GitHub Pages straight from this repo's main branch, github.com/nathanschaumann/econ-sandbox, public).
index.html links its scripts and CSS with `?v=<content hash>` so browsers never mix a cached old script with a new one (scripts are cached 4 h). `scripts/stamp-assets.sh` updates them; the local pre-commit hook (`.git/hooks/pre-commit`, not in the repo) runs it, so recreate that hook in a fresh clone.

## Files
- `index.html` — markup only; loads `style.css`, `sim.js`, `ui.js`.
- `sim.js` — the model (`const IND` … `topWant`). No DOM. Loads as a classic browser script and in Node
  (`scripts/load-sim.js`: `require('./scripts/load-sim.js')('newSim(1); …; return S.hist')`; `SIM=path` swaps the file).
- `ui.js` — formatting, charts, tables, map, controls, boot. Inserts `selftest.js` only when the hash has `selftest`.
- `selftest.js` — the self-test; each check is `sec(keys, fn)`, isolated from the others.
- `RULES.md` — the rules as they stand, and why, by topic, plus open problems. Read the topic you're touching before
  changing a rule; when a rule changes, revise it there in place in the same commit (never append dated entries).
- `HISTORY.md` — how each rule came about (rounds, traces, result tables). Optional reading; a short dated note may be
  appended.
- `SPEC.md` — the original one-page spec (history).

## Checks
- `scripts/quick.sh` — 4 seeds × 5 years in Node (~20 s): collapses, unemployment, CPI, homeless, owners, loan rates,
  startups, money adds up. Iterate with this.
- `scripts/full.sh [years] [outdir]` — 16 seeds × 20 years, 4 at a time (~35 min): the results tables in HISTORY.md.
- `scripts/selftest.sh [page]` — headless Chrome at 1280×800 and 1680×1050; prints ALL PASS or the failing checks.
  `ONLY=key1,key2` runs just those sections (seconds); `SIZES=1280,800` one size; `RAW=file` keeps the JSON.

## Rules
- Money adds up exactly, in integer cents: pocket cash + business tills + bank vaults = `S.total` every day.
  No money is created or destroyed (Nathan: no central bank, no bank money creation).
- Determinism: same seed, same run. `newSim` sets `S = null` first. New randomness gets its own stream.
- Judge the self-test in Chrome (Chrome and Node round some Math functions differently; long runs diverge).
- Self-test fixtures build the case they test directly and run only the days needed; never fish a business or
  person out of a long random run, and never loosen a check that describes intended behaviour.
- Testing budget (Nathan, 2026-12-04: "way too long running tests"; then "just do a single town for 10 years for your
  tests. I'll run the longer tests myself"):
  - Self-checks (Nathan, 2026-12-05: "less self-checks"): per round, run only the one or two checks that directly
    test the code you changed, once, at the end. No re-running whole sections or earlier rounds' checks.
  - Our longest test is ONE town for 10 years (`node scripts/run-seed.js <seed> 10 <out.json>`, then summarize.js, or a
    load-sim.js trace), plus `ONLY=<check>` self-checks for the areas touched. quick.sh is fine for a fast sanity check.
  - Never run full.sh or any multi-town 20-year test; Nathan runs those himself. Don't wait on anything long.
  - Self-checks are low priority (Nathan, 2026-12-06: "I don't care very much about checks"): never spend a round
    fixing checks or hold a publish for them; only a failure showing the live sim breaks is worth raising.
  - The full self-test runs only right before going live (merging to main): `scripts/selftest-all.sh` (~17 min:
    each section in its own headless Chrome, 4 at a time; the layout section at both sizes). `scripts/selftest-node.js
    <key>` runs one section in Node, without a browser (sections that touch the page fail there).
- One repo, one site (Nathan, 2026-12-04): pushing main IS publishing; there is no separate site copy or publish
  script. Merge to main only what should be live.
- Merging (Nathan, 2026-12-11: "stop asking me for permission to merge"): when work is done and checked, merge it to
  main without asking.
- Chrome in scripts: own `mktemp -d` profile removed on exit, `--mute-audio`, kill only its own PID; never pkill/killall.
