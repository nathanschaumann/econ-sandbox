// One seed, N years, in Node: the stats behind the HISTORY.md results tables. usage: node scripts/run-seed.js SEED YEARS OUT.json
const seed=+process.argv[2], years=+(process.argv[3]||20), file=process.argv[4];
const out = require('./load-sim.js')(`
newSim(${seed}); let bad=0, maxU=0, run=0, worst=0, emptyDays=0;
const money=()=>S.cit.reduce((s,c)=>s+c.cash,0)+S.firms.reduce((s,f)=>s+f.cash,0)+vaultTotal();
const A={w:0,cpi:0,bm:0,u:0,f:0,g:0,hl:0,own:0,p0:0,p1:0,n:0,bmn:0};
const mk=IND.map(()=>[]); let mkMax={v:0};
const sumC=k=>S.cit.reduce((s,c)=>s+(c[k]||0),0);
const d0=sumC('divs'), e0=sumC('earned'); const st0=S.startups, cl0=S.closures;
const HE={d:0,hl:0,em:0,emL:0,both:0,hlB:0,emB:0};
const b0=S.built, rb0=S.rebuilds||0, sl0=S.sales||0; let emptyLots=0; let SR0=null;
const fl={first:[0,0],second:[0,0],newer:[0,0]}; let ratDays=0; const BR={n:0,rate:0,lam:0,mid:0,sav:0,banks:0,eq0:0};
const L={m:[],b:[],c:[],f:[]}; let nM=S.loans.length,nB=S.bl.length,nC=S.cl.length; const ex={m:0,b:0,c:0,f:0};
const CP={}, BP={}, BCU={}, CR={days:0,staff:0,want:0,n:0}; const X={lease:0,own:0,vac:0,vd:0}; let suExpS=0; const SU=new Map(); let rejP0=S.blRejPeople||0; const fc0=S.foreclosures, bd0=S.bizDefaults||0, cd0=S.coDefaults||0, rej0=S.blRejected||0;
for (let d=1; d<=365*${years}; d++) {
  const ratE0=S.ratEma||0;
  if (d===365*(${years}-1)+1) { SR0=new Map(); for (const c of S.live) { const a=ageOf(c); if (c.job>=0&&a>=30&&a<60) SR0.set(c, [c.earned, c.cash+c.dep+stocksOf(c)+raValue(c)]); } }
  tick(); if (money()!==S.total) bad++;
  { const hl=S.hist.homeless.at(-1); let em=0, emL=0; for (const h of S.houses) if (!h.gone&&h.occ<0) { em++; if (h.ownerC>=0&&!h.fore) emL++; } HE.d++; HE.hl+=hl; HE.em+=em; HE.emL+=emL; if (hl>0&&em>0) { HE.both++; HE.hlB+=hl; HE.emB+=em; } }
  if ([365,730,1825,3650,7300].includes(d)) { CP[d]=S.hist.cpi.at(-1); BP[d]=S.mkt.bld/100; BCU[d]=isFinite(S.bcu)?S.bcu/100:null; }
  { const bs=openFirms(B); CR.days++; for (const f of bs) { CR.staff+=S.cit.filter(c=>c.job===f.id).length; CR.want+=f.crew||0; } CR.n+=bs.length; }
  for (const f of S.firms) { if (f.founded<=0 || f.g===BANK || f.ev0==null) continue; let e=SU.get(f.id); if(!e){ e={exS:f.ev0*(typeof suTrack==='function'?suTrack():1), ex:f.ev0, s0:f.totalSales, sales:0, wages:0, days:0, done:false, wear:(f.wear0||0)}; SU.set(f.id,e);} if(e.done) continue;
    if (f.closed || S.day-f.founded>=3*365) { e.done=true; continue; } e.days++; e.sales=f.totalSales-e.s0; if (S.day%params.payday===0 && f.wagesPaid!=null) e.wages+=f.wagesPaid; }
  if ((S.ratEma||0)>ratE0+1e-12) ratDays++;
  if (S.lots && S.lots.some(L=>L.biz)) { for (const L of S.lots) if (L.biz) { if (L.biz.occ>=0) { if (L.biz.of===L.biz.occ) X.own++; else X.lease++; } else if (L.biz.u>=0.05) X.vac++; } X.vd++; }
  { const used=new Set(S.houses.filter(h=>!h.gone).map(h=>h.lot)); let e=0; S.lots.forEach((L,i)=>{ if(!L.biz && !used.has(i)) e++; }); emptyLots+=e; }
  const emp=S.live.filter(c=>c.job>=0); const wf=S.live.filter(inWorkforce).length;
  const u=S.hist.unemp.at(-1)/Math.max(1,wf)*100; maxU=Math.max(maxU,u);
  if (u>20) { run++; worst=Math.max(worst,run);} else run=0;
  for (let g=0; g<NG; g++) if (!openFirms(g).length) { emptyDays++; break; }
  A.w+=emp.reduce((a,c)=>a+hourly(c,S.firms[c.job]),0)*HOURS_WEEK/Math.max(1,emp.length)/100;
  A.cpi+=S.hist.cpi.at(-1); const b=S.hist.bigmac.at(-1); if (b>0) { A.bm+=b; A.bmn++; }
  A.u+=u; A.f+=openFirms().length; A.g+=S.hist.gini.at(-1); A.hl+=S.hist.homeless.at(-1); A.own+=S.hist.own.at(-1); A.p0+=indPrice(0); A.p1+=indPrice(1); A.n++;
  // banks at their floor: can't fund a typical mortgage (80% of the market price) from their own vault above the reserve and within the equity minimum
  const amt=0.8*S.mkt.price; const bs=bankList().sort((x,y)=>x.id-y.id);
  BR.banks+=bs.length; for (const bk of bs) { BR.n++; BR.rate+=bk.rate; BR.lam+=bk.lam||0; BR.mid+=bk.rq.mid; BR.sav+=bk.sav; if (bk.eq<=CAP_REQ*bookOf(bk).L) BR.eq0++; }
  bs.forEach((bk,i)=>{ const k=bookOf(bk); const at=!(bk.res-amt>=RESERVE*k.D && bk.eq>=CAP_REQ*(k.L+amt)); const key=i===0&&bk.id===BANK?'first':(bk.name||'').startsWith('Second')?'second':'newer'; fl[key][0]+=at?1:0; fl[key][1]++; });
  for (; nM<S.loans.length; nM++) { const l=S.loans[nM]; if (l.rep) continue; const c=S.cit[l.ci], inc=c.inc/INC_DAYS*30-depsOf(c)*30*(cents(indPrice(0))+cents(indPrice(1))); L.m.push([l.rate, inc>0?l.pay/inc:9, l.pd??null, l.amt]); }
  for (; nB<S.bl.length; nB++) { const l=S.bl[nB]; if (l.mm) { L.f.push([l.rate, null, l.pd??null, l.amt]); continue; } const c=S.cit[l.ci], inc=c.inc/INC_DAYS*30; L.b.push([l.rate, inc>0?l.pay/inc:9, l.pd??null, l.amt, l.buy?1:0]); }   // (a market maker's fund's loans: their own line)
  for (; nC<S.cl.length; nC++) { const l=S.cl[nC]; L.c.push([l.rate, null, l.pd??null, l.amt]); }
  ex.m+=S.loans.reduce((a,l)=>a+!l.closed,0)/365; ex.b+=S.bl.reduce((a,l)=>a+(!l.closed&&!l.mm),0)/365; ex.f+=S.bl.reduce((a,l)=>a+(!l.closed&&!!l.mm),0)/365; ex.c+=S.cl.reduce((a,l)=>a+!l.closed,0)/365;
  if (d%7===0) for (const f of openFirms()) { if (f.g===BANK||f.g===B||!(f.hr>0)) continue; const up=unitPay(f,f.hr); if (!(up>0&&isFinite(up))) continue; const m=f.price*100/up; mk[f.g].push(m); if (f.qd>0.5 && m>mkMax.v) mkMax={v:m,g:IND[f.g].id,day:S.day,n:openFirms(f.g).length}; }
}
let laid=0; for (const f of S.firms) laid+=f.laidOff;
const med=a=>{a=a.slice().sort((x,y)=>x-y); return a.length?a[a.length>>1]:null;};
const r={}; for (const k of ['w','cpi','u','f','g','hl','own','p0','p1']) r[k]=A[k]/A.n; r.bm=A.bm/Math.max(1,A.bmn);
const dv=sumC('divs')-d0, ea=sumC('earned')-e0;
const su=[...SU.values()].filter(e=>e.done); const real=e=>(e.sales-e.wages-e.wear*e.days)/(3*365)*30;
const gr=S.hist.gdpReal; const gdpPc = gr ? gr.slice(-365).reduce((a,b)=>a+b,0)/Math.min(365,gr.length)*365/S.live.length/100 : null;
const SR=[]; if (SR0) for (const [c,[e0,m0]] of SR0) { if (c.dead||c.job<0) continue; const de=c.earned-e0; if (de>0) SR.push(+((c.cash+c.dep+stocksOf(c)+raValue(c)-m0)/de).toFixed(3)); }
const ad=S.live.filter(c=>!isMinor(c));
const LH=S.houses.filter(h=>!h.gone), NB=S.houses.filter(h=>h.spec), bl=new Map(); for (const h of NB) if (h.apt) bl.set(h.bldg,(bl.get(h.bldg)||0)+1);
const HM={homes20:LH.length, apts20:LH.filter(h=>h.apt).length, bldgs20:new Set(LH.filter(h=>h.apt).map(h=>h.bldg)).size, newH:NB.filter(h=>!h.apt).length, newA:NB.filter(h=>h.apt).length, newBldgs:bl.size, bed:[0,1,2,3,4].map(b=>NB.filter(h=>h.bed===b).length), q:[0,1,2,3].map(q=>NB.filter(h=>h.q===q).length), per:[...bl.values()]};
const PV=(()=>{ const fv=stockFund(); let p=0,v=0; for (const f of openFirms()) if (f.g!==BANK && fv[f.id]>1) { p+=f.shares*f.sp; v+=f.shares*fv[f.id]; } return v>0?p/v:null; })();   // share prices against what the shares are worth (fundPS), all businesses, at the end
return {seed:${seed}, PV, idx:S.idx, HM, HE, sold:S.sold||null, lets:S.lets||null, ret:{n:S.retN||0, sum:S.retSum||0, ages:S.retAges||[], push:S.retPush||0, n65:ad.filter(c=>ageOf(c)>=65).length, w65:ad.filter(c=>ageOf(c)>=65&&!c.retired).length, n70:ad.filter(c=>ageOf(c)>=70).length, w70:ad.filter(c=>ageOf(c)>=70&&!c.retired).length, plans:ad.filter(c=>!c.retired&&c.planAge!=null).map(c=>c.planAge), sr:SR, old:S.live.filter(c=>!c.retired&&!isMinor(c)&&ageOf(c)>=70).length, oldWork:S.live.filter(c=>c.job>=0&&ageOf(c)>=70).length, walk:S.walkaways||0}, CP, BP, BCU, CR, builtYr:(S.built-b0)/${years}, rebuiltYr:((S.rebuilds||0)-rb0)/${years}, salesYr:((S.sales||0)-sl0)/${years}, emptyLots:emptyLots/(365*${years}), X:{leaseShare: X.lease/Math.max(1,X.lease+X.own), vacant: X.vac/Math.max(1,X.vd)}, gdpPc, rejP:(S.blRejPeople||0)-rejP0, su:{n:su.length, expS:su.reduce((a,e)=>a+e.exS,0), exp:su.reduce((a,e)=>a+e.ex,0), real:su.reduce((a,e)=>a+real(e),0), ratios:su.map(e=>e.ex>0?real(e)/e.ex:null).filter(x=>x!=null), open:su.map(e=>e.ex>0&&e.days>=30?(e.sales-e.wages-e.wear*e.days)/e.days*30/e.ex:null).filter(x=>x!=null), closed3:su.filter(e=>e.days<3*365-1).length}, repL:S.repLoans||0, repLent:S.repLent||0, repDecl:S.repDeclined||0, cond:S.houses.filter(h=>!h.gone).reduce((a,h)=>a+h.cond,0)/Math.max(1,S.houses.filter(h=>!h.gone).length), bad, maxU, worst, emptyDays, ...r, own20:S.hist.own.at(-1), hl20:S.hist.homeless.at(-1), profShare: dv/(dv+ea), laidYr: laid/${years}, payYr:(S.payLayoffs||0)/${years}, missYr:(S.payShorts||0)/${years}, startYr:(S.startups-st0)/${years}, closeYr:(S.closures-cl0)/${years}, mk: mk.map(med), mkMax, one20: IND.filter((x,g)=>g!==BANK&&openFirms(g).length===1).length, mk20: Math.max(0,...openFirms().filter(f=>f.g!==BANK&&f.g!==B&&f.hr>0&&f.qd>0.5).map(f=>{const up=unitPay(f,f.hr); return up>0&&isFinite(up)?f.price*100/up:0;})),
  fl, ratDays, BR, L, ex, def:{m:S.foreclosures-fc0, b:(S.bizDefaults||0)-bd0, c:(S.coDefaults||0)-cd0}, rej:(S.blRejected||0)-rej0, fails:S.bankFails||0, why:(S.bankLog||[]).reduce((a,e)=>{a[e.why]=(a[e.why]||0)+1;return a;},{}), banks:bankList().length};
`);
require('fs').writeFileSync(file, JSON.stringify(out));
