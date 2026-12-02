// Load sim.js in Node. Two ways:
//   const run = require('./scripts/load-sim.js');  run('newSim(1); for (let d=0; d<100; d++) tick(); return S.hist.cpi.at(-1);')
//     -> runs sim.js plus your code in one fresh function scope (every call is an independent sim copy) and returns its result.
//   run.api() -> { newSim, tick, S: () => S, IND, params, ... } handles into one fresh copy, for interactive use.
// sim.js is a classic browser script (globals); it reads localStorage only inside try/catch, so Node gets the default params.
const fs = require('fs'), path = require('path');
const SRC = process.env.SIM || path.join(__dirname, '..', 'sim.js');
const code = () => fs.readFileSync(SRC, 'utf8');
function run(extra) { return new Function(code() + '\n' + extra)(); }
run.api = () => run('return { newSim, tick, S: () => S, setS: v => { S = v; }, IND, params, NG, BANK };');
module.exports = run;
