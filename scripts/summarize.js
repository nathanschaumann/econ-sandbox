// Summarise scripts/run-seed.js output. usage: node scripts/summarize.js DIR YEARS [--short]
const fs=require('fs'), d=process.argv[2], YRS=+(process.argv[3]||20); const R=fs.readdirSync(d).filter(n=>/^\d+\.json$/.test(n)).map(n=>JSON.parse(fs.readFileSync(d+"/"+n))).sort((a,b)=>a.seed-b.seed);
const IND=['farm','util','build','health','tex','transit','rest','mfg','edu','ent','repair','bank'];
const f1=x=>x==null||isNaN(x)?'-':x.toFixed(1), f2=x=>x==null||isNaN(x)?'-':x.toFixed(2);
for (const r of R) console.log('seed',r.seed,'bad',r.bad,'maxU',f1(r.maxU),'run>20%',r.worst,'emptyDays',r.emptyDays,'mkMax',f2(r.mkMax.v),r.mkMax.g,'(n='+r.mkMax.n+')','banks',r.banks,'fails',r.fails);
const m=k=>R.reduce((s,r)=>s+r[k],0)/R.length;
const HMline=()=>{ const H=R.filter(r=>r.HM).map(r=>r.HM); if(!H.length) return null; const sm=k=>H.reduce((a,h)=>a+h[k],0), arr=k=>H.reduce((a,h)=>a.map((x,i)=>x+h[k][i]),H[0][k].map(()=>0)), per=H.flatMap(h=>h.per).sort((a,b)=>a-b);
  return 'homes yr'+YRS+' '+(sm('homes20')/H.length).toFixed(1)+' (apartments '+(sm('apts20')/H.length).toFixed(1)+' in '+(sm('bldgs20')/H.length).toFixed(1)+' buildings) | builders put up: houses '+sm('newH')+', apartments '+sm('newA')+' in '+sm('newBldgs')+' buildings (per building: median '+(per.length?per[per.length>>1]:'-')+', max '+(per.length?per.at(-1):'-')+') | bedrooms 0-4 '+arr('bed').join('/')+' | quality B/S/G/L '+arr('q').join('/'); };
