"use strict";
/* Self-test: ui.js inserts this script only when the URL hash contains "selftest". Result goes in <pre id="selftest">. */
if (location.hash.includes("selftest")) setTimeout(() => { try {
  const out = {}, P0 = { ...params }, dis0 = params.disasters; params.disasters = 0;   // random disasters off for the older checks; the disaster checks force their own
  // Each sec(keys, fn) is one self-contained check: it starts from the same settings (BASE) and empty caches, whatever ran
  // before it, so a check never depends on an earlier one's leftovers. #selftest=key1,key2 runs only the sections that set
  // those keys (for iterating on one check). A section that throws records the error and the rest still run.
  const ONLY = (/selftest=([\w,]+)/.exec(location.hash) || [])[1]?.split(","), errors = [];
  let BASE = { ...params };
  // Fixtures start from a fresh town run WARM days (enough for businesses to have sales, prices and a pay record), then
  // build the case they test.
  const WARM = 60;
  const sec = (keys, fn) => {
    if (ONLY && !keys.some(k => ONLY.includes(k))) return;
    Object.assign(params, BASE); BP_CACHE = null; EV_FUND = null; EV_CACHE = null;
    try { fn(); } catch (err) { errors.push(keys[0] + ": " + err.message + " " + (err.stack || "").split("\n")[1]); } };
  // (Fixture helper: brings f up to n workers taken from other industries' businesses that can spare one, never a
  // founder; so a pricing fixture's business has a crew it can lay off, not just an owner who can't be.)
  const staffUp = (f, n) => { const crew = x => S.cit.filter(c => c.job === x.id).length;
    for (const w of S.live.filter(c => c.job >= 0 && S.firms[c.job].g !== f.g && S.firms[c.job].g !== BANK && S.firms[c.job].g !== B && S.firms[c.job].founder !== c.id).sort((a, b) => a.id - b.id)) {
      if (crew(f) >= n) break; if (crew(S.firms[w.job]) < 2) continue; settleJob(w); w.job = f.id; w.jobSince = S.day; } };
  const fits = () => document.documentElement.scrollHeight <= document.documentElement.clientHeight && document.documentElement.scrollWidth <= document.documentElement.clientWidth;
  // Share counts: every open business's owners add up to its shares, and each owner's holding mirrors it.
  const sharesConsistent = () => S.firms.every(f => f.closed || (f.owners.reduce((a, o) => a + o.shares, 0) === f.shares && f.owners.every(o => Number.isInteger(o.shares) && o.shares >= 1 && holdOf(S.cit[o.ci], f)?.shares === o.shares)))
    && S.cit.every(c => new Set(c.hold.map(h => h.f)).size === c.hold.length && c.hold.every(h => !S.firms[h.f].closed && S.firms[h.f].owners.find(o => o.ci === c.id - 1)?.shares === h.shares));
  // Money is conserved every day (stock trades and new shares included), prices stay valid.
  // Day 0: money adds up and savings = vault + loans, before any tick.
  sec(["day0MoneyConserved","day0SavingsIdentity","day0SharesConsistent","day0Start","day0Ages","day0AgesFamilies","moneyConserved","valuesValid","sharePricesValid","bankRate","bankRateInBounds","newLoansPricedPerBorrower","sharesConsistent","netWorthEqualsTotal","marketWorthGap","market","tradesHappen","housing","divsPaid","prodValid","highSkillTop","highSkillPast3x","constructionCrew","day1500"], () => {
  reset(7);
  { const sum = S.cit.reduce((s, c) => s + c.cash, 0) + S.firms.reduce((s, f) => s + f.cash, 0) + vaultTotal();
    const D = S.cit.reduce((a, c) => a + c.dep, 0), L = S.loans.reduce((a, l) => a + (l.closed ? 0 : l.bal), 0);
    out.day0MoneyConserved = sum === S.total && S.total === params.startCash * 100 * N_CIT && Math.abs(S.cit.reduce((a, c) => a + finWorth(c), 0) - S.total) < 2 * S.cit.length;
    out.day0SavingsIdentity = depositsBacked() && bankList().length === 2 && L === 0 && bankList().every(b => b.eq > 0) && vaultTotal() >= RESERVE * D;   // no mortgages yet on a simple start
    out.day0SharesConsistent = sharesConsistent() && S.firms.every(f => Number.isInteger(f.sp) && f.sp > 1 && isFinite(divYear(f)) && divYear(f) > 0);
    const own = S.hist.own[0], ll = S.cit.filter(c => homesOf(c).length > 1).length;
    out.day0Start = { own, landlords: ll, loans: S.loans.length, homes: S.houses.length, homeless: S.hist.homeless[0], pop: S.live.length, households: S.hist.heads[0], gini: +S.hist.gini[0].toFixed(2), cash$: [Math.min(...S.cit.map(c => c.cash + c.dep)), Math.max(...S.cit.map(c => c.cash + c.dep))].map(v => Math.round(v / 100)) };
    // Ages: the stable mix (about a quarter children, a sixth 65+), every child in a parent's home, no money with children.
    const kids = S.live.filter(isMinor), old = S.live.filter(c => ageOf(c) >= RETIRE0);
    out.day0Ages = { kids: kids.length, old: old.length, median: +S.hist.medAge[0].toFixed(1), workers: S.live.filter(c => c.job >= 0).length };
    out.day0AgesFamilies = kids.length >= 18 && kids.length <= 36 && old.length >= 10 && old.length <= 25 && kids.every(c => c.with >= 0 && c.par >= 0 && dwelling(c) >= 0 && c.cash + c.dep === 0 && !c.hold.length && c.job < 0)
      && old.every(c => c.retired && c.job < 0); }
  // Money is conserved every day for 1,500 days (the day-1500 state is used by the checks below).
  let conserved = true, valid = true, sharesOk = true, pricesOk = true, rateOk = true, loansAtRate = true, newLoans = 0;
  const rates = new Set();
  reset(7);
  for (let d = 0; d < 1500; d++) {
    const rate0 = new Map(bankList().map(b => [b.id, b.rate])), n0 = S.loans.length;
    tick();
    // A bank's own rate stays in its bounds (its profit-seeking part at least RATE_MIN, plus what scarce money costs it,
    // never negative; no upper caps since 2026-12-04); loans made today are priced for their borrower: at least the lender's rate that day, unless the bank
    // offered that borrower its profit peak (a risky borrower, see offerFrom), with the payment for that rate.
    if (!(S.rate >= RATE_MIN && isFinite(S.rate)) || bankList().some(b => b.price !== b.rate || b.rate < S.rate || b.lam < 0 || !isFinite(b.lam) || b.rq.mid < RATE_MIN || !isFinite(b.rq.mid))) rateOk = false;
    rates.add(S.rate);
    for (const l of S.loans.slice(n0)) { newLoans++; if (!(l.rate >= (rate0.get(l.bk) ?? S.firms[l.bk].rate) - 1e-9 || l.peak) || !(l.pd >= 0 && l.pd < 1) || l.pay !== mortgagePay(l.amt, l.rate)) loansAtRate = false; }
    const sum = S.cit.reduce((s, c) => s + c.cash, 0) + S.firms.reduce((s, f) => s + f.cash, 0) + vaultTotal();
    if (sum !== S.total) conserved = false;
    if (S.firms.some(f => !isFinite(f.price) || f.price <= 0 || !isFinite(f.stock))) valid = false;
    if (S.cit.some(c => !Number.isInteger(c.cash) || c.cash < 0 || !Number.isInteger(c.dep) || c.dep < 0)) valid = false;
    if (S.firms.some(f => f.res < 0) || S.houses.some(h => !h.gone && (!isFinite(h.cond) || (h.sale && !(h.sale.ask > 0))))) valid = false;
    if (!depositsBacked()) valid = false;
    if (openFirms().some(f => !Number.isInteger(f.sp) || f.sp <= 0 || !isFinite(divYear(f)) || !isFinite(f.mom))) pricesOk = false;
    if (d % 50 === 0 && !sharesConsistent()) sharesOk = false;
  }
  out.moneyConserved = conserved; out.valuesValid = valid; out.sharePricesValid = pricesOk;
  out.bankRate = { min: Math.min(...rates), max: Math.max(...rates), now: S.rate, newLoans };
  out.bankRateInBounds = rateOk && rates.size > 1;                     // in bounds, and the bank does move it
  out.newLoansPricedPerBorrower = loansAtRate && newLoans > 0;
  out.sharesConsistent = sharesOk && sharesConsistent();
  // finWorth counts shares at book value (business cash), so it adds up to all money; net worth
  // uses market prices instead, so its total differs by (market value - book value) of all shares.
  out.netWorthEqualsTotal = Math.abs(S.cit.reduce((a, c) => a + finWorth(c), 0) - S.total) < 2 * S.cit.length;   // cash+savings+shares at book-loans = all money
  { const mk = S.cit.reduce((a, c) => a + shareValue(c) - shareBook(c), 0), nw = S.cit.reduce((a, c) => a + netWorth(c) - realEstate(c), 0);
    out.marketWorthGap = Math.abs(nw - S.total - mk) < 2 * S.cit.length; }
  out.market = { trades: S.trades, issues: S.issues, issued$: Math.round(S.issued / 100), forcedSales: S.forcedSales, index: +S.idx.toFixed(1), cap$k: Math.round(openFirms().reduce((a, f) => a + f.sp * f.shares, 0) / 1e5) };
  out.tradesHappen = S.trades > 100;
  out.housing = { homes: liveHouses().length, own: S.hist.own.at(-1), homeless: S.hist.homeless.at(-1), price: Math.round(S.mkt.price / 100), rent: Math.round(S.mkt.rent / 100), loans: S.loans.filter(l => !l.closed).length, sales: S.sales, built: S.built, demolished: S.demolished };
  out.divsPaid = S.firms.reduce((a, f) => a + f.divTotal, 0) === S.cit.reduce((a, c) => a + c.divs, 0);
  // Productivity: finite and positive for everyone in every industry; after 1,500 days someone
  // in a high-skill industry (ceiling 5×+) is past 3× a beginner.
  out.prodValid = S.cit.every(c => IND.every((_, g) => isFinite(prodRel(c, g)) && prodRel(c, g) > 0 && isFinite(eff(c, g)) && eff(c, g) > 0) && prodShown(c) > 0);
  // (anyone alive with experience there, working there today or not: whether the town's most skilled happens to be in
  // such a job on day 1,500 depends on the run)
  const hi = S.live.flatMap(c => IND.map((x, g) => x.top >= 5 && c.exp[g] > 0 ? prodRel(c, g) : 0));
  out.highSkillTop = +Math.max(0, ...hi).toFixed(2); out.highSkillPast3x = out.highSkillTop > 3;
  // Builders' crews (Nathan, 2026-12-02): a builder wants one more worker only while that worker's work over the plan is worth
  // more than their crew cost: the last worker's work is worth more, the next one's not.
  out.constructionCrew = openFirms(B).length > 0 && openFirms(B).every(f => f.crewEdge && (f.crew === 0 || f.crewEdge[0] > 1) && f.crewEdge[1] <= 1);
  out.day1500 = { firms: openFirms().length, startups: S.startups, closures: S.closures, prices: IND.map((_, g) => +indPrice(g).toFixed(2)), workers: workerCounts(), gini: +S.hist.gini.at(-1).toFixed(3), firmCashShare: +(S.hist.firmCash.at(-1) / S.total).toFixed(3), sold: S.firms.map(f => f.sold), short: S.firms.map(f => f.short) };
  // Leftover debt and bankruptcy: a mortgaged home is destroyed (no insurance) so its whole loan becomes the owner's debt;
  // follow them until they file. Fixture (built, not hoped for; a fresh town on day 60): a worker who owns one home and has
  // no retirement savings borrows three years of their income against it from the bank with the fullest vault (a loan
  // written directly: vault to their pocket), then their cash, savings and shares go to someone else, so the debt is more
  // than a year's income and nothing covers it.
  });
  sec(["debtCase","debtStaysAfterLoss","negativeNetWorth","debtConserved","bankruptcyResets"], () => {
  let debtSeen = false, negSeen = false, debtOk = true, bkDay = null, bc;
  { reset(7); for (let d = 0; d < 60; d++) tick();
  const yrs = l => l.bal / (S.cit[l.ci].inc / INC_DAYS * 365 + 1);
  // (the lot the home stood on goes to that someone else too: selling it would repay part of the debt)
  bc = S.live.filter(c => c.job >= 0 && !(c.ra > 0) && homesOf(c).length === 1 && homesOf(c)[0].loan == null && !owes(c) && c.inc > 0).sort((a, b) => b.inc - a.inc || a.id - b.id)[0];
  let l0; { const h = homesOf(bc)[0], b = bankList().sort((x, y) => y.res - x.res || x.id - y.id)[0], amt = Math.min(Math.round(3 * bc.inc / INC_DAYS * 365), Math.floor(b.res / 2)), r = b.rate;
    l0 = { id: S.loans.length, h: h.id, ci: bc.id - 1, bk: b.id, bal: amt, amt, rate: r, pay: mortgagePay(amt, r), pd: 0, m: 1, peak: false, due: S.day + 30, missed: 0, closed: false, start: S.day };
    b.res -= amt; bc.cash += amt; S.loans.push(l0); h.loan = l0.id; }
  { const to = S.live.find(x => x !== bc && !owes(x) && !isMinor(x)); to.cash += bc.cash; moveDep(bc, to, bc.dep); bc.cash = 0;
    for (const hd of bc.hold.splice(0)) { const f = S.firms[hd.f], o = f.owners.find(x => x.ci === bc.id - 1), t = holdOf(to, f);
      f.owners = f.owners.filter(x => x !== o); if (t) { t.shares += hd.shares; f.owners.find(x => x.ci === to.id - 1).shares += hd.shares; } else { to.hold.push({ f: hd.f, shares: hd.shares }); f.owners.push({ ci: to.id - 1, shares: hd.shares }); } } }
  out.debtCase = { loanYears: +yrs(l0).toFixed(2), loan$: Math.round(l0.bal / 100) };
  { const to = S.live.find(x => x !== bc && !owes(x) && !isMinor(x)), h = S.houses[l0.h]; razeHouse(h); if (S.lots[h.lot].own === bc.id - 1) S.lots[h.lot].own = to.id - 1; }
  for (let d = 0; d < 800; d++) {
    tick();
    const sum = S.cit.reduce((s, c) => s + c.cash, 0) + S.firms.reduce((s, f) => s + f.cash, 0) + vaultTotal();
    if (sum !== S.total || !depositsBacked() || Math.abs(S.cit.reduce((a, c) => a + finWorth(c), 0) - S.total) >= 2 * S.cit.length) debtOk = false;
    if (S.cit.some(c => !Number.isInteger(c.debt) || c.debt < 0 || c.debtInt < 0 || c.debtInt > c.debt)) debtOk = false;
    if (bc.debt > 0) debtSeen = true;
    if (netWorth(bc) < 0) negSeen = true;
    if (bkDay == null && bc.bks > 0) bkDay = S.day;
    if (bkDay != null && S.day > bkDay + 200) break;
  }
  }
  out.debtStaysAfterLoss = debtSeen; out.negativeNetWorth = negSeen; out.debtConserved = debtOk;
  out.bankruptcyResets = bkDay != null && !!bc && bc.debt === 0 && bc.debtInt === 0 && bc.bkUntil === bkDay + BK_DAYS && S.bankruptcies >= 1;
  });
  // Startups and business loans: a founder with savings pays the startup cost to the builders; one
  // without gets a loan at the mortgage rate + the premium; closing with the loan unpaid turns the
  // rest into the founder's debt. Money is conserved throughout.
  sec(["startupSpace1","startupPaysBuilders","startupCostScales","startupGetsLoan","bizLoan","bizDefault","closedLoanBecomesDebt","bizLoanMoneyConserved"], () => { reset(7); for (let d = 0; d < WARM; d++) tick();
    // (A fresh town's banks have room to lend, before the dry spells when every vault sits at its reserve floor and every
    // loan is refused; spare pocket cash is banked below too, so the loan is judged on the founder.)
    const money = () => S.cit.reduce((s, c) => s + c.cash, 0) + S.firms.reduce((s, f) => s + f.cash, 0) + vaultTotal();
    const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
    let ws = 0, wn = 0; for (const f of openFirms()) if (f.weeklyWage != null) { const n = S.cit.filter(c => c.job === f.id).length; ws += f.weeklyWage * n; wn += n; }
    const avgWage = ws / wn, ok = () => money() === S.total && depositsBacked() && Math.abs(S.cit.reduce((a, c) => a + finWorth(c), 0) - S.total) < 2 * S.cit.length;
    // 1. Self-funded: the richest citizen opens a repair shop.
    // Fixture: everyone banks pocket cash beyond two months of basics, so the bank has room to lend whatever day this lands
    // on (its vault swings with paydays and home sales; on a thin day every loan below would be refused for reserves).
    for (const c of S.live) { const x = Math.max(0, c.cash - 60 * essDay * (1 + depsOf(c))); deposit(c, x); }
    const rich = S.live.filter(c => owes(c) === 0).sort((a, b) => b.cash + b.dep - a.cash - a.dep)[0];
    // (Fixture: their builder shares go to someone else first: a lot bought from the builders' land pays its price to the
    // builders' owners as dividends, which would hand part of the cost straight back to the founder.)
    { const to = S.live.find(c => c !== rich && !isMinor(c)); for (const h of rich.hold.slice()) if (S.firms[h.f].g === B) moveShares(S.firms[h.f], rich.id - 1, to.id - 1, h.shares); }
    settleJob(rich);                                                   // (paid for the days worked at their job first: leaving it settles them)
    // (Fixture: the richest can pay for it without a loan: what's missing, plus a margin, moved to them in savings from the
    // others, richest first, so this case is self-funded whatever the town's land prices are that day.)
    // (Ninth round: a business that needs a building, so the builders get paid; it was a repair shop, which since the seventh
    // round needs none (aB 0: repairers work on their customers' homes) and so ordered nothing from the builders.)
    const G1 = [6, 9, 8, 4, 0].find(g => IND[g].aB > 0 && startupTerms(rich, g, avgWage, essDay)) ?? REP;
    { const need = startupTerms(rich, G1, avgWage, essDay).cost; let miss = Math.round(1.2 * need) + 60 * essDay * (1 + depsOf(rich)) - rich.cash - rich.dep;
      for (const o of S.live.filter(c => c !== rich && c.dep > 0).sort((a, b) => b.dep - a.dep || a.id - b.id)) { if (miss <= 0) break; const x = Math.min(o.dep, miss); moveDep(o, rich, x); miss -= x; } }
    const t1 = startupTerms(rich, G1, avgWage, essDay), b1 = t1.builder, bc0 = b1.cash, w0 = rich.cash + rich.dep, nbl0 = S.bl.length;
    // ("Startup costs" scales the equipment a founder buys: since the eighth round its size is the founder's own plan, the
    // mix of buildings and machines that makes its expected sales cheapest (entryView), not weeks of the average wage.
    // Measured before it opens: once open it is one more seller, and the next founder's share is smaller.)
    { const x0 = params.startCostX, v1 = entryView(G1); params.startCostX = 2 * x0; const v2 = entryView(G1); params.startCostX = x0;
      out.startupCostScales = !!v1 && !!v2 && t1.base === v1.cost && v1.cost > 0 && v1.kit[0] > 0 && v1.kit[1] > 0 && v2.kit[0] === 2 * v1.kit[0] && v2.kit[1] === 2 * v1.kit[1] && v2.cost === Math.ceil(v2.kit[0] * kPrices().b) + Math.ceil(v2.kit[1] * kPrices().m) && v1.cost === Math.ceil(v1.kit[0] * kPrices().b) + Math.ceil(v1.kit[1] * kPrices().m); }   // (eleventh round: each part to the cent, as entryView prices it; the ratio was held to 1e-6, and a $900 kit's two rounded parts missed it by a cent)
    const f1 = foundBusiness(rich, G1, t1);
    // Its cost: its machines (budgeted), plus its premises: a lease's first month, a building bought, or a lot (its land
    // value) and its first buildings, ordered from the builder (paid now).
    const sp1 = t1.space, cm1 = t1.base - t1.baseB;
    out.startupSpace1 = IND[G1].id + ": " + sp1.kind;
    out.startupPaysBuilders = t1.cost > 0 && t1.loan === 0 && t1.cost === cm1 + sp1.up + sp1.cb + sp1.wc && f1.mBud === cm1 && f1.cash === cm1 + sp1.wc && hasSpace(f1) && (sp1.kind !== "land" || (f1.onB > 0 && b1.cash - bc0 >= sp1.cb))
      && w0 - rich.cash - rich.dep === t1.cost && f1.cost === t1.cost && f1.loan == null && S.bl.length === nbl0 && ok();
    // 2. A founder with no savings (their money handed to the richest, so none is lost) gets a loan, priced for them. A
    //    founder borrows only for a business expected to pay its way at the rate offered (see financeTerms): where the
    //    industry's sales today wouldn't, the fixture says shoppers want ten times what its businesses make (as in (E)).
    const poor = S.cit.filter(c => c !== rich && owes(c) === 0 && !(c.bkUntil > S.day) && bizLoanOf(c) === 0 && c.job >= 0 && S.firms[c.job].founder !== c.id)[0];
    // The industry with the most workers among these, so its other business survives the 65 days below (step 3 needs it open).
    const g2s = [7, 4, 0].sort((a, b) => workerCounts()[b] - workerCounts()[a]);
    // (Of those, the first one where the loan's payments fit what a worker there earns: workers don't all move to the
    // best-paying job at once, so pay in the biggest industry can sit well below the average, and the bank would refuse.)
    let g2 = g2s[0] ?? 0, t2 = null;
    // (Their money is set again each time the market below is changed: the kit a founder plans, and so the down payment,
    // follows the market; ninth round, a kit planned before the change cost nothing, so they put nothing down.)
    const setKeep = g => { const keep = 30 * essDay + housingCost(poor) + Math.round(0.15 * (entryView(g)?.cost ?? 0));   // enough for the 10% down payment, not the rest
      if (poor.cash + poor.dep > keep) { const x = Math.min(poor.dep, poor.cash + poor.dep - keep); moveDep(poor, rich, x); const y = Math.max(0, poor.cash - (keep - poor.dep)); poor.cash -= y; rich.cash += y; }
      else { const x = keep + 100 - poor.cash - poor.dep; moveDep(rich, poor, x); } };   // too little for the down payment: top up from the richest
    for (const g of g2s.length ? g2s : [0]) {
      setKeep(g); g2 = g; t2 = startupTerms(poor, g, avgWage, essDay); if (t2 && t2.ok) break;
      for (const x of openFirms(g)) x.qd = 10 * Math.max(x.made, x.qd); BP_CACHE = null; EV_CACHE = null;
      setKeep(g); t2 = startupTerms(poor, g, avgWage, essDay); if (t2 && t2.ok) break;
      for (let i = 0; i < 6; i++) { const v = entryView(g); if (!v || !isFinite(v.pLim)) break; for (const x of openFirms(g)) x.price = 1.5 * v.pLim; BP_CACHE = null; EV_CACHE = null; }   // and priced 50% over its entry price (as in (4) below)
      setKeep(g); t2 = startupTerms(poor, g, avgWage, essDay); if (t2 && t2.ok) break;
    }
    const vault0 = vaultTotal(), fromDep = Math.max(0, t2.own - poor.cash), emp = poor.job >= 0 && S.firms[poor.job].g !== BANK ? S.firms[poor.job] : null, ed0 = emp ? emp.dep : 0;   // leaving their job, their employer pays them from its till, then its savings
    const f2 = t2.ok ? foundBusiness(poor, g2, t2) : null, l2 = f2 && f2.loan != null ? S.bl[f2.loan] : null;
    out.startupGetsLoan = !!l2 && l2.amt === t2.loan && t2.loan > 0 && t2.own > 0 && l2.rate === t2.o.r && l2.bk === t2.o.b.id && (l2.rate >= S.firms[l2.bk].rate + BL_MARGIN - 0.01 || l2.peak) && l2.pay === annuity(l2.amt, l2.rate, l2.n) && BL_TERMS.includes(l2.n)
      && vault0 - vaultTotal() === t2.loan + fromDep + (emp ? ed0 - emp.dep : 0) && bizLoanOf(poor) === t2.loan && ok();
    out.bizLoan = l2 ? { cost$: Math.round(t2.cost / 100), own$: Math.round(t2.own / 100), loan$: Math.round(t2.loan / 100), rate: l2.rate, mortgage: S.rate, pay$: Math.round(l2.pay / 100) } : { refused: t2 && t2.why, industry: IND[g2].id };
    // 3. The founder takes another job and has nothing to pay with; the business paid nothing (so it can't hire
    //    or be sold): it closes, the rest becomes their debt.
    let defaulted = false;
    if (l2) {
      for (let d = 0; d < 65; d++) tick();                            // two payments in
      if (openFirms(g2).length < 2) {                                 // the last of an industry never closes: give it a rival
        const rv = S.firms[addFirm(newFirm(g2, "Rival Co.", indPrice(g2), null, S.day))], w = S.cit.find(c => c !== poor && c.job >= 0 && c.job !== f2.id && S.firms[c.job].founder !== c.id && S.cit.filter(x => x.job === c.job).length > 1);
        rv.owners = [{ ci: rich.id - 1, shares: rv.shares }]; rich.hold.push({ f: rv.id, shares: rv.shares }); w.job = rv.id; }
      const other = openFirms(g2).find(f => f !== f2) || openFirms().find(f => f !== f2 && f.g !== BANK);
      for (const c of S.cit) if (c.job === f2.id) c.job = other.id;
      const xc = poor.cash; poor.cash = 0; rich.cash += xc; moveDep(poor, rich, poor.dep);
      moveDep(f2, rich, f2.dep || 0);                                 // its savings, and the premises it owns, to the richest too: nothing left for the loan
      for (const L of S.lots) if (L.biz && L.biz.of === f2.id) { L.biz.of = -1; L.biz.oc = rich.id - 1; L.biz.rent = 0; L.biz.due = 0; L.biz.sale = null; }
      rich.cash += f2.cash; f2.cash = 0; f2.short = 0; f2.fund = 0; f2.lastWk = 0; f2.hr = 1;   // nothing left to attract a new worker (its rate at the floor) or a buyer
      const bal = l2.bal, debt0 = poor.debt, def0 = S.bizDefaults, nblD = S.bl.length, defd0 = new Set(S.bl.filter(x => x.defBal > 0).map(x => x.id));
      tick();
      // (a loan taken the same day for a new business of theirs is not the old one: the fixture priced their industry high)
      const since = S.bl.slice(nblD).reduce((a, x) => a + (!x.closed && x.ci === poor.id - 1 ? x.bal : 0), 0);
      defaulted = f2.closed && l2.closed && l2.defBal > 0 && l2.defBal <= bal && poor.debt >= debt0 + l2.defBal && poor.debtBiz > 0 && S.bizDefaults === def0 + 1 + S.bl.filter(x => x !== l2 && x.defBal > 0 && !defd0.has(x.id)).length && bizLoanOf(poor) === since && ok();   // (Twenty-second round: another founder's loan defaulting the same day is counted too; on this path one did)
      out.bizDefault = { left$: Math.round(bal / 100), debt$: Math.round(poor.debt / 100), premiumAfter: +bizPremium(g2).toFixed(2), newLoan$: Math.round(since / 100) };
    }
    out.closedLoanBecomesDebt = defaulted;
    let ok3 = true; for (let d = 0; d < 400; d++) { tick(); if (!ok()) ok3 = false; }
    out.bizLoanMoneyConserved = ok3; });
  // Handing off and selling a business instead of closing it.
  // Loan length (plan item 12 follow-up): a business counts the chance its payments push it under. Same business, same
  // loan, same offers: with steady cash (no swings) it picks the 3-year loan (its owners' money earns less than the
  // loan costs); with cash swinging several payments a month it picks a longer one (smaller payments, less chance of
  // three missed in a row), and the chance a bigger payment pushes it under is higher.
  // Sickness by age (SICK_AGE, US rates): a 90-year-old's daily chance of falling sick is several times a 15-year-old's,
  // "Sickness" scales the whole curve (off = none), and the starting town's doctors follow the setting and its age mix.
  sec(["sickRisesWithAge","sickScales","sickStaffsDoctors"], () => {
    out.sickRisesWithAge = sickChance(90, 1) >= 4 * sickChance(15, 1) && sickChance(70, 1) > sickChance(40, 1) && sickChance(40, 1) > sickChance(15, 1);
    out.sickScales = sickChance(0, 0) === 0 && sickChance(90, 0) === 0 && Math.abs(sickChance(50, 2) - 2 * sickChance(50, 1)) < 1e-12;
    const docs = () => S.cit.filter(c => c.job >= 0 && indOf(c) === H).length;
    params.sick = 0; reset(3); const d0 = docs(); params.sick = 5; reset(3); const d5 = docs();
    out.sickStaffsDoctors = d5 > d0; });
  sec(["loanTermSteadyShort","loanTermSwingLong"], () => { reset(7); for (let d = 0; d < WARM; d++) tick();
    const f = openFirms().filter(x => ![B, BANK].includes(x.g) && x.revY > 0).sort((a, b) => b.revY - a.revY || a.id - b.id)[0];
    const amt = Math.round(f.revY * 365 * 0.2), pay36 = annuity(amt, bizRate(f.g), BL_TERMS[0]);   // (the shortest term banks write)
    f.flowN = 10; f.flowM = pay36 * 2 * params.payday / 30; f.flowV = 0;
    const steady = coTerm(f, amt, null);
    out.loanTermSteadyShort = steady.n === BL_TERMS[0] && bizRate(f.g) > reqYield() * 100;
    f.flowV = (2 * pay36 * 6) ** 2 * params.payday / 30;
    const swing = coTerm(f, amt, null), s = ownSwing(f);
    out.loanTermSwingLong = swing.n > 36 && ruinP(pay36 * 4, -pay36, s, 36) > ruinP(pay36 * 4, -pay36 / 2, s, 36) && ruinP(pay36, pay36, 0, 36) === 0; });
  sec(["bizSale","handoffKeepsBusiness","saleMovesOwnershipPaysLoan","handoffSaleMoneyConserved"], () => { reset(7); for (let d = 0; d < WARM; d++) tick();
    // (A fresh town's banks have room to lend, before the dry spells when every vault sits at its reserve floor and every
    // loan is refused; spare pocket cash is banked below too, so the loan is judged on the founder.)
    const money = () => S.cit.reduce((s, c) => s + c.cash, 0) + S.firms.reduce((s, f) => s + f.cash, 0) + vaultTotal();
    const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
    let ws = 0, wn = 0; for (const f of openFirms()) if (f.weeklyWage != null) { const n = S.cit.filter(c => c.job === f.id).length; ws += f.weeklyWage * n; wn += n; }
    const avgWage = ws / wn, ok = () => money() === S.total && depositsBacked() && Math.abs(S.cit.reduce((a, c) => a + finWorth(c), 0) - S.total) < 2 * S.cit.length;
    const rich = S.live.filter(c => owes(c) === 0).sort((a, b) => b.cash + b.dep - a.cash - a.dep)[0];
    for (const c of S.live) { const x = Math.max(0, c.cash - 60 * essDay * (1 + depsOf(c))); deposit(c, x); }   // fixture: spare pocket cash banked (see the startup tests)
    // A founder with only the down payment opens a business on a loan (as in the startup test above).
    const open1 = g => openFirms(g).length >= 1;
    const founder = S.cit.filter(c => c !== rich && owes(c) === 0 && !(c.bkUntil > S.day) && bizLoanOf(c) === 0 && c.job >= 0 && S.firms[c.job].founder !== c.id)[0];
    let g = 0;
    const setKeep = () => { const keep = 30 * essDay + housingCost(founder) + Math.round(0.15 * (entryView(g)?.cost ?? 0));   // (set again after each market change below: the kit follows the market, see the startup test)
      if (founder.cash + founder.dep > keep) { const x = Math.min(founder.dep, founder.cash + founder.dep - keep); moveDep(founder, rich, x); const y = Math.max(0, founder.cash - (keep - founder.dep)); founder.cash -= y; rich.cash += y; }
      else { const x = keep + 100 - founder.cash - founder.dep; moveDep(rich, founder, x); } };
    // (Eleventh round: the trade is the first of these where the founder's opening pays and a bank lends the rest; it was
    // always the first one open (manufacturing), whose kit since the tenth round's margin-based share is $34k+ once its
    // price is raised to pay, a loan no bank's capital could carry that day. A trade tried and passed over gets its
    // prices and orders back.)
    const tryG = g1 => { const keep = openFirms(g1).map(x => [x, x.price, x.qd]); g = g1;
      setKeep(); let t1 = startupTerms(founder, g, avgWage, essDay);
      if (!t1 || !t1.ok) { for (const x of openFirms(g)) x.qd = 10 * Math.max(x.made, x.qd); BP_CACHE = null; EV_CACHE = null; setKeep(); t1 = startupTerms(founder, g, avgWage, essDay); }   // a business expected to pay its way (as in the startup test)
      if (!t1 || !t1.ok) { for (let i = 0; i < 6; i++) { const v = entryView(g); if (!v || !isFinite(v.pLim)) break; for (const x of openFirms(g)) x.price = 1.5 * v.pLim; BP_CACHE = null; EV_CACHE = null; } setKeep(); t1 = startupTerms(founder, g, avgWage, essDay); }
      if (t1 && t1.ok && t1.loan > 0) return t1;
      for (const [x, p, q] of keep) { x.price = p; x.qd = q; } BP_CACHE = null; EV_CACHE = null; return null; };
    let t = null; for (const g1 of [7, 4, 0, 6].filter(open1)) if ((t = tryG(g1))) break;
    const f = t && t.ok ? foundBusiness(founder, g, t) : null, l = f && f.loan != null ? S.bl[f.loan] : null;
    let handed = false, sold = false, okAll = !!l;
    if (l) {
      // A cushion, so they don't sell shares of it to cover living costs, nor to spread their risk: since the eighth round a
      // founder's kit is sized for its sales (a $56k factory here), so a founder with two months' basics held a stake too
      // big for their wealth and sold 30% of it in ten days. Savings worth a few times the stake make it a holding they keep.
      // (Eleventh round: plus a home's price for a founder who rents. With the cushion alone this one bought a $125k home
      // for cash on day 7, its own choice, and then sold a fifth of the stake to spread its risk.)
      { let x = 120 * essDay + 4 * f.cost + (homeStatus(founder) === "Owns" ? 0 : 2 * S.mkt.price); for (const o of S.live.filter(c => c !== founder && c.dep > 0).sort((a, b) => b.dep - a.dep || a.id - b.id)) { if (x <= 0) break; const y = Math.min(o.dep, x); moveDep(o, founder, y); x -= y; } }   // (from the biggest savers, richest first)
      f.lastIssue = S.day;                                             // (fixture: no new shares in its first weeks, so its founder's stake stays the whole business for the hand-off and sale below)
      for (let d = 0; d < 30; d++) { tick(); if (!ok()) okAll = false; }
      // (a) Hand-off: past their first year, the founder takes a job elsewhere; the business was paying
      //     the average wage, so it stays open looking for staff, and they still own it and owe the loan.
      // (Its hourly rate too, at least what keeps a worker in essentials at today's prices: since the eighth round the town's
      // average rate can sit below that, and a business offering less than it finds nobody, so its owners close it.)
      f.lastWk = f.weeklyWage = Math.round(avgWage); f.hr = Math.max(f.hr, avgHr(), 1.1 * minHr(cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30)));
      const other = openFirms().find(x => x !== f && x.g !== BANK && x.g !== f.g);
      for (const c of S.cit) if (c.job === f.id) { if (c === founder) f.left = true; c.job = other.id; }
      const h0 = S.handoffs, bal0 = l.bal;
      tick();
      const stillOpen = !f.closed && (f.vacant >= 1 || S.cit.some(c => c.job === f.id) || openFirms(f.g).length < 2)   // (the last of its industry never closes)
         && holdOf(founder, f)?.shares === f.shares && f.founder === founder.id && !l.closed && f.loan === l.id && l.bal === bal0 && ok();
      const hire = S.cit.find(c => c !== founder && c.job >= 0 && S.firms[c.job].founder !== c.id && S.cit.filter(x => x.job === c.job).length > 1);
      hire.job = f.id; hire.jobSince = S.day; hire.loy = 10; tick();   // (just hired: nobody out of work can undercut them for 30 days, and they stay put)
      handed = stillOpen && !f.closed && f.vacant === 0 && S.handoffs === h0 + 1 && holdOf(founder, f)?.shares === f.shares && !l.closed && ok();
      // (b) Sale: everyone leaves and nobody's hired; a low-paid citizen with savings buys the founder's whole
      //     stake as a going concern. The price pays the founder's loan on it first, the rest goes to the founder.
      for (const c of S.cit) if (c.job === f.id) c.job = other.id;
      const buyer = S.cit.find(c => c !== founder && c !== hire && inWorkforce(c) && owes(c) === 0 && c.hold.every(x => S.firms[x.f].founder !== c.id) && bizLoanOf(c) === 0);
      for (const c of S.cit) c.lowDays = c === buyer ? 999 : 0;
      buyer.job = -1;
      f.divLog = []; f.revEma = 0;   // priced on its cash alone, so the buyer below can afford it
      const ask = Math.max(Math.max(1, Math.ceil((cashPS(f) + RESALE * capVal(f) / f.shares) * f.shares)), Math.round(fundPS(f) * f.shares));   // as sellBusiness prices it
      const top = ask + 60 * essDay + 2 * housingCost(buyer); if (buyer.cash + buyer.dep < top) { const x = Math.min(rich.dep, top - buyer.cash - buyer.dep); moveDep(rich, buyer, x); }
      // (fixture: if their bank's vault can't pay out all their savings, the rest comes as pocket cash from the people holding the most; money only moves)
      { let need = top - buyer.cash - Math.min(buyer.dep, S.firms[buyer.bk].res); for (const c of S.cit.filter(c => c !== buyer && c !== founder).sort((a, b) => b.cash - a.cash)) { if (need <= 0) break; const y = Math.min(need, c.cash); c.cash -= y; buyer.cash += y; need -= y; } }
      const balS = l.bal, fc0 = founder.cash + founder.dep, bw0 = buyer.cash + buyer.dep, sales0 = S.bizSales, bl0 = bizLoanOf(buyer);
      const got = sellBusiness(f, essDay);
      const repaid = Math.min(ask, balS);
      sold = got === buyer && holdOf(buyer, f)?.shares === f.shares && !holdOf(founder, f) && f.founder === buyer.id && f.starter === founder.id && buyer.job === f.id
        && f.soldFor === ask && balS - l.bal === repaid && (repaid < balS || l.closed) && S.saleRepaid >= repaid && founder.cash + founder.dep - fc0 === ask - repaid
        && bw0 - buyer.cash - buyer.dep === ask - (bizLoanOf(buyer) - bl0) && S.bizSales === sales0 + 1 && ok();
      out.bizSale = { price$: Math.round(ask / 100), loanBefore$: Math.round(balS / 100), loanAfter$: Math.round(l.bal / 100), toFounder$: Math.round((ask - repaid) / 100) };
      for (let d = 0; d < 200; d++) { tick(); if (!ok()) okAll = false; }
    }
    out.handoffKeepsBusiness = handed; out.saleMovesOwnershipPaysLoan = sold; out.handoffSaleMoneyConserved = okAll && ok(); });
  // Unpaid rent: evict two tenants who are behind. A owes a month and pays it off to the landlord
  // out of paychecks; B owes two years' income and goes bankrupt, which wipes the landlord's claim.
  sec(["rentDebtOnEviction","rentDebtConserved","rentDebtPaidToLandlord","rentDebtWipedByBankruptcy","rentDebt"], () => {
  reset(7); for (let d = 0; d < WARM; d++) tick();
  const rented = liveHouses().filter(h => h.occ >= 0 && h.ownerC >= 0 && h.occ !== h.ownerC && h.owed === 0 && owes(S.cit[h.occ]) === 0 && !homesOf(S.cit[h.occ]).length)
    .sort((a, b) => S.cit[b.occ].inc - S.cit[a.occ].inc);
  // B owns no shares (a shareholder in debt sells shares to pay it down, so they wouldn't need to file).
  const hA = rented[0], other = h => h.ownerC !== hA.ownerC && h.occ !== hA.ownerC && h.ownerC !== hA.occ, hB = rented.find(h => other(h) && !S.cit[h.occ].hold.length) || rented.find(other);
  const tA = S.cit[hA.occ], llA = S.cit[hA.ownerC], tB = S.cit[hB.occ], llB = S.cit[hB.ownerC];
  for (const st of tB.hold.slice()) moveShares(S.firms[st.f], tB.id - 1, llA.id - 1, st.shares);   // with fewer renters, B may own shares: hand them to A's landlord
  const claimFrom = (t, ll) => t.rentTo.filter(e => e.ci === ll.id - 1).reduce((a, e) => a + e.amt, 0);
  const bksA0 = tA.bks, bksB0 = tB.bks, owedA = hA.owed = hA.rent, owedB = hB.owed = Math.round(2 * tB.inc / INC_DAYS * 365), claimA0 = llA.rentClaim, claimB0 = llB.rentClaim, inA0 = llA.rentIn;
  evict(hA, true); evict(hB, true);
  out.rentDebtOnEviction = tA.rentDebt === owedA && tB.rentDebt === owedB && llA.rentClaim === claimA0 + owedA && llB.rentClaim === claimB0 + owedB && tA.home < 0 && hA.owed === 0;
  let rdOk = true, paidDay = null, bkB = null;
  const checkAll = () => {
    const sum = S.cit.reduce((s, c) => s + c.cash, 0) + S.firms.reduce((s, f) => s + f.cash, 0) + vaultTotal();
    if (sum !== S.total || !depositsBacked() || Math.abs(S.cit.reduce((a, c) => a + finWorth(c), 0) - S.total) >= 2 * S.cit.length) rdOk = false;
    const rd = S.cit.reduce((a, c) => a + c.rentDebt, 0);
    if (rd !== S.cit.reduce((a, c) => a + c.rentClaim, 0) || S.cit.some(c => !Number.isInteger(c.rentDebt) || c.rentDebt < 0 || c.rentClaim < 0 || c.rentDebt !== c.rentTo.reduce((a, e) => a + e.amt, 0))) rdOk = false;
  };
  checkAll();
  for (let d = 0; d < 400 && (paidDay == null || bkB == null); d++) {
    tick(); checkAll();
    if (paidDay == null && claimFrom(tA, llA) === 0 && tA.bks === bksA0) paidDay = S.day;
    if (bkB == null && tB.bks > bksB0) bkB = S.day;
  }
  out.rentDebtConserved = rdOk;
  out.rentDebtPaidToLandlord = paidDay != null && llA.rentIn - inA0 >= owedA;
  out.rentDebtWipedByBankruptcy = bkB != null && tB.rentDebt === 0 && claimFrom(tB, llB) === 0 && tB.bkUntil === bkB + BK_DAYS;
  out.rentDebt = { owedA: owedA / 100, paidDay: paidDay && paidDay - 400, owedB: owedB / 100, bankruptDay: bkB && bkB - 400 };
  // Bankruptcy sells shares on the market: give a shareholder a big unpaid-rent debt and file.
  });
  sec(["bankruptcySellsShares","forcedSale"], () => {
  reset(7); for (let d = 0; d < WARM; d++) tick();
  // (A mid-sized holder: the biggest one's stakes can be too large for anyone to absorb at once, depending on the path.)
  { const hs = S.live.filter(c => c.hold.length && !owes(c) && !c.hold.some(h => S.firms[h.f].founder === c.id)).sort((a, b) => stocksOf(b) - stocksOf(a)), c = hs[Math.floor(hs.length / 4)], ll = S.live.find(x => x !== c && !isMinor(x));
    const n0 = c.hold.length, forced0 = S.soldBy.forced || 0, fs0 = S.forcedSales, essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
    addRentDebt(c, ll, 2 * stocksOf(c)); fileBankruptcy(c, essDay);
    const sum = S.cit.reduce((s, x) => s + x.cash, 0) + S.firms.reduce((s, f) => s + f.cash, 0) + vaultTotal();
    out.bankruptcySellsShares = n0 > 0 && c.hold.length < n0 && (c.hold.length === 0 || owes(c) === 0) && S.forcedSales > fs0 && sum === S.total && sharesConsistent() && c.rentDebt === 0;
    out.forcedSale = { holdings: n0, left: c.hold.length, viaMarket$: Math.round(((S.soldBy.forced || 0) - forced0) / 100) }; }
  // Ages, households, births, deaths and inheritance.
  });
  sec(["birthJoinsHousehold","childNoWorkParentPays","adultCanWork","adultStaysUntilAffordable","adultLeft","lifeMoneyConserved","estateSplitEqually","estateMoneyConserved","noHeirsToAllAdults","longRunIdentities","longRunHouseholds","longRun","populationChanges"], () => { reset(7); for (let d = 0; d < 30; d++) tick();
    const money = () => S.cit.reduce((s, c) => s + c.cash, 0) + S.firms.reduce((s, f) => s + f.cash, 0) + vaultTotal();
    const ok = () => money() === S.total && depositsBacked() && Math.abs(S.cit.reduce((a, c) => a + finWorth(c), 0) - S.total) < 2 * S.cit.length && sharesConsistent();
    const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
    // 1. A birth: the baby lives in its parent's home, belongs to their household and is paid for by them.
    const p = S.live.find(c => ageOf(c) >= FERT_LO && ageOf(c) < FERT_HI && c.with < 0 && c.home >= 0 && c.job >= 0 && !owes(c) && S.live.every(x => x.par !== c.id - 1));
    const dep0 = depsOf(p), n0 = S.cit.length, kid = bear(p); countDeps();
    out.birthJoinsHousehold = S.cit.length === n0 + 1 && S.live.includes(kid) && kid.par === p.id - 1 && kid.with === p.id - 1 && kid.home < 0 && dwelling(kid) === p.home
      && headOf(kid) === p && payerOf(kid) === p && depsOf(p) === dep0 + CHILD_NEED && kid.cash === 0 && kid.inc === 0 && homeStatus(kid) === "With family";
    // 2. A child doesn't work, and its parent pays for what it buys.
    const pSpent0 = p.spent; let kidOk = true, kidBought = 0;
    for (let d = 0; d < 60; d++) { tick(); if (kid.job >= 0 || kid.cash !== 0 || kid.dep !== 0 || kid.spent !== 0 || kid.hold.length || inWorkforce(kid)) kidOk = false; }
    kidBought = kid.log.length;
    out.childNoWorkParentPays = kidOk && kidBought > 0 && p.spent > pSpent0 && kid.log.every(b => b.day > S.day - 61) && !kid.dead;
    // 3. Turning 18: can work; stays in the parent's home until they can afford rent (never homeless for it).
    kid.born = S.day - ADULT * 365; kid.classes = 300; countDeps();
    let homeOk = true, moveOk = null; const wasHome = dwelling(kid);
    for (let d = 0; d < 300 && moveOk == null; d++) {
      tick();
      if (kid.dead) break;
      if (kid.with >= 0 && dwelling(kid) < 0 && dwelling(p) >= 0) homeOk = false;
      if (kid.with < 0 && kid.home >= 0) { const h = S.houses[kid.home]; moveOk = kid.job >= 0 && (h.ownerC === kid.id - 1 || h.rent <= kid.moveCap + 1); }   // (rewritten for plan item 14: the 35%-of-income renter's cap is gone; the rent must fit what their own budget allowed when they left home)
    }
    out.adultCanWork = inWorkforce(kid) && !isMinor(kid);
    out.adultStaysUntilAffordable = homeOk && wasHome >= 0 && moveOk !== false;
    out.adultLeft = { job: kid.job >= 0 ? IND[indOf(kid)].ind : null, movedOut: moveOk, home: homeStatus(kid) };
    out.lifeMoneyConserved = ok();
    // 4. A death: the estate goes to the children in equal shares (cash, savings, shares; homes with their mortgages);
    //    the eldest child living there takes over the home. Money is conserved exactly.
    const d0 = S.live.filter(c => !isMinor(c) && c.with < 0 && c.home >= 0 && S.houses[c.home].ownerC === c.id - 1 && !owes(c) && !bizLoanOf(c) && c.hold.length && c.cash + c.dep > 0
      && S.live.every(x => x.par !== c.id - 1) && !S.firms.some(f => !f.closed && f.founder === c.id)).sort((a, b) => b.cash + b.dep - a.cash - a.dep)[0];
    const k1 = bear(d0), k2 = bear(d0); k1.born = S.day - 30 * 365; k2.born = S.day - 25 * 365; countDeps();   // two grown children still at home
    settleJob(d0);                                                     // (paid for the days worked first: dying settles it)
    const home0 = d0.home, homes0 = homesOf(d0).map(h => h.id), cash0 = d0.cash, dep0b = d0.dep, holds0 = d0.hold.map(h => [h.f, h.shares]), m0 = money();
    die(d0, essDay);
    const gotC = [k1, k2].map(k => k.cash), gotD = [k1, k2].map(k => k.dep);
    out.estateSplitEqually = d0.dead && !S.live.includes(d0) && d0.cash === 0 && d0.dep === 0 && !d0.hold.length && !homesOf(d0).length
      && gotC[0] + gotC[1] === cash0 && Math.abs(gotC[0] - gotC[1]) <= 1 && gotD[0] + gotD[1] === dep0b && Math.abs(gotD[0] - gotD[1]) <= 1
      && holds0.every(([f, n]) => { const a = holdOf(k1, S.firms[f])?.shares || 0, b = holdOf(k2, S.firms[f])?.shares || 0; return a + b === n && Math.abs(a - b) <= 1; })
      && homes0.every(id => [k1, k2].some(k => S.houses[id].ownerC === k.id - 1)) && S.houses[home0].occ === k1.id - 1 && k1.home === home0 && k1.with < 0 && k2.with === k1.id - 1;
    out.estateMoneyConserved = money() === m0 && ok();
    // 5. Nobody to inherit (no children, parent or siblings): everything is split among all living adults.
    const lone = S.live.filter(c => !isMinor(c) && !owes(c) && !bizLoanOf(c) && c.cash + c.dep > 100000 && (c.home < 0 || !S.houses[c.home].owed) && S.live.every(x => x.par !== c.id - 1) && !S.firms.some(f => !f.closed && f.founder === c.id))
      .sort((a, b) => b.cash + b.dep - a.cash - a.dep)[0];
    lone.par = -1; for (const x of S.live) if (x.par === lone.id - 1) x.par = -1;
    for (const c of S.live) settleJob(c);                              // (everyone's days worked paid first: a death settles the person who died)
    const adults0 = S.live.filter(c => c !== lone && !isMinor(c)), before = new Map(adults0.map(c => [c, c.cash + c.dep])), tot = lone.cash + lone.dep, nh0 = S.noHeirs;
    die(lone, essDay);
    const gains = adults0.map(c => c.cash + c.dep - before.get(c));
    out.noHeirsToAllAdults = S.noHeirs === nh0 + 1 && gains.reduce((a, b) => a + b, 0) === tot && Math.max(...gains) - Math.min(...gains) <= 2 && lone.cash + lone.dep === 0 && !lone.hold.length && ok();
    // 6. A long run: people are born, grow up, retire and die; money and every identity hold the whole way.
    reset(11); let longOk = true, struct = true;
    for (let d = 0; d < 3650; d++) {
      tick();
      if (money() !== S.total || !depositsBacked()) longOk = false;
      if (d % 73 === 0) {
        if (!ok()) longOk = false;
        for (const c of S.cit) {
          if (c.dead && !c.trust && (c.cash || c.dep || c.hold.length || c.home >= 0 || c.job >= 0 || c.debt || c.rentDebt || c.rentClaim || S.live.includes(c))) struct = false;
          if (!c.dead && isMinor(c) && (c.job >= 0 || c.home >= 0 || c.hold.length || c.with < 0 || homesOf(c).length || c.cash + c.dep > 0)) struct = false;
          if (!c.dead && c.home >= 0 && c.with >= 0) struct = false;
          if (!c.dead && c.with >= 0 && (S.cit[c.with].dead || headOf(c).with >= 0)) struct = false;
          if (!c.dead && c.retired && c.job >= 0) struct = false;
        }
        if (S.houses.some(h => !h.gone && ((h.occ >= 0 && S.cit[h.occ].dead) || (h.ownerC >= 0 && S.cit[h.ownerC].dead)))) struct = false;
        if (S.loans.some(l => !l.closed && S.cit[l.ci].dead) || S.bl.some(l => !l.closed && S.cit[l.ci].dead)) struct = false;
      }
    }
    out.longRunIdentities = longOk && ok();
    out.longRunHouseholds = struct;
    out.longRun = { pop: S.live.length, born: S.births, died: S.deathsN, estates: S.estates, noHeirs: S.noHeirs, movedIn: S.movedIn, medAge: +S.hist.medAge.at(-1).toFixed(1), kids: S.hist.ag0.at(-1), old: S.hist.ag65.at(-1),
      life: +(S.deaths.reduce((a, x) => a + x.age, 0) / Math.max(1, S.deaths.length)).toFixed(1), homeless: S.hist.homeless.at(-1), own: S.hist.own.at(-1) };
    out.populationChanges = S.births > 5 && S.deathsN >= 5 && S.hist.pop.at(-1) === S.live.length && S.hist.pop.at(-1) === N_CIT + S.births - S.deathsN; });
  // A housed retiree with no income and only a few weeks of essentials in savings is never short of groceries while any are on the shelf.
  sec(["retireeBuysGroceries","retireeGroceries"], () => { reset(7);
    for (let d = 0; d < 30; d++) tick();
    const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
    const r = S.live.find(x => x.retired && x.with < 0 && x.home >= 0 && S.houses[x.home].ownerC === x.id - 1 && depsOf(x) === 0 && !owes(x) && !bizLoanOf(x));
    const donor = S.live.filter(x => x !== r && !isMinor(x)).sort((a, b) => b.dep - a.dep)[0];
    // Leave them 25 days of essentials (under the retirees' 30-day cushion, so their spending budget is ~0), no income, and hungry.
    const want$ = 25 * essDay, have = r.cash + r.dep;
    if (have > want$) { const x = Math.min(r.dep, have - want$); moveDep(r, donor, x); const y = Math.max(0, r.cash - want$); r.cash -= y; donor.cash += y; }
    else { const x = Math.min(donor.dep, want$ - have); moveDep(donor, r, x); }
    r.incRing.fill(0); r.inc = 0; r.want[0] = 150;
    const spent0 = r.spent; let worst = 0, bought = 0;
    let hungryWithFood = 0;
    for (let d = 0; d < 20 && !r.dead; d++) { tick(); if (d >= 2) worst = Math.max(worst, r.want[0]); if (d >= 2 && r.want[0] >= 100 && openFirms(0).some(f => f.stock >= 1)) hungryWithFood++; bought += r.log.filter(b => b.day === S.day && b.g === 0).length; }
    out.retireeBuysGroceries = !r.dead && hungryWithFood === 0 && bought >= 10;   // hungry only when groceries sold out
    out.retireeGroceries = { units: bought, worstWant: Math.round(worst), hungryWithFood, spent$: Math.round((r.spent - spent0) / 100) }; });
  // Determinism.
  sec(["deterministic","fitsInd","fitsCit","fitsHome","fitsMap","mapDrawn","mapDrawsBizLots","fitsDetail","holdingsListed","holdingsFit","settingsFits","savingSeries","savingChartDrawn","savingTitleFits","savingRange","velocitySeries","velocityChartDrawn","velocityTitleFits","velocityRange","indexSeries","indexChartDrawn","indexTitleFits","indexRange","valueSeries","cpiSeries","cpiBasket","worthChartDrawn","cpiChartDrawn","bigMacSeries","bigMacChartDrawn","gdpSeries","gdpChartsDrawn","gdpEnd","rateSeries","rateChartDrawn","techSeries","techChartDrawn","techLegendFits","techEnd","worthTitleFits","cpiTitleFits","bigMacTitleFits","gdpTitlesFit","rateTitleFits","techTitleFits","bigMacRange","tileLabelsFit","onlyDayTile","miniSeries","miniChartsDrawn","miniTitlesFit","miniLegendFits","miniEndLabelsFit","miniTipsMoved","miniEnd","miniHeightsOk","chartHeightsOk","priceAxisOk","barPitchOk","priceTickGapOk","cpiRange","valueEnd","chartH","netWorthSeries","netWorthChart","newColumnsClipped","clippedText","headerWraps","sortFailures","filterNarrows","csvRowsMatch"], () => {
  const snap = () => S.cit.map(c => c.cash + ":" + c.job).join(",");
  reset(42); for (let i = 0; i < 300; i++) tick(); const a = snap();
  reset(42); for (let i = 0; i < 300; i++) tick(); out.deterministic = a === snap();
  advance(0);
  // Layout, both tabs + detail.
  out.fitsInd = (setTab("ind"), fits());
  setTab("cit"); out.fitsCit = fits();
  setTab("home"); out.fitsHome = fits();
  setTab("map"); out.fitsMap = fits(); out.mapDrawn = mapGeom.length === liveHouses().filter(h => !h.apt).length + new Set(liveHouses().filter(h => h.apt).map(h => h.lot)).size + bizLotIdx().length;   // one marker per house, apartment building and business lot
  out.mapDrawsBizLots = bizLotIdx().length > 0 && ui.mapDrawn.biz + ui.mapDrawn.empty === bizLotIdx().length && mapGeom.filter(g => typeof g.id === "string" && g.id[0] === "b").length === bizLotIdx().length
    && /business/.test(document.getElementById("mapCount").textContent) && [...document.querySelectorAll("#hostMap .key")].some(k => k.textContent === "Business") && [...document.querySelectorAll("#segMapLabel button")].some(b => b.textContent === "Property value");
  { const rich = S.live.slice().sort((a, b) => b.hold.length - a.hold.length || a.id - b.id)[0];
    openDetail(rich.id); out.fitsDetail = fits();
    const rows = [...document.querySelectorAll("#dHold > div")], sh = document.querySelector("#dHold").previousElementSibling;
    out.holdingsListed = rich.hold.length > 0 && rows.length === rich.hold.length;
    out.holdingsFit = rows.every(r => r.scrollWidth <= r.clientWidth + 1) && sh.scrollWidth <= sh.clientWidth + 1;
    closeDetail(); }
  toggleSettings(true); const sr = settingsPop.getBoundingClientRect();
  out.settingsFits = sr.bottom <= innerHeight && sr.left >= 0;
  // Saving rate series and chart.
  { const sv = S.hist.save, real = sv.filter(v => v != null);
    out.savingSeries = sv.length === S.hist.citCash.length && real.length > 100 && real.every(Number.isFinite);
    setTab("ind"); drawSave();
    const cd = cvSave.getContext("2d").getImageData(0, 0, cvSave.width, cvSave.height).data;
    let ink = 0; for (let i = 3; i < cd.length; i += 4) if (cd[i]) ink++;
    out.savingChartDrawn = ink > 200 && saveGeom != null;
    const tt = document.querySelector("#mid-card .sec-h b[data-tip^='Share of citizens']");
    out.savingTitleFits = !!tt && tt.scrollWidth <= tt.clientWidth + 1 && tt.getClientRects().length === 1;
    out.savingRange = { lo: Math.round(Math.min(...real)), hi: Math.round(Math.max(...real)) }; }
  // Money velocity series and chart.
  { const v = S.hist.vel, real = v.filter(x => x != null);
    out.velocitySeries = v.length === S.hist.citCash.length && real.length > 100 && real.every(x => Number.isFinite(x) && x > 0);
    setTab("ind"); drawVel();
    const cd = cvVel.getContext("2d").getImageData(0, 0, cvVel.width, cvVel.height).data;
    let ink = 0; for (let i = 3; i < cd.length; i += 4) if (cd[i]) ink++;
    out.velocityChartDrawn = ink > 200 && velGeom != null;
    const tt = [...document.querySelectorAll("#mid-card .sec-h b")].find(b => b.textContent === "Money velocity");
    out.velocityTitleFits = !!tt && tt.scrollWidth <= tt.clientWidth + 1 && tt.getClientRects().length === 1;
    out.velocityRange = { lo: +Math.min(...real).toFixed(1), hi: +Math.max(...real).toFixed(1) }; }
  // Stock index series and chart.
  { const ix = S.hist.index;
    out.indexSeries = ix.length === S.hist.citCash.length && ix[0] === 100 && ix.every(v => Number.isFinite(v) && v > 0) && S.hist.trades.length === ix.length;
    drawIndex();
    const cd = cvIndex.getContext("2d").getImageData(0, 0, cvIndex.width, cvIndex.height).data;
    let ink = 0; for (let i = 3; i < cd.length; i += 4) if (cd[i]) ink++;
    out.indexChartDrawn = ink > 200 && indexGeom != null;
    const tt = [...document.querySelectorAll("#mid-card .sec-h b")].find(b => b.textContent === "Stock index");
    out.indexTitleFits = !!tt && tt.scrollWidth <= tt.clientWidth + 1 && tt.getClientRects().length === 1;
    out.indexRange = { lo: Math.round(Math.min(...ix)), hi: Math.round(Math.max(...ix)) }; }
  // Homes / businesses value and CPI series and charts.
  { const H = S.hist, n = H.citCash.length, fin = a => a.length === n && a.every(v => Number.isFinite(v) && v > 0);
    out.valueSeries = fin(H.homesVal) && fin(H.bizVal);
    out.cpiSeries = H.cpi.length === n && H.cpi[0] === 100 && H.cpi.every(v => Number.isFinite(v) && v > 0) && !!S.cpiQ;
    out.cpiBasket = (() => { const w = cpiWeights(); return !!w && w[B] === undefined && w[BANK] === undefined && Math.abs(Object.values(w).reduce((a, b) => a + b, 0) - 1) < 1e-9 && w.rent > 0; })();
    setTab("ind"); drawWorth(); drawCpi(); drawBigMac(); drawGdp(); drawRate();
    const ink = cv => { const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) k++; return k; };
    out.worthChartDrawn = ink(cvWorth) > 200 && worthGeom != null;
    out.cpiChartDrawn = ink(cvCpi) > 200 && cpiGeom != null;
    out.bigMacSeries = H.bigmac.length === n && !!S.cpiQ && H.bigmac.slice(CPI_WIN).every(v => Number.isFinite(v) && v > 0) && H.bigmac.slice(1, CPI_WIN).every(v => v == null || (Number.isFinite(v) && v > 0));
    out.bigMacChartDrawn = ink(cvBigMac) > 200 && bmGeom != null;
    // GDP: one entry a day, never negative, parts add up to the total; real = nominal ÷ CPI; both charts drawn with their legends inside.
    { const P = H.gdpParts, ok = a => a.length === n && a.every(v => Number.isFinite(v) && v >= 0);
      out.gdpSeries = ok(H.gdp) && ok(H.gdpReal) && Object.values(P).every(ok) && H.gdp.every((v, i) => Object.values(P).reduce((a, p) => a + p[i], 0) === v)
        && H.gdpReal.every((v, i) => Math.abs(v - H.gdp[i] * 100 / cpiOr100(H, i)) <= 1e-6 * Math.max(1, v)) && H.gdp.slice(1).some(v => v > 0);
      out.gdpChartsDrawn = ink(cvGdp) > 200 && ink(cvGdpPc) > 200 && !!gdpGeom.total?.area && !!gdpGeom.pc?.area && gdpGeom.total.legendEnd <= gdpGeom.total.area.x1 && gdpGeom.pc.legendEnd <= gdpGeom.pc.area.x1;
      const G = gdpSeries(); out.gdpEnd = { realPc: Math.round(G.realPc.at(-1)), nomPc: Math.round(G.nomPc.at(-1)), real: Math.round(G.real.at(-1)) }; }
    out.rateSeries = H.rate.length === n && H.bizRate.length === n && H.rate.every(v => Number.isFinite(v) && v >= RATE_MIN)
      && H.bizRate.every((v, i) => Number.isFinite(v) && v >= H.rate[i] + BL_MARGIN - 0.01) && H.rate.at(-1) === S.rate;
    out.rateChartDrawn = ink(cvRate) > 200 && rateGeom != null;
    drawTech();
    out.techSeries = TECH_G.every(g => H.tech[g].length === n && H.tech[g].every(v => Number.isFinite(v) && v >= 1 - 1e-9)) && H.tech[BANK].every(v => v === 1)
      && H.btCum.length === n && H.btCum.at(-1) === S.breakthroughs && H.rsAvg.every(v => v >= 0 && v <= RS_MAX);
    out.techChartDrawn = ink(cvTech) > 200 && techGeom != null && techGeom.top.length === 3;
    out.techLegendFits = !!techGeom && techGeom.legendEnd <= techGeom.area.x1;
    out.techEnd = { avg: +techGeom.avg.at(-1).toFixed(3), top: techGeom.top.map(g => IND[g].id + " " + H.tech[g].at(-1).toFixed(2)).join(", "), breakthroughs: S.breakthroughs, research: +(H.rsAvg.at(-1) * 100).toFixed(1) };
    const one = el => !!el && el.scrollWidth <= el.clientWidth + 1 && el.getClientRects().length === 1;
    const ttl = t => [...document.querySelectorAll("#mid-card .sec-h b")].find(b => b.textContent === t);
    out.worthTitleFits = one(ttl("Total wealth")); out.cpiTitleFits = one(ttl("Consumer prices (CPI)")); out.bigMacTitleFits = one(ttl("Hours to buy the basket")); out.gdpTitlesFit = one(ttl("GDP")) && one(ttl("GDP per capita")); out.rateTitleFits = one(ttl("Mortgage rate")); out.techTitleFits = one(ttl("Technology by industry"));
    out.bigMacRange = { lo: +Math.min(...H.bigmac.filter(v => v != null)).toFixed(1), hi: +Math.max(...H.bigmac.filter(v => v != null)).toFixed(1) };
    out.tileLabelsFit = [...document.querySelectorAll(".tile .k, .tile .v")].every(one);
    out.onlyDayTile = document.querySelectorAll(".tile").length === 1 && document.getElementById("tile-day").textContent === fmtNum(S.day);
    drawMinis();
    out.miniSeries = ["bkCum", "giniInc", "top10", "capB", "capM", "invCum"].every(k => H[k].length === n && H[k].every(Number.isFinite)) && H.giniInc.every(v => v >= -0.01 && v <= 1.01) && H.top10.every(v => v >= 0 && v <= 150) && H.bkCum.at(-1) === S.bankruptcies;
    out.miniChartsDrawn = MINIS.map(m => [m.id, ink(m.cv) > 200 && m.geom != null]).filter(x => !x[1]).map(x => x[0]);
    out.miniTitlesFit = MINIS.filter(m => !one(m.cv.closest(".sec").querySelector(".sec-h b"))).map(m => m.id);
    out.miniLegendFits = MINIS.filter(m => { const h = m.cv.closest(".sec").querySelector(".sec-h"); return h.scrollWidth > h.clientWidth + 1 || h.getClientRects().length !== 1 || h.offsetHeight > 24; }).map(m => m.id);
    out.miniEndLabelsFit = MINIS.filter(m => !m.custom).every(m => {   // (the age pyramid has no end labels)
 const c2 = m.cv.getContext("2d"); c2.font = FONT; const wd = Math.max(...m.series.map(x => { const v = x.d()[n - 1]; return v == null ? 0 : c2.measureText(m.fmt(v)).width; })); return m.geom && m.geom.area.x1 + 6 + wd <= m.cv.getBoundingClientRect().width; });
    out.miniTipsMoved = MINIS.every(m => m.cv.closest(".sec").querySelector(".sec-h b").dataset.tip.length > 20);
    out.miniEnd = MINIS.filter(m => !m.custom).map(m => m.id + "=" + m.series.map(x => { const v = x.d()[n - 1]; return v == null ? "-" : +v.toFixed(2); }).join("/")).join(" ");
    out.miniHeightsOk = MINIS.every(m => m.cv.parentElement.getBoundingClientRect().height >= 150);
    const hts = [...document.querySelectorAll("#mid-card .cv-wrap")].map(e => Math.round(e.getBoundingClientRect().height));
    out.chartHeightsOk = hts.every(v => v >= 150);
    out.priceAxisOk = pricePanels.length > 0 && pricePanels.every(p => p.area.y1 - p.area.y0 >= 85);
    out.barPitchOk = [cvWorkers, cvWages].every(cv => { drawWorkers(); drawWages(); const g = cv._geom; return g && g.length > 1 && g[1].y1 - g[1].y0 >= 16; });
    out.priceTickGapOk = (() => { drawPrices(); return pricePanels.every(p => (p.area.y1 - p.area.y0) / 4 >= 14); })();
    out.cpiRange = { lo: +Math.min(...H.cpi).toFixed(0), hi: +Math.max(...H.cpi).toFixed(0), infl: inflation(n - 1) == null ? null : +inflation(n - 1).toFixed(1) };
    out.valueEnd = { homes$M: +(H.homesVal.at(-1) / 1e8).toFixed(1), biz$M: +(H.bizVal.at(-1) / 1e8).toFixed(1) };
    out.chartH = { list: hts };
    out.netWorthSeries = H.netWorth.length === n && H.netWorth.every(Number.isFinite) && H.netWorth.at(-1) === S.cit.reduce((a, c) => a + (c.trust ? 0 : netWorth(c)), 0);
    out.netWorthChart = (() => { drawWorth(); const g = worthGeom;   // the pieces add up to net worth every day; the legend fits in two rows
      return !!g && g.nv.length === n && H.netWorth.every((v, i) => Math.abs(H.nwParts.reduce((t, a) => t + a[i], 0) - v) <= 1) && g.rows <= 1; })();
    out.netWorthEnd$M = +(H.netWorth.at(-1) / 1e8).toFixed(1); }
  // New Businesses columns: headers and cells not clipped.
  { setTab("ind"); tInd.renderHead(); tInd.renderBody(); const bad = [];
    for (const id of ["sp", "nshares", "mcap", "dy", "issued", "topown", "cost", "bloan", "rs", "tech", "kb", "km", "founder", "owner"]) {
      const th = document.querySelector(`#hostInd th[data-id="${id}"]`); if (!th) { bad.push(id + ":missing"); continue; }
      const lbl = th.querySelector(".lbl"); if (lbl.scrollHeight > lbl.clientHeight + 1 || lbl.scrollWidth > lbl.clientWidth + 1) bad.push(id + ":header");
      for (const tr of document.querySelectorAll("#hostInd tbody tr")) { const td = tr.cells[th.cellIndex]; if (td && td.scrollWidth > td.clientWidth + 1) { bad.push(id + ":cell " + td.textContent); break; } }
    }
    // Citizens' new columns (age, status, household, children) too.
    setTab("cit"); tCit.renderHead(); tCit.renderBody();
    for (const id of ["age", "status", "hh", "kids", "job", "home"]) {
      const th = document.querySelector(`#hostCit th[data-id="${id}"]`); if (!th) { bad.push(id + ":missing"); continue; }
      const lbl = th.querySelector(".lbl"); if (lbl.scrollHeight > lbl.clientHeight + 1 || lbl.scrollWidth > lbl.clientWidth + 1) bad.push(id + ":header");
      for (const tr of document.querySelectorAll("#hostCit tbody tr")) { const td = tr.cells[th.cellIndex]; if (td && td.scrollWidth > td.clientWidth + 1) { bad.push(id + ":cell " + td.textContent); break; } }
    }
    setTab("ind");
    out.newColumnsClipped = bad; }
  // Single-line text not clipped.
  const clipped = [...document.querySelectorAll(".tile .k, .tile .v, h1, .btn, .tab, .card-h, .control-label span, .value-badge, .sec-h b, .detail-stats .k")]
    .filter(el => el.offsetParent && el.scrollWidth > el.clientWidth + 1).map(el => el.textContent.trim());
  out.clippedText = clipped; toggleSettings(false);
  out.headerWraps = [...document.querySelectorAll(".tile .v, .btn, .value-badge")].filter(el => el.offsetParent && el.getClientRects().length > 1 || el.offsetHeight > 28).map(el => el.textContent);
  // Table: every column sorts both ways.
  const sortOk = {};
  for (const T of [tInd, tCit, tHome]) for (const c of T.o.columns) {
    for (const dir of ["asc", "desc"]) {
      T.st.sort = { id: c.id, dir }; T.refresh();
      const vals = T.lastRows.map(r => c.get(r)).filter(v => !T.isBlank(v));
      let ok = true;
      for (let i = 1; i < vals.length; i++) { const cmp = c.type === "num" ? vals[i] - vals[i - 1] : String(vals[i]).localeCompare(String(vals[i - 1])); if (dir === "asc" ? cmp < 0 : cmp > 0) ok = false; }
      if (!ok) sortOk[T.o.key + "." + c.id + "." + dir] = false;
    }
  }
  out.sortFailures = Object.keys(sortOk);
  const medCash = S.live.map(c => c.cash).sort((a, b) => a - b)[S.live.length >> 1] / 100 + 0.01;
  tCit.st.sort = { id: "id", dir: "asc" }; tCit.setFilter("cash", { min: medCash });
  out.filterNarrows = tCit.shown < tCit.total && tCit.lastRows.every(c => c.cash / 100 >= medCash);
  out.csvRowsMatch = tCit.csv().count === tCit.shown;
  // Research. Labor: the same run with one business researching 20% for a day makes exactly 80% of the units it would have.
  });
  sec(["researchDivertsLabor","researchOffIsOff","researchMoneyConserved","breakthroughRaisesTech","diffusionClosesGap","startupAtAvgTech"], () => { const X0 = params.research, money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal() === S.total;
    params.research = 0;
    const madeAfter = rs => { newSim(11); for (let d = 0; d < 30; d++) tick(); const f = S.firms[0]; f.rs = rs; tick(); return f.made; };
    const without = madeAfter(0), withR = madeAfter(0.2);
    out.researchDivertsLabor = without > 0 && withR < without && Math.abs(withR - 0.8 * without) < 1e-9 * without;
    // Off: no research, no breakthroughs, tech stays 1×.
    newSim(11); for (let d = 0; d < 200; d++) tick();
    out.researchOffIsOff = S.breakthroughs === 0 && S.firms.every(f => f.rs === 0 && f.tech === 1);
    // A breakthrough raises tech (forced with a stand-in random stream: every draw 0 = a sure hit at the smallest gain).
    params.research = 1; newSim(11); let ok = true;
    for (let d = 0; d < 400; d++) { tick(); if (!money()) ok = false; }
    const two = () => IND.some((_, k) => k !== BANK && openFirms(k).length >= 2);
    for (let d = 0; d < 3000 && (!two() || !S.breakthroughs); d++) { tick(); if (!money()) ok = false; }   // run on until a breakthrough and some industry has two businesses (for diffusion below)
    out.researchMoneyConserved = ok && S.breakthroughs > 0 && S.firms.some(f => !f.closed && f.rs > 0);
    const live = openFirms().filter(f => f.g !== BANK && S.cit.some(c => c.job === f.id)), f = live[0], rr = S.rrng;
    for (const x of S.firms) { x.rs = 0; x.tech = 1; }
    f.rs = 0.2; const bt = S.breakthroughs; S.rrng = () => 0; researchDay();
    out.breakthroughRaisesTech = Math.abs(f.tech - (1 + RD_GAIN_LO)) < 1e-12 && S.breakthroughs === bt + 1 && S.firms.every(x => x === f || x.tech === 1);
    // Diffusion: a business behind its industry's best closes RD_DIFFUSE of the gap in a year (no breakthroughs: every draw 0.999999).
    const g = IND.map((_, k) => k).find(k => k !== BANK && openFirms(k).length >= 2);
    if (g == null) out.diffusionClosesGap = false;   // needs an industry with 2 businesses
    else { const [a, b] = openFirms(g); for (const x of S.firms) { x.rs = 0; x.tech = 1; } a.tech = 2; S.rrng = () => 0.999999;
      for (let d = 0; d < 365; d++) researchDay();
      out.diffusionClosesGap = Math.abs((a.tech - b.tech) - (1 - RD_DIFFUSE)) < 1e-6 && a.tech === 2;
      // A startup enters at its industry's average tech.
      out.startupAtAvgTech = Math.abs(techStart(g).tech - openFirms(g).reduce((t, x) => t + x.tech, 0) / openFirms(g).length) < 1e-12; }
    S.rrng = rr; params.research = X0; });
  // Disasters. Off: none ever. A fire destroys exactly one home, its occupant moves out and the owner still owes the mortgage
  // (as debt); a storm hurts only homes inside its cluster; an earthquake hits every home and business; money is conserved through each.
  sec(["disastersOffIsOff","fireDestroysOne","fireOccupantMoves","fireMortgageStillOwed","fireMoneyConserved","fireDebtPersists","stormOnlyInCluster","stormHitsBusinesses","closedBusinessMakesNothing","damagedHomesWantRepairs","stormMoneyConserved","townRebuilds","townRebuildsCounts","quakeHitsEverything","quakeMoneyConserved","disastersHappen"], () => { const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal() === S.total && depositsBacked();
    params.disasters = 0; reset(7); for (let d = 0; d < 3000; d++) tick();
    out.disastersOffIsOff = !S.dis && S.demolished >= 0;
    reset(7); for (let d = 0; d < WARM; d++) tick(); params.disasters = 1;
    let live0 = liveHouses().length;
    const short = x => S.loans[x.loan].bal - S.cit[x.ownerC].cash - S.cit[x.ownerC].dep - stocksOf(S.cit[x.ownerC]);   // owed beyond what they have: can't pay it off at once
    // (Fixture: an owner-occupier with a mortgage; on a day when nobody has one, the poorest owner-occupier borrows half their
    // home's value from the bank with the fullest vault: a loan written directly, vault to their pocket, spent elsewhere.)
    if (!liveHouses().some(x => x.loan != null && x.occ === x.ownerC)) {
      const x = liveHouses().filter(x => x.occ >= 0 && x.occ === x.ownerC).sort((a, b) => cashAvail(S.cit[a.ownerC]) - cashAvail(S.cit[b.ownerC]) || a.id - b.id)[0], o = S.cit[x.ownerC], b = bankList().sort((p, q) => q.res - p.res || p.id - q.id)[0];
      const amt = Math.min(Math.round(houseValue(x) / 2), Math.floor(b.res / 2)), r = b.rate, l = { id: S.loans.length, h: x.id, ci: o.id - 1, bk: b.id, bal: amt, amt, rate: r, pay: mortgagePay(amt, r), pd: 0, m: 1, peak: false, due: S.day + 30, missed: 0, closed: false, start: S.day };
      b.res -= amt; S.loans.push(l); x.loan = l.id; const to = S.live.find(y => y !== o && !owes(y) && !isMinor(y)); to.cash += amt; }
    const h = liveHouses().filter(x => x.loan != null && x.occ === x.ownerC).sort((a, b) => short(b) - short(a))[0], c = S.cit[h.ownerC], bal = S.loans[h.loan].bal, debt0 = c.debt;
    const paid0 = c.debtPaid || 0, ev = disFire(h);
    out.fireDestroysOne = ev.destroyed === 1 && liveHouses().length === live0 - 1 && h.gone && S.dis.fires === 1 && S.dis.rubble[h.lot] === S.day;
    out.fireOccupantMoves = c.home === -1 && h.occ === -1;
    out.fireMortgageStillOwed = c.debt === debt0 + bal && S.loans.every(l => l.closed || l.h !== h.id) && money();
    let ok = true; for (let d = 0; d < 90; d++) { tick(); if (!money()) ok = false; }
    out.fireMoneyConserved = ok;
    out.fireDebtPersists = c.debt > 0 || c.bks > 0 || (c.debtPaid || 0) - paid0 >= bal;   // still owed, wiped in bankruptcy, or paid off: never forgiven
    // Storm: only homes inside the cluster change; some destroyed, some damaged.
    reset(7); for (let d = 0; d < WARM; d++) tick(); params.disasters = 1;
    const pre = new Map(S.houses.map(x => [x.id, x.cond])), n0 = liveHouses().length, built0 = S.built, reb0 = S.rebuilds, cx = 8, cy = 5, R = 4;
    const st = disStorm(cx, cy, R, 0.4);
    const inside = x => (x.x - cx) ** 2 + (1.5 * (x.y - cy)) ** 2 <= R * R;
    out.stormOnlyInCluster = S.houses.every(x => inside(x) || (x.gone === false && x.cond === pre.get(x.id)))
      && st.destroyed >= 1 && st.damaged >= 1 && n0 - liveHouses().length === st.destroyed && S.houses.filter(x => x.gone && !pre.has(x.id)).length === 0
      && S.houses.filter(x => !x.gone && x.cond < pre.get(x.id)).length === st.damaged && st.loss > 0;
    out.stormHitsBusinesses = st.firms > 0 && S.firms.some(f => f.darkUntil > S.day && f.stock === 0);
    // (Fixture: rebuilding pays for the owners of the destroyed homes. Each living adult owner is given, from the richest
    // others (money only moves), what clears their debts (a destroyed home's mortgage becomes debt) plus 1.5 times the
    // cheapest builder's quote for the same home plus two months of essentials, so the case doesn't hang on whether the
    // town's path left them able to pay. Their own choice still decides; the builders then build what was ordered.)
    { const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
      const gather = (r, x) => { for (const o of S.live.filter(o => o !== r && !isMinor(o)).sort((a, b) => cashAvail(b) - cashAvail(a) || a.id - b.id)) { const need = x - cashAvail(r); if (need <= 0) break; const y = Math.min(need, Math.floor(cashAvail(o) / 2)); if (y > 0 && payOut(o, y)) r.cash += y; } };
      for (const L of S.lots) { if (!(L.own >= 0) || L.ord) continue; const c = S.cit[L.own]; if (c.dead || isMinor(c) || c.rentDebt > 0) continue;
        const u = BED_UNITS[L.bed] * QUAL_UNITS[L.q], x = c.debt + Math.round(1.5 * bQuote(buildingSeller()) * u) + 60 * essDay * (1 + depsOf(c));
        gather(c, x); if (c.debt > 0) collect(c, c.debt); } }
    const owners = S.lots.filter(L => L.own >= 0 && !L.ord).length;
    const bDel0 = S.bDel, dark = S.firms.find(f => f.darkUntil > S.day); tick(); let crewMax = Math.max(0, ...S.firms.filter(f => f.g === B).map(f => f.crew || 0));
    out.closedBusinessMakesNothing = !!dark && dark.made === 0 && dark.stock === 0;
    const hurt = S.houses.find(x => !x.gone && x.dmgTo != null && x.ownerC >= 0);
    out.damagedHomesWantRepairs = !!hurt && S.cit[hurt.ownerC].want[REP] >= 60;
    ok = true; for (let d = 0; d < 1000; d++) { tick(); if (!money()) ok = false; }
    out.stormMoneyConserved = ok;
    // Builders now also build for businesses (their capital was hit too), so count both, in homes' worth of work.
    // At least 2 homes' worth of building in 1000 days, at least one of them a home (was 3 homes before capital: see DECISIONS).
    out.townRebuildsCounts = { owners, built: S.built - built0, rebuilds: S.rebuilds - reb0, bizUnits: +(S.bDel - bDel0).toFixed(2), crewMax };
    out.townRebuilds = S.built >= built0 + 1 && S.built - built0 + S.bDel - bDel0 >= 2 && crewMax > 0;
    // Earthquake: every home loses condition (or is destroyed) and every business closes.
    reset(7); for (let d = 0; d < WARM; d++) tick(); params.disasters = 1;
    const pre2 = new Map(S.houses.map(x => [x.id, x.cond])), nq = liveHouses().length, qe = disQuake();
    out.quakeHitsEverything = qe.destroyed + qe.damaged === nq && qe.destroyed >= 1 && S.houses.every(x => x.gone || x.cond < pre2.get(x.id))
      && S.firms.filter(f => !f.closed && f.g !== BANK).every(f => f.darkUntil > S.day) && money();
    ok = true; for (let d = 0; d < 400; d++) { tick(); if (!money()) ok = false; }
    out.quakeMoneyConserved = ok;
    // At Normal the three kinds do happen over a long run.
    params.disasters = 3; reset(5); for (let d = 0; d < 365 * 30; d++) tick();
    out.disastersHappen = S.dis.fires > 0 && S.dis.log.length >= 3 && S.dis.razed + (S.dis.bizRazed || 0) >= S.dis.fires && money();
    params.disasters = 0; });
  // Pensions and retirement accounts.
  sec(["pensionPaydayFunds","retireeGetsBenefit","closedFundProRata","overfundedSurplusToOwners","raLockedBefore65","raPassesToHeirs","pensionJobPreferred","retirementLongRun","retirementSeries","pensionsHappen","pensionsPaid","retireColumns"], () => { const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal() === S.total && depositsBacked();
    const fwOk = () => Math.abs(S.cit.reduce((a, c) => a + finWorth(c), 0) - S.total) < 2 * S.cit.length;
    const ruOk = () => Math.abs(S.cit.reduce((a, c) => a + (c.trust ? 0 : c.ra), 0) + penUnits() - S.ru) <= 1e-6 * Math.max(1, S.ru);
    const nwOk = () => { const mk = S.cit.reduce((a, c) => a + shareValue(c) - shareBook(c), 0), nw = S.cit.reduce((a, c) => a + netWorth(c) - realEstate(c), 0); return Math.abs(nw - S.total - mk) < 2 * S.cit.length; };
    const ok = () => money() && fwOk() && ruOk() && nwOk();
    reset(7); for (let d = 0; d < WARM; d++) tick();
    const rich = () => S.live.filter(c => !isMinor(c) && !c.trust && owes(c) <= 0).sort((a, b) => b.cash + b.dep - a.cash - a.dep)[0];   // (never the pool's own row)
    const fromCash = amt => { let left = amt; const ps = S.live.filter(c => !isMinor(c) && !c.trust).sort((a, b) => b.cash - a.cash);   // the best-off adults' pocket cash
      if (ps.reduce((s, c) => s + c.cash, 0) < amt) return false;
      for (const c of ps) { const x = Math.min(c.cash, left); c.cash -= x; left -= x; if (!left) break; } return true; };
    const fund = (f, amt) => {                                          // from the richest adult; if their savings are stuck (low vault), from the best-off adults' cash
      if (!payOut(rich(), amt) && !fromCash(amt)) return false;
      f.pen.u += buyUnits(amt); return true; };
    const staffed = openFirms().filter(x => x.g !== BANK && x.g !== B && !x.pen && S.cit.filter(c => c.job === x.id && c.id !== x.founder).length >= 2).sort((a, b) => (openFirms(a.g).length === 1) - (openFirms(b.g).length === 1) ? (openFirms(b.g).length === 1) - (openFirms(a.g).length === 1) : S.cit.filter(c => c.job === b.id).length - S.cit.filter(c => c.job === a.id).length);   // the last business in its industry first (it can't close mid-test), then the biggest
    // (Businesses that never had a pension, so their funds start empty, with at least two paid workers: a founder working
    // alone draws no wage, so a payday would pay nothing into the fund.)
    // 1. A business that offers a pension moves part of each payday into its fund; its workers each earn a period's service.
    const f = staffed[0]; f.pen = { on: true, u: 0, since: S.day }; f.pen.paidIn = 0;
    while (S.day % params.payday !== params.payday - 1) tick();
    const staff = S.cit.filter(c => c.job === f.id), yrs0 = new Map(staff.map(c => [c, (c.pens.find(e => e.f === f.id) || { yrs: 0 }).yrs]));
    tick();
    out.pensionPaydayFunds = f.pen.paidIn > 0 && f.pen.u > 0 && staff.filter(c => c.job === f.id).every(c => Math.abs(c.pens.find(e => e.f === f.id).yrs - yrs0.get(c) - params.payday / 365) < 1e-9) && ok();
    // 2. A retiree with 20 years of service at $50,000 final pay gets 1.5% × 20 × $50,000 = $15,000 a year: $1,250 a month.
    const r1 = S.live.filter(c => !isMinor(c) && !c.retired && c.job !== f.id && ageOf(c) < 60)[0];
    r1.born = S.day - 66 * 365; retire(r1); r1.pens = [{ f: f.id, yrs: 20, pay: 5000000, cut: 1, owed: 0 }];
    fund(f, 3000000);
    while (S.day % 30 !== 29) tick();
    let got0 = r1.penGot || 0; tick();
    out.retireeGetsBenefit = (r1.penGot || 0) - got0 === 125000 && ok();
    // 3. A business closing with half of what its fund owes: every member's benefit is cut to half, and that's what they get.
    while (S.day % 30 !== 29) tick();   // (set up on the eve of the payout: the pool holds the new money as cash, not yet banked)
    const f2 = staffed.filter(x => !x.closed && x !== f)[0]; f2.pen = { on: true, u: 0, since: S.day };
    const r2 = S.live.filter(c => !isMinor(c) && !c.retired && c.job !== f2.id && c !== r1 && ageOf(c) < 60)[0];
    r2.born = S.day - 67 * 365; retire(r2); r2.pens = [{ f: f2.id, yrs: 10, pay: 4800000, cut: 1, owed: 0 }];
    const L2 = penLiab()[f2.id]; fund(f2, Math.round(L2 / 2)); penClose(f2);
    const cut = r2.pens[0].cut;
    got0 = r2.penGot || 0; tick();
    out.closedFundProRata = Math.abs(cut - 0.5) < 0.01 && Math.abs((r2.penGot || 0) - got0 - 0.015 * 10 * 4800000 * cut / 12) < 2 && ok();   // (< 2 cents: the payment is rounded down to whole cents and the cut is a float a hair over 0.5)
    // ... and one closing with twice what it owes pays the surplus to its owners.
    const f3 = staffed.filter(x => !x.closed && x !== f && x !== f2)[0] || openFirms().find(x => x.g !== BANK && x !== f && x !== f2 && S.cit.some(c => c.job === x.id)); f3.pen = { on: true, u: 0, since: S.day };   // (still open: one picked earlier may have closed since)
    const r3 = S.live.filter(c => !isMinor(c) && !c.retired && c !== r1 && c !== r2 && ageOf(c) < 60)[0]; r3.pens.push({ f: f3.id, yrs: 5, pay: 4000000, cut: 1, owed: 0 });
    const L3 = penLiab()[f3.id], cash3 = f3.cash; fund(f3, Math.round(2 * L3)); penClose(f3);
    out.overfundedSurplusToOwners = f3.cash - cash3 > 0.9 * L3 && Math.abs(f3.pen.u * navMkt() - L3) < 0.1 * L3 && r3.pens.at(-1).cut === 1 && ok();
    // 4. A retirement account is locked before retirement (65+), and passes to the heirs.
    const y = S.live.filter(c => !isMinor(c) && !c.retired && ageOf(c) < 50 && ![r1, r2, r3].includes(c))[0], r = rich();
    if (payOut(r, 1000000) || fromCash(1000000)) y.ra += buyUnits(1000000); const ra0 = y.ra, yGot0 = y.raGot || 0;
    for (let d = 0; d < 90; d++) tick();
    out.raLockedBefore65 = y.ra >= ra0 - 1e-9 && (y.raGot || 0) === yGot0 && ok();
    const par = S.live.filter(c => !isMinor(c) && S.live.filter(k => k.par === c.id - 1 && !isMinor(k)).length >= 2 && !owes(c) && !bizLoanOf(c))[0];
    if (!par) out.raPassesToHeirs = false;
    else { const rr = rich(), amt = Math.min(2000000, rr.cash + rr.dep); if (payOut(rr, amt) || fromCash(amt)) par.ra += buyUnits(amt);   // (with fewer rich people the richest may hold less than $20,000)
      const kids = S.live.filter(k => k.par === par.id - 1), to = kids.map(k => isMinor(k) && k.with >= 0 ? S.cit[k.with] : k).filter(k => !k.dead && !isMinor(k));
      const before = new Map(to.map(k => [k, k.ra])), pra = par.ra;
      die(par, cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30));
      out.raPassesToHeirs = par.ra === 0 && Math.abs([...before].reduce((a, [k, v]) => a + k.ra - v, 0) - pra) < 1e-6 && ok(); }
    // 5. Job seekers: at the same wage, a pension job is worth more, and more to someone older.
    const fp = openFirms().find(penOn), fn = openFirms().find(x => !penOn(x) && x.g !== BANK);
    const young = S.live.find(c => !isMinor(c) && ageOf(c) < 30), old = S.live.find(c => !isMinor(c) && ageOf(c) > 55 && ageOf(c) < 64);
    out.pensionJobPreferred = !!(fp && fn && young && old) && offerValue(young, fp, 100000) > offerValue(young, fn, 100000) && offerValue(old, fp, 100000) - 100000 > 2 * (offerValue(young, fp, 100000) - 100000);
    // 6. A long run: businesses take pensions up, people save and retire on them; money and every identity hold.
    reset(3); let long = true;
    for (let d = 1; d <= 365 * 20; d++) { tick(); if (!money() || (d % 91 === 0 && !(fwOk() && ruOk() && nwOk()))) long = false; }
    const H = S.hist, n = H.raVal.length;
    out.retirementLongRun = long;
    out.retirementSeries = ["raVal", "pfVal", "penBiz", "penCov", "retPen", "retRA", "retOth"].every(k => H[k].length === n && H[k].every(Number.isFinite));
    out.pensionsHappen = { offer: +H.penBiz.at(-1).toFixed(0), covered: +H.penCov.at(-1).toFixed(0), ra$k: Math.round(H.raVal.at(-1) / 1e5), pf$k: Math.round(H.pfVal.at(-1) / 1e5), starts: S.penStarts, stops: S.penStops,
      perRetiree: [H.retPen, H.retRA, H.retOth].map(a => Math.round((a.at(-1) - a[n - 366]) / 100)) };
    out.pensionsPaid = S.penStarts > 0 && H.pfVal.at(-1) > 0 && H.raVal.at(-1) > 0 && H.retPen.at(-1) > 0 && H.retRA.at(-1) > 0;
    out.retireColumns = !!(tCit.colMap.pension && tCit.colMap.rasave && tInd.colMap.pension); });
  // Job search. The switching curve, measured: 4,000 workers with no loyalty, each offered the same raise every day for
  // 30 days, through the same decision the job market uses (takesJob). Targets: 5% -> ~1%, 25% -> ~25%, 50% -> ~75%,
  // 60%+ -> all on day 1, none for no raise.
  const jobP0 = { ...BASE }; for (const d of PARAM_DEFS) params[d.id] = d.def; params.disasters = 0; BASE = { ...params };   // these job tests run at the default settings
  sec(["hopCurveMeasured","hopCurvePoints","hopCurveSmooth","hopRaiseSetting","loyaltyRaisesBar","loyaltyMeasured","loyaltySpread","loyaltyGrowsWithYears"], () => { const hr0 = params.hopRaise; params.hopRaise = 60; reset(7);
    const rnd = mulberry32(12345), N = 4000;
    const rate = (r, loy = 0) => { let sw = 0, day1 = 0; for (let i = 0; i < N; i++) { const c = { job: 0, jobSince: S.day, loy };
      for (let d = 0; d < 30; d++) if (takesJob(c, 1000, 1000 * (1 + r), rnd)) { sw++; if (d === 0) day1++; break; } } return [sw / N, day1 / N]; };
    const m = [0, 0.05, 0.25, 0.5, 0.6, 0.8].map(r => rate(r));
    out.hopCurveMeasured = Object.fromEntries([0, 5, 25, 50, 60, 80].map((r, k) => [r + "%", +m[k][0].toFixed(3)]));
    out.hopCurvePoints = m[0][0] === 0 && Math.abs(m[1][0] - 0.01) <= 0.005 && Math.abs(m[2][0] - 0.25) <= 0.03 && Math.abs(m[3][0] - 0.75) <= 0.03 && m[4][1] === 1 && m[5][1] === 1;
    { let prev = 0, ok = true; for (let r = 0; r <= 0.7; r += 0.005) { const p = hopChance30(r); if (p < prev - 1e-12 || p < 0 || p > 1) ok = false; prev = p; } out.hopCurveSmooth = ok; }
    // The setting stretches the curve: at 120%, a 50% raise counts as 25%.
    params.hopRaise = 120; out.hopRaiseSetting = Math.abs(hopChance30(0.5) - 0.25) < 1e-9 && hopChance30(1.2) === 1; params.hopRaise = 60;
    // Loyalty: a 10%-loyal worker needs 10% more before the curve starts; the same 25% raise tempts them less (~8%).
    const loyal = rate(0.25, LOY_MAX)[0], noRaise = rate(0.1, LOY_MAX)[0];
    out.loyaltyRaisesBar = noRaise === 0 && loyal > 0.04 && loyal < 0.12;
    out.loyaltyMeasured = { at25: +loyal.toFixed(3), at10: noRaise };
    const ls = S.cit.map(c => c.loy), lm = ls.reduce((a, b) => a + b, 0) / ls.length;
    out.loyaltySpread = ls.every(x => x >= 0 && x < LOY_MAX) && lm > 0.04 && lm < 0.06 && Math.max(...ls) > 0.09 && Math.min(...ls) < 0.01;
    // A year in the same job adds a point; a new job starts back at their own base.
    { const c = S.cit.find(x => x.job >= 0 && inWorkforce(x)), js = c.jobSince; c.jobSince = S.day - 3 * 365;
      const three = loyaltyOf(c) - c.loy; c.jobSince = S.day; const fresh = loyaltyOf(c) - c.loy; c.jobSince = js;
      out.loyaltyGrowsWithYears = Math.abs(three - 3 * LOY_YEAR) < 1e-9 && fresh === 0; }
    params.hopRaise = hr0; });
  // In a real run: workers with a job switch on any day (no check days), the unemployed find work, every switch resets
  // loyalty to the worker's base, and money adds up every day.
  sec(["employedSwitchAnyDay","unemployedFindWork","switchResetsLoyalty","jobSearchMoneyConserved","jobSearchCounts"], () => { reset(7);
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    let moves = 0, hiredUnemp = 0, moneyOk = true, tenOk = true, loyOk = true; const moveDays = new Set();
    for (let d = 0; d < 500; d++) {
      const before = S.cit.map(c => [c.job, c.jobSince, c.laidOff]), su = S.startups, bs = S.bizSales; tick();
      if (money() !== S.total || !depositsBacked()) moneyOk = false;
      const plain = S.startups === su && S.bizSales === bs;
      S.cit.forEach((c, i) => { if (i >= before.length) return; const [j, js, lo] = before[i];
        if (j >= 0 && c.job >= 0 && c.job !== j && plain && c.laidOff === lo) { moves++; moveDays.add(S.day % 90); if (loyaltyOf(c) !== c.loy) loyOk = false; }
        if ((j < 0 || c.laidOff > lo) && c.job >= 0) hiredUnemp++;
        if (c.job >= 0 && (c.jobSince > S.day || S.day - c.jobSince < 0)) tenOk = false; });
    }
    out.employedSwitchAnyDay = moves > 0 && moveDays.size >= 30;
    out.unemployedFindWork = hiredUnemp > 0;
    out.switchResetsLoyalty = loyOk && moves > 0;
    out.jobSearchMoneyConserved = moneyOk && tenOk;
    out.jobSearchCounts = { moves, hiredUnemp, daysOf90: moveDays.size }; });
  // Hourly pay, in a real run (default settings, 500 days from day 60): every business's rate changes at most once a week (on
  // a weekly review day), each day's work accrues at its rate × the worker's productivity × their discount, and money adds
  // up every day. (What new hires are paid against what was posted is checked on built hires below.)
  sec(["hourlyCounts","rateChangesWeekly","priceRun","priceOnDecisionDayOnly","priceStepLimitInRun","accrualAtRate","hourlyMoneyConserved","bigMacFromRate"], () => { reset(7); for (let d = 0; d < WARM; d++) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    let weeklyOk = true, accrualOk = true, moneyOk = true, pxDayOk = true, pxStepOk = true, pxDecisions = 0, pxMaxStep = 0, changes = 0; const last = new Map(), fresh = new Map(), ratios = [], same = [];
    for (let d = 0; d < 500; d++) {   // (500 days: enough hires with an unchanged rate)
      const p0 = S.firms.map(f => f.price), pc0 = S.firms.map(f => f.px ? f.px.pc : null);
      const hr0 = S.firms.map(f => f.hr), acc0 = S.cit.map(c => [c.job, c.acc, c.job >= 0 ? hourly(c, S.firms[c.job]) : 0]);
      tick();
      if (money() !== S.total) moneyOk = false;
      // Prices: a shop's price changes only on its own weekly decision day; its chosen price moves at most the weekly step,
      // and what it posts is that ± its test (PX_TEST). (Builders' prices follow the housing market; banks', their rates.)
      for (const f of S.firms) if (p0[f.id] != null && IND[f.g].shop !== false && !f.closed) {
        if (f.price !== p0[f.id] && (S.day + f.id) % 7 !== 0) pxDayOk = false;
        if (f.pxLast && f.pxLast.day === S.day && pc0[f.id] != null) { pxDecisions++; const r = Math.abs(Math.log(f.px.pc / pc0[f.id])); pxMaxStep = Math.max(pxMaxStep, r);
          if (r > Math.log(1 + params.priceWeek / 100) + 1e-9 || Math.abs(Math.abs(f.price / f.px.pc - 1) - PX_TEST) > 1e-9 && f.price > 0.01) pxStepOk = false; } }
      for (const f of S.firms) if (hr0[f.id] != null && f.hr !== hr0[f.id]) {
        changes++; if (S.day % 7 !== 0 || (last.has(f.id) && S.day - last.get(f.id) < 7) || f.hrDay !== S.day) weeklyOk = false; last.set(f.id, S.day); }
      S.cit.forEach((c, i) => { if (i >= acc0.length) return; const [j, a0, h0] = acc0[i];
        // a day's work: the accrual grows by the hourly pay at the day's start (experience adds a hair to it during the day)
        if (S.day % params.payday && j >= 0 && c.job === j && c.jobSince < S.day && Math.abs(c.acc - a0 - h0 * HOURS_DAY) > 0.01 * h0 * HOURS_DAY) accrualOk = false;
        if (c.job >= 0 && c.jobSince === S.day && c.postAt > 0) fresh.set(c.id, { since: S.day, job: c.job, post: c.postAt, hr: S.firms[c.job].hr });
        const q = fresh.get(c.id);
        if (q && (c.job !== q.job || c.jobSince !== q.since)) fresh.delete(c.id);
        else if (q && S.day > q.since && c.lastPayDay === S.day && !S.firms[c.job].payShort) { const e = c.pays.at(-1), r = e[1] / e[2] * HOURS_WEEK / q.post; ratios.push(r); if (S.firms[c.job].hrDay < q.since) same.push(r); fresh.delete(c.id); } });
    }
    ratios.sort((a, b) => a - b);
    const near = ratios.filter(r => r >= 0.9).length / Math.max(1, ratios.length);
    out.hourlyCounts = { changes, hires: ratios.length, medianPaidVsPosted: +(ratios[ratios.length >> 1] || 0).toFixed(3), atLeast90pct: +near.toFixed(3), p90: +(ratios[Math.floor(ratios.length * 0.9)] || 0).toFixed(2), rateUnchanged: same.length, unchangedMin: +Math.min(...same).toFixed(4) };
    out.rateChangesWeekly = weeklyOk && changes > 20;
    out.priceRun = { decisions: pxDecisions, maxStepPct: +((Math.exp(pxMaxStep) - 1) * 100).toFixed(2) };
    out.priceOnDecisionDayOnly = pxDayOk && pxDecisions > 200;
    out.priceStepLimitInRun = pxStepOk && pxDecisions > 200;
    out.accrualAtRate = accrualOk;
    out.hourlyMoneyConserved = moneyOk;
    // Big Mac index: the basket's cost ÷ the average posted rate over the last week, weighted by headcount.
    { const H = S.hist, i = H.bigmac.length - 1; let P = 0, N = 0; for (let j = i - BM_WIN + 1; j <= i; j++) { P += H.bmPay[j]; N += H.bmHead[j]; }
      let cost = 0; for (const k of [...CPI_GOODS, "rent"]) { const a = cpiSeries(H, k); cost += (S.cpiQ[k] || 0) * a[i]; }
      cost *= 7 / CPI_WIN / (S.cpiPop || N_CIT);
      out.bigMacFromRate = Math.abs(H.bigmac[i] - cost / (P / N)) < 1e-6 * H.bigmac[i] && Math.abs(P / N - avgHr()) < 0.2 * avgHr(); } });
  // A new hire's first full paycheck pays what was posted, per hour: never less while the business's rate hasn't moved since
  // the hiring day (a newcomer's fast early learning can only add), so the median is 1 (profit sharing paid a median 0.78).
  // Fixture (a fresh town on day 60, the day after a payday): a business (not a bank or builder) hires
  // eight people from other businesses (never a founder), each posted the business's rate × their productivity there and
  // staying put (loyal); nothing gives it a job-market reason to move its rate (no unfilled openings, quits, surplus
  // applicants or cheaper offers) until the next payday, when each one's paycheck per hour is compared with their posting.
  // It is given the money for that payroll (moved from the richest others).
  sec(["postedPayIsPaid","postedPay"], () => { reset(7); for (let d = 0; d < 60; d++) tick();
    while (S.day % params.payday !== 0) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const crewOf = x => S.cit.filter(c => c.job === x.id);
    // (in the industry where skill takes longest to learn, so two weeks of a newcomer's learning add little to what was posted)
    const f = openFirms().filter(x => x.g !== B && x.g !== BANK).sort((a, b) => IND[b.g].master - IND[a.g].master || crewOf(b).length - crewOf(a).length || a.id - b.id)[0];
    const hires = [];
    for (const w of S.live.filter(c => c.job >= 0 && c.job !== f.id && S.firms[c.job].g !== BANK && S.firms[c.job].founder !== c.id && c.disc === 1).sort((a, b) => a.id - b.id)) {
      if (hires.length >= 8) break; if (crewOf(S.firms[w.job]).length < 2) continue;
      settleJob(w); w.job = f.id; w.jobSince = S.day; w.loy = 10; w.postAt = f.hr * prodRel(w, f.g) * HOURS_WEEK; w.offerAt = offerValue(w, f, w.postAt); w.offerSince = S.day; hires.push(w); }
    // It can make the payroll (whether this business has the cash on day 60 depends on the town's path): money for a
    // payday of its whole crew at their postings, moved to its till from the richest others (money stays the same).
    { let need = crewOf(f).reduce((a, c) => a + Math.ceil((c.postAt || f.hr * prodRel(c, f.g) * HOURS_WEEK) * params.payday / 7), 0) * 2;
      for (const r of S.live.filter(c => c.job !== f.id).sort((a, b) => b.cash - a.cash || a.id - b.id)) { if (need <= 0) break; const m = Math.min(need, r.cash); r.cash -= m; f.cash += m; need -= m; } }
    const hr0 = f.hr, day0 = S.day; let ok = true;
    // (Twelfth round: applicants turned away during a day are a job-market reason the resets before each day can't remove;
    // on this code's path the business, empty before the fixture, raised to fill its crew and sits above a hire's worth on
    // day 77, so it turns applicants away and would cut. Its weekly review is held until the payday: the rate stays put
    // by construction, and what is checked is that the posting is what gets paid.)
    // (Sixteenth round: and so are its layoffs of output it doesn't need, f.px.ex: eight hires a clinic doesn't need are let go
    // within two weekly decisions now that services keep only the capacity their margin pays for; 5 of 8 were gone by payday.)
    while (S.day < day0 + params.payday) { f.unf = 0; f.quits = 0; f.tdw = 0; f.bids = 0; f.hrDay = S.day; if (f.px) f.px.ex = 0; for (const c of S.cit) if (c.job < 0) c.idleDays = 0; tick(); if (money() !== S.total) ok = false; }
    const paid = hires.filter(c => c.job === f.id && c.lastPayDay === S.day && !f.payShort), ratios = paid.map(c => { const e = c.pays.at(-1); return e[1] / e[2] * HOURS_WEEK / c.postAt; }).sort((a, b) => a - b);
    out.postedPay = { firm: f.name, hired: hires.length, paid: paid.length, rateMoved: f.hr !== hr0, ratios: ratios.map(r => +r.toFixed(4)) };
    out.postedPayIsPaid = hires.length === 8 && paid.length >= 6 && f.hr === hr0 && ratios.every(r => r >= 0.999 && r < 1.3) && Math.abs(ratios[ratios.length >> 1] - 1) < 0.02 && ok; });
  // Rate rules, by fixture (each at the next weekly review; plan item 10): a business whose sales collapse (losing money)
  // and that missed its last payroll keeps its rate (pay answers only to the job market); one paying what a worker's work
  // is worth and turning away applicants cuts to half of it (the bargain with someone out of work); one paying a quarter
  // of it, short of workers all week, raises toward it, never past it; and every worker's pay moves with it.
  sec(["rateRules","rateNotCutWhenLosing","rateCutOnPlenty","rateRaisedWhenShort"], () => { reset(7); for (let d = 0; d < WARM; d++) tick();
    while (S.day % 7 !== 6) tick();
    const staffed = openFirms().filter(f => f.g !== B && f.g !== BANK && S.cit.filter(c => c.job === f.id).length >= 2).sort((a, b) => a.id - b.id);
    const [fl, fp, fs] = staffed;
    // (Eighteenth round) Its crew is set to two: how far one raise goes depends on the crew, (worth + n × rate) ÷ (n + 1), exactly
    // 1.5× a quarter-of-worth rate with five workers and more with fewer, so the check passed or failed with whichever business
    // the town's path put third. The fixture builds the case: two workers (founder kept).
    for (const c of S.cit.filter(c => c.job === fs.id).sort((a, b) => (a.id === fs.founder) - (b.id === fs.founder) || a.id - b.id).slice(0, -2)) layOff(c, fs);
    fs.hr = outVal(fs) * labShare(fs) / 4; fp.hr = outVal(fp) * labShare(fp);   // fixture: the short one pays a quarter of a worker's value, the one with plenty all of it
    const h0 = [fl.hr, fp.hr, fs.hr], w0 = S.cit.find(c => c.job === fl.id), pay0 = hourly(w0, fl), prodRel0 = prodRel(w0, fl.g);
    fl.revEma = 0; fl.payShort = true; fl.payK = 0.5; fl.unf = 0; fl.quits = 0; fl.tdw = 0; fl.bids = 0; fp.tdw = 5; fp.unf = 0; fp.quits = 0; fp.payShort = false; fp.revEma *= 3; fs.unf = 7; fs.payShort = false; fs.revEma *= 3; fs.hrDay = -1e9; fp.hrDay = -1e9; fl.hrDay = -1e9;
    for (const c of S.cit) if (c.job < 0) c.idleDays = 0;           // no offers from people asking less today (a job-market reason to cut)
    // (Twelfth round: a raise must still sell the hire's output at the price it brings. Fixture: the short one reads elastic
    // demand, e = −2, and its customers want four times what it makes at its price, so a hire's output sells.)
    { const y4 = 4 * Math.max(fs.made, 1); if (fs.px) { fs.px.e = -2; fs.px.sxy = -2e6; fs.px.sxx = 1e6; fs.px.hist = fs.px.hist.map(([p]) => [p, y4]); } fs.yT = y4; }
    const crewL = S.cit.filter(c => c.job === fl.id);
    tick();
    // (One of its workers leaving that day for a better job is a job-market reason to raise, never to cut: then it may raise.)
    const quitL = crewL.some(c => c.job >= 0 && c.job !== fl.id);
    out.rateRules = { losing: +(fl.hr / h0[0]).toFixed(3), plenty: +(fp.hr / h0[1]).toFixed(3), short: +(fs.hr / h0[2]).toFixed(3) };
    // (A worker's pay per unit of their productivity can't fall: their output falls with age past 50, so their pay may too.)
    out.rateNotCutWhenLosing = fl.losing === true && (quitL ? fl.hr >= h0[0] : fl.hr === h0[0] && fl.hrDay < S.day) && (w0.job !== fl.id || hourly(w0, fl) / prodRel(w0, fl.g) >= pay0 / prodRel0 * (1 - 1e-12));
    // (A worker's value to it is what one more adds: labour's share of the average output's value, labShare; eighth round.)
    // (Twelfth round: the job-seeker's side of the bargain is what they would take while looking on, their asking share of
    // the going rate, not nothing: (worth + ask × going rate) ÷ 2, the going rate being the best rate hiring in its trade,
    // else its trade's or the town's average.)
    { const v = outVal(fp) * labShare(fp), a = askShare(null, S.spell ?? SPELL0), Rs = [...openFirms(fp.g).filter(o => o !== fp).map(o => o.hr), avgHr(fp.g, fp), avgHr(null, fp)].filter(r => r > 0);
      out.rateCutOnPlenty = fp.hr < h0[1] && Rs.some(R => Math.abs(fp.hr / ((v + a * R) / 2) - 1) < 0.05); }
    out.rateRaisedWhenShort = fs.hr > h0[2] * 1.5 && fs.hr <= outVal(fs) * labShare(fs) * 1.05; });
  // Payroll it can't make: a business with no spare cash and no wage loan (too young to borrow) pays what it has pro
  // rata, lets its least productive workers go until the payroll fits (never its last), and money adds up.
  sec(["payrollShort","payrollShortLaysOff"], () => { reset(7); for (let d = 0; d < WARM; d++) tick();
    while (S.day % params.payday !== params.payday - 1) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const f = openFirms().filter(x => x.g !== B && x.g !== BANK && S.cit.filter(c => c.job === x.id).length >= 3).sort((a, b) => a.id - b.id)[0];
    // (Thirtieth round) fixture: no layoffs at its weekly price review, which falls on its paydays (every 14 days, review
    // every 7, farm 0): workers let go at the review earlier that day are paid in full (settleJob), not by the payroll this
    // checks. On this round's path the farm let 2 of 10 go at the review, their full pay lifted paidShare to 0.60 while the
    // payroll paid 0.44 (round 29's path let none go at the review).
    if (f.px) f.px.ex = -Infinity;
    const staff = S.cit.filter(c => c.job === f.id), rich = S.live.slice().sort((a, b) => b.cash - a.cash)[0];
    // fixture: leave it 40% of its payroll less a day's sales (it sells on payday before it pays: a farm's day of groceries
    // took it from 40% to 61-65%, thirteenth round), and no machine budget (wages come before machines still to be bought)
    const keep = Math.max(0, Math.floor(staff.reduce((a, c) => a + c.acc, 0) * 0.4 - f.revEma)), x = Math.max(0, f.cash - f.pre - keep); f.mBud = 0; f.mDaily = 0;
    f.cash -= x; rich.cash += x; f.founded = S.day;          // fixture: too young for a wage loan
    // fixture: and its sales have fallen to what pays 40% of its payroll a payday (thirteenth round: a business whose sales
    // carry its crew treats a short payday as a timing gap and keeps them; this one can't carry them)
    f.revEma = Math.floor(staff.reduce((a, c) => a + c.acc, 0) * 0.4 / params.payday);
    moveDep(f, rich, f.dep);                                            // and its savings in the bank go too
    const owed = new Map(staff.map(c => [c, Math.floor(c.acc)])), laid0 = new Map(staff.map(c => [c, c.laidOff]));
    tick();
    // (laid off this payday; a worker who quit for another job the same day is neither)
    const gone = staff.filter(c => c.laidOff > laid0.get(c)), left = staff.filter(c => c.job === f.id);
    const prodOk = gone.every(g => left.every(l => l.id === f.founder || prodRel(l, f.g) >= prodRel(g, f.g) - 1e-9));
    const paidK = staff.map(c => (c.lastPayDay === S.day ? c.lastPay : 0) / Math.max(1, owed.get(c)));
    out.payrollShort = { staff: staff.length, laidOff: gone.length, left: left.length, paidShare: +(paidK.reduce((a, b) => a + b, 0) / paidK.length).toFixed(2) };
    out.payrollShortLaysOff = f.payShort && out.payrollShort.paidShare < 0.6 && gone.length >= 1 && left.length >= 1 && prodOk && gone.every(c => c.job !== f.id) && money() === S.total; });
  // A short-handed builder: a builder short of its crew with nobody unemployed raises its hourly rate week by week (its
  // cash, then a wage loan, pays for it) and fills its crew from people who had jobs. Fixture: the richest citizen orders
  // 12 homes' worth of buildings at its quote for the richest business (topped up from others: money only moves); the builder's rate is a third of the town's; it is left with
  // one worker and the unemployed are given jobs elsewhere. Money must add up every day.
  // (Fixture: from day 730. In the town's first two years pay climbs about as fast as a rate may rise, 5% a week, so a
  // builder that starts far below can't catch up whatever it does; the case itself is built, not found.)
  sec(["rateFillsCrew","rateFillsCrewCounts"], () => { const crewRun = seed => { reset(seed); for (let d = 0; d < 730; d++) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const bf = openFirms(B).sort((a, b) => a.id - b.id)[0], staffN = () => S.cit.filter(c => c.job === bf.id).length;
    const buyer = openFirms().filter(f => f.g !== B && f.g !== BANK).sort((a, b) => b.cash - a.cash)[0];
    // (No construction loans: whatever it owes on homes for sale is paid off with money moved to it from the richest
    // citizens, so its payroll isn't fighting old debts the town's path happened to leave it.)
    const gather = (r, x) => { for (const o of S.live.filter(o => o !== r).sort((a, b) => cashAvail(b) - cashAvail(a) || a.id - b.id)) { const need = x - cashAvail(r); if (need <= 0) break; const y = Math.min(need, cashAvail(o)); if (y > 0 && payOut(o, y)) r.cash += y; } };
    for (const l of conLoans(bf).filter(l => !l.seized)) { const r = S.live.slice().sort((a, b) => cashAvail(b) - cashAvail(a) || a.id - b.id)[0], x = l.bal + Math.ceil(l.acc) + Math.max(0, bf.pre - bf.cash);   // (conRepay pays only from money beyond its customers' prepayments, f.pre; counted against its till alone: gathering the money can empty the vault its savings are in)
      gather(r, x); if (!payOut(r, x)) throw new Error("fixture"); bf.cash += x; if (conRepay(l, bf, false) > 0) throw new Error("fixture: loan left"); }
    if (conLoans(bf).some(l => !l.closed && !l.seized)) throw new Error("fixture: construction loans left");
    { const r = S.live.slice().sort((a, b) => cashAvail(b) - cashAvail(a))[0], x = Math.round(Math.min(12 * bQuote(bf), 0.5 * (S.live.reduce((a, c) => a + c.cash, 0) + vaultTotal())));   // (at most half the town's spendable money: pocket cash and what the vaults can pay out, each vault counted once; the others' goes to them first: money just moves)
      for (const o of S.live.filter(o => o !== r).sort((a, b) => cashAvail(b) - cashAvail(a) || a.id - b.id)) { const need = x - cashAvail(r); if (need <= 0) break; const y = Math.min(need, cashAvail(o)); if (y > 0 && payOut(o, y)) r.cash += y; }
      if (!payOut(r, x)) throw new Error("fixture"); orderBuildings(buyer, x, bf);   // (from cash and savings: people bank most of their money)
      bf.hr = avgHr() / 3; }
    const others = openFirms().filter(f => f.g !== B && f.g !== BANK);
    for (const c of S.cit.filter(c => c.job === bf.id && bf.founder !== c.id).slice(1)) { c.job = others.find(f => f.id !== c.job).id; c.jobSince = S.day; }
    for (const c of S.live.filter(c => c.job < 0 && inWorkforce(c))) { c.job = others[0].id; c.jobSince = S.day; }
    const n0 = staffN(), hr0 = bf.hr, wl0 = S.wageLent;
    let ok = true, filledDay = null, filledStaff = 0, crewWanted = 0, peak = hr0, shorts = 0;
    for (let d = 1; d <= 300; d++) { tick(); if (money() !== S.total) ok = false;
      crewWanted = Math.max(crewWanted, bf.crew || 0); peak = Math.max(peak, bf.hr); if (bf.payShort && S.day % params.payday === 0) shorts++;
      if (filledDay == null && (bf.crew || 0) >= 3 && staffN() >= bf.crew) { filledDay = d; filledStaff = staffN(); } }
    return { seed, crewWanted, n0, filledDay, filledStaff, raisedX: +(peak / hr0).toFixed(2), shortPaydays: shorts, wageLoan$: Math.round((S.wageLent - wl0) / 100), ok: ok && depositsBacked() }; };
    const r = crewRun(7);
    out.rateFillsCrew = r.crewWanted >= 3 && r.n0 <= 2 && r.filledDay != null && r.filledStaff >= r.n0 + 2 && r.raisedX > 1.5 && r.ok;
    out.rateFillsCrewCounts = r; });
  // Undercutting (fixture; plan item 9). One business is the only one taking offers (the others' rates set to 0 for the
  // day) and the bidder the only person out of work (the others counted as retired for the day); the town's record is set
  // by the fixture (typical spell, job-loss rate). Its rate equals what a 1.0x worker's work is worth (no margin), so a
  // worker paid the full rate is worth nothing extra to it and any lower share is worth something.
  // (1) Matching: its dearest worker (1.1x) is worth least; the bidder's best offer is the full rate, which that worker
  //     would take rather than be out of work (at least their first-day ask): their share falls to 1, nobody is let go.
  // (2) A swap: with a town where a first-day ask is 99.9% of a rate, everyone on the full rate, the bidder (60 days out)
  //     offers 99%: the business lets go its least valuable worker (ties: the least productive; never the founder, who
  //     is paid 1.3x) and hires the bidder at that share, paid rate x productivity x share; money adds up.
  // (3) The longer someone looks, the less they ask, with no floor.
  sec(["undercut","undercutMatched","undercutFiresWorstValue","undercutPaysDiscount","undercutAskFalls","undercutMoneyConserved"], () => { reset(7); for (let d = 0; d < WARM; d++) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const crewOf = f => S.cit.filter(c => c.job === f.id);
    const f = openFirms().filter(x => x.g !== BANK && x.g !== B && crewOf(x).length >= 4).sort((a, b) => crewOf(b).length - crewOf(a).length || a.id - b.id)[0];
    if (!S.cit[f.founder - 1] || S.cit[f.founder - 1].job !== f.id) f.founder = crewOf(f).sort((a, b) => prodRel(a, f.g) - prodRel(b, f.g) || a.id - b.id)[0].id;   // fixture: its least productive worker founded it (day-0 businesses have none)
    const fo = S.cit[f.founder - 1], staff = crewOf(f).filter(c => c !== fo).sort((a, b) => a.id - b.id);
    for (const c of staff) c.disc = 1;
    fo.disc = 1.3;
    const dear = staff[0];
    const bidder = S.live.filter(c => inWorkforce(c) && c.job !== f.id && !S.firms.some(x => !x.closed && x.founder === c.id)).sort((a, b) => a.id - b.id)[0];
    settleJob(bidder); bidder.job = -1; bidder.idleDays = 60;
    const away = S.live.filter(c => c !== bidder && c.job < 0 && inWorkforce(c)); for (const c of away) c.retired = true;
    const hrs = S.firms.map(x => x.hr); for (const x of S.firms) if (x !== f) x.hr = 0;
    f.hr = outVal(f);
    const m0 = money();
    // (1) matching
    S.spell = 60; S.sep = 0.001; dear.disc = 1.1; f.bids = 0;
    const sw1 = undercutDay();
    out.undercutMatched = !sw1.length && dear.job === f.id && dear.disc === 1 && bidder.job < 0 && f.bids === 1 && askShare(dear, 0) <= 1;
    // (2) a swap
    S.spell = 1; S.sep = 0.001; for (const c of staff) c.disc = 1; f.bids = 0;
    const weakest = staff.slice().sort((a, b) => prodRel(a, f.g) - prodRel(b, f.g) || a.id - b.id)[0];
    const swaps = undercutDay(), sw = swaps.find(x => x.f === f);
    out.undercut = { firm: f.id, staff: staff.length + 1, swaps: swaps.length, fired: sw ? sw.fired.id : null, weakest: weakest.id, founder: fo.id, disc: +bidder.disc.toFixed(3), ask: +askShare(bidder).toFixed(3), firstDayAsk: +askShare(weakest, 0).toFixed(4), bids: f.bids };
    out.undercutFiresWorstValue = !!sw && sw.hired === bidder && sw.fired === weakest && bidder.job === f.id && weakest.job < 0 && fo.job === f.id && f.fired >= 1;
    out.undercutPaysDiscount = Math.abs(bidder.disc - 0.99) < 1e-9 && bidder.disc >= askShare({ idleDays: 60 }) && Math.abs(hourly(bidder, f) - f.hr * prodRel(bidder, f.g) * bidder.disc) < 1e-9;
    // (3) the ask falls with time out of work, never to zero
    S.spell = 60; S.sep = 0.001;
    const ak = [0, 60, 365, 5 * 365].map(d => askShare(bidder, d));
    out.undercutAskFalls = ak.every((x, i) => i === 0 || x < ak[i - 1]) && ak[3] > 0 && ak[0] < 1;
    S.firms.forEach((x, i) => { if (x !== f) x.hr = hrs[i]; }); for (const c of away) c.retired = false;
    out.undercutMoneyConserved = money() === S.total && m0 === S.total; });
  // Undercutting has no floor and judges only cost per unit of output (fixture; one business taking offers, one bidder,
  // as above). (1) Someone out of work five years, a beginner everywhere, in a town where jobs end often (0.5% a day), asks
  // under 10% of a rate; a business whose workers are on 15% of its rate, in a town where nobody leaves a job for a raise
  // (so a cheaper worker stays as long), takes them at 14%: paid less an hour than a week of one adult's essentials, above zero. (2) A bidder under 80% as productive as a
  // business's weakest worker, but cheaper per unit of output, replaces that worker.
  sec(["undercutNoFloor","undercutBelowEssentials","undercutLessProductive","undercutLessProductiveWins","undercutNoFloorMoneyConserved"], () => { reset(7); for (let d = 0; d < WARM; d++) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
    const crewOf = f => S.cit.filter(c => c.job === f.id), m0 = money();
    const notFounder = c => !S.firms.some(x => !x.closed && x.founder === c.id);
    const hrs = S.firms.map(x => x.hr), only = f => { for (const x of S.firms) if (x !== f) x.hr = 0; }, back = () => S.firms.forEach((x, i) => { if (x.hr === 0) x.hr = hrs[i]; });
    const solo = c => { const away = S.live.filter(x => x !== c && x.job < 0 && inWorkforce(x)); for (const x of away) x.retired = true; return () => { for (const x of away) x.retired = false; }; };
    const poor = S.live.filter(c => inWorkforce(c) && notFounder(c)).sort((a, b) => a.id - b.id)[0];
    settleJob(poor); poor.job = -1; poor.idleDays = 5 * 365; poor.talent = 1; poor.classes = 0; poor.exp = IND.map(() => 0);
    const f1 = openFirms().filter(x => x.g !== BANK && x.g !== B && crewOf(x).length >= 2).sort((a, b) => crewOf(b).length - crewOf(a).length || a.id - b.id)[0];
    for (const c of crewOf(f1)) c.disc = c.id === f1.founder ? 1.3 : 0.15;
    f1.price *= 2 * minHr(essDay) / Math.max(1e-9, outVal(f1)); f1.hr = outVal(f1);   // its rate: twice a week of essentials an hour, all of it what a 1.0x worker's work is worth
    S.spell = 60; S.sep = 0.005; params.hopRaise = 1e9; only(f1); let undo = solo(poor);   // (and nobody leaves a job for a raise, so a cheaper worker stays as long)
    const ask = askShare(poor), sw = undercutDay().find(x => x.hired === poor), pay = poor.job >= 0 ? hourly(poor, S.firms[poor.job]) : null;
    back(); undo(); params.hopRaise = 60;
    out.undercutNoFloor = { ask: +ask.toFixed(3), disc: +poor.disc.toFixed(3), pay$: pay != null ? +(pay / 100).toFixed(2) : null, essentials$: +(minHr(essDay) / 100).toFixed(2) };
    out.undercutBelowEssentials = !!sw && poor.job === f1.id && ask < 0.1 && ask > 0 && poor.disc >= ask - 1e-9 && poor.disc < 0.15 && pay > 0 && pay < minHr(essDay);
    // (2) a business in a skilled industry, every worker paid the plain rate and seasoned; the bidder a beginner there
    const f = openFirms().filter(x => x !== f1 && x.g !== BANK && x.g !== B && IND[x.g].top >= 3 && crewOf(x).length >= 3).sort((a, b) => crewOf(b).length - crewOf(a).length || a.id - b.id)[0];
    const staff = crewOf(f).filter(c => c.id !== f.founder);
    for (const c of staff) { c.disc = 1; c.exp[f.g] = Math.max(c.exp[f.g], IND[f.g].master * 365); }
    const weakest = staff.slice().sort((a, b) => prodRel(a, f.g) - prodRel(b, f.g) || a.id - b.id)[0];
    const bid = S.live.filter(c => inWorkforce(c) && c.job !== f.id && c !== poor && notFounder(c)).sort((a, b) => a.id - b.id)[0];
    settleJob(bid); bid.job = -1; bid.idleDays = 60; bid.exp[f.g] = 0; bid.classes = 0; bid.talent = 1;
    f.hr = outVal(f); S.spell = 1; S.sep = 0.001; only(f); undo = solo(bid);
    const pb = prodRel(bid, f.g), pw = prodRel(weakest, f.g), sw2 = undercutDay().find(x => x.f === f);
    back(); undo();
    out.undercutLessProductive = { firm: f.id, bidderProd: +pb.toFixed(2), weakestProd: +pw.toFixed(2), swapped: !!sw2, disc: +bid.disc.toFixed(2) };
    out.undercutLessProductiveWins = pb < 0.8 * pw && !!sw2 && sw2.hired === bid && sw2.fired === weakest && bid.job === f.id && weakest.job < 0;
    out.undercutNoFloorMoneyConserved = money() === S.total && m0 === S.total; });
  // Profit pricing (fixtures; see "Pricing"). Startups are off during A-D so the business stays alone unless the fixture
  // adds a rival. They are on while the town runs up to the fixture's day: with startups off from day 0, nothing checks
  // the lone businesses' prices and the town collapses (see DECISIONS 2026-12-01 "Entry decides prices").
  // (A) A business behind a barrier (startups are off, so no newcomer can come) whose customers barely respond to its
  // price (the only farm that sells: any rival is priced 100× it with no stock; groceries are bought whatever they cost)
  // learns that, and raises its price a full step a week (on its own decision day), past 1.5× its marginal cost: no fixed
  // cap. Money adds up every day.
  sec(["loneInelastic","loneRaisesWhenInelastic","barrierStartupsOffAbove15x","loneMoneyConserved","rivalUndercuts","rivalStopsRaise","rivalMoneyConserved"], () => { params.startupDays = PARAM_DEFS.find(d => d.id === "startupDays").def; reset(7); for (let d = 0; d < WARM; d++) tick(); params.startupDays = 0;
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const f = openFirms(0).sort((a, b) => S.cit.filter(c => c.job === b.id).length - S.cit.filter(c => c.job === a.id).length || a.id - b.id)[0], step = 1 + params.priceWeek / 100;
    const others = openFirms(0).filter(x => x !== f); staffUp(f, 3);
    f.price = margCost(f) / 100; f.px = null;                          // fixture: priced at its cost, learning from scratch
    let ok = true, steps = 0, inel = 0, limited = 0; const p0 = f.price, log = [];
    for (let d = 0; d < 140; d++) { const pc = f.px ? f.px.pc : null; for (const r of others) { r.price = 100 * f.price; r.stock = 0; r.darkUntil = S.day + 2; } tick();   // rivals sell nothing (their day's output would otherwise be on the shelf at 100×) if (money() !== S.total) ok = false;
      if (f.pxLast && f.pxLast.day === S.day) { log.push(+f.pxLast.e.toFixed(2)); if (f.pxLast.mode === "limit" || f.pxLast.threat > 0) limited++; if (f.pxLast.inel) { inel++; if (pc != null && Math.abs(f.px.pc / pc - step) < 1e-9) steps++; } } }
    out.loneInelastic = { firms: openFirms(0).length, e: log, fullSteps: steps, inelasticWeeks: inel, price: +(f.price / p0).toFixed(2), chosenVsCost: +(f.px.pc * 100 / f.pxLast.mc0).toFixed(3), limited };
    out.loneRaisesWhenInelastic = inel >= 3 && steps >= 2 && f.px.pc > p0 && limited === 0;
    out.barrierStartupsOffAbove15x = limited === 0 && f.px.pc * 100 > 1.5 * f.pxLast.mc0;
    out.loneMoneyConserved = ok;
    // (B) The same farm with a rival selling plenty of groceries 15% under its price can't raise: its sales go to the rival,
    // and its chosen price ends no higher than it started.
    const crewOf = x => S.cit.filter(c => c.job === x.id);
    const r = S.firms[addFirm(newFirm(0, "Rival farm", f.price, null, S.day))];
    r.hr = Math.max(f.hr, avgHr(), ...openFirms().filter(x => x !== r && x.g !== BANK && !others.includes(x)).map(x => x.hr)); r.kb = f.kb; r.km = f.km; r.tech = f.tech;   // (twenty-fourth round: not the farms this fixture priced at 100× above: on this path one, a day-30 startup, read its worker as worth 100× and raised to $122 an hour, and the rival copied it and ran dry; twenty-fifth round: the kit copy had been left inside this comment)   // (sixteenth round: and at least the best rate any business posts: at the town's average its founder left on day 54 for a better-paid job and it closed)   // (twelfth round: at least the town's average rate; at the farm's own, $2.62 an hour on this path against the town's ~$8, its founder and crew left for other jobs on the first day and it closed)
    const w = S.cit.find(c => c.job >= 0 && S.firms[c.job].g !== 0 && S.firms[c.job].g !== BANK && S.firms[c.job].founder !== c.id && crewOf(S.firms[c.job]).length > 1);
    settleJob(w); w.job = r.id; w.jobSince = S.day; r.owners = [{ ci: w.id - 1, shares: r.shares }]; w.hold.push({ f: r.id, shares: r.shares }); r.founder = w.id; staffUp(r, 2);   // its one worker founded and owns it (so stays)
    // (Eighteenth round) ... and, like any founder, counts what they expect it to earn a month (ev0: the farm's customers at its
    // 15%-lower price, at the farm's marginal cost), so their stake weighs against other jobs. With none it read as nothing,
    // and on this path its founder left for a better-paid job on day 251 and it closed.
    r.ev0 = Math.max(1, Math.round(30 * Math.max(f.qd, f.made) * Math.max(0, 0.85 * 1.2 * margCost(f) - margCost(f))));
    // (Money just moves, from the richest's cash and savings: by now most people's money sits in their bank, so their pocket
    // cash alone left the rival with nothing to lease premises with, and it closed after a month without any, eighth round.)
    const fromRich = (to, x) => { const o = S.live.filter(c => c !== w).sort((a, b) => b.cash + b.dep - a.cash - a.dep || a.id - b.id)[0]; if (o.cash < x) withdraw(o, x - o.cash); const y = Math.min(x, o.cash); o.cash -= y; to.cash += y; };
    fromRich(r, Math.round(r.hr * HOURS_WEEK * 12));
    { const lot = cheapLot(); S.lots[lot].biz = newProp(0, r.id, -1, r.id); S.lots[lot].had = true; r.bLot = lot; }   // and premises: a free lot of its own (no money moves; a business with none closes after a month, and a lot costs more than anyone here has)   // and enough cash for its payroll
    // (Fixture: the farm too has 12 weeks of payroll in its till, moved from the richest: selling nothing, it can't borrow
    // for wages (a business losing money doesn't, see wageLoan), and the test is about its price, not its payroll.)
    fromRich(f, Math.round(f.hr * HOURS_WEEK * 12 * crewOf(f).length));
    f.price = 1.2 * margCost(f) / 100; f.px = null; const pcB = f.price; let okB = true, soldB = 0, madeB = 0;
    for (let d = 0; d < 70; d++) { r.price = 0.85 * f.price; r.stock = 1e5; tick(); if (money() !== S.total) okB = false; soldB += f.sold; madeB += f.made; }
    out.rivalUndercuts = { chosen: +(f.px.pc / pcB).toFixed(3), e: +f.px.e.toFixed(2), sold: soldB, rivalOpen: !r.closed, rivalClosedDay: r.closedDay ?? null, d0: S.day - 70, ownerCloses: S.ownerCloses || 0, rivalMiss: r.missRun || 0, founderJob: w.job, rivalCash: r.cash, rivalHr: r.hr };
    out.rivalStopsRaise = !r.closed && f.px.pc <= pcB * (1 + 1e-9) && soldB < 0.1 * 70 * f.made;
    out.rivalMoneyConserved = okB; });
  // (A2-A4) Barriers and easy entry, with startups on. The farm with the most staff is the one that sells: its rivals (if
  // any) are priced 100× it with no stock every day. It starts at its marginal cost, believing (from plenty of past
  // evidence, fixture) that its customers barely respond to price (elasticity −0.5), so they bear a higher price.
  const believe = f => { f.price = margCost(f) / 100; f.px = { e: -0.5, sxy: -25, sxx: 50, lp: null, lq: null, pc: f.price, k: f.id % PX_WEEKS, hist: [] }; };
  // (A2) Nobody may open a business ("Start a business after" off, a real barrier; until 2026-12-04 this was an industry
  // full at 5 businesses, a cap since removed). It sees no threat of entry, raises a full step a week and goes past 1.5×
  // its marginal cost. Money adds up.
  sec(["barrierFull","barrierFullAbove15x","barrierFullMoneyConserved"], () => { params.startupDays = PARAM_DEFS.find(d => d.id === "startupDays").def; reset(7); for (let d = 0; d < WARM; d++) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const crewOf = x => S.cit.filter(c => c.job === x.id);
    const f = openFirms(0).sort((a, b) => crewOf(b).length - crewOf(a).length || a.id - b.id)[0];
    params.startupDays = 0;
    // (Fixture: as many farms as the old 5-per-industry limit allowed: the smallest others let their workers go and close the next day.)
    for (const r of openFirms(0).filter(x => x !== f).sort((x, y) => crewOf(x).length - crewOf(y).length || x.id - y.id).slice(0, -4)) { for (const c of S.cit) if (c.job === r.id) { settleJob(c); c.job = -1; } r.lastWk = 0; r.toClose = true; }
    tick(); for (const r of S.firms) delete r.toClose;
    const shells = openFirms(0).filter(x => x !== f), su0 = S.startups; believe(f);
    let ok = true, threat = 0, limited = 0, full = true; const m0 = money();
    for (let d = 0; d < 140; d++) { for (const r of shells) { r.price = 100 * f.price; r.stock = 0; } tick(); if (money() !== S.total) ok = false;
      if (S.startups !== su0) full = false;
      const L = f.pxLast; if (L && L.day === S.day) { if (L.threat > 0) threat++; if (L.mode === "limit") limited++; } }
    out.barrierFull = { firms: openFirms(0).length, chosenVsCost: +(f.px.pc * 100 / f.pxLast.mc0).toFixed(2), threat, limited };
    out.barrierFullAbove15x = full && threat === 0 && limited === 0 && f.px.pc * 100 > 1.5 * f.pxLast.mc0;
    out.barrierFullMoneyConserved = ok && m0 === S.total; params.startupDays = PARAM_DEFS.find(d => d.id === "startupDays").def; });
  // (A3, A4: the farm keeps at most two rivals. Fixture: rival farms beyond that, the smallest first, lose
  // their workers to the farm and close the next day, so a town whose farms fill the industry doesn't test the full
  // industry (A2) again.)
  const makeRoom = f => { for (const r of openFirms(f.g).filter(x => x !== f).sort((a, b) => S.cit.filter(c => c.job === a.id).length - S.cit.filter(c => c.job === b.id).length || a.id - b.id)) {
      if (openFirms(f.g).filter(x => !x.toClose).length <= 3) break;
      for (const c of S.cit) if (c.job === r.id) { settleJob(c); c.job = f.id; c.jobSince = S.day; }
      r.lastWk = 0; r.toClose = true; }
    tick(); for (const r of S.firms) delete r.toClose; };
  // (Its own price decides whether a newcomer comes: every rival, newcomers included, charges far more and has nothing to
  // sell, every day. It starts just under the entry price, so each weekly decision weighs the threat, rather than spending
  // the test climbing up from its cost.)
  // They expect to sell nothing, so their old expected sales neither weigh in the industry's price the entry price is judged
  // against nor count as units a newcomer would share; and they post its hourly rate (a rate set by what output priced 100×
  // sells for would make the industry's pay, and so a newcomer's cost, dozens of times the real one).
  const rivalsAbove = f => { for (const r of openFirms(f.g)) if (r !== f) { r.price = 100 * f.price; r.stock = 0; r.qd = 0; r.hr = f.hr; } };
  const startAtEntry = f => { const v = entryView(f.g); if (v && isFinite(v.pLim)) f.price = f.px.pc = PX_LIMIT * v.pLim; };
  // (A3) Nobody can pay for a rival: farms' record at the banks is so bad (fixture: a huge count of defaults) that no bank
  // will lend for a farm at any rate, and no would-be founder has half of what opening one costs. Past the entry price it sees only a partial threat (how often someone could pay on past days), so
  // it keeps the full price and goes past 1.5× its marginal cost; no newcomer opens. Money adds up.
  sec(["barrierUnfunded","barrierUnfundedAbove15x","barrierUnfundedMoneyConserved"], () => { params.startupDays = PARAM_DEFS.find(d => d.id === "startupDays").def; reset(7); for (let d = 0; d < WARM; d++) tick();
    const gR = 0;
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const crewOf = x => S.cit.filter(c => c.job === x.id);
    let n0; const f = openFirms(gR).sort((a, b) => crewOf(b).length - crewOf(a).length || a.id - b.id)[0], rivals = openFirms(gR).filter(x => x !== f);
    makeRoom(f); rivals.splice(0, rivals.length, ...openFirms(gR).filter(x => x !== f)); n0 = openFirms(gR).length;
    // (Out of reach: nobody has the money. Every would-be founder's own money (cash and savings: what a founder pays with,
    // see financeTerms) above half of what opening one costs even in leased premises (the cost less its buildings' share)
    // is moved, every day, to a retired townsperson (who never founds); no bank lends for a farm. The startup cost itself
    // is the normal one: since the fifth round a startup's cost is the capital it buys, so making it cost twice anyone's
    // wealth made a giant plant whose output nobody could buy, and no entry price existed to weigh a threat against.)
    const cx0 = params.startCostX, holder = S.live.filter(c => c.retired && !c.dead).sort((a, b) => b.born - a.born)[0] || S.live.find(c => isMinor(c));   // (the youngest retiree: the first one found was 97 and died during the run, and their heirs, two would-be founders, inherited the town's money and opened farms with it)
    // (Tenth round: each keeps only a month of basics and their housing, what financeTerms leaves them anyway, so whatever kit
    // a founder plans needs a loan. Since the ninth round a founder picks its kit's size, down to 1/128 of its share, and
    // the cap of half the full kit's machines left a founder enough to pay cash for a small one: on day 86 one opened a
    // $39.7k farm with no loan.)
    const drain = () => { const essD = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
      for (const c of founderPool(Infinity)) { if (c === holder) continue; const cap = Math.floor(30 * essD + housingCost(c));
        const x = Math.max(0, c.cash - cap); c.cash -= x; holder.cash += x;
        const y = Math.max(0, Math.min(c.dep, c.dep + c.cash - cap)); if (y > 0) moveDep(c, holder, y); } };
    drain();
    // (Twenty-sixth round: the record of how often someone could pay for a farm, S.cf, starts with the fixture. In the warm-up
    // farm entry paid and founders could fund it, 4 of 5 looks on this path since founders try every trade where entry pays,
    // so the farm began at a threat of 0.8: the easy-entry case, not this one.)
    if (S.cf) delete S.cf[gR];
    bizDefaultRate(gR, "b"); const def0 = S.bb.def[gR], fdef0 = S.bb.fdef[gR], d0 = S.day;
    // (Fixture: its till holds 20 weeks of its payroll, moved from the richest, so it keeps its crew while it prices: losing
    // money, it wouldn't borrow for wages, see wageLoan.)
    { const x = Math.round(f.hr * HOURS_WEEK * 20 * crewOf(f).length), o = S.live.slice().sort((a, b) => b.cash - a.cash || a.id - b.id)[0], y = Math.min(x, o.cash); o.cash -= y; f.cash += y; }
    believe(f); startAtEntry(f);
    let ok = true, funded = 0, limited = 0; const threats = [], m0 = money(), ulog = [];
    // (Tenth round: drained again just before the day's startups, since a payday's dividends reach shareholders within the
    // day, after the morning's drain: three founders opened farms with that day's dividends, no loan.)
    const realSU = startupsDay; startupsDay = (...a) => { drain(); EV_FUND = null; return realSU(...a); };
    try { for (let d = 0; d < 140; d++) { S.bb.def[gR] = 1e6; S.bb.fdef[gR] = 1e6; drain();   // (kept out of everyone's reach every day)
      rivalsAbove(f); tick(); if (money() !== S.total) ok = false;
      const L = f.pxLast; if (L && L.day === S.day) { if (entryView(gR).canFund()) funded++; if (L.threat != null) threats.push(L.threat); if (L.mode === "limit") limited++; ulog.push(L.mode[0] + (L.threat ?? "") + "/" + (L.pc / entryView(gR).pLim).toFixed(2)); } } }
    finally { startupsDay = realSU; }
    out.barrierUnfunded = { chosenVsCost: +(f.px.pc * 100 / f.pxLast.mc0).toFixed(2), entryVsCost: +(entryView(gR).pLim * 100 / f.pxLast.mc0).toFixed(2), funded, threats, limited, newcomers: openFirms(gR).filter(x => x.founded > d0).length, log: ulog.join(" ") };
    // (A limit-price decision is allowed when its next step up would land just past the entry price, where limiting costs it
    // almost nothing against a 25% threat; most decisions are at the full price.)
    out.barrierUnfundedAbove15x = funded === 0 && threats.length >= 1 && threats.every(t => t < 1) && limited <= threats.length / 4 && f.px.pc * 100 > 1.5 * f.pxLast.mc0 && !openFirms(gR).some(x => x.founded > d0);
    out.barrierUnfundedMoneyConserved = ok && m0 === S.total;
    S.bb.def[gR] = def0; S.bb.fdef[gR] = fdef0; params.startCostX = cx0; });
  // (A4) Easy entry: opening a rival costs a tenth of normal and the would-be founder first in line has the money (moved to
  // them from the richest others, every day). Whenever someone could pay for a rival, the farm limit-prices rather than
  // risk one: no full-price decision while the threat is certain, and on limit decisions its chosen price is at most
  // PX_LIMIT × the entry price (its test on top), unless the entry price fell more than a week's price step. (When the
  // founder in line has just opened elsewhere and nobody else can pay, the threat drops to how often someone could pay on past days and it may
  // charge more; a newcomer may then come, which the check allows.) Money adds up.
  sec(["easyEntry","easyEntryLimitPrices","easyEntryMoneyConserved"], () => { params.startupDays = PARAM_DEFS.find(d => d.id === "startupDays").def; reset(7); for (let d = 0; d < WARM; d++) tick();
    const gR = 0;
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const crewOf = x => S.cit.filter(c => c.job === x.id), cx0 = params.startCostX; params.startCostX = cx0 / 10;
    let n0; const f = openFirms(gR).sort((a, b) => crewOf(b).length - crewOf(a).length || a.id - b.id)[0], rivals = openFirms(gR).filter(x => x !== f);
    makeRoom(f); rivals.splice(0, rivals.length, ...openFirms(gR).filter(x => x !== f)); n0 = openFirms(gR).length;
    S.su = null;                                                         // fixture: easy entry includes confident founders (no record of startups disappointing yet)
    const topUp = () => { const fo = founderPool()[0], essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30), need = Math.round(2 * (entryView(gR)?.cost ?? 0) + 60 * essDay + housingCost(fo));   // kept topped up each day (they spend spare cash)
      for (const o of S.live.filter(c => c !== fo).sort((a, b) => b.cash - a.cash || a.id - b.id)) { if (fo.cash >= need) break; const y = Math.min(need - fo.cash, Math.floor(o.cash / 2)); o.cash -= y; fo.cash += y; } };
    believe(f); startAtEntry(f);
    let ok = true, limits = 0, over = 0, funded = 0; const m0 = money(), log = [];
    for (let d = 0; d < 140; d++) { topUp(); const pc0 = f.px.pc; rivalsAbove(f); tick(); if (d < 10) if (money() !== S.total) ok = false;
      const L = f.pxLast; if (L && L.day === S.day) { if (entryView(gR).canFund()) funded++; log.push(L.mode[0] + (L.threat == null ? "" : L.threat) + "/" + (L.pc / entryView(gR).pLim).toFixed(2) + "/" + openFirms(gR).length); if (L.mode === "limit") { limits++; if (L.pc > L.lim * (1 + 1e-9) && L.pc < pc0 / (1 + params.priceWeek / 100) * (1 - 1e-9)) over++; } } }
    out.easyEntry = { funded, limits, over, chosenVsCost: +(f.px.pc * 100 / f.pxLast.mc0).toFixed(2), entryVsCost: +(entryView(gR).pLim * 100 / f.pxLast.mc0).toFixed(2), newcomers: openFirms(gR).length - n0, log: log.join(" ") };
    out.easyEntryLimitPrices = funded >= 3 && limits >= 3 && over === 0 && log.every(m => m[0] !== "f" || m.split("/").at(-1) !== "1");   // (sixteenth round: was endsWith("1"), which also matched 11 sellers)
    out.easyEntryMoneyConserved = ok && m0 === S.total; params.startCostX = cx0; });
  // (C) A shop making goods that keep (clothing: not manufacturing, which also sells machines to businesses), with a crew
  // (workers it can lay off) and 40 days' sales of extra stock. It counts that stock as cheap (its marginal cost is
  // discounted), so it cuts its price week by week and hires nobody while more than a week's sales of extra stock is left;
  // the stock is back near normal within 200 days; then its price goes back up. Cuts and rises are of its price over its
  // full marginal cost (while pay and prices rise fast, a discounted price can still go up in dollars). Money adds up every
  // day. Fixture (a fresh town on day 60): the biggest clothing shop, brought up to five workers, its longest-serving one
  // made its founder (who gives it a year), half a year of payroll in its savings (from the biggest saver: money only
  // moves), and the only clothing seller (rivals priced 100× it with no stock, as in A2-A4), expecting the industry's sales.
  sec(["stockSellDown","stockSoldDownByPrice","stockPriceRecovers","stockMoneyConserved"], () => { reset(7); for (let d = 0; d < 60; d++) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const crewOf = x => S.cit.filter(c => c.job === x.id), gT = IND.findIndex(x => x.id === "tex");
    const f = openFirms(gT).sort((a, b) => crewOf(b).length - crewOf(a).length || a.id - b.id)[0]; staffUp(f, 5);
    { const fo = crewOf(f).find(c => c.id === f.founder) || crewOf(f).sort((a, b) => a.jobSince - b.jobSince || a.id - b.id)[0]; f.founder = fo.id; f.opSince = S.day; }
    const rivalsAway = () => { for (const r of openFirms(gT)) if (r !== f) { r.price = 100 * f.price; r.stock = 0; } };
    const soldDay = openFirms(gT).reduce((a, x) => a + x.qd, 0), n0 = crewOf(f).length; f.qd = soldDay;
    { const r = S.live.slice().sort((a, b) => b.dep - a.dep || a.id - b.id)[0]; moveDep(r, f, Math.min(r.dep, Math.round(26 * crewOf(f).reduce((a, c) => a + hourly(c, f), 0) * HOURS_WEEK))); }
    f.stock = (STOCK_NORM + 40) * soldDay;                              // its normal stock plus 40 days' sales
    // Fixture: it believes (firmly) its customers respond to price (elasticity PX_E0, −3), as most shops' do, and starts at
    // that belief's most-profit price.
    f.price = margCost(f) / 100 * PX_E0 / (PX_E0 + 1); f.px = { ...f.px, e: PX_E0, sxy: 50 * PX_E0, sxx: 50, pc: f.price };
    const mkp = () => f.px.pc * 100 / margCost(f);                    // its price over its full (undiscounted) marginal cost: a cut net of rising pay and prices
    let ok = true, hired = 0, end = null, cuts = 0, disc = 0, upAfter = false, prev = mkp(); const pcs = [];
    for (let d = 1; d <= 200; d++) { const ids = new Set(crewOf(f).map(c => c.id)); rivalsAway(); tick(); if (money() !== S.total) ok = false;
      if (end == null && f.stock > (STOCK_NORM + 7) * soldDay) hired += crewOf(f).filter(c => !ids.has(c.id)).length;   // adds workers while more than a week's extra stock is left
      if (f.pxLast && f.pxLast.day === S.day) { pcs.push(+f.px.pc.toFixed(2)); if (end == null) { if (f.pxLast.mc < margCost(f) - 1e-9) disc++; if (mkp() < prev) cuts++; } else if (mkp() > prev) upAfter = true; prev = mkp(); }
      if (end == null && f.stock <= (STOCK_NORM + 2) * soldDay) end = d; }
    out.stockSellDown = { firm: IND[f.g].id, staff: n0, staffEnd: crewOf(f).length, soldDay: +soldDay.toFixed(1), clearedDay: end, cuts, discounted: disc, hiredWhileHigh: hired, chosen: pcs };
    out.stockSoldDownByPrice = n0 >= 5 && end != null && end <= 200 && cuts >= 2 && disc >= 2 && hired === 0;
    out.stockPriceRecovers = end != null && upAfter;
    out.stockMoneyConserved = ok; });
  // (D) Workers it doesn't need: a service business told its sales are a fifth of what it makes (two decisions in a row)
  // lets go of a quarter of its staff (at least one), least productive first, never its founder or last worker, and only
  // while what's left still makes what it expects to sell (plus its slack). Money adds up.
  sec(["profitLayoffs","profitLaysOffQuarter","profitKeepsNeeded","profitLayoffMoneyConserved"], () => { params.startupDays = PARAM_DEFS.find(d => d.id === "startupDays").def; reset(7); for (let d = 0; d < WARM; d++) tick(); params.startupDays = 0;
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const crewOf = x => S.cit.filter(c => c.job === x.id);
    const f = openFirms().filter(x => IND[x.g].shop !== false && IND[x.g].spoil >= 1 && x.made > 0).sort((a, b) => crewOf(b).length - crewOf(a).length || a.id - b.id)[0];
    // (Sixteenth round: services now keep the capacity their margins pay for, and on this path none has 4 workers at day 200;
    // the fixture staffs the biggest up to 4 and scales today's output with its crew's productivity.)
    { const u0 = crewOf(f).reduce((a, c) => a + prodRel(c, f.g), 0); staffUp(f, 4); const u1 = crewOf(f).reduce((a, c) => a + prodRel(c, f.g), 0); if (u0 > 0) f.made *= u1 / u0; }
    const staff = crewOf(f), n0 = staff.length, q = 0.2 * f.made, m0 = money();
    if (!S.cit[f.founder - 1] || S.cit[f.founder - 1].job !== f.id) f.founder = staff.slice().sort((a, b) => prodRel(a, f.g) - prodRel(b, f.g) || a.id - b.id)[0].id;   // fixture: its least productive worker founded it
    f.pw = { q: 7 * q, d: 7, out: 0, s: 0 }; f.qv = 0;
    f.px = { e: -3, sxy: 0, sxx: 0, lp: null, lq: null, pc: f.price, k: 0, hist: [[f.price, q], [f.price, q], [f.price, q]], ex: PX_EXCESS - 1 };
    const L = priceWeek(f, staff), kept = crewOf(f), gone = staff.filter(c => c.job !== f.id);
    const order = gone.every(x => kept.every(y => y.id === f.founder || prodRel(y, f.g) >= prodRel(x, f.g) - 1e-9));
    out.profitLayoffs = { firm: IND[f.g].id, staff: n0, laid: gone.length, needed: +(L.yT / (f.made / n0)).toFixed(2) };
    out.profitLaysOffQuarter = gone.length >= Math.max(1, Math.floor(n0 * 0.25)) && L.laid === gone.length && order && kept.some(c => c.id === f.founder) && kept.length >= 1 && gone.every(c => c.job < 0);
    // the same, but with demand that needs all of them: nobody goes
    const f2 = f; f2.pw = { q: 7 * 1.5 * f.made, d: 7, out: 0, s: 0 }; f2.px.hist = [[f2.price, 1.5 * f.made]]; f2.px.ex = PX_EXCESS - 1;
    const n1 = crewOf(f2).length; priceWeek(f2, crewOf(f2));
    out.profitKeepsNeeded = crewOf(f2).length === n1;
    out.profitLayoffMoneyConserved = money() === S.total && m0 === S.total; });
  // (E) Entry follows expected profit: with nobody low-paid for long and opening a business costing a tenth of normal (so a
  // would-be founder can pay with their own savings; this checks the draw, not the loan), an industry's businesses all
  // priced 10% under its entry price get no newcomer the next day; priced 50% over it (sales ten times what they make,
  // so it's the best return in town), it gets one, founded by someone who wasn't low-paid long enough to start one under
  // the low-pay rule. Money adds up.
  sec(["noEntryBelowEntryPrice","profitEntry","highProfitDrawsEntry","entryMoneyConserved"], () => { params.startupDays = PARAM_DEFS.find(d => d.id === "startupDays").def; reset(7); for (let d = 0; d < 60 + 14; d++) tick();   // (the first day a founding business's industry may draw a newcomer, plus the two weeks setUp may tick)
    const cx0 = params.startCostX; params.startCostX = cx0 / 10;
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const pick = () => openFirms().filter(x => IND[x.g].shop !== false && x.made > 0 && !openFirms(x.g).some(y => S.day - y.founded < 60 + 14)).sort((a, b) => b.made * b.price - a.made * a.price || a.id - b.id)[0];
    const setUp = (f, k) => { for (let k = 0; k < 14 && openFirms(f.g).some(x => (S.day + 1 + x.id) % 7 === 0); k++) tick(); for (const c of S.cit) { c.lowDays = 0; c.goal = null; }   // (no business in the industry on its weekly review day: a rival's raise moves the margins; nobody saving toward a target: this checks the draw)
      const price = k => { for (const x of openFirms(f.g)) x.qd = 10 * x.made; let v; for (let i = 0; i < 6; i++) { v = entryView(f.g); for (const x of openFirms(f.g)) x.price = k * v.pLim; } };
      price(0.9); tick(); for (const c of S.cit) { c.lowDays = 0; c.goal = null; }   // (a day of the brisk sales below the entry price first: its pay and hiring catch up, so its costs, and so the entry price, hold on the day checked)
      price(k); return entryView(f.g); };
    S.lastBankStart = S.day;                                           // (fixture: a bank was just started, so none is founded these days: a new bank goes first)
    const f = pick(), g = f.g, n0 = openFirms(g).length, su0 = S.startups, m0 = money();   // (one nobody entered lately: at most one newcomer per 60 days)
    const v0 = setUp(f, 0.9); tick();
    out.noEntryBelowEntryPrice = v0.profitH < v0.need && openFirms(g).length === n0 && !openFirms(g).some(x => x.founded === S.day);
    const v1 = setUp(f, 1.5); tick();
    const nf = openFirms(g).find(x => x.founded === S.day), fo = nf ? S.cit[nf.founder - 1] : null;
    out.profitEntry = { industry: IND[g].id, before: n0, after: openFirms(g).length, startups: S.startups - su0, gainBelow: +(v0.profitH / v0.need).toFixed(2), gainAbove: +(v1.profitH / v1.need).toFixed(2) };
    // (Rewritten 2026-12-04, fifth round: it asked for exactly one newcomer, which held while each newcomer expected an equal
    // share of all the town buys. Now each expects what its own capacity makes at the price, so several small ones may open
    // the same day; each looks after the last has opened, and none opens once the town's purchases at the price are taken.)
    const vE = entryView(g), pE = vE.entP(vE.pMin), newN = openFirms(g).length - n0;
    out.highProfitDrawsEntry = v1.profitH > v1.need && !!nf && newN >= 1 && fo.lowDays < params.startupDays && (newN - 1) * vE.qE <= vE.D(pE);
    out.entryMoneyConserved = money() === S.total && m0 === S.total; params.startCostX = cx0; });
  // Banks price each loan (see "Pricing each loan"). A fresh town on day 60 (its two founding banks).
  sec(["loanRisk","loanRateRisesWithRisk","loanPeak","refusesBeyondPeak","shortBank","shortBankRaisesRates","loanPricingMoneyConserved"], () => { params.startupDays = PARAM_DEFS.find(d => d.id === "startupDays").def; params.disasters = 0; reset(7); for (let d = 0; d < WARM; d++) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const ok = () => money() === S.total && depositsBacked();
    const b = bankList().sort((x, y) => x.id - y.id)[0], m0 = money(), keep0 = { rate: b.rate, lam: b.lam, price: b.price };
    b.lam = 0; b.rate = b.price = Math.round((b.rq.mid + (b.rq.k === 0 ? b.rq.order : -b.rq.order) * RATE_STEP) * 100) / 100;   // fixture: a bank with money to spare (no price of scarcity yet)
    // (1) The rate rises with the borrower's risk. A worker with a good income borrowing for a typical home with 20% down,
    //     then the same loan with a third of the income, no savings left, a bankruptcy on record, or 5% down.
    const c = S.live.filter(x => x.job >= 0 && !isMinor(x) && x.inc > 0 && !(x.bkUntil > S.day) && !x.bks && !x.bizDefAmt && !x.debt).sort((x, y) => y.inc - x.inc || x.id - y.id)[0];
    const V = S.mkt.price, amt = Math.round(0.8 * V), base = mortQ(c, amt, V, V - amt);
    base.Y = 4 * mortgagePay(amt, 10); base.O = 0; base.buf = 6 * mortgagePay(amt, 10);   // fixture: a comfortable borrower (income 4× the payment: a third of it is a real risk)
    base.base = 0.03;   // fixture: the town's mortgage record a 3% default rate a year (a fresh town has almost no record, so every premium would round to nothing)
    const rateOf = q => { const o = offerFrom(b, { ...q, peak: undefined }); return o ? o.r : Infinity; };
    const bk0 = c.bkUntil; c.bkUntil = S.day + 100; const hist = histOf(c); c.bkUntil = bk0;
    const safe = rateOf(base), poorer = rateOf({ ...base, Y: base.Y / 3 }), noSav = rateOf({ ...base, buf: 0 }), bankrupt = rateOf({ ...base, hist }),
      lowDown = rateOf({ ...base, amt: Math.round(0.95 * V), lgd: Math.max(0, (0.95 * V - FORE_REC * V) / (0.95 * V) * bizLGD()) });
    // a founder: the same startup loan, with the business expected to earn a lot, or nothing beyond their pay
    const g = 0, cost = entryView(g)?.cost ?? 0, em = 4 * annuity(cost, 10, 84);   // (a seven-year loan's payment)
    const bizRich = rateOf(bizQ(c, cost, RESALE * cost, g, em, 10 * em, 0, 84)), bizBare = rateOf(bizQ(c, cost, RESALE * cost, g, em, 0, 0, 84));
    out.loanRisk = { safe, poorer, noSavings: noSav, bankrupt, down5: lowDown, founderProfitable: bizRich, founderPayOnly: bizBare, bankRate: b.rate };
    out.loanRateRisesWithRisk = isFinite(safe) && safe >= b.rate - 1e-9 && poorer > safe && noSav > safe && bankrupt > safe && lowDown > safe && bizBare > bizRich && isFinite(bizRich);
    // (2) Beyond the profit peak it refuses: a borrower whose income barely covers the payment is offered (if at all) no
    //     more than the rate where its expected return peaks, and a higher rate would earn less; one with no income at all
    //     is refused at every rate.
    const risky = { ...base, Y: 1.1 * mortgagePay(amt, b.rate), buf: 0 }, pk = riskPeak({ ...risky }), o = offerFrom(b, { ...risky });
    const none = offerFrom(b, { ...base, Y: 0, buf: 0 });
    out.loanPeak = { peak: pk.r, peakPD: +pk.pd.toFixed(3), offer: o ? o.r : null, sAtPeak: +pk.s.toFixed(2), sAbove: +riskAt({ ...risky }, pk.r + 3).s.toFixed(2), noIncome: none };
    out.refusesBeyondPeak = isFinite(pk.r) && riskAt({ ...risky }, pk.r + 3).s < pk.s && riskAt({ ...risky }, Math.max(RATE_MIN, pk.r - 3)).s < pk.s && (!o || o.r <= pk.r + 0.01) && none === null;
    // (3) A bank that is short raises its rates and its savings rate rather than turning borrowers away at a low rate: on
    //     days it turns borrowers away, the price of its money (b.lam) climbs LAM_UP a day, so the same borrower is offered a
    //     higher rate (not refused); a short bank (the one with the least savings) raises its savings rate a step when that
    //     wins its rivals' savers (rivals paying SAV_GAP less than its new rate). With nobody turned away b.lam falls.
    const rivals = bankList().filter(x => x !== b);
    const keep = { rate: b.rate, lam: b.lam, ratDay: b.ratDay, lastLoan: b.lastLoan, sav: b.sav, rq: JSON.parse(JSON.stringify(b.rq)), bx: { ...b.bx }, ratM: b.ratM }, rsav = rivals.map(x => x.sav);
    const o0 = offerFrom(b, { ...base }); const lam0 = b.lam;
    for (let d = 0; d < 8; d++) { b.ratDay = amt; b.lastLoan = S.day; bankRateDay(b, 0); }
    const o1 = offerFrom(b, { ...base }), lamUp = b.lam - lam0;
    // savings: the bank with the least savings, short (b.lam at 8 days' rise), paying 2% with its rivals a step under it,
    // so a step up wins their savers who look around: that pays, so it raises.
    const books = bookMap(), sb = bankList().sort((x, y) => books.get(x.id).D - books.get(y.id).D || x.id - y.id)[0], sk = { sav: sb.sav, lam: sb.lam, rate: sb.rate };
    const srv = bankList().filter(x => x !== sb), srs = srv.map(x => x.sav);
    sb.lam = 8 * LAM_UP; sb.rate = Math.round((sk.rate - sk.lam + sb.lam) * 100) / 100;
    sb.sav = Math.max(SAV_GAP, Math.min(sb.rate - 1.5 - SAV_STEP, 2)); for (const r of srv) r.sav = sb.sav + SAV_STEP - SAV_GAP;
    const savUp = savRateFor(sb, books), sav1 = sb.sav, rivalSav = srv[0].sav;
    Object.assign(sb, sk); srv.forEach((r, i) => { r.sav = srs[i]; });
    for (let d = 0; d < 8; d++) { b.ratDay = 0; bankRateDay(b, 0); }
    const lamDown = b.lam;
    out.shortBank = { lamUp: +lamUp.toFixed(2), before: o0 && o0.r, after: o1 && o1.r, savBank: sb.name, sav: sav1, savChosen: savUp, rivalSav, lamAfterQuiet: lamDown };
    out.shortBankRaisesRates = !!o0 && !!o1 && Math.abs(lamUp - 8 * LAM_UP) < 1e-6 && o1.r > o0.r + 1 && savUp === Math.round((sav1 + SAV_STEP) * 100) / 100 && lamDown < lam0 + 8 * LAM_UP;
    Object.assign(b, keep, keep0); rivals.forEach((r, i) => { r.sav = rsav[i]; });
    out.loanPricingMoneyConserved = ok() && m0 === S.total; });
  // (4) A profitable monopoly draws a funded rival: an industry where one business sells (the one with fewest businesses; any
  //     others are priced 100× it with no stock and no sales, as in A2-A4), priced 50% over its entry price (sales ten times
  //     what it makes). Fixture: a fresh town on day 60 (the first day a founding industry may draw a newcomer), when a bank can lend 75%
  //     of the startup cost; the founder first in line holds half the cost of their own (money moved to or from the people
  //     with the most pocket cash). That day's startup step (startupsDay) opens a newcomer there, the rest paid with a bank
  //     loan priced on what the business should earn. Money adds up then and over the next 30 days.
  sec(["monopolyEntry","monopolyDrawsFundedEntrant","monopolyEntryMoneyConserved"], () => { params.startupDays = PARAM_DEFS.find(d => d.id === "startupDays").def; params.disasters = 0; reset(7); for (let d = 0; d < 60; d++) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const g = STARTABLE.filter(x => IND[x].shop !== false && openFirms(x).length && openFirms(x).every(f => f.made > 0)).sort((a, b) => openFirms(a).length - openFirms(b).length || a - b)[0];
    const C0 = () => { const v0 = entryView(g), b = v0 ? v0.cost : 0, o = spaceOptions(g, b, 0, v0 ? v0.cb : 0)[0]; return o ? o.cost : b; };   // its cost with its premises (a lot, or a lease's first month)
    if (openFirms(g).some(f => S.day - f.founded < 60) || !bankList().some(b => canLend(b, Math.round(0.75 * C0()), bookMap()))) throw new Error("fixture: no room, a newcomer too recent, or no bank can lend");
    const crewOf = x => S.cit.filter(c => c.job === x.id), mono = openFirms(g).filter(x => x.made > 0).sort((a, b) => crewOf(b).length - crewOf(a).length || a.id - b.id)[0], rivals = openFirms(g).filter(x => x !== mono);
    const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30), spare = c => cashAvail(c) - 30 * essDay - housingCost(c);
    for (const c of S.cit) { c.lowDays = 0; c.goal = null; }       // (nobody saving toward a target: whoever has reached one would ask first, and they'd ask only every GOAL_ASK days)
    // (Eighth round: the newcomer's equipment is sized on the price it would sell at, so its cost is read once the incumbent
    // is priced over the entry price: read before, at a price below a newcomer's own cost, it was only its premises.)
    const mono0 = openFirms(g).filter(x => x.made > 0).sort((a, b) => S.cit.filter(c => c.job === b.id).length - S.cit.filter(c => c.job === a.id).length || a.id - b.id)[0];
    for (let i = 0; i < 6; i++) { BP_CACHE = null; EV_CACHE = null; const v0 = entryView(g); if (!v0 || !isFinite(v0.pLim)) break; mono0.price = 1.5 * v0.pLim; for (const r of openFirms(g)) if (r !== mono0) r.price = 100 * mono0.price; }
    const fo = founderPool()[0], m0 = money();
    mono.qd = 10 * mono.made; for (const r of rivals) { r.qd = 0; r.stock = 0; r.made = 0; }
    let v; for (let i = 0; i < 6; i++) { BP_CACHE = null; EV_CACHE = null; v = entryView(g); if (!v || !isFinite(v.pLim)) break; mono.price = 1.5 * v.pLim; for (const r of rivals) r.price = 100 * mono.price; }   // (as above: no entry price, no change)
    BP_CACHE = null; EV_FUND = null; EV_CACHE = null; v = entryView(g);
    // The founder holds half of what opening costs, or more where no bank could lend half: all but half of the most any
    // bank could lend today. (Eleventh round: the cost is read once the market is set, as in (4b); read before, it was
    // the kit for the old market, and since the newcomer's price is found over the whole demand curve (entrantPrice) the
    // farm it plans here is $262k, a loan of half that beyond any bank's capital.)
    const cost = C0(), room = Math.max(...bankList().map(b => { let a = 0, z = cost; if (canLend(b, z, bookMap())) return z; for (let i = 0; i < 40; i++) { const m = (a + z) / 2; if (canLend(b, m, bookMap())) a = m; else z = m; } return a; }));
    let k = Math.max(Math.round(cost / 2), cost - Math.floor(room / 2)) - spare(fo);
    if (k < 0) { const y = Math.min(-k, fo.cash); fo.cash -= y; S.live.filter(c => c !== fo).sort((a, b) => a.cash - b.cash || a.id - b.id)[0].cash += y; }
    for (const o of S.live.filter(c => c !== fo).sort((a, b) => b.cash - a.cash || a.id - b.id)) { if (k <= 0) break; const y = Math.min(k, Math.floor(o.cash / 2)); o.cash -= y; fo.cash += y; k -= y; }
    const own0 = spare(fo); EV_FUND = null; EV_CACHE = null; v = entryView(g);
    const lone = openFirms(g).filter(x => x.made > 0 || x.stock > 0).length === 1, funded = v.canFund(), nbl = S.bl.length, n0 = openFirms(g).length;
    // That day's startup step; if the founder first in line would rather save up a while (waitBetter) the next in line asks
    // the day after, so it is followed for up to two weeks of ticks (the industry's rival priced 100× it every day).
    startupsDay(avgWageNow(), essDay);
    const fresh = () => openFirms(g).find(x => x !== mono && !rivals.includes(x) && x.founded > S.day - 15);
    let ok = money() === S.total && depositsBacked();
    for (let d = 0; d < 14 && !fresh(); d++) { for (const r of rivals) r.price = 100 * mono.price; tick(); if (money() !== S.total) ok = false; }
    const nf = fresh(), l = nf && nf.loan != null ? S.bl[nf.loan] : null, oneLoan = S.bl.length >= nbl + 1 && S.bl.slice(nbl).filter(x => x.f === (nf && nf.id)).length === 1;
    for (let d = 0; d < 30; d++) { tick(); if (money() !== S.total) ok = false; }
    out.monopolyEntry = { industry: IND[g].id, before: n0, opened: nf && nf.founded - S.day + 30, cost$: Math.round(cost / 100), founderOwn$: Math.round(own0 / 100), loan$: l && Math.round(l.amt / 100), newcomerCost$: nf && Math.round(nf.cost / 100), rate: l && l.rate, pd: l && +l.pd.toFixed(3), canFund: funded };
    out.monopolyDrawsFundedEntrant = lone && funded && own0 < cost && !!nf && !!l && oneLoan && l.f === nf.id && l.amt > 0 && l.amt < nf.cost && openFirms(g).length >= n0 + 1;
    out.monopolyEntryMoneyConserved = ok && m0 === S.total && depositsBacked(); });
  // (4b) A lone seller at a huge markup draws a funded rival (2026-12-04, "Caps removed"): as (4), but the seller charges 50×
  //     its marginal cost and sells only 2% of the town's wants of the good. The newcomer's forecast of a deep cut is
  //     uncapped (more than 10× today's sales at 1.5× cost), it expects to price well under the seller, and it opens.
  sec(["loneMarkup","loneMarkupDrawsEntry","deepCutUncapped","loneMarkupMoneyConserved"], () => { params.startupDays = PARAM_DEFS.find(d => d.id === "startupDays").def; params.disasters = 0; reset(7); for (let d = 0; d < 60; d++) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const g = STARTABLE.filter(x => IND[x].shop !== false && openFirms(x).length && openFirms(x).every(f => f.made > 0)).sort((a, b) => openFirms(a).length - openFirms(b).length || a - b)[0];
    const C0 = () => { const v0 = entryView(g), b = v0 ? v0.cost : 0, o = spaceOptions(g, b, 0, v0 ? v0.cb : 0)[0]; return o ? o.cost : b; };   // its cost with its premises (a lot, or a lease's first month)
    if (openFirms(g).some(f => S.day - f.founded < 60) || !bankList().some(b => canLend(b, Math.round(0.75 * C0()), bookMap()))) throw new Error("fixture: no room, a newcomer too recent, or no bank can lend");
    const crewOf = x => S.cit.filter(c => c.job === x.id), mono = openFirms(g).filter(x => x.made > 0).sort((a, b) => crewOf(b).length - crewOf(a).length || a.id - b.id)[0], rivals = openFirms(g).filter(x => x !== mono);
    let essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30); const spare = c => cashAvail(c) - 30 * essDay - housingCost(c);
    for (const c of S.cit) { c.lowDays = 0; c.goal = null; }       // (nobody saving toward a target: whoever has reached one would ask first, and they'd ask only every GOAL_ASK days)
    // (Eighth round: the newcomer's equipment is sized on the price it would sell at, so its cost is read once the incumbent
    // is priced over the entry price: read before, at a price below a newcomer's own cost, it was only its premises.)
    const mono0 = openFirms(g).filter(x => x.made > 0).sort((a, b) => S.cit.filter(c => c.job === b.id).length - S.cit.filter(c => c.job === a.id).length || a.id - b.id)[0];
    for (let i = 0; i < 6; i++) { BP_CACHE = null; EV_CACHE = null; const v0 = entryView(g); if (!v0 || !isFinite(v0.pLim)) break; mono0.price = 1.5 * v0.pLim; for (const r of openFirms(g)) if (r !== mono0) r.price = 100 * mono0.price; }
    const fo = founderPool()[0], m0 = money();
    // The lone seller charges 50× its marginal cost and the town buys only 2% of what it wants of the good a day there
    // (as in the traced runs: 1-2.5 units a day at a 10-4,000× markup).
    const T = demandTable(g); if (!T) throw new Error("fixture: no households' table");
    mono.price = 50 * margCost(mono) / 100; mono.qd = 0.02 * T.Qn; for (const r of rivals) { r.qd = 0; r.stock = 0; r.made = 0; r.price = 100 * mono.price; }
    let v;
    BP_CACHE = null; EV_FUND = null; EV_CACHE = null; v = entryView(g);
    // The founder holds half of what opening costs at these prices, beyond a month of basics (ninth round: measured after the
    // seller's price is set, since groceries at 50× cost raise a month of basics too; measured before, at the old prices,
    // the founder's spare money was gone once the price was set and nobody could found it).
    essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
    const cost = C0();
    let k = Math.round(cost / 2) - spare(fo);
    if (k < 0) { const y = Math.min(-k, fo.cash); fo.cash -= y; S.live.filter(c => c !== fo).sort((a, b) => a.cash - b.cash || a.id - b.id)[0].cash += y; }
    for (const o of S.live.filter(c => c !== fo).sort((a, b) => b.cash - a.cash || a.id - b.id)) { if (k <= 0) break; const y = Math.min(k, Math.floor(o.cash / 2)); o.cash -= y; fo.cash += y; k -= y; }
    const own0 = spare(fo); EV_FUND = null; EV_CACHE = null; v = entryView(g);
    const lone = openFirms(g).filter(x => x.made > 0 || x.stock > 0).length === 1, funded = v.canFund(), nbl = S.bl.length, n0 = openFirms(g).length;
    // That day's startup step; if the founder first in line would rather save up a while (waitBetter) the next in line asks
    // the day after, so it is followed for up to two weeks of ticks (the industry's rival priced 100× it every day).
    startupsDay(avgWageNow(), essDay);
    const fresh = () => openFirms(g).find(x => x !== mono && !rivals.includes(x) && x.founded > S.day - 15);
    let ok = money() === S.total && depositsBacked();
    for (let d = 0; d < 14 && !fresh(); d++) { mono.price = 50 * margCost(mono) / 100; mono.qd = 0.02 * demandTable(g).Qn; for (const r of rivals) r.price = 100 * mono.price; tick(); if (money() !== S.total) ok = false; }
    const nf = fresh(), l = nf && nf.loan != null ? S.bl[nf.loan] : null, oneLoan = S.bl.length >= nbl + 1 && S.bl.slice(nbl).filter(x => x.f === (nf && nf.id)).length === 1;
    for (let d = 0; d < 30; d++) { tick(); if (money() !== S.total) ok = false; }
    const deep = v.mcE / 100 * 1.5, ratio = v.D(deep) / v.D(v.pMin);
    out.loneMarkup = { industry: IND[g].id, markup: 50, entryPrice: +(v.pLim / v.pMin).toFixed(3), newcomerPrice: +(v.entP(v.pMin) / v.pMin).toFixed(3), deepCutSales: +ratio.toFixed(1), opened: nf && nf.founded - S.day + 30, cost$: Math.round(cost / 100), founderOwn$: Math.round(own0 / 100), loan$: l && Math.round(l.amt / 100), canFund: funded };
    // The newcomer's forecast of a deep cut (1.5× cost) is not held to 10× today's sales, and it opens, with a bank loan for
    // what the founder can't put in.
    out.deepCutUncapped = ratio > 10 && v.entP(v.pMin) < v.pMin - 0.01;
    out.loneMarkupDrawsEntry = lone && funded && own0 < cost && !!nf && !!l && oneLoan && l.f === nf.id && l.amt > 0 && l.amt < nf.cost && openFirms(g).length >= n0 + 1;
    out.loneMarkupMoneyConserved = ok && m0 === S.total && depositsBacked(); });
  // (5) A bank whose equity is gone raises more from investors (book value per share): savings become equity, money and
  //     each bank's books still add up, and it can lend again.
  sec(["bankRaise","bankRaisesEquity"], () => { params.disasters = 0; reset(7); for (let d = 0; d < WARM; d++) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const b = bankList().sort((x, y) => x.id - y.id)[0], other = bankList().find(x => x !== b), m0 = money(), sh0 = b.shares;
    const x = b.eq; b.eq = 0; other.eq += x; ibLend(other, b, x);       // fixture: its equity handed to the other bank as an overnight debt (each bank's books still balance)
    const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30), D0 = S.cit.reduce((a, c) => a + c.dep, 0);
    const raised = bankRaise(b, bookMap(), essDay);
    out.bankRaise = { raised$: Math.round(raised / 100), eq$: Math.round(b.eq / 100), newShares: b.shares - sh0 };
    out.bankRaisesEquity = raised > 0 && b.eq === raised && b.shares > sh0 && D0 - S.cit.reduce((a, c) => a + c.dep, 0) === raised && sharesConsistent() && depositsBacked() && money() === S.total && m0 === S.total; });
  Object.assign(params, jobP0); BASE = { ...params };
  // Business capital: buying moves money to builders and manufacturers (conserved), more capital per worker means more
  // output with diminishing returns, wear shrinks it, a company loan pays for what cash can't, closing sells or scraps it.
  // (Eighteenth round) A trade where nobody is making anything still has a forecast from the households' own worths
  // (entryView), so a founder opens there when it pays. Fixture: day 60 of a town; one trade's businesses lose all their
  // machines, stock and crews (they stay open, making nothing), with startups on.
  sec(["emptyTradeView","emptyTradeDrawsFounder"], () => { params.disasters = 0; params.startupDays = PARAM_DEFS.find(d => d.id === "startupDays").def; reset(7); for (let d = 0; d < WARM; d++) tick();
    // The trade where opening would pay best once it is empty (each tried in turn and put back).
    const payOf = g => { const fs = openFirms(g), sv = fs.map(f => [f.km, f.mBud, f.stock, f.made]); for (const f of fs) { f.km = 0; f.mBud = 0; f.stock = 0; f.made = 0; }
      BP_CACHE = null; EV_CACHE = null; const v = entryView(g); fs.forEach((f, i) => { [f.km, f.mBud, f.stock, f.made] = sv[i]; }); EV_CACHE = null; return v ? v.profitH / v.need : 0; };
    const pays = {}; for (const x of [0, 1, 3, 4, 5, 6, 8, 9]) if (openFirms(x).length) pays[IND[x].id] = +payOf(x).toFixed(2);
    const g = [0, 1, 3, 4, 5, 6, 8, 9].filter(x => openFirms(x).length).sort((a, b) => payOf(b) - payOf(a))[0], fs = openFirms(g), d0 = S.day;
    const empty = () => { for (const f of fs) { f.km = 0; f.mBud = 0; f.stock = 0; for (const c of S.cit) if (c.job === f.id) layOff(c, f); } };   // (no crew either: with the minimum-output rule a crew with no machines still makes a little)
    empty(); tick();
    empty(); for (const f of fs) f.made = 0;                       // (they would rebuy machines and rehire: kept at none, the trade stays empty)
    BP_CACHE = null; EV_CACHE = null; EV_FUND = null;
    const v = entryView(g);
    out.emptyTradeView = !!v && v.Q === 0 && isFinite(v.pStar) && v.D(v.pStar) > 0 && v.cost > 0;
    // Its forecast moves day to day (wants, budgets, prices of kit); a founder must open there within 60 days, and on the day
    // before they do, founding there must pay (a newcomer's profit over its horizon above its cost, or, for someone earning
    // little, founding beats their pay: founderTakes).
    let opened = null, before = null, paidDay = null;
    // (Twenty-first round, fixture: the days a founder has to come after a day it first pays are watched too; on this path
    // it first paid on day 59, the loop's last.)
    for (let d = 0; d < (paidDay == null ? 60 : paidDay + 31) && !opened; d++) { empty(); BP_CACHE = null; EV_CACHE = null; const vv = entryView(g); before = vv ? { pays: +(vv.profitH / vv.need).toFixed(2) } : null; if (paidDay == null && vv && vv.profitH > vv.need) paidDay = d; tick(); opened = openFirms(g).find(f => f.founded > d0) || null; }
    out.emptyTradeInfo = { pays0: pays, g: IND[g].id, pays: v ? +(v.profitH / v.need).toFixed(2) : null, pStar: v && +v.pStar.toFixed(2), opened: opened && opened.founded - d0, before, paidDay };
    out.emptyTradeDrawsFounder = paidDay == null || (!!opened && opened.founded - d0 <= paidDay + 30); });   // (on a day it pays, a founder comes within a month; NOTE: on this path no trade paid within 60 days, so this held vacuously, DECISIONS round 18)
  sec(["day0CapitalAtTarget","capitalRaisesOutput","capitalBoost","productionUsesCapital","depreciationShrinks","investPaysBuilders","machinesFromManufacturers","buildingsDelivered","companyLoanCase","companyLoan","closingSellsCapital","closingEmptiesProperty","closingWritesOffLoan","startupSpace","startupBecomesCapital","noLotHomeAndBiz","bizPropertyValid","everyBizHasSpace","bizNoSpaceDays","bizLeaseMoney","capitalLongRun","capitalLongRunInvPct"], () => { params.disasters = 0; reset(7); for (let d = 0; d < WARM; d++) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal();
    const ok = () => money() === S.total && depositsBacked() && Math.abs(S.cit.reduce((a, c) => a + finWorth(c), 0) - S.total) < 2 * S.cit.length;
    // (Eleventh round: buildings only where the trade uses them: builders and repairers work on their customers' sites since
    // the seventh round, aB 0, and start with none.)
    out.day0CapitalAtTarget = (() => { const sv = S; reset(7); const r = S.firms.filter(f => f.g !== BANK).every(f => (f.kb > 0) === (IND[f.g].aB > 0) && f.km > 0 && Math.abs(capMult(f, S.cit.reduce((s, c) => s + (c.job === f.id ? eff(c, f.g) : 0), 0)) - 1) < 1e-9); S = sv; return r; })();
    // Diminishing returns: farming with twice / four times the machines and buildings per worker.
    const farm = openFirms(0).sort((a, b) => b.made - a.made)[0], units = S.cit.reduce((s, c) => s + (c.job === farm.id ? eff(c, 0) : 0), 0);
    const kb0 = farm.kb, km0 = farm.km, mAt = x => { farm.kb = kb0 * x; farm.km = km0 * x; const m = capMult(farm, units); farm.kb = kb0; farm.km = km0; return m; };
    const m1 = mAt(1), m2 = mAt(2), m4 = mAt(4);
    out.capitalRaisesOutput = m2 > m1 && m4 > m2 && Math.abs(m2 / m1 - Math.pow(2, IND[0].aB + IND[0].aM)) < 1e-9 && (m4 - m2) / 2 < (m2 - m1);   // each extra unit adds less
    out.capitalBoost = +(m2 / m1).toFixed(3);
    // Production uses it: today's output = workers' units × output per worker × tech × capital multiplier × (1 − research).
    { const staff0 = S.firms.map(f => S.cit.filter(c => c.job === f.id).map(c => c.id).join()); tick();
      const same = openFirms().filter(f => f.g !== BANK && !(f.darkUntil > S.day) && S.cit.filter(c => c.job === f.id).map(c => c.id).join() === staff0[f.id] && staff0[f.id]);
      out.productionUsesCapital = same.length > 5 && same.every(f => { const u = S.cit.reduce((s, c) => s + (c.job === f.id ? eff(c, f.g) : 0), 0); const full = u * IND[f.g].per * f.tech * f.kx * (1 - f.rs), lone = IND[f.g].spoil < 1 && S.cit.filter(c => c.job === f.id).length === 1 && S.cit[f.founder - 1]?.job === f.id;
        return Math.abs(f.kx - capMult(f, u)) < 0.01 && (Math.abs(f.made - full) < 0.01 * f.made || lone && f.made <= full * 1.01); }); }   // (a lone owner-operator of goods that keep makes only what tops its stock up)
    // Wear: a day later every stock is smaller by exactly its rate (on a day with nothing delivered or bought).
    { while (S.day % params.payday === 0 || (S.day + 1) % params.payday === 0) tick();   // not a payday today or tomorrow
      // Fixture: nothing delivered or bought that day (builders' order books and machine budgets set aside, then restored;
      // after the simple start most businesses have buildings on order and machine money set aside).
      const w = openFirms().filter(f => f.g !== BANK && f.g !== B && f.kb > 0 && f.km > 0), kb = w.map(f => f.kb), km = w.map(f => f.km);   // (startups still waiting for their buildings have none to wear)
      const mb = w.map(f => f.mBud), bos = openFirms(B).map(f => [f, f.bo]);
      for (const f of w) f.mBud = 0; for (const [f] of bos) f.bo = [];
      tick(); w.forEach((f, k) => { f.mBud += mb[k]; }); for (const [f, bo] of bos) f.bo = bo.concat(f.bo);
      const shut = new Set(S.firms.filter(x => x.closedDay === S.day).map(x => x.g));   // (a business that closed today sells its machines to its rivals: they bought some)
      out.depreciationShrinks = w.length > 3 && w.every((f, k) => f.closed || shut.has(f.g) || (Math.abs(f.kb - kb[k] * (1 - DEP_B / 365)) < 1e-9 * kb[k] && Math.abs(f.km - km[k] * (1 - DEP_M / 365)) < 1e-9 * km[k] && f.kb < kb[k])); }
    // Investing from cash: a business short of capital orders buildings (the builder is paid now) and budgets machines,
    // bought from manufacturers' stock: money moves from it to them and is conserved.
    // Fixture: builders can be booked up for months after the simple start; wait for a day they can take an order.
    // (Twentieth round: and deliver it within a season: on this path the first day they could take one, day 62, an order
    // waited 734 days behind the queue and the farm closed on day 321 before any came.)
    { for (let d = 0; d < 1500 && !(buildWait() < 90); d++) tick();
      const f = openFirms().filter(x => ![B, MFG, BANK].includes(x.g) && x.onB === 0 && x.mBud === 0 && tenure(x) === "Owned").sort((a, b) => b.revY - a.revY)[0];
      const uOld = S.lots.map(L => L.biz && L.biz.occ === f.id ? L.biz.u : 0), kmOld = f.km;
      for (const L of S.lots) if (L.biz && L.biz.occ === f.id) L.biz.u = 0; syncKb(f); f.km = 0;   // far short of its target, whatever prices have done since day 0 (one that owns its lot: it builds there)
      const bs = buildingSeller(), bc0 = bs.cash, fc0 = f.cash, kb0 = f.kb, inv0 = S.invDay;
      f.cash += 10000000; { let need = 10000000; for (const c of S.cit.filter(c => !c.trust).sort((x, y) => y.dep - x.dep)) { if (need <= 0) break; const x = Math.min(need, c.dep, Math.max(0, S.firms[c.bk].res)); c.dep -= x; S.firms[c.bk].res -= x; need -= x; }
        for (const c of S.cit.filter(c => !c.trust).sort((x, y) => y.cash - x.cash)) { if (need <= 0) break; const x = Math.min(need, c.cash); c.cash -= x; need -= x; } }   // give it the cash from savers' savings (several if no one has that much; pocket cash if the banks' vaults run short; never the retirement funds' pool)
      // (Eleventh round: what its cash didn't cover it may borrow in its own name (coLoan, since the company loans), and the
      // loan buys buildings and machines too; the check counted only the cash, so it failed whenever the bank lent the rest.)
      const ncl0 = S.cl.length, room0 = buildWait(), took = invest(f, 5000000), bpart = openFirms(B).reduce((a, b) => a + b.bo.reduce((x, o) => x + (o.f === f.id ? o.c : 0), 0), 0),   // (Twenty-second round: what it paid for its buildings on order, at the builder's quote; it was onB × the market building price, equal only while the quote is)
      lent = S.cl.slice(ncl0).reduce((a, l) => a + (l.f === f.id ? l.amt : 0), 0);
      out.investPaysBuilders = took > 0 && took <= 5000000 && (f.onB > 0 || !isFinite(room0)) && Math.abs(bs.cash - bc0 - bpart) <= 2 && f.mBud > 0 && Math.abs(f.mBud + bpart - took - lent) <= 2 && S.invDay > inv0 && ok();
      for (const s of openFirms(MFG)) s.stock += 1000;                   // plenty to buy
      const mc0 = openFirms(MFG).reduce((a, s) => a + s.cash, 0), fc1 = f.cash, km1 = f.km, mb1 = f.mBud, others = S.firms.filter(x => x !== f && x.mBud > 0).map(x => [x, x.mBud]);
      for (const [x] of others) x.mBud = 0; buyMachines(); for (const [x, m] of others) x.mBud = m;   // only this business buying
      const paid = fc1 - f.cash;
      out.machinesFromManufacturers = paid > 0 && paid === openFirms(MFG).reduce((a, s) => a + s.cash, 0) - mc0 && f.km > km1 && mb1 - f.mBud === paid && ok();
      // (Twenty-eighth round, fixture rewritten: while its orders come it works with half its old buildings and machines, and
      // delivery is measured from there. With none at all a farm makes almost nothing, its cost of a unit doubles and its owners
      // rightly let it shrink and close before its buildings come (round 27's trace); since owners choose to stop, the check
      // needs a business that still wants to stay open.)
      S.lots.forEach((L, i) => { if (uOld[i] > 0 && L.biz && L.biz.occ === f.id) L.biz.u += uOld[i] / 2; }); syncKb(f); f.km += kmOld / 2;
      const kbW = f.kb, onB0 = f.onB; let days = 0; while (f.onB > 0 && days < 400 && !f.closed) { tick(); days++; }
      // Some of it within 400 days (or, if it kept ordering, at least the first order) (a builder short of crew can be slow: see DECISIONS), and what was delivered is in its buildings.
      const kbL = kbW * Math.pow(1 - DEP_B / 365, days);                 // (what its kept half is after the days' wear)
      out.buildingsDelivered = !f.closed && (room0 === 0 || (f.onB < onB0 && f.kb - kbL >= (onB0 - f.onB) * 0.9) || f.kb - kbL >= onB0 * 0.9) && ok(); }
    // A company loan: an old business with no cash to spare borrows in its own name at the business-loan rate.
    // (a business with no capital loans yet; it may owe a wage loan from the pay premium, which stays as it was)
    // (Banks lend only to a business at least a year old: on a fast town the deliveries above can end well before that.)
    while (S.day < 366) tick();
    // (Twentieth round: one whose own building stays a building after the 20% cut below (BIZ_EMPTY_U), so that closing it
    // leaves one a new business can lease; on this path the top earner was a school on 0.03 of a unit, 0.023 after the cut.)
    const bldg = x => S.lots.some(L => L.biz && L.biz.of === x.id && L.biz.occ === x.id && L.biz.u * 0.8 >= BIZ_EMPTY_U);
    { const f = openFirms().filter(x => ![B, BANK].includes(x.g) && x.founded === 0 && !x.cls.some(id => !S.cl[id].wage) && tenure(x) === "Owned" && bldg(x)).sort((a, b) => b.revY - a.revY)[0] || openFirms().filter(x => ![B, BANK].includes(x.g) && tenure(x) === "Owned" && bldg(x)).sort((a, b) => a.founded - b.founded)[0], wage0 = coLoanOf(f);
      for (const L of S.lots) if (L.biz && L.biz.occ === f.id) L.biz.u *= 0.8; syncKb(f); f.km *= 0.8; const n0 = S.cl.length, v0 = vaultTotal(), bs = buildingSeller(), bc0 = bs.cash, fc0 = f.cash;
      const rev = f.revY * 365, tc = capWant(f, reqYield(), rev, buildWait()).reduce((a, b) => a + b, 0) * kAdj(), wl = capWant(f, bizRate(f.g) / 100, rev, buildWait());   // as invest() does: the builders' wait lowers what buildings are worth
      const amt = Math.round(Math.min((wl[0] + wl[1]) * kAdj(), tc));
      // The offer it should take: the lowest from a bank with the money, at a rate at which it still wants that much capital.
      const books = bookMap(), wantAt = r => { const w = capWant(f, r / 100, rev, buildWait()); return (w[0] + w[1]) * kAdj(); }, q = coTerm(f, amt, o => wantAt(o.r) >= amt).q;   // the term it picks (owners' money, and its risk of not keeping up)
      const best = bankList().map(b => offerFrom(b, q)).filter(o => o && wantAt(o.r) >= amt).sort((x, y) => x.r - y.r || x.b.id - y.b.id).find(o => canLend(o.b, amt, books));
      const canLend_ = amt >= CO_MIN * rev && !!best;
      invest(f, 0); const l = S.cl[n0];
      out.companyLoanCase = l ? "made" : "refused (no bank with the money, or no offer it would take)";
      out.companyLoan = !canLend_ ? !l && ok() : !!l && l.f === f.id && l.rate === best.r && l.bk === best.b.id && v0 - vaultTotal() === l.amt && bs.cash - bc0 + (f.cash - fc0) === l.amt && coLoanOf(f) === l.amt + wage0 && bizLoanOf(S.cit[0]) >= 0 && ok();
      // Closing: rivals buy its machines at half price, the rest is scrapped; its buildings and land stay on their lots (to its
      // biggest owner, or sold to pay the loan); the proceeds repay the loan, the rest is written off.
      const rival = openFirms(f.g).find(x => x !== f), rk0 = rival ? rival.km : 0, scrap0 = S.kScrap, cv = capValM(f), wo0 = S.coWritten, mine = bizLotIdx().filter(i => S.lots[i].biz.of === f.id && S.lots[i].biz.occ === f.id), lent = bizLotIdx().filter(i => S.lots[i].biz.of === f.id && S.lots[i].biz.occ >= 0 && S.lots[i].biz.occ !== f.id).map(i => [i, S.lots[i].biz.occ]);   // (what it used itself; and buildings it owned that other businesses lease)
      const rc0 = rival ? rival.cash : 0, sold0 = S.kSold;
      f.mBud = 0; closeCapital(f);
      const raised = S.kSold - sold0;
      out.closingSellsCapital = f.kb === 0 && f.km === 0 && coLoanOf(f) === 0 && f.cls.length === 0 && raised <= cv * RESALE + 1 && Math.abs((S.kScrap - scrap0) + raised / RESALE - cv) < cv * 1e-6 + 2 / RESALE
        && (!rival || (rival.km >= rk0 && rc0 - rival.cash <= raised)) && depositsBacked() && money() === S.total;
      out.closingEmptiesProperty = mine.length > 0 && mine.every(i => { const P = S.lots[i].biz; return P && P.occ === -1 && P.of !== f.id && (P.oc >= 0 || P.of >= 0); })
        && lent.every(([i, t]) => { const P = S.lots[i].biz; return P && P.occ === t && P.of !== f.id && (P.oc >= 0 || P.of >= 0); })   // its tenants stay, with a new landlord && !S.lots.some(L => L.biz && (L.biz.occ === f.id || L.biz.of === f.id))
        && spaceOptions(6, 1000000).some(o => o.kind === "lease") && money() === S.total;   // an empty building any new business can lease
      out.closingWritesOffLoan = !S.cl[n0] || S.cl[n0].closed && S.cl[n0].bal === 0 && (S.coWritten > wo0 || f.cash >= 0); }
    // Startup cost becomes the new business's own buildings and machines. (Fixture: on a day builders can take an order;
    // after the simple start they can be booked up for months, and by the time they deliver it has invested more itself.)
    { for (let d = 0; d < 1500 && !isFinite(buildWait()); d++) tick();
      let ws = 0, wn = 0; for (const f of openFirms()) if (f.weeklyWage != null) { const n = S.cit.filter(c => c.job === f.id).length; ws += f.weeklyWage * n; wn += n; }
      const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30), richs = S.cit.filter(c => !c.dead && inWorkforce(c) && owes(c) === 0 && !(c.job >= 0 && S.firms[c.job].founder === c.id)).sort((a, b) => b.cash + b.dep - a.cash - a.dep);
      for (const c of S.live) { const x = Math.max(0, c.cash - 60 * essDay * (1 + depsOf(c))); deposit(c, x); }   // fixture: spare pocket cash banked (see the startup tests)
      // (the first industry and the first of the richest whose loan the bank approves: workers don't all move to the best-paying job at once, so the very richest may earn too little for the payments)
      let rich = null, t = null, g = -1;
      // (thirteenth round: and whose kit has machines and, on land, buildings to order: on this path the first approved plan
      // was a one-worker restaurant whose kit came to under a dollar, nothing for the check to watch arrive)
      const kitted = tt => tt.base - tt.baseB >= 100 && (tt.space.kind !== "land" || tt.space.cb >= 100);
      for (const x of [6, 9, 10, 5, 4, 8]) { for (const c of richs) { const tt = startupTerms(c, x, ws / wn, essDay); if (tt && tt.ok && kitted(tt)) { rich = c; t = tt; g = x; break; } } if (rich) break; }
      if (!rich) {                                                     // fixture: nobody qualifies (the banks can't lend): hand the richest the cost in pocket cash from others
        g = [6, 9, 10, 5, 4, 8][0]; rich = richs[0];
        let need = startupTerms(rich, g, ws / wn, essDay).cost + 30 * essDay * (1 + depsOf(rich)) + housingCost(rich);
        for (const c of S.live.filter(x => x !== rich).sort((x, y) => y.cash - x.cash)) { if (need <= 0) break; const x = Math.min(need, c.cash); c.cash -= x; rich.cash += x; need -= x; }
        t = startupTerms(rich, g, ws / wn, essDay); }
      const f = foundBusiness(rich, g, t), cost = t.cost;

      // Its premises: a lease or bought building (in use at once), or a lot of its own with its first buildings on order.
      const sp = t.space, capital = t.base - t.baseB + sp.cb;   // machines + any buildings ordered (eleventh round: the kit's own split, as foundBusiness budgets it; it was the old fixed share, capShare)
      const before = f.km === 0 && f.mBud > 0 && hasSpace(f) && (sp.kind === "land" ? f.kb === 0 && f.onB > 0 && tenure(f) === "Owned" : f.kb > 0 && f.onB === 0 && tenure(f) === (sp.kind === "lease" ? "Leased" : "Owned"));
      out.startupSpace = sp.kind;
      for (let d = 0; d < 600 && !(f.kb > 0 && f.km > 0) && !f.closed; d++) tick();   // builders and manufacturers can be busy for a while
      out.startupCapitalCounts = { before, closed: f.closed, kb: +f.kb.toFixed(3), km: +f.km.toFixed(3), inv$: Math.round(f.invTot / 100), mBud$: Math.round(f.mBud / 100), capital$: Math.round(capital / 100), rent$: Math.round(bizRentOf(f) / 100), day: S.day };
      out.startupBecomesCapital = before && (f.closed || (f.kb > 0 && f.km > 0 && f.invTot + f.mBud >= capital && f.invTot + f.mBud < 1.1 * capital + 1)) && ok(); }   // (>=: by the time both arrive, it may have bought a little more itself)
    // Long run: money and savings identities every day, capital and investment stay sensible.
    // Business property along the way: no lot holds a home and a business; every building's user and owner exist (no
    // closed business, no bank); every open business has space (a few days' grace after losing it); leases, rent and
    // closures happen with money conserved.
    { reset(3); let bad = 0, both = 0, orphan = 0, noSpace = 0, lastNoSpace = 0; const since = {};
      for (let d = 0; d < 365 * 8; d++) { tick(); if (money() !== S.total || (d % 30 === 0 && !depositsBacked())) bad++;
        const hl = new Set(liveHouses().map(h => h.lot));
        for (const L of S.lots) if (L.biz) { const P = L.biz; if (hl.has(S.lots.indexOf(L))) both++;
          if ((P.occ >= 0 && (S.firms[P.occ].closed || S.firms[P.occ].g === BANK)) || (P.of >= 0 && S.firms[P.of].closed) || (P.of < 0 && P.oc < 0) || (P.of >= 0 && P.oc >= 0)) orphan++; }
        for (const f of openFirms()) if (f.g !== BANK) { if (hasSpace(f)) delete since[f.id]; else { since[f.id] = since[f.id] ?? S.day; if (S.day - since[f.id] > BIZ_GRACE) { if (openFirms(f.g).length > 1) noSpace++; else lastNoSpace++; } } }
        for (const id of Object.keys(since)) if (S.firms[id].closed) delete since[id]; }
      out.noLotHomeAndBiz = both === 0;
      out.bizPropertyValid = orphan === 0;
      out.everyBizHasSpace = noSpace === 0; out.bizNoSpaceDays = { others: noSpace, lastInIndustry: lastNoSpace };   // (the last business in an industry never closes, so it may wait longer)
      out.bizLeaseMoney = bad === 0 && S.bizLeases > 0 && S.bizRentPaid > 0 && S.closures > 0;
      const H = S.hist, n = H.spend.length, inv = H.invCum[n - 1] - H.invCum[n - 366], sp = H.spend.slice(-365).reduce((a, b) => a + b, 0) / 100;
      out.capitalLongRun = bad === 0 && H.capB.every(Number.isFinite) && H.capM.every(Number.isFinite) && H.capB.at(-1) > 0 && H.capM.at(-1) > 0 && inv / sp > 0.02 && inv / sp < 0.4;
      out.capitalLongRunInvPct = +(inv / sp * 100).toFixed(1); }
    params.disasters = 0; });
  // Disasters destroy capital: a storm takes 10-30% of a hit business's buildings and machines, an earthquake 5-20% of everyone's.
  sec(["stormDestroysCapital","quakeDestroysCapital","stormRazesBizBuilding"], () => { params.disasters = 1; reset(7); for (let d = 0; d < WARM; d++) tick();
    const k0 = new Map(S.firms.map(f => [f.id, [f.kb, f.km]])), lost0 = S.kLostDis;
    disStorm(8, 5, 4, 0);                                              // (none destroyed outright: see stormRazesBizBuilding)
    const hit = S.firms.filter(f => !f.closed && f.darkUntil > S.day);
    out.stormDestroysCapital = hit.length > 0 && hit.every(f => { const [b, m] = k0.get(f.id), s = 1 - f.kb / b; return !(b > 0) || s >= 0.1 - 1e-9 && s <= 0.3 + 1e-9 && (!(m > 0) || Math.abs(1 - f.km / m - s) < 1e-9); })   // (a new business may have no machines yet)
      && S.firms.filter(f => !f.closed && !(f.darkUntil > S.day)).every(f => f.kb === k0.get(f.id)[0]) && S.kLostDis > lost0;
    const k1 = new Map(S.firms.map(f => [f.id, f.kb])); disQuake();
    out.quakeDestroysCapital = S.firms.filter(f => !f.closed && f.g !== BANK).every(f => { if (!(k1.get(f.id) > 0)) return true; const s = 1 - f.kb / k1.get(f.id); return s >= 0.05 - 1e-9 && s <= 0.2 + 1e-9; });
    // A storm can destroy a business building outright: the land stays its owner's; a tenant loses its lease and looks elsewhere.
    { const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal() === S.total;
      const i = bizLotIdx().find(i => S.lots[i].biz.occ >= 0 && S.lots[i].biz.u > 0.1), P = S.lots[i].biz, f = S.firms[P.occ], own0 = P.of, oc0 = P.oc, leased0 = P.of !== P.occ, lost0 = S.kLostDis;
      disStorm(i % MAP_W, Math.floor(i / MAP_W), 0.5, 1);
      out.stormRazesBizBuilding = !!P && P.u === 0 && P.of === own0 && P.oc === oc0 && S.kLostDis > lost0 && f.darkUntil > S.day && (leased0 ? P.occ === -1 : P.occ === f.id) && money(); }
    params.disasters = 0; });
  // Land and location.
  sec(["noLandEstimate","homeValueFromComps","centralHomesWorthMore","homeCentreVsEdge","saleMovesValues","distressedSaleIgnored","repairAddsCompGap","builderBuildsWhenItPays","lotBidBreaksEven","lotValueFromSalesAndBids","bizPropertyFromComps","lotSurvivesFire","poorOwnerSellsLot","richOwnerRebuilds","rebuildDays","kidsGetBedrooms","permitsCapRespected","permitsStrictBuilt","valuesLongRun","homeColumns","bizPropColumns","mapNoLandView","permitSetting"], () => { params.disasters = 0; const perm0 = params.permits, essOf = () => cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal() === S.total && depositsBacked();
    reset(7); for (let d = 0; d < WARM; d++) tick();
    // Nathan (2026-12-02): no land estimate anywhere; homes valued as a whole from comparable sales.
    out.noLandEstimate = ["lotLand", "landOf", "bldOf", "landSale", "landDay", "DEV_MARGIN"].every(n => { try { return typeof eval(n) === "undefined"; } catch (e) { return true; } })
      && S.mkt.land == null && S.hist.landVal == null && S.hist.bldVal == null;
    let m = S.mkt; const fx = (u, w, x) => Math.exp(m.th[1] * Math.log(u) + m.th[2] * Math.log(w) - m.th[3] * x);
    out.homeValueFromComps = liveHouses().every(h => Math.abs(houseValue(h) - m.price * fx(homeUnits(h), S.lots[h.lot].w, 1 - h.cond / 100)) < 1e-6 * houseValue(h) + 1e-6)
      && Math.abs(m.price - Math.round(12 * m.rent * Math.exp(m.th[0]))) <= 1;
    // The same home near the centre is worth more than at the edge (comparables adjust for location).
    { const near = [...S.lots.keys()].filter(i => lotDist(i) < 0.3), far = [...S.lots.keys()].filter(i => lotDist(i) > 0.7), v = i => valueAt({ lot: i, bed: 2, q: 1 }, 100), avg = a => a.reduce((t, i) => t + v(i), 0) / a.length;
      out.centralHomesWorthMore = near.length > 3 && far.length > 3 && avg(near) > 1.2 * avg(far); out.homeCentreVsEdge = +(avg(near) / avg(far)).toFixed(2); }
    // A sale above the fit raises every home's value (the level moves COMP_GAIN of the way); a sale at the fit leaves it.
    { const sv = JSON.stringify([m.th, m.sig, m.price]), nC = S.comps.length, h = liveHouses()[0], v0 = houseValue(h), h2 = liveHouses()[1], w0 = houseValue(h2);
      compSale(h, Math.round(v0)); const same = Math.abs(houseValue(h2) / w0 - 1) < 1e-4;
      compSale(h, Math.round(houseValue(h) * 1.5)); const up = houseValue(h2) / w0;
      out.saleMovesValues = same && Math.abs(Math.log(up) - COMP_GAIN * Math.log(1.5)) < 1e-3 && S.comps.length === nC + 2;
      [m.th, m.sig, m.price] = JSON.parse(sv); S.comps.length = nC; }
    // A sale by an owner under pressure (in debt or broke) is not a comparable; an ordinary sale is. (Fixture: the buyers get
    // the price from the richest others; the town is rebuilt afterwards.)
    { const nC = S.comps.length, h = liveHouses().find(x => x.ownerC >= 0 && x.loan == null && x.occ !== x.ownerC) || liveHouses().find(x => x.ownerC >= 0 && x.loan == null);
      // (Twenty-eighth round: then from savings, as the vaults can pay, once pocket cash runs out: households now keep pocket
      // money for their own costs, not the town's average rent as well, and the richest pockets no longer held a home's price.)
      const give = (c, x) => { for (const o of S.live.filter(o => o !== c && !isMinor(o)).sort((a, b) => b.cash - a.cash)) { if (x <= 0) break; const y = Math.min(o.cash, x); o.cash -= y; c.cash += y; x -= y; }
        for (const o of S.live.filter(o => o !== c && !isMinor(o) && o.dep > 0).sort((a, b) => b.dep - a.dep || a.id - b.id)) { if (x <= 0) break; const y = Math.min(o.dep, x, Math.max(0, S.firms[o.bk].res)); if (y > 0) { withdraw(o, y); o.cash -= y; c.cash += y; x -= y; } } };
      const b1 = S.live.filter(c => !isMinor(c) && c.id - 1 !== h.ownerC)[0], p1 = Math.round(houseValue(h) * 0.5); give(b1, p1);
      const th0 = m.th[0]; h.distress = true; transfer(h, b1.id - 1, p1, 0, false, null);
      const ignored = S.comps.length === nC && m.th[0] === th0 && !h.distress;
      const b2 = S.live.filter(c => !isMinor(c) && c !== b1)[1], p2 = Math.round(houseValue(h)); give(b2, p2); transfer(h, b2.id - 1, p2, 0, false, null);
      out.distressedSaleIgnored = ignored && S.comps.length === nC + 1 && money();
      reset(7); for (let d = 0; d < WARM; d++) tick(); m = S.mkt; }
    // A repair adds the gap between good-repair and run-down comparable homes (the comparables' condition adjustment).
    { const h = liveHouses().find(x => x.cond < 90); out.repairAddsCompGap = !!h && Math.abs(repairValue(h) - houseValue(h) * (Math.exp(m.th[3] * REPAIR_PTS / 100) - 1)) < 1e-6 * houseValue(h) && (m.th[3] <= 0 || repairValue(h) > 0); }
    // Builders build where a new home sells for more than its full cost (building, the lot if bought, interest, risk, profit).
    // The building is costed at the builders' own crew cost (S.bcu, the lowest: no formula), carried until it sells (buildK:
    // the time to build plus the wait for a buyer).
    { const sv = JSON.stringify([m.th, m.price]), u = 1, k = buildK(), cu = S.bcu, fb = openFirms(B)[0];
      const free = [...S.lots.keys()].filter(i => !S.lots[i].biz && S.lots[i].own < 0 && !S.lots[i].ord && !liveHouses().some(h => h.lot === i));
      const eq = cu === Math.min(...openFirms(B).map(f => margCost(f))) && k >= buildRate() * BUILD_T / 365
        && free.every(i => Math.abs(buildMargin(i, u, S.lots[i].paid) - (newHomePrice(i, u) * (1 - m.risk) - (cu * u + S.lots[i].paid) * (1 + k))) < 1);
      m.price = Math.round(5 * cu * (1 + k) / (1 - m.risk)); const hi = freeLot(u), hiPays = hi >= 0 && buildMargin(hi, u, S.lots[hi].paid) >= 0; m.price = Math.round(0.5 * cu); const lo = freeLot(u);
      out.builderBuildsWhenItPays = free.length > 0 && eq && hiPays && lo === -1 && freeLot(u, margCost(fb)) === -1;
      // A builder's bid for a lot is the price at which building on it just breaks even.
      m.price = Math.round(3 * cu * (1 + k) / (1 - m.risk)); out.lotBidBreaksEven = free.every(i => Math.abs(buildMargin(i, u, lotBid(i, u))) < 1e-6 * cu);
      // Empty lots: no sales yet = the builders' bid (never below zero); a sale pulls the going price toward it.
      { const LC = S.lotComps.splice(0); lotValues(); const i = free[0], bid0 = Math.max(0, lotBid(i)), a = lotValue(i);
        lotSale(i, Math.round(a + 10 * m.bld)); lotValues(); const b = lotValue(i);
        out.lotValueFromSalesAndBids = Math.abs(a - bid0) < 1 && b > a + m.bld && b < a + 10 * m.bld;
        S.lotComps = LC; S.lotSales--; }
      [m.th, m.price] = JSON.parse(sv); lotValues(); }
    // Business property: replacement cost (building at today's cost on an empty lot at the going price) times the recent
    // sales' price ÷ replacement cost (none: 1).
    { const i = bizLotIdx().find(i => S.lots[i].biz.u >= 1), P = S.lots[i].biz, B0 = S.bizComps.splice(0), q0 = m.bq;
      m.bq = 1; const r = P.u * m.bld + lotValue(i), noSales = Math.abs(propVal(i) - r) < 1e-6 * r;
      S.bizComps.push({ day: S.day, q: 1.5 }); compDay(); const withSale = m.bq > 1 && m.bq < 1.5 && Math.abs(propVal(i) - r * m.bq) < 1e-6 * r;
      S.bizComps = B0; m.bq = q0; compDay();
      out.bizPropertyFromComps = noSales && withSale; }
    // A fire destroys the home; the owner keeps the empty lot, valued like any empty lot. The poorest owner-occupier can't
    // rebuild: they sell the lot to a builder at the builders' bid (paying their debts with it first). The richest rebuilds: the builder is paid up front and puts
    // the same home back for them, without a permit.
    params.disasters = 1;
    const oo = liveHouses().filter(h => h.ownerC >= 0 && h.occ === h.ownerC), wealth = c => c.cash + c.dep - owes(c);
    const liq = c => c.cash + c.dep - owes(c) - loanOf(c);   // (finWorth would also move with their shares in the builder that paid)
    // (Twenty-seventh round, fixture: the poorest owner-occupier with no pay coming in, who can neither pay for a rebuild nor
    // borrow for one. On round 26's path the poorest was a 23-year-old who had founded a business on day 1 with his savings
    // (the founder's-full-day forecast): his pay record carried a rebuild loan, rebuilding was worth $239k against a lot bid of
    // $11k, so he rebuilt, as he should; the check is about the owner who can't.)
    // (Twenty-eighth round: "no pay coming in" means no income at all, pension and rents included: on this round's path the
    // poorest owner without a job was an 85-year-old whose pension carried a 30-year rebuild loan, so the bank lent and he rebuilt.)
    const noInc = oo.filter(x => S.cit[x.ownerC].job < 0 && !(incMonth(S.cit[x.ownerC]) > 0)), noJob = oo.filter(x => S.cit[x.ownerC].job < 0);
    { const h = (noInc.length ? noInc : noJob.length ? noJob : oo).sort((a, b) => wealth(S.cit[a.ownerC]) - wealth(S.cit[b.ownerC]))[0], c = S.cit[h.ownerC], fw0 = liq(c);
      disFire(h); const L = S.lots[h.lot];
      S.mkt.price = Math.max(S.mkt.price, Math.round(3 * S.bcu * (1 + buildK()) / (1 - S.mkt.risk))); lotValues();   // fixture: homes selling well above cost, so builders bid for lots
      const land0 = Math.round(lotBid(h.lot));
      out.lotSurvivesFire = h.gone && L.own === c.id - 1 && Math.abs(homeValue(c) - homesOf(c).reduce((a, x) => a + houseValue(x), 0) - lotValue(h.lot)) < 1 && lotValue(h.lot) > 0;
      const spare = c.cash + c.dep - 30 * essOf() * (1 + depsOf(c));
      // Fixture: a builder only buys a lot with cash it has not already been paid for work (f.cash - f.pre); if the town's
      // builders are short on this day, the richest citizens invest the difference in the best-off one (money just moves).
      { const bs = openFirms(B).sort((a, b) => (b.cash - b.pre) - (a.cash - a.pre) || a.id - b.id); let need = land0 - (bs[0].cash - bs[0].pre);
        for (const r of S.live.filter(x => x !== c).sort((a, b) => cashAvail(b) - cashAvail(a) || a.id - b.id)) { if (need <= 0) break; const y = Math.min(need, cashAvail(r)); if (y > 0 && payOut(r, y)) { bs[0].cash += y; need -= y; } } }
      lotDecide(h.lot, essOf());
      out.poorOwnerSellsLot = (owes(c) > 0 || spare < S.mkt.bld * homeUnits(h)) && land0 > 0 && L.own === -1 && L.paid === land0 && Math.abs(liq(c) - fw0 - L.paid) <= 1 && money(); }
    { const h = oo.filter(x => !x.gone && ageOf(S.cit[x.ownerC]) < 60 && owes(S.cit[x.ownerC]) <= 0).sort((a, b) => cashAvail(S.cit[b.ownerC]) - owes(S.cit[b.ownerC]) - cashAvail(S.cit[a.ownerC]) + owes(S.cit[a.ownerC]))[0], c = S.cit[h.ownerC], ci = c.id - 1, lot = h.lot, bed = h.bed, q = h.q, d0 = S.day, rb0 = S.rebuilds;
      { let need = Math.round(1.05 * S.mkt.bld * BED_UNITS[bed] * QUAL_UNITS[q]) + 30 * essOf() * (1 + depsOf(c)) + 100 - cashAvail(c);   // fixture: enough spendable money to rebuild
        for (const o of S.cit.slice().sort((x, y) => y.cash - x.cash)) { if (need <= 0) break; if (o === c) continue; const y = Math.min(o.cash, need); o.cash -= y; c.cash += y; need -= y; } }
      disFire(h); lotDecide(lot, essOf());
      const ordered = S.lots[lot].ord && S.hq.some(o => o.lot === lot && o.ci === ci);
      let ok = true, back = null; for (let d = 0; d < 1000 && !back; d++) { tick(); if (!money()) ok = false; back = liveHouses().find(x => x.lot === lot); }
      // No fixture for the crew: seed 7's only builder used to sit at 1 worker of the 13 it wanted for 800+ days (nobody
      // found the job worth switching to); now it raises its hourly rate, hires its crew and the home is rebuilt.
      out.richOwnerRebuilds = ordered && ok && !!back && back.ownerC === ci && back.bed === bed && back.q === q && S.rebuilds === rb0 + 1;
      out.rebuildDays = back ? back.built - d0 : null; }
    params.disasters = 0;
    // Choosing a home: a household with children rents one with enough bedrooms when there is one it can pay for.
    // (Rewritten 2026-12-03, choosing by taste: it tested "the cheapest home with enough bedrooms" for renters and the
    // buyers' "enough bedrooms, then empty, then lowest ask ÷ value" order, both gone. Now each household takes the home
    // worth most to it less its ask; with the same money tastes, crowding a family costs more than the dearer home.)
    { const kid = S.live.filter(c => !isMinor(c) && c.with < 0 && bedsNeeded(c) >= 2).sort((a, b) => bedsNeeded(b) - bedsNeeded(a))[0], nb = bedsNeeded(kid);
      const t = Object.assign(tasteOf(kid), { R: S.mkt.rent, kap: COMP0[2], wx: null }), r = S.mkt.rent;
      const mk = (bed, ask) => ({ occ: -1, bed, rentAsk: ask, sale: { ask: ask * 200 }, lot: 0, cond: 100, q: 1 });
      const small = mk(1, Math.round(0.6 * r)), big = mk(nb, Math.round(0.8 * r)), small2 = mk(nb - 1, Math.round(0.7 * r));
      out.kidsGetBedrooms = nb >= 2 && t.need === nb && rentalFor(kid, [small, small2, big], 0.9 * r, t) === big && [small, small2].includes(rentalFor(kid, [small, small2, big], 0.75 * r, t))
        && bedsNeeded(kid) === Math.min(4, 1 + S.live.filter(x => x.with === kid.id - 1 && !isMinor(x)).length + Math.ceil(S.live.filter(x => x !== kid && isMinor(x) && (x.with === kid.id - 1 || (x.par === kid.id - 1 && x.with < 0))).length / 2)); }
    // Building permits: never more buildings for sale (a house, or an apartment building) in a year than allowed.
    { params.permits = 1; reset(7); const log = []; let built0 = S.bldgsUp || 0;
      for (let d = 0; d < 365 * 4; d++) { tick(); const n = S.bldgsUp || 0; if (n > built0) { for (let k = built0; k < n; k++) log.push(S.day); built0 = n; } }
      out.permitsCapRespected = log.every((d, k) => log.filter(x => x > d - PERMIT_DAYS && x <= d).length <= 1);
      out.permitsStrictBuilt = log.length;
      params.permits = perm0; }
    // Long run with disasters on: money adds up every day, values stay sensible, sizes and qualities stay valid.
    { params.disasters = 1; reset(3); let bad = 0;
      for (let d = 0; d < 365 * 10; d++) { tick(); if (!money()) bad++; }
      const H = S.hist;
      out.valuesLongRun = bad === 0 && H.homesVal.every(v => Number.isFinite(v) && v > 0) && liveHouses().every(h => h.bed >= (h.apt ? 0 : 1) && h.bed <= 4 && h.q >= 0 && h.q <= 3 && houseValue(h) > 0)
        && S.lotV.every(v => Number.isFinite(v) && v >= 0) && bizLotIdx().every(i => Number.isFinite(propVal(i)) && propVal(i) >= 0)
        && S.lots.every(L => L.own < 0 || !S.cit[L.own].dead) && m.th.every(Number.isFinite) && S.mkt.price > 0;
      params.disasters = 0; }
    out.homeColumns = !tHome.colMap.land && !tHome.colMap.bldg && !!(tHome.colMap.value && tHome.colMap.beds && tHome.colMap.qual);
    out.mapNoLandView = ![...document.querySelectorAll("#segMapLabel button")].some(b => /land/i.test(b.textContent + b.dataset.v)) && !MINIS.some(c => c.id === "landbld");
    out.bizPropColumns = ["prop", "pval", "brent"].every(id => tInd.colMap[id] && tInd.visCols().includes(tInd.colMap[id]));
    out.permitSetting = PARAM_DEFS.some(d => d.id === "permits"); });
  // Builders choose what to build by profit (Nathan, 2026-12-03): every design (a house of 1-4 bedrooms, or a building of
  // 2..APT_MAX apartments of 0-4 bedrooms; any quality) priced from comparables less its wait to sell and its crew cost;
  // the most profitable wins. Fixture: set the comparables' terms, then (a) bestDesign matches a brute-force search written
  // here from the pieces (newHomePrice, buildK, aptF), (b) the apartment-vs-house term flips the choice both ways, (c) the
  // builder's plan is that choice and it builds exactly that. Then an apartment building made directly: each apartment is
  // sold, let and repaired on its own; a fire destroys the building with all its apartments; the lot is sold and freed.
  sec(["builderPicksBest","builderPicksApt","builderPicksHouse","builderBuildsPlan","aptSoldAlone","aptLetAlone","aptRepairedAlone","aptBuildingRazed","aptLotFreed","aptMoneyConserved","aptTableColumns"], () => { params.disasters = 0; params.permits = 0;
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal() === S.total && depositsBacked();
    reset(7); for (let d = 0; d < WARM; d++) tick();
    const m = S.mkt, cu = S.bcu, f = openFirms(B).sort((a, b) => margCost(a) - margCost(b) || a.id - b.id)[0], ahead = unsoldNew();   // (the builder with the lowest crew cost: the one whose plan takes the best lot)
    m.th[1] = 0.55; m.th[2] = 0.45; m.th[4] = -0.15; m.risk = 0.1; m.price = Math.round(4 * cu);   // fixture: homes well above cost
    const lot = freeLots()[0];
    const brute = () => { let best = null;
      for (let a = 0; a <= 1; a++) for (let bed = a ? 0 : 1; bed <= 4; bed++) for (let q = 0; q < 4; q++) for (let n = a ? 2 : 1; n <= (a ? APT_MAX : 1); n++) {
        const s = BED_UNITS[bed] * QUAL_UNITS[q], V = newHomePrice(lot, s, a) * (1 - m.risk); let pv = 0; for (let j = 1; j <= n; j++) pv += V / (1 + buildK(ahead + j));
        const p = pv - cu * n * s * aptF(n); if (!best || p > best.p) best = { a, bed, q, n, p }; }
      return best; };
    const same = (d, b) => !!d && !!b && d.apt === b.a && d.bed === b.bed && d.q === b.q && d.n === b.n && Math.abs(d.p - b.p) < 1e-6 * Math.abs(b.p) + 1;
    { const b = brute(), d = bestDesign(lot, cu, ahead); out.builderPicksBest = same(d, b) && DESIGNS.length === 36; }
    m.th[4] = 0.4; { const d = bestDesign(lot, cu, ahead); out.builderPicksApt = same(d, brute()) && d.apt === 1 && d.n >= 2; }
    m.th[4] = -1.5; { const d = bestDesign(lot, cu, ahead); out.builderPicksHouse = same(d, brute()) && d.apt === 0 && d.n === 1; }
    m.th[4] = 0.4; m.price = Math.round(2.5 * cu);   // (homes 2.5× cost here: the best building is one the town's spendable money can pay a crew for)
    { const s0 = bestSite(margCost(f), unsoldNew(), null, freeLots()); let need = Math.round(1.05 * margCost(f) * (s0 ? s0.U : 40)) - (fLiq(f) - f.pre - f.mBud - (f.fund || 0));   // fixture: the builder can pay the crew for the building it should plan from money it hasn't set aside (the richest invest: money just moves)
      for (const r of S.live.slice().sort((a, b) => cashAvail(b) - cashAvail(a) || a.id - b.id)) { if (need <= 0) break; const y = Math.min(need, cashAvail(r)); if (y > 0 && payOut(r, y)) { f.cash += y; need -= y; } }
      for (const x of S.firms.filter(x => x !== f && !x.closed && x.g !== BANK && x.cash > 0).sort((a, b) => b.cash - a.cash || a.id - b.id)) { if (need <= 0) break; const y = Math.min(need, x.cash); x.cash -= y; f.cash += y; need -= y; }   // (then other businesses' tills, if the people's spendable money falls short)
      buildPlans(); const p = f.plan, s = bestSite(margCost(f), unsoldNew(), null, freeLots());
      const n0 = S.houses.length; let ok = !!p && !!s && p.lot === s.lot && p.apt === s.apt && p.bed === s.bed && p.q === s.q && p.n === s.n;
      if (ok) { f.stock = p.U + 0.01; ok = specBuild(f); }
      const made = S.houses.slice(n0);
      out.builderPlan = { plan: p && [p.lot, p.apt, p.bed, p.q, p.n], best: s && [s.lot, s.apt, s.bed, s.q, s.n], built: made.length, permits: permitsUsed() };
      out.builderBuildsPlan = ok && made.length === p.n && made.every(h => h.lot === p.lot && h.bed === p.bed && h.q === p.q && !!h.apt === !!p.apt && h.ownerF === f.id && h.sale) && Math.abs(f.stock - 0.01) < 1e-9; }
    // An apartment building of 3, made directly (the builder's plan forced): one per home record, sharing a lot.
    reset(7); for (let d = 0; d < WARM; d++) tick();
    { const f = openFirms(B)[0], lot = freeLots()[0], d = { apt: 1, bed: 1, q: 1, n: 3, U: 3 * aptF(3), p: 0, V: 0, lot }, n0 = S.houses.length, w0 = money();
      f.plan = d; f.stock = d.U; specBuild(f); const [u1, u2, u3] = S.houses.slice(n0);
      const give = (c, x) => { for (const o of S.live.filter(o => o !== c && !isMinor(o)).sort((a, b) => b.cash - a.cash || a.id - b.id)) { if (x <= 0) break; const y = Math.min(o.cash, x); o.cash -= y; c.cash += y; x -= y; } };
      const ad = S.live.filter(c => !isMinor(c) && c.with < 0 && c.home >= 0 && !homesOf(c).length && owes(c) <= 0).sort((a, b) => cashAvail(b) - cashAvail(a) || a.id - b.id), A = ad[0], Lc = ad[1];   // the best-off renters
      // Sold on its own: A buys apartment 1 to live in; 2 and 3 stay the builder's, for sale.
      const p1 = Math.round(houseValue(u1)); give(A, p1);
      transfer(u1, A.id - 1, p1, 0, true, null);
      out.aptSoldAlone = u1.ownerC === A.id - 1 && u1.occ === A.id - 1 && !u1.sale && [u2, u3].every(h => h.ownerF === f.id && h.ownerC < 0 && h.sale) && u1.lot === u2.lot && u2.lot === u3.lot && new Set([u1.bldg, u2.bldg, u3.bldg]).size === 1;
      // Let on its own: a landlord buys apartment 2 and lets it; 3 stays for sale.
      const p2 = Math.round(houseValue(u2)); give(Lc, p2); transfer(u2, Lc.id - 1, p2, 0, false, null);
      const c1 = u1.cond, c3 = u3.cond; hurtHouse(u1, 0.5); const cHurt = u1.cond; let days = 0;
      for (; days < 150 && !(u2.occ >= 0 && u2.occ !== u2.ownerC); days++) tick();
      out.aptLetAlone = u2.occ >= 0 && u2.occ !== u2.ownerC && u2.ownerC === Lc.id - 1 && u1.occ === A.id - 1 && u1.ownerC === A.id - 1 && u3.occ !== u2.occ;
      for (; days < 365 && !(u1.cond > cHurt - DECAY * days + 0.5); days++) tick();
      // Repaired on its own: apartment 1's owner repairs it after the damage; apartment 3 (the builder's: nobody buys its
      // repairs) only wears.
      out.aptRepairedAlone = u1.cond > cHurt - DECAY * days + 0.5 && (u3.ownerF < 0 || Math.abs(u3.cond - (c3 - DECAY * days)) < 1e-6) && u1.cond !== u3.cond;
      // A fire destroys the whole building: every apartment goes; the lot is sold to a builder at its bid and the price
      // split over the apartments' owners (the builder's own unsold one: unpaid); the lot is then free to build on.
      m.price = Math.max(m.price, Math.round(3 * S.bcu * (1 + buildK()) / (1 - m.risk))); lotValues();
      { const bs = openFirms(B).sort((a, b) => (fLiq(b) - b.pre) - (fLiq(a) - a.pre) || a.id - b.id); let need = Math.round(lotBid(lot)) - (fLiq(bs[0]) - bs[0].pre);   // fixture: the best-off builder can pay for the lot (the richest invest the difference: money just moves)
        for (const r of S.live.slice().sort((a, b) => cashAvail(b) - cashAvail(a) || a.id - b.id)) { if (need <= 0) break; const y = Math.min(need, cashAvail(r)); if (y > 0 && payOut(r, y)) { bs[0].cash += y; need -= y; } } }
      const bid = Math.round(lotBid(lot)), paid0 = S.lots[lot].paid;
      disFire(u2); for (let k = 0; k < 3 && S.lots[lot].held; k++) tick();
      out.aptBuildingRazed = [u1, u2, u3].every(h => h.gone) && !liveHouses().some(h => h.lot === lot);
      out.aptLotFreed = !S.lots[lot].held && S.lots[lot].own === -1 && freeLots().includes(lot) && bid > 0 && S.lots[lot].paid > paid0;   // (a builder paid the two citizen owners their shares)
      out.aptMoneyConserved = money();
      setTab("home"); out.aptTableColumns = !!(tHome.colMap.type && tHome.colMap.aptB) && tHome.colMap.type.get(u1) === "Apartment" && tHome.colMap.aptB.get(u1) === u1.bldg && tHome.colMap.type.get({}) === "House"; setTab("ind"); } });
  // Several banks: two on day 0; a new bank founded with its owner's money as equity; borrowers go to the
  // cheapest bank that will lend; the overnight market; savers moving toward a better rate; a failure; a long run.
  sec(["day0TwoBanks","bankFounded","cheapestLenderWins","interbankBorrows","interbankRepaid","interbank","saversMoveToBetterRate","saversMoved","bankFails","failSaversProRata","bankFailure","bankFailLogged","depositsBackedPerBank","banksLongRun","banksAfter15y","bankRateSeries","bankRateChart","citizenBankColumn"], () => { params.disasters = 0;
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal() === S.total;
    const ok = () => money() && depositsBacked();
    reset(7); out.day0TwoBanks = bankList().length === 2 && bankList().every(b => b.eq > 0) && ok();
    for (let d = 0; d < WARM; d++) tick();                            // (a fresh town, before the dry spells when every vault sits at its reserve floor)
    const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
    let ws = 0, wn = 0; for (const f of openFirms()) if (f.weeklyWage != null) { const n = S.cit.filter(c => c.job === f.id).length; ws += f.weeklyWage * n; wn += n; }
    const avgWage = ws / wn, old = bankList();
    // 1. Founding: the richest adult (topped up from others' savings if short) opens a bank with their own money.
    const rich = S.live.filter(c => !isMinor(c) && !owes(c) && bizLoanOf(c) === 0 && !(c.job >= 0 && S.firms[c.job].founder === c.id)).sort((a, b) => b.cash + b.dep - a.cash - a.dep)[0];
    let t = startupTerms(rich, BANK, avgWage, essDay);
    for (const c of S.cit.slice().sort((a, b) => b.dep - a.dep)) { if (t.ok || c === rich) continue; moveDep(c, rich, Math.floor(c.dep / 2)); t = startupTerms(rich, BANK, avgWage, essDay); }
    settleJob(rich);                                                   // (paid for the days worked first: leaving a job settles them)
    const nb0 = bankList().length, worth0 = rich.cash + rich.dep, starts0 = S.bankStarts || 0;
    const f = t.ok ? foundBusiness(rich, BANK, t) : null;
    out.bankFounded = !!f && t.loan === 0 && f.eq === t.cost && t.cost >= BANK_EQ0 * S.total - 1 && bankList().length === nb0 + 1 && rich.bk === f.id && f.owners.length === 1 && f.owners[0].ci === rich.id - 1
      && worth0 - rich.cash - rich.dep === t.cost && f.rate === Math.round(Math.max(RATE_MIN + RATE_STEP, Math.min(...old.map(b => b.rate - (b.lam || 0)))) * 100) / 100 && f.sav === newBankSav(f) && f.sav >= 0 && f.sav <= f.rate - SAV_SPREAD + 1e-9
      && S.bankStarts === starts0 + 1 && ok();
    if (f) {
      // 2. Borrowers take the lowest offer from a bank with the money: the new bank once it is cheapest; the next lowest
      //    when it can't lend (no equity), and the new bank counts the borrower it turned away (which raises its price of money).
      const r0 = f.rate, eq0 = f.eq, amt = Math.round(f.eq / 2), books = bookMap(), rd0 = f.ratDay;
      const q = { amt, n: 360, Y: 1e9, O: 0, buf: 0, hist: 1, base: mortBase(), lgd: 0.05 };   // a borrower who can't default to speak of
      f.rate = Math.min(...old.map(b => b.rate)) - 1;
      const first = bestOffer({ ...q }, books);
      f.eq = 0; const second = bestOffer({ ...q }, books), counted = f.ratDay - rd0; f.eq = eq0; f.rate = r0; f.ratDay = rd0;
      const offers = old.filter(b => canLend(b, amt, books)).map(b => offerFrom(b, { ...q }).r);
      out.cheapestLenderWins = !!first && first.b === f && !!second && second.b !== f && second.r === Math.min(...offers) && counted === amt;
      // 3. Interbank: savers of an old bank move most of its vault to the new bank; the old bank borrows overnight to get back
      //    to its reserve, and repays when the savings come back.
      // (a bank that has lent out most of its savings, so savers leaving can take it below its reserve; the most reserves of those)
      // (Since businesses bank their spare cash, a bank's vault can be mostly its own equity: the one with the most savings of those.)
      const a = (old.filter(b => b.res < 0.5 * bookOf(b).D).length ? old.filter(b => b.res < 0.5 * bookOf(b).D) : old).sort((x, y) => bookOf(y).D - bookOf(x).D || y.res - x.res)[0], req = () => RESERVE * bookOf(a).D;
      // (Fourteenth round: banks now raise equity for the loans they turn away, so on this path the chosen bank's vault was
      // mostly its own equity and its savers leaving could not take it below its reserve. Fixture: its equity above the
      // legal minimum is paid out to its owners first; money only moves.)
      { const x = Math.max(0, Math.min(a.res, Math.floor(a.eq - CAP_REQ * bookOf(a).L))); if (x > 0) { a.res -= x; a.eq -= x; payOwners(a, x); } }
      const savesAt = id => [...S.cit, ...S.firms.filter(z => z.g !== BANK && !z.closed)].filter(c => c.bk === id && c.dep > 0);   // its savers, businesses included
      const from = savesAt(a.id).sort((x, y) => y.dep - x.dep || (x.g == null) - (y.g == null)), moved = [];
      for (const c of from) { if (a.res < req() * 0.5) break; const x = c.dep; moveDep(c, rich, x); moved.push([c, x]); }
      const short0 = a.res < req();
      interbankDay(bookMap());
      const owe1 = bookOf(a).owe;
      out.interbankBorrows = short0 && owe1 > 0 && S.ibl.some(x => x.to === a.id) && (a.res >= req() - 1 || a.ibShort > 0) && S.ib.rate >= Math.min(...bankList().map(b => b.sav)) + IB_ASK - 1e-9 && ok();
      for (const [c, x] of moved) moveDep(rich, c, Math.min(x, rich.dep));
      interbankDay(bookMap());
      out.interbankRepaid = bookOf(a).owe < owe1 && ok();
      out.interbank = { owed$: Math.round(owe1 / 100), after$: Math.round(bookOf(a).owe / 100), rate: S.ib.rate, short0, moved: moved.length, banks: bankList().map(b => [b.id, Math.round(b.res / 100), Math.round(RESERVE * bookOf(b).D / 100)]), a: a.id };
      // 4. Savers move toward a higher savings rate, a few at a time (each month a tenth look around).
      const sv = () => S.cit.filter(c => c.bk === f.id && c.dep > 0).length, n0 = sv(), d0 = S.day, others = S.cit.filter(c => c.bk !== f.id && c.dep > 0 && !(c.dead && !c.trust)).length;
      S.day = 30 * Math.ceil(d0 / 30) + 30; const top = () => Math.max(...bankList().filter(b => b !== f).map(b => b.sav)); let n1 = null;
      // (Fifteenth round: since the fourteenth, a bank also raises equity monthly by selling new shares out of townspeople's
      // savings (bankRaise, checked by bankRaisesEquity), which changed deposits on the first month here and tripped the
      // "a move keeps every deposit whole" test below. Raising is held off for these 20 months so what is checked is the
      // savers' moves alone; the test itself is unchanged.)
      const raise0 = bankRaise; bankRaise = () => 0;
      try { for (let k = 0; k < 20; k++) { f.rate = Math.max(f.rate, top() + 4); f.sav = top() + 2; const dep0 = S.cit.map(c => c.dep); banksDay(); if (k === 0) n1 = sv(); if (S.cit.some((c, i) => c.dep !== dep0[i])) n1 = -1; } }
      finally { bankRaise = raise0; }
      S.day = d0;
      out.saversMoveToBetterRate = n1 > n0 && n1 - n0 < 0.25 * others && sv() - n0 > 0.6 * others && ok();
      out.saversMoved = { first: n1 - n0, after20: sv() - n0, of: others };
      // 5. A failure: an old bank pays its owners more than its equity (equity below zero, books still balanced) and fails;
      //    another bank takes its savers and loans, buying the loans at FAIL_DISC; its savers share the loss pro rata.
      const x = old.filter(b => !b.closed).sort((p, q) => bookOf(q).L - bookOf(p).L)[0], kx = bookOf(x);
      const savers = savesAt(x.id).map(c => [c, c.dep]), loans = S.loans.filter(l => !l.closed && l.bk === x.id);
      const own = x.owners.map(o => S.cit[o.ci]);
      own[0].cash += Math.max(0, x.cash); x.cash -= Math.max(0, x.cash);   // (its cash first: a failing bank's cash goes to its equity)
      const y = Math.min(x.res, x.eq + 1);
      { const c = own[0]; x.res -= y; x.eq -= y; c.cash += y; }
      if (x.eq >= 0) { const l = [...S.loans, ...S.bl, ...S.cl].filter(l => !l.closed && l.bk === x.id).sort((p, q) => q.bal - p.bal)[0], z = Math.min(l.bal, x.eq + 1); l.bal -= z; x.eq -= z; }   // its vault is lent out: the rest of the loss is a loan written down (books still balance)
      const fails0 = S.bankFails || 0;
      bankFail(x);
      const e = S.bankLog.at(-1), acq = S.firms.find(b => b.name === e.to), D = kx.D;
      out.bankFails = x.eq <= 0 && x.closed && x.failed && S.bankFails === fails0 + 1 && e.name === x.name && !S.cit.some(c => c.bk === x.id) && loans.every(l => l.bk === acq.id)
        && !S.ibl.some(z => z.from === x.id || z.to === x.id) && !S.firms.some(z => z.g !== BANK && z.bk === x.id) && !x.owners.length && own.every(c => !c.hold.some(h => h.f === x.id)) && !S.cit.some(c => c.job === x.id) && ok();
      out.failSaversProRata = e.lost > 0 && savers.every(([c, d]) => Math.abs(c.dep - d * (1 - e.lost / D)) <= 1.01) && Math.abs(savers.reduce((a, [c, d]) => a + d - c.dep, 0) - e.lost) <= 1;
      out.bankFailure = { lost$: Math.round(e.lost / 100), pct: +(e.lost / D * 100).toFixed(1), loans: loans.length, to: e.to };
      setTab("map"); disUI(); const logEl = document.getElementById("disLog");   // no pop-up: the failure is in the Map tab's log
      out.bankFailLogged = logEl.textContent.includes(x.name) && logEl.textContent.includes(e.to) && !document.getElementById("disBanner");
      // 6. Deposits are backed both in total and bank by bank: moving 1,000 dollars between two vaults breaks only the second.
      const [p1, p2] = bankList(); p1.res -= 100000; p2.res += 100000;
      const brk = depositsBacked(false) && !depositsBacked(true); p1.res += 100000; p2.res -= 100000;
      out.depositsBackedPerBank = brk && depositsBacked(true);
    }
    // 7. Long run: money adds up every day and every bank's books balance, for 15 years.
    reset(3); let bad = 0, unbacked = 0, nMax = 0;
    for (let d = 0; d < 365 * 15; d++) { tick(); if (!money()) bad++; if (d % 30 === 0 && !depositsBacked()) unbacked++; nMax = Math.max(nMax, bankList().length); }
    out.banksLongRun = bad === 0 && unbacked === 0 && bankList().length >= 1 && S.rate >= RATE_MIN && isFinite(S.rate) && bankList().every(b => b.rq.mid >= RATE_MIN && isFinite(b.rq.mid) && b.lam >= 0 && isFinite(b.lam));   // a bank's rate = its base (at least RATE_MIN) + what scarce money costs it (never negative; no upper caps since 2026-12-04)
    out.banksAfter15y = { banks: bankList().length, starts: S.bankStarts || 0, fails: S.bankFails || 0, rates: bankList().map(b => b.rate + "/" + b.sav).join(" "), ib: S.ib && S.ib.rate };
    // The chart: a line per bank and the interbank rate, legend fits; the Citizens table has a Bank column.
    { const H = S.hist, n = H.rate.length;
      setTab("ind"); drawRate();
      const d = cvRate.getContext("2d").getImageData(0, 0, cvRate.width, cvRate.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) k++;
      out.bankRateSeries = Object.values(H.bkRate).every(a => a.length === n) && Object.values(H.bkSav).every(a => a.length === n) && H.ibRate.length === n
        && bankList().every(b => H.bkRate[b.id].at(-1) === b.rate && H.bkSav[b.id].at(-1) === b.sav);
      out.bankRateChart = k > 200 && !!rateGeom && rateGeom.open.length === bankList().length && rateGeom.legendAll;
      out.citizenBankColumn = !!tCit.colMap.bank && tCit.colMap.bank.get(S.live[0]) === S.firms[S.live[0].bk].name; } });
  // Asks start high and come down (Nathan 2026-12-03): every home for sale or to let starts at 2× its going rate and its owner
  // cuts it daily at the speed it chooses; buyers and renters choose by their own taste; banks still lend on the appraisal.
  // (Twenty-eighth round) A bank whose vault turned savers away pays more on savings the same day, enough for its own savers
  // to bank the pocket cash it is short (bankRescueSav), not waiting for its monthly review; and the cash comes back.
  // Fixture: it pays all but $10 of its equity out to its owners (a fresh bank has lent little, so its vault is mostly its
  // equity), then its biggest savers take savings out to their pockets until its vault holds half its legal reserve (money
  // only moves).
  sec(["dryBankRaisesSav"], () => {
    reset(7); for (let d = 0; d < WARM; d++) tick();
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal() === S.total && depositsBacked();
    const b = bankList().sort((x, y) => x.id - y.id)[0], mine = S.live.filter(c => c.bk === b.id && c.dep > 0).sort((x, y) => y.dep - x.dep || x.id - y.id);
    { const x = Math.max(0, b.eq - 1000), os = b.owners.length ? b.owners : [{ ci: mine[0].id - 1 }]; b.res -= x; b.eq -= x; S.cit[os[0].ci].cash += x; }
    for (const c of mine) { const gap = b.res - 0.5 * RESERVE * bookOf(b).D; if (!(gap > 0)) break; withdraw(c, Math.min(c.dep, Math.ceil(gap / (1 - 0.5 * RESERVE)))); }
    const sav0 = b.sav, res0 = b.res, short = Math.max(0, Math.ceil(RESERVE * bookOf(b).D - b.res));
    bankRescueSav(b, bookMap());
    const sav1 = b.sav; b.wdShort = 0; tick();
    out.dryBankRaisesSav = short > 0 && sav1 > sav0 && sav1 <= b.rate + 1e-9 && b.res > res0 && money();
    out.dryBankSav = { sav0, sav1, short$: Math.round(short / 100), vault0$: Math.round(res0 / 100), vault1$: Math.round(b.res / 100) };
  });
  sec(["askStartsHigh","askFallsUntilDeal","rentFallsUntilLet","higherCostCutsFaster","pressedCutsFaster","tasteBigFamily","tasteSingle","tasteCloserToWork","tasteRichCondition","renterWithinBudget","banksLendOnAppraisal","askMoneyConserved","askRun"], () => { params.disasters = 0;
    const money = () => S.cit.reduce((a, c) => a + c.cash, 0) + S.firms.reduce((a, f) => a + f.cash, 0) + vaultTotal() === S.total && depositsBacked();
    reset(7); for (let d = 0; d < WARM; d++) tick();
    // (1) A new listing starts where its owner chooses: no start the market's record has tried makes the listing worth more
    // (with its best cut speed), for a sale and for a vacancy (rewritten 2026-12-04: it tested starts fixed at 2×, ASK_HIGH).
    { const h = liveHouses().find(x => !x.sale && x.ownerC >= 0 && !x.fore && x.occ === x.ownerC && owes(S.cit[x.ownerC]) <= 0);
      const v = houseValue(h); list(h); const a0 = h.sale.ask; h.sale = null;
      const s = homeSeller(h), R = saleRef(h), dv = s.D > 0 ? forcedWorth(h, s.c) : 0, wS = z0 => cutPlan(S.hz.S, z0, 1, s.rho, s.c, z => R * Math.exp(z), HZ_LO, s.D, dv).w;
      const r = liveHouses().find(x => x.ownerC >= 0 && x.occ >= 0 && x.occ !== x.ownerC); const rr = rentRef(r), keep = [r.occ, r.rent, r.due, r.owed, r.rentAsk, r.vacantSince, r.rk, r.rent0];
      homeVacant(r); const ra = r.rentAsk; [r.occ, r.rent, r.due, r.owed, r.rentAsk, r.vacantSince, r.rk, r.rent0] = keep;
      const ref = letRef(r), rho = llRho(r), zMin = Math.log(rentFloor() / ref), wR = z0 => cutPlan(S.hz.R, z0, ownLet(r), rho, 0, letPay(r, rho), zMin, 0, 0, letJ(rho), z0).w;
      const [sl, sh] = hzSeen(S.hz.S), [rl, rh] = hzSeen(S.hz.R), zs = Math.log(a0 / R), zr = Math.log(ra / ref);
      let beatS = 0, beatR = 0; for (let z = sl; z <= sh + 1e-9; z += 0.1) if (wS(z) > wS(zs) * 1.0001 + 1) beatS++;
      if (ra > rentFloor()) for (let z = rl; z <= rh + 1e-9; z += 0.1) if (wR(z) > wR(zr) * 1.0001 + 1) beatR++;
      out.askStart = { sale: +(a0 / v).toFixed(3), rent: +(ra / rr).toFixed(3), beatS, beatR };
      out.askStartsHigh = a0 > 0 && ra > 0 && beatS === 0 && beatR === 0; }
    // (2) A year: every listed home's ask only falls while listed and every sale is at most its first ask; every empty rental's
    // asking rent only falls (or sits at the rent floor) and every letting is at most its first ask, within the tenant's budget.
    { const sale = new Map(), rent = new Map(), s0 = { ...(S.sold || { n: 0 }) }, l0 = { ...(S.lets || { n: 0 }) }; let up = 0, rup = 0, over = 0, war = 0, overR = 0, budget = 0, lets = 0, bad = 0, sales = 0;
      const homeOf = new Map(S.live.map(c => [c, c.home]));
      // (Banks lend on the appraisal: every mortgage a sale takes was priced (mortQ) on the home's comparables' value.)
      const realQ = mortQ, realT = transfer, vals = new Set(); let appr = 0, notAppr = 0, offAsk = 0;
      // (Rebinds sim.js's own functions by name, not through window, so it runs in the Node runner too: twenty-ninth round.)
      mortQ = (c, amt, value, own) => { vals.add(Math.round(value)); return realQ(c, amt, value, own); };
      transfer = (h, b, price, loan, mi, o) => { if (loan > 0) { if (vals.has(Math.round(houseValue(h)))) appr++; else notAppr++; if (Math.abs(price - houseValue(h)) > 100) offAsk++; } return realT(h, b, price, loan, mi, o); };
      try {
      for (let d = 0; d < 365; d++) { vals.clear();
        const prevSale = new Map(liveHouses().filter(h => h.sale).map(h => [h, [h.sale.ask, h.sale.ask0, h.ownerC, h.ownerF]]));
        const prevRent = new Map(liveHouses().filter(h => h.occ < 0 && h.ownerC >= 0 && !h.fore).map(h => [h, [h.rentAsk, h.rent0, h.vacantSince]]));
        tick(); if (!money()) bad++;
        for (const [h, [a, a0, oc, of]] of prevSale) { if (h.sale && h.sale.ask0 === a0 && h.sale.ask > a) up++; if (h.lastSaleDay === S.day && (h.ownerC !== oc || h.ownerF !== of)) { sales++; if (h.lastSale > Math.max(a0, a) + 1 && h.lastSale > a0) { const B2 = h.lastBid; if (B2 && B2.day === S.day && B2.n >= 2 && h.lastSale === B2.runner) war++; else over++; } } }
        for (const [h, [a, a0, vs]] of prevRent) { if (h.occ < 0 && h.vacantSince === vs && h.rentAsk > Math.max(a, S.rentFl) + 1) rup++; if (h.occ >= 0 && h.occ !== h.ownerC && h.due === S.day + LEASE_DAYS && h.rent > Math.max(a0, S.rentFl) + 1) overR++; /* (the rent floor, 1.5 repair visits, can rise past a first ask) */ }
        for (const c of S.live) { const was = homeOf.get(c); if (c.home >= 0 && c.home !== was) { const h = S.houses[c.home]; if (h.occ === c.id - 1 && h.ownerC !== c.id - 1 && h.due === S.day + LEASE_DAYS) { lets++; if (!(h.rent <= c.moveCap + 1)) budget++; } } homeOf.set(c, c.home); }
      }
      } finally { mortQ = realQ; transfer = realT; }
      out.banksLendOnAppraisal = appr > 0 && notAppr === 0 && offAsk > 0;
      out.appraisalLoans = { onAppraisal: appr, other: notAppr, pricedAwayFromValue: offAsk };
      const dS = (S.sold?.n || 0) - (s0.n || 0), dL = (S.lets?.n || 0) - (l0.n || 0);
      out.askRun = { sales: dS, lets: dL, salesSeen: sales, askRose: up, rentRose: rup, saleOverFirstAsk: over, biddingWars: war, rentOverFirstAsk: overR, overBudget: budget, avgDaysToSell: dS ? Math.round((S.sold.days - (s0.days || 0)) / dS) : null, avgDaysToLet: dL ? Math.round((S.lets.days - (l0.days || 0)) / dL) : null };
      // (Ninth round: a sale above its first ask is allowed only as a bidding war: two or more buyers bid that day and the
      // winner paid exactly the runner-up's most (step 7, "Buyers"). A seller taking the best offer it gets is its own choice;
      // any other sale over the first ask still fails.)
      out.askFallsUntilDeal = dS > 0 && up === 0 && over === 0 && (S.sold.drop - (s0.drop || 0)) < 0;
      out.rentFallsUntilLet = dL > 0 && rup === 0 && overR === 0 && (S.lets.drop - (l0.drop || 0)) < 0;
      out.renterWithinBudget = lets > 0 && budget === 0;
      out.askMoneyConserved = bad === 0; }
    // (3) The cut speed each owner chooses (cutPlan, on a fixture record: a 60-day wait at the going rate): a higher holding
    // cost, or a dearer wait, cuts faster; a seller whose money runs out in 14 days (then the bank sells it for 30% of its
    // value) cuts faster than one who can wait.
    { const Hz = hzNew(60), k = (c, r, D = 0, dv = 0) => cutPlan(Hz, Math.LN2, 1, r / 365, c / 365, z => Math.exp(z), HZ_LO, D, dv).k;
      const kc = [0, 0.05, 0.2, 0.5].map(c => k(c, 0.02)), kr = [0.01, 0.05, 0.2, 0.5].map(r => k(0.05, r));
      out.higherCostCutsFaster = kc.every((x, i) => i === 0 || x >= kc[i - 1]) && kc[3] > kc[0] && kr.every((x, i) => i === 0 || x >= kr[i - 1]) && kr[3] > kr[0];
      out.pressedCutsFaster = k(0.05, 0.02, 14, 0.3) > k(0.05, 0.02);
      out.cutSpeeds = { byHoldingCost: kc, byWaitingCost: kr, pressed: k(0.05, 0.02, 14, 0.3) }; }
    // (4) Taste. Same money tastes, two homes on one lot: a family needing 4 bedrooms takes the 4-bedroom one, a single person
    // the cheaper 1-bedroom; a worker takes the home next to work over one far away that a person without a job would
    // pick; a rich household pays more for good condition than a poor one. (Twenty-ninth round, fixture: the poor and rich
    // are taken among households that value a home above nothing; R is now each household's own budget, so the poorest can
    // be 0, where condition is worth nothing to them and the ratio below is 0/0.)
    { const r = S.mkt.rent, fam = S.live.find(c => !isMinor(c)), base = Object.assign(tasteOf(fam), { R: r, kap: COMP0[2], wx: null, pay: 0 });
      const mk = (bed, ask, lot = 0, cond = 100) => ({ occ: -1, bed, rentAsk: ask, lot, cond, q: 1 }), one = mk(1, Math.round(0.8 * r)), four = mk(4, Math.round(1.2 * r));
      out.tasteBigFamily = rentalFor(fam, [one, four], 2 * r, { ...base, need: 4 }) === four;
      out.tasteSingle = rentalFor(fam, [one, four], 2 * r, { ...base, need: 1 }) === one;
      const w = S.live.find(c => c.job >= 0 && c.inc > 0), tw = tasteOf(w), wl = (tw.wx | 0) + MAP_W * (tw.wy | 0), far = S.lots.map((L, i) => i).sort((a, b) => Math.hypot(b % MAP_W - tw.wx, (Math.floor(b / MAP_W) - tw.wy) * 1.5) - Math.hypot(a % MAP_W - tw.wx, (Math.floor(a / MAP_W) - tw.wy) * 1.5))[0];
      const A = mk(1, 0, wl), Bf = mk(1, 0, far), t0 = { ...tw, wx: null };
      Bf.rentAsk = Math.max(1, Math.round(homeTaste(w, Bf, t0) - 0.1 * r)); A.rentAsk = Math.round(homeTaste(w, A, t0) - 0.1 * r + 100);   // without a commute: B is the better deal by a dollar
      out.tasteCloserToWork = rentalFor(w, [A, Bf], Infinity, t0) === Bf && rentalFor(w, [A, Bf], Infinity, tw) === A;
      const byW = S.live.filter(c => !isMinor(c)).map(c => [c, tasteOf(c)]).filter(([, t]) => t.R > 0).sort((a, b) => a[1].w - b[1].w || a[0].id - b[0].id), [pc, pt] = byW[0], [rc, rt] = byW.at(-1);
      const good = mk(2, 0, 1, 100), worn = mk(2, 0, 1, 40), tp = { ...pt, wx: null }, trr = { ...rt, wx: null };
      const gp = homeTaste(pc, good, tp) - homeTaste(pc, worn, tp), gr = homeTaste(rc, good, trr) - homeTaste(rc, worn, trr);
      worn.rentAsk = Math.round(0.5 * r); good.rentAsk = Math.round(worn.rentAsk + (gp + gr) / 2);
      out.tasteRichCondition = rt.w > pt.w && gr > gp && homeTaste(rc, good, trr) / homeTaste(rc, worn, trr) > homeTaste(pc, good, tp) / homeTaste(pc, worn, tp)
        && rentalFor(rc, [good, worn], Infinity, trr) === good && rentalFor(pc, [good, worn], Infinity, tp) === worn;
      out.tasteGaps = { poorW: +pt.w.toFixed(2), richW: +rt.w.toFixed(2), poorPays$: Math.round(gp / 100), richPays$: Math.round(gr / 100) }; }
  });
  Object.assign(params, P0); params.disasters = dis0;
  tCit.clearFilters(); tInd.st.sort = null; tHome.st.sort = { id: "id", dir: "asc" }; tInd.save(); tCit.save(); tHome.save(); setTab("ind");
  out.errors = errors;
  const fails = Object.entries(out).filter(([, v]) => v === false || (Array.isArray(v) && v.length)).map(([k]) => k);
  document.getElementById("selftest").textContent = (fails.length ? "FAIL " + fails.join(",") : "ALL PASS") + " " + JSON.stringify(out);
  } catch (err) { document.getElementById("selftest").textContent = "ERROR " + err.message + " " + err.stack; }
}, 300);
