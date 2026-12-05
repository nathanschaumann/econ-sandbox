# Econ Sandbox

A small-town economy simulation in the browser (served at nschaumann.com/econ-sandbox via publish.sh).

## Files
- `index.html` — markup only; loads `style.css`, `sim.js`, `ui.js`.
- `sim.js` — the model (`const IND` … `topWant`). No DOM. Loads as a classic browser script and in Node
  (`scripts/load-sim.js`: `require('./scripts/load-sim.js')('newSim(1); …; return S.hist')`; `SIM=path` swaps the file).
- `ui.js` — formatting, charts, tables, map, controls, boot. Inserts `selftest.js` only when the hash has `selftest`.
- `selftest.js` — the self-test; each check is `sec(keys, fn)`, isolated from the others.
- `DECISIONS.md` — current rules and why, by topic, plus the latest 16-seed table and open questions. Read the
  topic you're touching before changing a rule; update it in the same commit.
- `SPEC.md` — the original one-page spec (history).

## Checks
- `scripts/quick.sh` — 4 seeds × 5 years in Node (~20 s): collapses, unemployment, CPI, homeless, owners, loan rates,
  startups, money adds up. Iterate with this.
- `scripts/full.sh [years] [outdir]` — 16 seeds × 20 years, 4 at a time (~35 min): the DECISIONS.md results table.
- `scripts/selftest.sh [page]` — headless Chrome at 1280×800 and 1680×1050; prints ALL PASS or the failing checks.
  `ONLY=key1,key2` runs just those sections (seconds); `SIZES=1280,800` one size; `RAW=file` keeps the JSON.

## Rules
- Money adds up exactly, in integer cents: pocket cash + business tills + bank vaults = `S.total` every day.
  No money is created or destroyed (Nathan: no central bank, no bank money creation).
- Determinism: same seed, same run. `newSim` sets `S = null` first. New randomness gets its own stream.
- Judge the self-test in Chrome (Chrome and Node round some Math functions differently; long runs diverge).
- Self-test fixtures build the case they test directly and run only the days needed; never fish a business or
  person out of a long random run, and never loosen a check that describes intended behaviour.
- Testing budget (Nathan, 2026-12-04: "way too long running tests"; a day went ~7¾ h testing vs ~4½ h changing):
  - While working: quick.sh only, plus `ONLY=<check>` self-checks for the areas touched. Never wait on anything longer.
  - full.sh never blocks work: freeze a copy (`cp sim.js $SCRATCH/sim-<commit>.js`) and run
    `SIM=$SCRATCH/sim-<commit>.js scripts/full.sh 20 <outdir>` in the background, then keep editing. One per round at
    most; skip it for small changes. Put its table in DECISIONS.md when it lands.
  - The full two-size self-test runs only right before going live (merging to main), not every round.
- publish.sh (copies every page file + DECISIONS.md to ../../Public/econ-sandbox, one commit/push, updates the live
  site) runs only after merging to main.
- Chrome in scripts: own `mktemp -d` profile removed on exit, `--mute-audio`, kill only its own PID; never pkill/killall.