if (process.argv[4]==='--short') {
  const avgRate=k=>{const a=R.flatMap(r=>r.L[k]||[]); return a.length?(a.reduce((s,x)=>s+x[0],0)/a.length).toFixed(2)+'% (n='+a.length+')':'-';};
  console.log('seeds',R.length,'x',YRS,'yrs | collapses (>=180 days over 20% unemployed):',R.filter(r=>r.worst>=180).length,'| money adds up:',R.every(r=>r.bad===0)?'yes, every day':'NO ('+R.reduce((a,r)=>a+r.bad,0)+' bad days)');
  console.log('unemployment',f2(m('u'))+'% (worst day',f1(Math.max(...R.map(r=>r.maxU)))+'%) | CPI',f1(m('cpi')),'| homeless',f2(m('hl')),'| owners',f1(m('own'))+'%','(end',f1(m('own20'))+'%)');
  console.log('loan rates: mortgages',avgRate('m'),'| founders',avgRate('b'),'| companies',avgRate('c'),'| funds',avgRate('f'),'| startups/yr',f2(m('startYr')),'closures/yr',f2(m('closeYr')),'| bank failures/seed',f1(m('fails')));
  console.log('homes built/yr',f2(m('builtYr')),'(rebuilds',f2(m('rebuiltYr'))+') | home sales/yr',f1(m('salesYr')),'| empty lots (avg)',f1(m('emptyLots')),'| real GDP/person yr'+YRS+' $',(R.reduce((a,r)=>a+(r.gdpPc||0),0)/R.length).toFixed(0),'| share price/value yr'+YRS,R[0].PV!=null?f2(m('PV')):'-','| stock index',R[0].idx!=null?f1(m('idx')):'-');
  { const l=HMline(); if (l) console.log(l); }
  process.exit(0);
}
console.log('n',R.length,'collapses(>=180d over 20%)',R.filter(r=>r.worst>=180).length,'money bad days',R.reduce((a,r)=>a+r.bad,0));
console.log('wage$',m('w').toFixed(0),'CPI',f1(m('cpi')),'hoursBasket',f1(m('bm')),'unemp%',f2(m('u')),'firms',f1(m('f')),'gini',m('g').toFixed(3),'homeless',f2(m('hl')),'(yr20',f1(m('hl20'))+')','own%',f1(m('own')),'(yr20',f1(m('own20'))+')');
console.log('groceries$',f1(m('p0')),'utilities$',f1(m('p1')),'profShare%',(100*m('profShare')).toFixed(1));
console.log('layoffs/yr',f1(m('laidYr')),'payroll',f1(m('payYr')),'missedPayrolls/yr',f1(m('missYr')),'startups/yr',f2(m('startYr')),'closures/yr',f2(m('closeYr')),'refused founders',f1(m('rej')/YRS),'/yr');
const mk=IND.map((n,g)=>{const v=R.map(r=>r.mk[g]).filter(x=>x!=null).sort((a,b)=>a-b); return v.length? n+' '+v[v.length>>1].toFixed(2):null}).filter(Boolean);
console.log('markups (median of seed medians):',mk.join(', '));
const top=R.map(r=>r.mkMax).sort((a,b)=>b.v-a.v)[0]; console.log('highest markup',f2(top.v),top.g,'day',top.day,'firms in industry',top.n);
if (R[0].one20!=null) console.log('yr-end: industries with one seller avg',(R.reduce((a,r)=>a+r.one20,0)/R.length).toFixed(2),'| highest markup at yr end',f2(Math.max(...R.map(r=>r.mk20||0))),'| median of seeds highest markup (run)',f2(R.map(r=>r.mkMax.v).sort((a,b)=>a-b)[R.length>>1]));
const fl=k=>{let a=0,b=0; for(const r of R){a+=r.fl[k][0]; b+=r.fl[k][1];} return b?(100*a/b).toFixed(0)+'% of '+b+' bank-days':'-';};
console.log('at floor: first',fl('first'),'| second',fl('second'),'| newer',fl('newer'),'| days with a borrower turned away at every bank',(m('ratDays')/YRS/3.65).toFixed(0)+'%');
for (const k of ['m','b','c','f']) {
  const all=R.flatMap(r=>r.L[k]||[]); if (k==='f'&&!all.length) continue; const ex=R.reduce((a,r)=>a+(r.ex[k]||0),0), def=R.reduce((a,r)=>a+(r.def[k]||0),0);
  const avg=a=>a.length?(a.reduce((s,x)=>s+x[0],0)/a.length).toFixed(2)+'% (n='+a.length+')':'-';
  const bands=k==='c'||k==='f'?'':[[0,.2],[.2,.35],[.35,.6],[.6,99]].map(([lo,hi])=>'pay/inc '+lo+'-'+(hi>9?'+':hi)+': '+avg(all.filter(x=>x[1]>=lo&&x[1]<hi))).join(' | ');
  const pb=all.some(x=>x[2]!=null)?[[0,.02],[.02,.05],[.05,.15],[.15,.4],[.4,9]].map(([lo,hi])=>'PD '+lo+'-'+hi+': '+avg(all.filter(x=>x[2]!=null&&x[2]>=lo&&x[2]<hi))).join(' | '):'';
  console.log({m:'MORTGAGES',b:'FOUNDER LOANS',c:'COMPANY LOANS',f:'FUND LOANS (market makers)'}[k],'made',all.length,'avg',avg(all),'defaults/loan-yr',(def/Math.max(1e-9,ex)).toFixed(3),'('+def+' in '+ex.toFixed(0)+' loan-yrs)');
  if (bands) console.log('   by pay/income:',bands); if (pb) console.log('   by bank PD:',pb);
}
{const B=R.reduce((a,r)=>{for(const k in r.BR)a[k]=(a[k]||0)+r.BR[k];return a;},{}); console.log('banks: avg open',(B.banks/R.length/(365*YRS)).toFixed(2),'| per bank-day avg rate',(B.rate/B.n).toFixed(2),'lam',(B.lam/B.n).toFixed(2),'base',(B.mid/B.n).toFixed(2),'sav',(B.sav/B.n).toFixed(2),'| equity at/below minimum',(100*B.eq0/B.n).toFixed(0)+'%','| failures',R.reduce((a,r)=>a+r.fails,0)/R.length);}

const med=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?a[a.length>>1]:null;};
if (R[0].CP) { console.log('CPI path (mean of seeds): '+[365,730,1825,3650,7300].map(d=>'yr'+(d/365)+' '+(R.reduce((a,r)=>a+(r.CP[d]||0),0)/R.length).toFixed(0)).join(' | '));
 if (R[0].BP) { const pth=k=>[365,730,1825,3650,7300].map(d=>{const v=R.map(r=>r[k][d]).filter(x=>x!=null); return 'yr'+(d/365)+' '+(v.length?(v.reduce((a,b)=>a+b,0)/v.length/1000).toFixed(0)+'k':'-');}).join(' | ');
  console.log('construction quote $/unit (mean of seeds): '+pth('BP')); console.log('lowest crew cost $/unit (mean of seeds): '+pth('BCU'));
  const C=R.reduce((a,r)=>({d:a.d+r.CR.days,s:a.s+r.CR.staff,w:a.w+r.CR.want,n:a.n+r.CR.n}),{d:0,s:0,w:0,n:0}); console.log('builders: open',(C.n/C.d).toFixed(2),'| workers per builder',(C.s/C.n).toFixed(2),'| crew wanted per builder',(C.w/C.n).toFixed(2),'| construction workers in all',(C.s/C.d).toFixed(2)); }
 console.log('founders refused: people/yr',(m('rejP')/YRS).toFixed(1),'| refusals/yr',(m('rej')/YRS).toFixed(0));
 const n=R.reduce((a,r)=>a+r.su.n,0), ex=R.reduce((a,r)=>a+r.su.exp,0), re=R.reduce((a,r)=>a+r.su.real,0), rat=R.flatMap(r=>r.su.ratios), cl=R.reduce((a,r)=>a+r.su.closed3,0);
 console.log('startups (3 yrs or closed): n',n,'closed within 3y',cl,'| expected $/month',(ex/n/100).toFixed(0),'realised',(re/n/100).toFixed(0),'| sum realised/expected',(re/ex).toFixed(2),'median ratio',(med(rat)||0).toFixed(2));
 { const o=R.flatMap(r=>r.su.open||[]); if (o.length) console.log('   while open (a month of running, not counting months after closing): median realised/expected',(med(o)||0).toFixed(2),'n',o.length); }
 console.log('repairs: loans/seed',m('repL').toFixed(0),'lent $/seed',(m('repLent')/100).toFixed(0),'declined for cost/seed',m('repDecl').toFixed(0),'avg home condition yr'+YRS,m('cond').toFixed(1)); }

