// Runs selftest.js sections in Node (no browser), for the sections that don't measure the page layout.
// usage: node scripts/selftest-node.js key1,key2   -> prints the same result text the page puts in <pre id="selftest">
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..") + "/";
const keys = process.argv[2] || "";
const stub = "const __st=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:__st,apply:()=>__st}); const tCit=__st,tInd=__st,tHome=__st,setTab=()=>{}; let __out=''; const document={getElementById:()=>({set textContent(v){__out=v;}}),documentElement:{scrollHeight:0,clientHeight:1,scrollWidth:0,clientWidth:1}}; const location={hash:'#selftest=" + keys + "'}; const setTimeout=fn=>fn(); function reset(seed){ newSim(Math.max(1,Math.floor(+seed||1))); }\n";
const code = fs.readFileSync(R + "sim.js", "utf8") + "\n" + stub + fs.readFileSync(R + "selftest.js", "utf8") + "\nreturn __out;";
console.log(new Function(code)());