console.log('homes built/yr',f2(m('builtYr')),'(rebuilds',f2(m('rebuiltYr'))+') | home sales/yr',f1(m('salesYr')),'| empty lots (avg)',f1(m('emptyLots')));
{ const l=HMline(); if (l) console.log(l); }
{ const H=R.filter(r=>r.HE).map(r=>r.HE); if (H.length) { const sm=k=>H.reduce((a,h)=>a+h[k],0), sd=(r,k)=>r[k]?r[k]:{n:0,days:0,drop:0,pdrop:0}, agg=k=>R.reduce((a,r)=>{const x=sd(r,k); return {n:a.n+x.n,days:a.days+x.days,drop:a.drop+x.drop,pdrop:a.pdrop+(x.pdrop||0)};},{n:0,days:0,drop:0,pdrop:0}), S1=agg('sold'), L1=agg('lets');
  console.log('time to sell (avg days listed)',S1.n?(S1.days/S1.n).toFixed(0):'-','| ask at sale vs first ask',S1.n?(100*Math.exp(S1.drop/S1.n)).toFixed(0)+'%':'-','(price',S1.n?(100*Math.exp(S1.pdrop/S1.n)).toFixed(0)+'%)':'-)','n',S1.n,'| time to rent (avg days empty)',L1.n?(L1.days/L1.n).toFixed(0):'-','| rent at letting vs first ask',L1.n?(100*Math.exp(L1.drop/L1.n)).toFixed(0)+'%':'-','n',L1.n);
  console.log('homeless avg',(sm('hl')/sm('d')).toFixed(1),'| empty homes avg',(sm('em')/sm('d')).toFixed(1),'(owned by a citizen, to let',(sm('emL')/sm('d')).toFixed(1)+')','| days with homeless AND an empty home',(100*sm('both')/sm('d')).toFixed(0)+'%','| on those days: homeless',(sm('hlB')/Math.max(1,sm('both'))).toFixed(1),'empty homes',(sm('emB')/Math.max(1,sm('both'))).toFixed(1)); } }
{const ls=R.filter(r=>r.X&&r.X.leaseShare!=null); console.log('business spaces leased (share of occupied lot-days)',(100*ls.reduce((a,r)=>a+r.X.leaseShare,0)/ls.length).toFixed(0)+'%','| empty business buildings (avg)',(ls.reduce((a,r)=>a+r.X.vacant,0)/ls.length).toFixed(1),'| real GDP per capita yr'+YRS+' $',(R.reduce((a,r)=>a+(r.gdpPc||0),0)/R.length).toFixed(0));
 const n=R.reduce((a,r)=>a+r.su.n,0); console.log('startup expected (as founders saw it, scaled by the record) $/month',(R.reduce((a,r)=>a+(r.su.expS||0),0)/n/100).toFixed(0)); }
if (R[0].ret && R[0].ret.ages) { const a=R.flatMap(r=>r.ret.ages), s=(k)=>R.reduce((x,r)=>x+(r.ret[k]||0),0), sr=R.flatMap(r=>r.ret.sr||[]), pl=R.flatMap(r=>r.ret.plans||[]);
 console.log('retirements',a.length,'| avg age',a.length?(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1):'-','median',a.length?(med(a)).toFixed(1):'-','| pushed back',s('push'),'| yr'+YRS+' still working: 65+',s('w65')+'/'+s('n65'),'('+(100*s('w65')/Math.max(1,s('n65'))).toFixed(0)+'%) 70+',s('w70')+'/'+s('n70'),'('+(100*s('w70')/Math.max(1,s('n70'))).toFixed(0)+'%)','| median planned age',med(pl),'| workers 30-60 last-year saving/pay median',sr.length?(100*med(sr)).toFixed(0)+'% (n='+sr.length+')':'-'); }
