"use strict";
/* =============================================================================
   FORMATTING
   ========================================================================== */
const DASH = "–";
// Money everywhere: cents under $1,000 ($1.01, $999.99), whole dollars from $1,000 up ($1,000, $12,345).
const fmtUSD = dollars => {
  if (dollars == null || !isFinite(dollars)) return DASH;
  const a = Math.round(Math.abs(dollars) * 100) / 100, dp = a < 1000 ? 2 : 0;
  return (dollars < 0 && a > 0 ? "-$" : "$") + a.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
};
const fmtC = c => c == null ? DASH : fmtUSD(c / 100);
const fmtNum = (v, dp = 0) => v == null || !isFinite(v) ? DASH : v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
const fmtPct = (v, dp = 0) => { if (v == null || !isFinite(v)) return DASH; const s = Math.abs(v).toFixed(dp); return (+s === 0 ? "" : v > 0 ? "+" : "-") + s + "%"; };
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
function shortUSD(d) {
  if (d < 0) return "-" + shortUSD(-d);
  const a = Math.abs(d);
  if (a >= 1e6) return "$" + (d / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (a >= 1e4) return "$" + (d / 1e3).toFixed(0) + "k";
  if (a >= 1000) return "$" + (d / 1e3).toFixed(1).replace(/\.0$/, "") + "k";
  if (a >= 10 || d === Math.round(d)) return "$" + Math.round(d);
  return "$" + Math.round(d);
}

/* =============================================================================
   TOOLTIPS
   ========================================================================== */
const tip = document.createElement("div"); tip.className = "app-tip"; document.body.appendChild(tip);
function showTip(el) {
  tip.textContent = el.dataset.tip;
  const r = el.getBoundingClientRect(); tip.classList.add("show");
  const tw = tip.offsetWidth, th = tip.offsetHeight;
  const left = Math.max(6, Math.min(r.left + r.width / 2 - tw / 2, innerWidth - tw - 6));
  let top = r.top - th - 8; if (top < 6) top = r.bottom + 8;
  tip.style.left = `${left | 0}px`; tip.style.top = `${top | 0}px`;
}
document.addEventListener("mouseover", e => { const el = e.target.closest("[data-tip]"); if (el) showTip(el); });
document.addEventListener("mouseout", e => { if (e.target.closest("[data-tip]")) tip.classList.remove("show"); });
addEventListener("scroll", () => tip.classList.remove("show"), true);

const chartTip = document.getElementById("chartTip");
function showChartTip(html, x, y) {
  chartTip.innerHTML = html; chartTip.style.display = "block";
  const w = chartTip.offsetWidth, h = chartTip.offsetHeight;
  let l = x + 14, t = y - h - 10;
  if (l + w > innerWidth - 6) l = x - w - 14;
  if (t < 6) t = y + 16;
  chartTip.style.left = l + "px"; chartTip.style.top = t + "px";
}
function hideChartTip() { chartTip.style.display = "none"; }

/* =============================================================================
   CONTROLS
   ========================================================================== */
function renderTicks(stops, notches, ticks, labelFn) {
  notches.innerHTML = ""; ticks.innerHTML = "";
  const n = stops.length;
  stops.forEach((stop, i) => {
    const left = `calc(8px + (100% - 16px) * ${i} / ${n - 1})`;
    const notch = document.createElement("span"); notch.style.left = left; notches.appendChild(notch);
    const label = document.createElement("span"); label.style.left = left; label.textContent = labelFn(stop); ticks.appendChild(label);
  });
}
const controlsEl = document.getElementById("controls"), sliderRefreshers = [];
for (const d of PARAM_DEFS) {
  const row = document.createElement("div"); row.className = "control-row";
  if (d.toggle) {   // on/off setting: a switch instead of a slider
    row.innerHTML = `<label class="control-label toggle-row"><span data-tip="${esc(d.tip)}">${esc(d.label)}</span><span class="spacer"></span><span class="value-badge"></span><input type="checkbox" class="switch" id="set-${d.id}"></label>`;
    controlsEl.appendChild(row);
    const input = row.querySelector("input"), badge = row.querySelector(".value-badge");
    const refresh = () => { input.checked = !!params[d.id]; badge.textContent = d.badge(params[d.id]); };
    input.addEventListener("change", () => { params[d.id] = input.checked; lsSet("econ.params", params); refresh(); updateSettingsBtn(); });
    refresh(); sliderRefreshers.push(refresh); continue;
  }
  row.innerHTML = `<div class="control-label"><span data-tip="${esc(d.tip)}">${esc(d.label)}</span><span class="value-badge"></span></div>
    <div class="slider-track"><div class="tick-notches"></div><input type="range" min="0" max="${d.stops.length - 1}" step="1"></div>
    <div class="slider-ticks"></div>`;
  controlsEl.appendChild(row);
  const input = row.querySelector("input"), badge = row.querySelector(".value-badge");
  renderTicks(d.stops, row.querySelector(".tick-notches"), row.querySelector(".slider-ticks"), d.tick);
  input.value = d.stops.indexOf(params[d.id]);
  const refresh = () => { badge.textContent = d.badge(params[d.id]); input.value = d.stops.indexOf(params[d.id]); };
  input.addEventListener("input", () => { params[d.id] = d.stops[+input.value]; lsSet("econ.params", params); refresh(); updateSettingsBtn(); });
  refresh(); sliderRefreshers.push(refresh);
}
function updateSettingsBtn() {
  const n = PARAM_DEFS.filter(d => params[d.id] !== d.def).length, b = document.getElementById("bSettings");
  b.textContent = n ? `⚙ Settings · ${n} changed` : "⚙ Settings"; b.classList.toggle("changed", n > 0);
}
const settingsPop = document.getElementById("settingsPop");
function placeSettings() {
  const r = document.getElementById("bSettings").getBoundingClientRect();
  settingsPop.style.top = (r.bottom + 6) + "px"; settingsPop.style.right = Math.max(8, innerWidth - r.right) + "px";
  settingsPop.style.maxHeight = (innerHeight - r.bottom - 18) + "px";
}
function toggleSettings(on) { settingsPop.hidden = !(on ?? settingsPop.hidden); if (!settingsPop.hidden) placeSettings(); }
document.getElementById("bSettings").onclick = () => toggleSettings();
document.getElementById("bDefaults").onclick = () => { for (const d of PARAM_DEFS) params[d.id] = d.def; lsSet("econ.params", params); sliderRefreshers.forEach(f => f()); updateSettingsBtn(); };
document.addEventListener("mousedown", e => { if (!settingsPop.hidden && !settingsPop.contains(e.target) && !e.target.closest("#bSettings")) toggleSettings(false); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !settingsPop.hidden) toggleSettings(false); });
addEventListener("resize", () => { if (!settingsPop.hidden) placeSettings(); });
updateSettingsBtn();

/* =============================================================================
   CANVAS CHART HELPERS
   ========================================================================== */
const CSSV = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const COL = { s1: CSSV("--s1"), s2: CSSV("--s2"), s3: CSSV("--s3"), s4: CSSV("--s4"), grid: CSSV("--grid"), axis: CSSV("--axis"), text: CSSV("--text"), muted: CSSV("--muted") };
const FONT = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';
const FONT_B = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';

function prep(cv) {
  const r = cv.parentElement.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  const W = Math.max(1, Math.round(r.width * dpr)), Hh = Math.max(1, Math.round(r.height * dpr));
  if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
  const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
  ctx.font = FONT; ctx.textBaseline = "middle";
  return { ctx, w: r.width, h: r.height };
}
function fitText(ctx, s, maxW) {
  if (ctx.measureText(s).width <= maxW) return s;
  while (s.length > 1 && ctx.measureText(s + "…").width > maxW) s = s.slice(0, -1);
  return s + "…";
}
function niceTicks(min, max, n) {
  if (!(max > min)) { max = min + (Math.abs(min) || 1); }
  const raw = (max - min) / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw * 0.999);
  const lo = Math.floor(min / step + 1e-9) * step, hi = Math.ceil(max / step - 1e-9) * step;
  const ticks = []; for (let t = lo; t <= hi + step * 1e-6; t += step) ticks.push(+t.toFixed(10));
  return { lo, hi, ticks };
}
// y-axis with recessive gridlines; returns a value->pixel mapper.
// The graph a canvas belongs to, and whether its owner switched it to a log scale (the "log" button by Hide and Delete).
const logOn = ctx => { const sec = ctx.canvas.closest(".sec"); if (sec) sec.classList.add("has-y"); return !!sec && !!ui.logIds && ui.logIds.includes(sec.dataset.graph); };   // (ui.logIds: set by applyGraphs)
function yAxis(ctx, area, min, max, fmt, n = 4) {
  if (logOn(ctx) && max > 0) {   // log scale: ticks at 1, 2, 5 × powers of ten (powers of ten only when that's too many)
    const lo = min > 0 ? min : max / 1000, hi = Math.max(max, lo * 1.01), L0 = Math.log10(lo), L1 = Math.log10(hi);
    let ticks = []; for (let k = Math.floor(L0); k <= Math.ceil(L1); k++) for (const m of [1, 2, 5]) { const t = m * Math.pow(10, k); if (t >= lo * 0.999 && t <= hi * 1.001) ticks.push(t); }
    if (ticks.length > 6) ticks = ticks.filter(t => Math.abs(Math.log10(t) % 1) < 1e-9);
    if (ticks.length < 2) ticks = [lo, hi];
    const py = v => area.y1 - (Math.log10(Math.max(v, lo)) - L0) / (L1 - L0) * (area.y1 - area.y0);
    ctx.textAlign = "right"; ctx.fillStyle = COL.muted; ctx.lineWidth = 1;
    for (const t of ticks) { const y = Math.round(py(t)) + 0.5; ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(area.x0, y); ctx.lineTo(area.x1, y); ctx.stroke(); ctx.fillText(fmt(t), area.x0 - 4, y); }
    return py;
  }
  const { lo, hi, ticks } = niceTicks(min, max, n);
  const py = v => area.y1 - (v - lo) / (hi - lo) * (area.y1 - area.y0);
  ctx.textAlign = "right"; ctx.fillStyle = COL.muted; ctx.lineWidth = 1;
  for (const t of ticks) {
    const y = Math.round(py(t)) + 0.5;
    ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(area.x0, y); ctx.lineTo(area.x1, y); ctx.stroke();
    ctx.fillText(fmt(t), area.x0 - 4, y);
  }
  return py;
}
function rangeIdx(len) {
  const i1 = len - 1;
  return [ui.range === "100" ? Math.max(0, i1 - 100) : 0, i1];
}
function line(ctx, data, i0, i1, px, py, color, width = 2) {
  const n = i1 - i0 + 1, pxW = px(i1) - px(i0), step = Math.max(1, Math.floor(n / Math.max(1, pxW)));
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round"; ctx.beginPath();
  let started = false;
  for (let i = i0; i <= i1; i += step) { const v = data[i]; if (v == null) { started = false; continue; } const x = px(i), y = py(v); started ? ctx.lineTo(x, y) : ctx.moveTo(x, y); started = true; }
  if (data[i1] != null) ctx.lineTo(px(i1), py(data[i1]));
  ctx.stroke();
}
const ui = { priceMode: lsGet("econ.priceMode") || "usd", range: lsGet("econ.range") || "all", hoverDay: null, hist: null, bars: {} };

/* ---- Prices: one small chart per good or service, plus home price, construction price, rent and their ratio.
   Each is its own graph (own cell and canvas) so it can be hidden; "$ / % of start" sits at the top of the charts card. ---- */
let pricePanels = [];
const PANELS = IND.map((_, g) => g).filter(g => g !== B && g !== BANK).map(g => ({ id: "price-" + IND[g].id, label: IND[g].good, data: () => S.hist.price[g], base: () => S.hist.price[g][0], fmt: v => fmtUSD(v), axis: shortUSD }))
  .concat([
    { id: "homePrice", label: "Home price", data: () => S.hist.price[B], base: () => S.hist.price[B][0], fmt: v => fmtUSD(v, 0), axis: shortUSD, tip: "Market value of a home in full repair: a running average of recent sale prices." },
    { id: "bldPrice", label: "Construction price", data: () => S.hist.bld, base: () => S.hist.bld[0], fmt: v => fmtUSD(v, 0), axis: shortUSD, tip: "The cheapest builder's quote for the building of a standard 2-bedroom home (what a business or an owner rebuilding pays). Builders price for profit, never below what their crew costs them." },
    { id: "rent", label: "Rent per month", data: () => S.hist.rent, base: () => S.hist.rent[0], fmt: v => fmtUSD(v, 0), axis: shortUSD, tip: "Median monthly rent on current leases, for a home in full repair (each rent scaled to that home's value).", extra: d => S.hist.rentN && S.hist.rentN[d] != null ? `${fmtNum(S.hist.rentN[d])} lease${S.hist.rentN[d] === 1 ? "" : "s"} that day` : "" },
    { id: "ratio", label: "Price ÷ yearly rent", data: () => S.hist.ratio, base: () => S.hist.ratio[0], fmt: v => v.toFixed(1) + " yrs", axis: t => String(t), tip: "Home price divided by a year's rent: how many years of rent it takes to buy. The US runs about 15-20." },
  ]);
PANELS.forEach((P, g) => {
  const s = document.createElement("div"); s.className = "sec";
  s.innerHTML = `<div class="sec-h"><b${P.tip ? ` data-tip="${esc(P.tip)}"` : ""}>${esc(P.label)}</b></div><div class="cv-wrap"><canvas id="cvPrice_${P.id}"></canvas></div>`;
  document.getElementById("mid-card").appendChild(s);
  P.g = g; P.cv = s.querySelector("canvas");
  P.cv.addEventListener("mousemove", e => {
    const p = pricePanels.find(q => q.g === g); if (!p) return;
    const r = P.cv.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left - p.area.x0) / (p.area.x1 - p.area.x0)));
    const day = Math.round(p.i0 + f * (p.i1 - p.i0)); ui.hoverDay = day; ui.hoverPanel = P.id;   // (only this panel draws the line)
    const v = P.data()[day], ch = (v / P.base() - 1) * 100;
    showChartTip(`<b>${esc(P.label)}</b> · day ${day}<br>${P.fmt(v)} <span style="opacity:.7">(${fmtPct(ch)} vs start)</span>${P.extra && P.extra(day) ? `<br>${P.extra(day)}` : ""}${P.tip ? `<br><span style="opacity:.7">${esc(P.tip)}</span>` : ""}`, e.clientX, e.clientY);
    drawPrices();
  });
  P.cv.addEventListener("mouseleave", () => { ui.hoverDay = null; hideChartTip(); drawPrices(); });
});
function drawPrices() {   // every shown price chart (in "% of start" they share one scale, so they're drawn together)
  const len = S.hist.citCash.length, [i0, i1] = rangeIdx(len), pct = ui.priceMode === "pct";
  const vis = PANELS.filter(P => graphShown(P.id)), val = (P, i) => pct ? P.data()[i] / P.base() * 100 : P.data()[i];
  let sharedMin = Infinity, sharedMax = -Infinity;
  if (pct) for (const P of vis) for (let i = i0; i <= i1; i++) { const v = val(P, i); if (v < sharedMin) sharedMin = v; if (v > sharedMax) sharedMax = v; }
  pricePanels = [];
  for (const P of vis) {
    const { ctx, w, h } = prep(P.cv), series = P.data();
    let mn = sharedMin, mx = sharedMax;
    if (!pct) { mn = Infinity; mx = -Infinity; for (let i = i0; i <= i1; i++) { const v = val(P, i); if (v < mn) mn = v; if (v > mx) mx = v; } mn = Math.min(mn, 0); }
    if (mx - mn < 1e-9) { mx = mn + (pct ? 10 : Math.max(0.5, mx * 0.2)); }
    const axW = Math.max(...niceTicks(mn, mx, 3).ticks.map(t => ctx.measureText(pct ? t + "%" : P.axis(t)).width));
    const area = { x0: Math.max(26, axW + 6), x1: w - 4, y0: 24, y1: h - 16 };
    ctx.textAlign = "left"; ctx.font = FONT_B; ctx.fillStyle = COL.text; ctx.fillText(pct ? Math.round(val(P, i1)) + "%" : P.fmt(series[i1]), 0, 8); ctx.font = FONT;
    const py = yAxis(ctx, area, mn, mx, pct ? (t => t + "%") : P.axis, 3);
    const px = i => area.x0 + (i1 === i0 ? 0 : (i - i0) / (i1 - i0) * (area.x1 - area.x0));
    if (pct) { ctx.strokeStyle = COL.axis; ctx.setLineDash([3, 3]); const y100 = Math.round(py(100)) + .5; ctx.beginPath(); ctx.moveTo(area.x0, y100); ctx.lineTo(area.x1, y100); ctx.stroke(); ctx.setLineDash([]); }
    ctx.fillStyle = COL.muted; ctx.textAlign = "left"; ctx.fillText(`day ${i0}`, area.x0, area.y1 + 9);
    ctx.textAlign = "right"; ctx.fillText(`${i1}`, area.x1, area.y1 + 9);
    line(ctx, series.map((_, i) => val(P, i)), i0, i1, px, py, COL.s1);
    if (ui.hoverDay != null && ui.hoverPanel === P.id && ui.hoverDay >= i0 && ui.hoverDay <= i1) {
      const hx = Math.round(px(ui.hoverDay)) + .5;
      ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
      const vy = py(val(P, ui.hoverDay));
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, vy, 5, 0, 7); ctx.fill();
      ctx.fillStyle = COL.s1; ctx.beginPath(); ctx.arc(hx, vy, 4, 0, 7); ctx.fill();
    }
    pricePanels.push({ g: P.g, area, i0, i1 });
  }
}

/* ---- Money: citizens vs industries ---- */
// Trailing average over one pay period, so the payday sawtooth doesn't hide the trend.
function smooth(a, n) {
  const out = new Array(a.length); let s = 0;
  for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; out[i] = s / Math.min(i + 1, n); }
  return out;
}
const cvMoney = document.getElementById("cvMoney");
let moneyGeom = null;
function drawMoney() {
  const { ctx, w, h } = prep(cvMoney);
  const len = S.hist.citCash.length, [i0, i1] = rangeIdx(len);
  const area = { x0: 44, x1: w - 62, y0: 6, y1: h - 16 };
  const cc = smooth(S.hist.citCash, params.payday).map(v => v / 100), fc = smooth(S.hist.firmCash, params.payday).map(v => v / 100);
  const vc = smooth(S.hist.vault, params.payday).map(v => v / 100);
  let lo = 0, hi = S.total / 100;                                       // the town's base money, stretched to fit every line in view
  for (const a of [cc, fc, vc]) for (let i = i0; i <= i1; i++) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); }
  const py = yAxis(ctx, area, lo < 0 ? lo * 1.05 : 0, hi * 1.02, shortUSD, 4);
  const px = i => area.x0 + (i1 === i0 ? 0 : (i - i0) / (i1 - i0) * (area.x1 - area.x0));
  ctx.textAlign = "left"; ctx.fillStyle = COL.muted; ctx.fillText(`day ${i0}`, area.x0, area.y1 + 9);
  ctx.textAlign = "right"; ctx.fillText(`${i1}`, area.x1, area.y1 + 9);
  line(ctx, vc, i0, i1, px, py, COL.s3); line(ctx, fc, i0, i1, px, py, COL.s2); line(ctx, cc, i0, i1, px, py, COL.s1);
  // direct labels at line ends, nudged apart so they never overlap
  const labs = [[cc[i1], py(cc[i1])], [fc[i1], py(fc[i1])], [vc[i1], py(vc[i1])]].sort((a, b) => a[1] - b[1]);
  for (let j = 1; j < labs.length; j++) if (labs[j][1] - labs[j - 1][1] < 13) labs[j][1] = labs[j - 1][1] + 13;
  ctx.textAlign = "left"; ctx.fillStyle = COL.text;
  for (const [v, y] of labs) ctx.fillText(shortUSD(v), area.x1 + 6, Math.min(y, area.y1 + 4));
  if (ui.hoverMoney != null) {
    const d = ui.hoverMoney, hx = Math.round(px(d)) + .5;
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
    for (const [arr, col] of [[cc, COL.s1], [fc, COL.s2], [vc, COL.s3]]) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, py(arr[d]), 5, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(hx, py(arr[d]), 4, 0, 7); ctx.fill(); }
  }
  moneyGeom = { area, i0, i1, cc, fc, vc };
}
cvMoney.addEventListener("mousemove", e => {
  if (!moneyGeom) return;
  const r = cvMoney.getBoundingClientRect(), mx = e.clientX - r.left, a = moneyGeom.area;
  const f = Math.min(1, Math.max(0, (mx - a.x0) / (a.x1 - a.x0)));
  const d = Math.round(moneyGeom.i0 + f * (moneyGeom.i1 - moneyGeom.i0)); ui.hoverMoney = d;
  showChartTip(`Day ${d} <span style="opacity:.7">(pay-period average)</span><br><span class="sw" style="background:${COL.s1}"></span>Citizens ${fmtUSD(moneyGeom.cc[d])}<br><span class="sw" style="background:${COL.s2}"></span>Businesses ${fmtUSD(moneyGeom.fc[d])}<br><span class="sw" style="background:${COL.s3}"></span>Bank vaults ${fmtUSD(moneyGeom.vc[d])}`, e.clientX, e.clientY);
  drawMoney();
});
cvMoney.addEventListener("mouseleave", () => { ui.hoverMoney = null; hideChartTip(); drawMoney(); });

/* ---- Saving rate: share of the last 30 days' income not spent ---- */
const cvSave = document.getElementById("cvSave");
let saveGeom = null;
const SAVE_TIP = "Share of townspeople's income not spent over the last month. Income includes what their funds earn for them; paying down a loan's principal counts as saving.";
function drawSave() {
  const { ctx, w, h } = prep(cvSave);
  const data = S.hist.save, len = data.length, [i0, i1] = rangeIdx(len);
  const area = { x0: 44, x1: w - 40, y0: 6, y1: h - 16 };
  let mn = 0, mx = 5;
  for (let i = i0; i <= i1; i++) if (data[i] != null) { mn = Math.min(mn, data[i]); mx = Math.max(mx, data[i]); }
  // The axis stops at -100% and +100%: when the month's income is tiny (funds' loan interest, taken out of their clients'
  // income, can nearly cancel it) the rate runs to thousands of percent for a day or two and would flatten everything else.
  // Days past the edge are drawn at the edge; hovering shows the true number.
  mn = Math.max(mn, -100); mx = Math.min(mx, 100);
  const py0 = yAxis(ctx, area, mn, mx, t => Math.round(t) + "%", 3), py = v => py0(Math.min(mx, Math.max(mn, v)));
  const px = i => area.x0 + (i1 === i0 ? 0 : (i - i0) / (i1 - i0) * (area.x1 - area.x0));
  if (mn < 0) { const y = Math.round(py(0)) + .5; ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(area.x0, y); ctx.lineTo(area.x1, y); ctx.stroke(); }
  ctx.textAlign = "left"; ctx.fillStyle = COL.muted; ctx.fillText(`day ${i0}`, area.x0, area.y1 + 9);
  ctx.textAlign = "right"; ctx.fillText(`${i1}`, area.x1, area.y1 + 9);
  line(ctx, data, i0, i1, px, py, COL.s1);
  if (data[i1] != null) { ctx.textAlign = "left"; ctx.fillStyle = COL.text; ctx.fillText(Math.round(data[i1]) + "%", area.x1 + 6, py(data[i1])); }
  const d = ui.hoverSave;
  if (d != null && data[d] != null) {
    const hx = Math.round(px(d)) + .5;
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, py(data[d]), 5, 0, 7); ctx.fill(); ctx.fillStyle = COL.s1; ctx.beginPath(); ctx.arc(hx, py(data[d]), 4, 0, 7); ctx.fill();
  }
  saveGeom = { area, i0, i1 };
}
cvSave.addEventListener("mousemove", e => {
  if (!saveGeom) return;
  const r = cvSave.getBoundingClientRect(), a = saveGeom.area;
  const f = Math.min(1, Math.max(0, (e.clientX - r.left - a.x0) / (a.x1 - a.x0)));
  const d = Math.round(saveGeom.i0 + f * (saveGeom.i1 - saveGeom.i0)), v = S.hist.save[d]; ui.hoverSave = d;
  if (v == null) hideChartTip(); else showChartTip(`Day ${d}: <b>${Math.round(v)}%</b><br><span style="opacity:.8;display:block;max-width:230px;white-space:normal">${SAVE_TIP}</span>`, e.clientX, e.clientY);
  drawSave();
});
cvSave.addEventListener("mouseleave", () => { ui.hoverSave = null; hideChartTip(); drawSave(); });

/* ---- Money velocity: yearly spending on goods, services and rent / all money ---- */
const cvVel = document.getElementById("cvVel");
let velGeom = null;
const VEL_TIP = "How many times a year the average dollar is spent on goods, services and rent: yearly spending ÷ all money.";
function drawVel() {
  const { ctx, w, h } = prep(cvVel);
  const data = S.hist.vel, len = data.length, [i0, i1] = rangeIdx(len);
  const area = { x0: 36, x1: w - 52, y0: 6, y1: h - 16 };
  let mn = Infinity, mx = 0;
  for (let i = i0; i <= i1; i++) if (data[i] != null) { mn = Math.min(mn, data[i]); mx = Math.max(mx, data[i]); }
  if (!(mn < Infinity)) { mn = 0; mx = 5; }
  const py = yAxis(ctx, area, Math.max(0, mn * 0.9), mx * 1.08, t => t.toFixed(1) + "×", 3);
  const px = i => area.x0 + (i1 === i0 ? 0 : (i - i0) / (i1 - i0) * (area.x1 - area.x0));
  ctx.textAlign = "left"; ctx.fillStyle = COL.muted; ctx.fillText(`day ${i0}`, area.x0, area.y1 + 9);
  ctx.textAlign = "right"; ctx.fillText(`${i1}`, area.x1, area.y1 + 9);
  line(ctx, data, i0, i1, px, py, COL.s1);
  if (data[i1] != null) { ctx.textAlign = "left"; ctx.fillStyle = COL.text; ctx.fillText(data[i1].toFixed(1) + "×", area.x1 + 6, py(data[i1])); }
  const d = ui.hoverVel;
  if (d != null && d >= i0 && d <= i1 && data[d] != null) {
    const hx = Math.round(px(d)) + .5;
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, py(data[d]), 5, 0, 7); ctx.fill(); ctx.fillStyle = COL.s1; ctx.beginPath(); ctx.arc(hx, py(data[d]), 4, 0, 7); ctx.fill();
  }
  velGeom = { area, i0, i1 };
}
cvVel.addEventListener("mousemove", e => {
  if (!velGeom) return;
  const r = cvVel.getBoundingClientRect(), a = velGeom.area;
  const f = Math.min(1, Math.max(0, (e.clientX - r.left - a.x0) / (a.x1 - a.x0)));
  const d = Math.round(velGeom.i0 + f * (velGeom.i1 - velGeom.i0)), v = S.hist.vel[d]; ui.hoverVel = d;
  if (v == null) hideChartTip(); else showChartTip(`Day ${d}: <b>${v.toFixed(1)}× a year</b><br><span style="opacity:.8;display:block;max-width:230px;white-space:normal">${VEL_TIP}</span>`, e.clientX, e.clientY);
  drawVel();
});
cvVel.addEventListener("mouseleave", () => { ui.hoverVel = null; hideChartTip(); drawVel(); });

/* ---- Stock index: total return (dividends reinvested), market-cap weighted, 100 at the start; and $100 in savings at the
   best rate any bank pays savers each day (Nathan, 2026-12-11), interest added daily ---- */
function bestSavings() {
  const H = S.hist, n = H.index.length, ids = Object.keys(H.bkSav).map(Number), out = new Array(n);
  let v = 100; for (let d = 0; d < n; d++) {
    if (d > 0) { let best = 0; for (const id of ids) { const r = H.bkSav[id][d - 1]; if (r != null && r > best) best = r; } v *= 1 + best / 100 / 365; }
    out[d] = v; }
  return out;
}
const cvIndex = document.getElementById("cvIndex");
let indexGeom = null;
function drawIndex() {
  const { ctx, w, h } = prep(cvIndex);
  const data = S.hist.index, len = data.length, [i0, i1] = rangeIdx(len), sav = bestSavings();
  const area = { x0: 36, x1: w - 34, y0: 6, y1: h - 16 };
  let mn = Infinity, mx = -Infinity;
  for (let i = i0; i <= i1; i++) { mn = Math.min(mn, data[i], sav[i]); mx = Math.max(mx, data[i], sav[i]); }
  mn = Math.min(mn, 100); mx = Math.max(mx, 100);
  const py = yAxis(ctx, area, Math.max(0, mn * 0.95), mx * 1.02, t => String(Math.round(t)), 3);
  const px = i => area.x0 + (i1 === i0 ? 0 : (i - i0) / (i1 - i0) * (area.x1 - area.x0));
  { const y = Math.round(py(100)) + .5; ctx.strokeStyle = COL.axis; ctx.setLineDash([3, 3]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(area.x0, y); ctx.lineTo(area.x1, y); ctx.stroke(); ctx.setLineDash([]); }
  ctx.textAlign = "left"; ctx.fillStyle = COL.muted; ctx.fillText(`day ${i0}`, area.x0, area.y1 + 9);
  ctx.textAlign = "right"; ctx.fillText(`${i1}`, area.x1, area.y1 + 9);
  line(ctx, sav, i0, i1, px, py, COL.s3); line(ctx, data, i0, i1, px, py, COL.s1);
  { const labs = [[data[i1], py(data[i1])], [sav[i1], py(sav[i1])]].sort((a, b) => a[1] - b[1]);   // end labels, nudged apart
    if (labs[1][1] - labs[0][1] < 12) labs[1][1] = labs[0][1] + 12;
    ctx.textAlign = "left"; ctx.fillStyle = COL.text; for (const [v, y] of labs) ctx.fillText(String(Math.round(v)), area.x1 + 6, y); }
  const d = ui.hoverIndex;
  if (d != null && d >= i0 && d <= i1) {
    const hx = Math.round(px(d)) + .5;
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
    for (const [v, c] of [[sav[d], COL.s3], [data[d], COL.s1]]) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, py(v), 5, 0, 7); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(hx, py(v), 4, 0, 7); ctx.fill(); }
  }
  indexGeom = { area, i0, i1, sav };
}
cvIndex.addEventListener("mousemove", e => {
  if (!indexGeom) return;
  const r = cvIndex.getBoundingClientRect(), a = indexGeom.area;
  const f = Math.min(1, Math.max(0, (e.clientX - r.left - a.x0) / (a.x1 - a.x0)));
  const d = Math.round(indexGeom.i0 + f * (indexGeom.i1 - indexGeom.i0)), H = S.hist; ui.hoverIndex = d;
  let t30 = 0, v30 = 0; for (let i = Math.max(0, d - 29); i <= d; i++) { t30 += H.trades[i]; v30 += H.vol[i]; }
  const sv = indexGeom.sav[d];
  showChartTip(`Day ${d}: stocks <b>${H.index[d].toFixed(1)}</b> <span style="opacity:.7">(${fmtPct(H.index[d] - 100)} vs start)</span><br>Best savings <b>${sv.toFixed(1)}</b> <span style="opacity:.7">(${fmtPct(sv - 100)})</span><br>That day: ${fmtNum(H.trades[d])} trades, ${fmtC(H.vol[d])}<br>Last 30 days: ${fmtNum(t30)} trades, ${fmtC(v30)}`, e.clientX, e.clientY);
  drawIndex();
});
cvIndex.addEventListener("mouseleave", () => { ui.hoverIndex = null; hideChartTip(); drawIndex(); });

/* ---- Businesses' market value (share price × shares) and own total return (dividends reinvested, 100 on its first trading
   day; a closing at what its owners got a share): the five largest by market value at the range's last day in colour, every
   other business a faint grey line. A closed business's line ends where it closed (S.hist.biz, one entry a day while it exists). ---- */
const BIZ_COLS = [COL.s1, COL.s2, COL.s3, COL.s4, "#d4a20b"];
const fmtBig = v => { const a = Math.abs(v); return "$" + (a >= 1e6 ? (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M" : a >= 1e3 ? (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "k" : Math.round(v)); };
const bizAt = (e, d) => { const k = d - e.d0; return k >= 0 && k < e.len ? k : -1; };
function bizTop(i1) {
  const bz = S.hist.biz || {}, all = [];
  for (const id in bz) { const e = bz[id]; e.len = e.mv.length; all.push([+id, e]); }
  const at = ([, e]) => { const k = bizAt(e, i1); return k < 0 ? -1 : e.mv[k]; };
  const top = all.filter(x => at(x) >= 0).sort((a, b) => at(b) - at(a) || a[0] - b[0]).slice(0, 5);
  return { all, top };
}
function bizChart(cv, key, geomKey, hoverKey, opt) {
  const { ctx, w, h } = prep(cv);
  const len = S.hist.index.length, [i0, i1] = rangeIdx(len), { all, top } = bizTop(i1), topIds = new Set(top.map(x => x[0]));
  // Legend (the five largest, then "N others") laid out first, wrapping onto more rows when narrow, like drawTech's.
  const nOthers = all.length - top.length, legItems = top.map(([id], k) => [S.firms[id].name, BIZ_COLS[k], 3]).concat(nOthers > 0 ? [[`${nOthers} others`, COL.axis, 2]] : []), legPos = [];
  { let x = opt.x0, y = 7; for (const [n] of legItems) { const wd = 18 + ctx.measureText(n).width; if (x > opt.x0 && x + wd > w - 4) { x = opt.x0; y += 13; } legPos.push([x, y]); x += wd + 14; } }
  const area = { x0: opt.x0, x1: w - 52, y0: (legPos.length ? legPos[legPos.length - 1][1] : 7) + 13, y1: h - 16 };
  let mn = opt.base ?? Infinity, mx = opt.base ?? -Infinity;
  for (const [id, e] of all) { if (opt.topScale && !topIds.has(id)) continue; const a = e[key];
    for (let d = Math.max(i0, e.d0); d <= Math.min(i1, e.d0 + e.len - 1); d++) { const v = a[d - e.d0]; if (v < mn) mn = v; if (v > mx) mx = v; } }
  if (!(mx > -Infinity)) { mn = 0; mx = 1; }
  const py = yAxis(ctx, area, Math.max(0, mn * 0.95), mx * 1.05, opt.fmt, 3);
  const px = d => area.x0 + (i1 === i0 ? 0 : (d - i0) / (i1 - i0) * (area.x1 - area.x0));
  ctx.textAlign = "left"; ctx.fillStyle = COL.muted; ctx.fillText(`day ${i0}`, area.x0, area.y1 + 9);
  ctx.textAlign = "right"; ctx.fillText(`${i1}`, area.x1, area.y1 + 9);
  if (opt.base != null) { const y = Math.round(py(opt.base)) + .5; ctx.strokeStyle = COL.axis; ctx.setLineDash([3, 3]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(area.x0, y); ctx.lineTo(area.x1, y); ctx.stroke(); ctx.setLineDash([]); }
  const step = Math.max(1, Math.floor((i1 - i0 + 1) / Math.max(1, area.x1 - area.x0)));
  const path = (e, col, wd) => {
    const a = e[key], d0 = Math.max(i0, e.d0), d1 = Math.min(i1, e.d0 + e.len - 1); if (d1 < d0) return;
    ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.lineJoin = "round"; ctx.beginPath();
    for (let d = d0; d <= d1; d += step) { const x = px(d), y = py(a[d - e.d0]); d === d0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.lineTo(px(d1), py(a[d1 - e.d0])); ctx.stroke();
  };
  ctx.save(); ctx.beginPath(); ctx.rect(area.x0, area.y0 - 2, area.x1 - area.x0 + 2, area.y1 - area.y0 + 4); ctx.clip();
  ctx.globalAlpha = 0.35; for (const [id, e] of all) if (!topIds.has(id)) path(e, COL.axis, 1); ctx.globalAlpha = 1;
  for (let k = top.length - 1; k >= 0; k--) path(top[k][1], BIZ_COLS[k], 2);
  ctx.restore();
  { ctx.textAlign = "left"; let end = 0;   // legend, at the positions worked out above
    legItems.forEach(([n, c, th], k) => { const [x, y] = legPos[k];
      ctx.fillStyle = c; ctx.fillRect(x, y - 1, 14, th); ctx.fillStyle = COL.muted; ctx.fillText(n, x + 18, y); end = Math.max(end, x + 18 + ctx.measureText(n).width); });
    window[geomKey] = { legendEnd: end }; }
  const labs = top.map(([, e], k) => { const j = bizAt(e, i1); return j < 0 ? null : [e[key][j], BIZ_COLS[k]]; }).filter(Boolean).map(([v, c]) => [v, py(v), c]).sort((a, b) => a[1] - b[1]);
  for (let k = 1; k < labs.length; k++) if (labs[k][1] - labs[k - 1][1] < 12) labs[k][1] = labs[k - 1][1] + 12;
  for (let k = labs.length - 1; k >= 0; k--) labs[k][1] = Math.min(labs[k][1], (k === labs.length - 1 ? area.y1 + 4 : labs[k + 1][1] - 12));   // stacked up from the bottom, not over each other
  ctx.textAlign = "left";
  for (const [v, y, c] of labs) { ctx.fillStyle = c; ctx.fillText(opt.fmt(v), area.x1 + 6, y); }
  const d = ui[hoverKey];
  if (d != null && d >= i0 && d <= i1) {
    const hx = Math.round(px(d)) + .5;
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
    top.forEach(([, e], k) => { const j = bizAt(e, d); if (j < 0) return; const y = py(e[key][j]); if (y < area.y0 || y > area.y1) return;
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, y, 5, 0, 7); ctx.fill(); ctx.fillStyle = BIZ_COLS[k]; ctx.beginPath(); ctx.arc(hx, y, 4, 0, 7); ctx.fill(); });
  }
  Object.assign(window[geomKey], { area, i0, i1, top, all });
}
function bizHover(cv, key, geomKey, hoverKey, draw, fmt, what) {
  cv.addEventListener("mousemove", e => {
    const G = window[geomKey]; if (!G) return;
    const r = cv.getBoundingClientRect(), a = G.area;
    const f = Math.min(1, Math.max(0, (e.clientX - r.left - a.x0) / (a.x1 - a.x0)));
    const d = Math.round(G.i0 + f * (G.i1 - G.i0)); ui[hoverKey] = d;
    draw();   // redraw first, so the pop-up uses the same five businesses (and colours) as the chart on screen
    const G2 = window[geomKey];
    const rows = G2.top.map(([id, b], k) => { const j = bizAt(b, d); return j < 0 ? null : { v: b[key][j], html: `<span style="color:${BIZ_COLS[k]}">●</span> ${esc(S.firms[id].name)} <b>${fmt(b[key][j])}</b>${j === b.len - 1 && S.firms[id].closed ? " (closed)" : ""}` }; })
      .filter(Boolean).sort((x, y) => y.v - x.v).map(x => x.html);   // highest first
    const n = G2.all.filter(([, b]) => bizAt(b, d) >= 0).length;
    showChartTip(`Day ${d}: ${what}<br>${rows.join("<br>") || "none of the five yet"}<br><span style="opacity:.7">${n} business${n === 1 ? "" : "es"} on the chart that day</span>`, e.clientX, e.clientY);
  });
  cv.addEventListener("mouseleave", () => { ui[hoverKey] = null; hideChartTip(); draw(); });
}
const cvBizMv = document.getElementById("cvBizMv"), cvBizTr = document.getElementById("cvBizTr");
const fmtTr = v => Math.abs(v) >= 1e6 ? +(v / 1e6).toFixed(1) + "M" : Math.abs(v) >= 1e4 ? Math.round(v / 1e3) + "k" : String(Math.round(v));   // (short, so big returns fit the axis)
function drawBizMv() { bizChart(cvBizMv, "mv", "bizMvGeom", "hoverBizMv", { x0: 54, fmt: fmtBig }); }
function drawBizTr() { bizChart(cvBizTr, "tr", "bizTrGeom", "hoverBizTr", { x0: 36, fmt: fmtTr, base: 100, topScale: true }); }
bizHover(cvBizMv, "mv", "bizMvGeom", "hoverBizMv", drawBizMv, v => fmtUSD(v), "market value (share price × shares)");
bizHover(cvBizTr, "tr", "bizTrGeom", "hoverBizTr", drawBizTr, v => v.toFixed(1), "total return, 100 on its first trading day");

function disText(e) {                                                  // a fire's line in the Map tab's log
  const st = e.y == null ? "" : STREETS[e.y % STREETS.length] + " St";
  return e.biz ? `fire at ${(e.x + 1) * 10 + 100} ${st}: ${e.biz}'s building destroyed` : `house fire at ${(e.x + 1) * 10 + 100} ${st}, home destroyed`;
}
const bankText = e => `${e.name} failed (${e.why === "cash" ? "it ran out of cash to pay savers" : e.why === "losses" ? "loan losses wiped out its owners' money" : e.why}); ${e.to} took over its savers and loans`
  + (e.lost > 0 ? `; its savers lost ${fmtUSD(e.lost / 100, 0)} (${Math.max(1, Math.round(e.lost / Math.max(1, e.D) * 100))}% of their savings)` : ", no saver lost money")
  + (e.lostIB > 0 ? `, other banks ${fmtUSD(e.lostIB / 100, 0)}` : "");
function disUI() {                                                     // the Map tab's log: every disaster and bank failure, kept for good (no pop-ups)
  const log = S.dis ? S.dis.log : [], bl = S.bankLog || [];
  if (tab === "map") {
    const el = document.getElementById("disLog"), list = (a, txt) => `<div class="ev-log">` + a.slice().reverse().map(e => `<p><b>Day ${fmtNum(e.day)}</b>: ${esc(txt(e))}</p>`).join("") + `</div>`;
    el.innerHTML = (log.length ? `<div><b>Disasters</b>: ${fmtNum(log.length)} so far; latest first</div>` + list(log, disText) : `<div><b>Disasters</b>: none yet${params.disasters ? "" : " (the setting is Off)"}</div>`)
      + (bl.length ? `<div><b>Bank failures</b>: ${fmtNum(bl.length)} so far; latest first</div>` + list(bl, bankText) : `<div><b>Bank failures</b>: none yet</div>`);
  }
}
/* ---- What homes and businesses are worth: two lines, total market value ---- */
const cvWorth = document.getElementById("cvWorth");
let worthGeom = null;
// Citizens' net worth and the pieces that make it up: stacked areas above zero, debts below, net worth as a line.
const WORTH_PARTS = [["Homes and empty lots", "#2a78d6"], ["Business buildings", "#8b5cc4"], ["Shares", "#eb6834"], ["Retirement accounts", "#d4a017"], ["Cash, savings, rent owed to them", "#1a9e77"], ["Debts", "#c0392b"]];
function drawWorth() {
  const { ctx, w, h } = prep(cvWorth);
  const hs = S.hist, P = hs.nwParts.map(a => a.map(v => v / 100)), nv = hs.netWorth.map(v => v / 100), len = nv.length, [i0, i1] = rangeIdx(len);
  const items = WORTH_PARTS.concat([["Net worth", COL.text]]), gap = 14, sw = 14, place = []; ctx.font = FONT;
  { let x = 44, row = 0; for (const [n] of items) { const tw = ctx.measureText(n).width; if (x > 44 && x + sw + 4 + tw > w - 4) { row++; x = 44; } place.push([x, 6 + row * 13, tw]); x += sw + 4 + tw + gap; } }
  const rows = place.at(-1)[1] / 13 + 0.5 | 0;
  const area = { x0: 44, x1: w - 52, y0: 20 + 13 * rows, y1: h - 16 };
  const top = i => P[0][i] + P[1][i] + P[2][i] + P[3][i] + P[4][i];
  let mx = 1, mn = 0; for (let i = i0; i <= i1; i++) { mx = Math.max(mx, top(i), nv[i]); mn = Math.min(mn, P[5][i]); }
  const py = yAxis(ctx, area, mn * 1.05, mx * 1.05, shortUSD, 3);
  const px = i => area.x0 + (i1 === i0 ? 0 : (i - i0) / (i1 - i0) * (area.x1 - area.x0));
  ctx.textAlign = "left"; ctx.fillStyle = COL.muted; ctx.fillText(`day ${i0}`, area.x0, area.y1 + 9);
  ctx.textAlign = "right"; ctx.fillText(`${i1}`, area.x1, area.y1 + 9);
  const step = Math.max(1, Math.floor((i1 - i0) / (area.x1 - area.x0)));   // about one point per pixel
  const idx = []; for (let i = i0; i <= i1; i += step) idx.push(i); if (idx.at(-1) !== i1) idx.push(i1);
  const band = (lo, hi, col) => { ctx.fillStyle = col; ctx.globalAlpha = 0.8; ctx.beginPath();
    idx.forEach((i, k) => { const y = py(hi(i)); k ? ctx.lineTo(px(i), y) : ctx.moveTo(px(i), y); });
    for (let k = idx.length - 1; k >= 0; k--) ctx.lineTo(px(idx[k]), py(lo(idx[k])));
    ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; };
  let below = () => 0;
  for (let k = 0; k < 5; k++) { const lo = below, hi = i => lo(i) + P[k][i]; band(lo, hi, WORTH_PARTS[k][1]); below = hi; }
  band(i => P[5][i], () => 0, WORTH_PARTS[5][1]);
  { const y = Math.round(py(0)) + .5; ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(area.x0, y); ctx.lineTo(area.x1, y); ctx.stroke(); }
  line(ctx, nv, i0, i1, px, py, COL.text, 2);
  ctx.textAlign = "left";
  items.forEach(([n, c], k) => { const [x, y] = place[k]; ctx.fillStyle = c; ctx.fillRect(x, y - 3, sw, k === items.length - 1 ? 2 : 8); ctx.fillStyle = COL.muted; ctx.fillText(n, x + sw + 4, y + 1); });
  ctx.fillStyle = COL.text; ctx.fillText(shortUSD(nv[i1]), area.x1 + 6, Math.min(py(nv[i1]), area.y1 + 4));
  const d = ui.hoverWorth;
  if (d != null && d >= i0 && d <= i1) {
    const hx = Math.round(px(d)) + .5;
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, py(nv[d]), 5, 0, 7); ctx.fill(); ctx.fillStyle = COL.text; ctx.beginPath(); ctx.arc(hx, py(nv[d]), 4, 0, 7); ctx.fill();
  }
  worthGeom = { area, i0, i1, P, nv, rows };
}
cvWorth.addEventListener("mousemove", e => {
  if (!worthGeom) return;
  const r = cvWorth.getBoundingClientRect(), a = worthGeom.area;
  const f = Math.min(1, Math.max(0, (e.clientX - r.left - a.x0) / (a.x1 - a.x0)));
  const d = Math.round(worthGeom.i0 + f * (worthGeom.i1 - worthGeom.i0)); ui.hoverWorth = d;
  showChartTip(`Day ${d}` + WORTH_PARTS.map(([n, c], k) => `<br><span class="sw" style="background:${c}"></span>${n} ${fmtUSD(worthGeom.P[k][d], 0)}`).join("") + `<br><b>Citizens' net worth ${fmtUSD(worthGeom.nv[d], 0)}</b>`, e.clientX, e.clientY);
  drawWorth();
});
cvWorth.addEventListener("mouseleave", () => { ui.hoverWorth = null; hideChartTip(); drawWorth(); });

/* ---- Consumer price index: fixed basket, 100 on day 0 ---- */
const cvCpi = document.getElementById("cvCpi");
let cpiGeom = null;
function drawCpi() {
  const { ctx, w, h } = prep(cvCpi);
  const data = S.hist.cpi, len = data.length, [i0, i1] = rangeIdx(len);
  const area = { x0: 36, x1: w - 34, y0: 6, y1: h - 16 };
  let mn = 100, mx = 100;
  for (let i = i0; i <= i1; i++) if (data[i] != null) { mn = Math.min(mn, data[i]); mx = Math.max(mx, data[i]); }
  const py = yAxis(ctx, area, mn * 0.95, mx * 1.03, t => String(Math.round(t)), 3);
  const px = i => area.x0 + (i1 === i0 ? 0 : (i - i0) / (i1 - i0) * (area.x1 - area.x0));
  { const y = Math.round(py(100)) + .5; ctx.strokeStyle = COL.axis; ctx.setLineDash([3, 3]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(area.x0, y); ctx.lineTo(area.x1, y); ctx.stroke(); ctx.setLineDash([]); }
  ctx.textAlign = "left"; ctx.fillStyle = COL.muted; ctx.fillText(`day ${i0}`, area.x0, area.y1 + 9);
  ctx.textAlign = "right"; ctx.fillText(`${i1}`, area.x1, area.y1 + 9);
  line(ctx, data, i0, i1, px, py, COL.s1);
  if (data[i1] != null) { ctx.textAlign = "left"; ctx.fillStyle = COL.text; ctx.fillText(String(Math.round(data[i1])), area.x1 + 6, py(data[i1])); }
  const d = ui.hoverCpi;
  if (d != null && d >= i0 && d <= i1 && data[d] != null) {
    const hx = Math.round(px(d)) + .5;
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, py(data[d]), 5, 0, 7); ctx.fill(); ctx.fillStyle = COL.s1; ctx.beginPath(); ctx.arc(hx, py(data[d]), 4, 0, 7); ctx.fill();
  }
  cpiGeom = { area, i0, i1 };
}
cvCpi.addEventListener("mousemove", e => {
  if (!cpiGeom) return;
  const r = cvCpi.getBoundingClientRect(), a = cpiGeom.area;
  const f = Math.min(1, Math.max(0, (e.clientX - r.left - a.x0) / (a.x1 - a.x0)));
  const d = Math.round(cpiGeom.i0 + f * (cpiGeom.i1 - cpiGeom.i0)), v = S.hist.cpi[d], inf = inflation(d); ui.hoverCpi = d;
  if (v == null) hideChartTip(); else showChartTip(`Day ${d}: <b>${v.toFixed(1)}</b> <span style="opacity:.7">(${fmtPct(v - 100, 1)} vs start)</span><br>Inflation over the past year: <b>${inf == null ? DASH : fmtPct(inf, 1)}</b>`, e.clientX, e.clientY);
  drawCpi();
});
cvCpi.addEventListener("mouseleave", () => { ui.hoverCpi = null; hideChartTip(); drawCpi(); });

/* ---- Big Mac index: hours of a 1.0x worker's pay to buy a week of the basket ---- */
const cvBigMac = document.getElementById("cvBigMac");
let bmGeom = null;
function drawBigMac() {
  const { ctx, w, h } = prep(cvBigMac);
  const data = S.hist.bigmac, len = data.length, [i0, i1] = rangeIdx(len);
  const area = { x0: 36, x1: w - 34, y0: 6, y1: h - 16 };
  let mn = Infinity, mx = -Infinity;
  for (let i = i0; i <= i1; i++) if (data[i] != null) { mn = Math.min(mn, data[i]); mx = Math.max(mx, data[i]); }
  if (!(mn <= mx)) { mn = 0; mx = 1; }
  const py = yAxis(ctx, area, mn * 0.95, mx * 1.05, t => String(+t.toFixed(t < 10 ? 1 : 0)), 3);
  const px = i => area.x0 + (i1 === i0 ? 0 : (i - i0) / (i1 - i0) * (area.x1 - area.x0));
  ctx.textAlign = "left"; ctx.fillStyle = COL.muted; ctx.fillText(`day ${i0}`, area.x0, area.y1 + 9);
  ctx.textAlign = "right"; ctx.fillText(`${i1}`, area.x1, area.y1 + 9);
  line(ctx, data, i0, i1, px, py, COL.s1);
  if (data[i1] != null) { ctx.textAlign = "left"; ctx.fillStyle = COL.text; ctx.fillText(data[i1].toFixed(1), area.x1 + 6, py(data[i1])); }
  const d = ui.hoverBigMac;
  if (d != null && d >= i0 && d <= i1 && data[d] != null) {
    const hx = Math.round(px(d)) + .5;
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, py(data[d]), 5, 0, 7); ctx.fill(); ctx.fillStyle = COL.s1; ctx.beginPath(); ctx.arc(hx, py(data[d]), 4, 0, 7); ctx.fill();
  }
  bmGeom = { area, i0, i1 };
}
cvBigMac.addEventListener("mousemove", e => {
  if (!bmGeom) return;
  const r = cvBigMac.getBoundingClientRect(), a = bmGeom.area;
  const f = Math.min(1, Math.max(0, (e.clientX - r.left - a.x0) / (a.x1 - a.x0)));
  const d = Math.round(bmGeom.i0 + f * (bmGeom.i1 - bmGeom.i0)), v = S.hist.bigmac[d]; ui.hoverBigMac = d;
  if (v == null) hideChartTip(); else showChartTip(`Day ${d}: <b>${v.toFixed(1)} hours</b> of a 1.0× worker's pay<br><span style="opacity:.7">buys a week of the average household's goods and rent (40-hour week assumed)</span>`, e.clientX, e.clientY);
  drawBigMac();
});
cvBigMac.addEventListener("mouseleave", () => { ui.hoverBigMac = null; hideChartTip(); drawBigMac(); });

/* ---- GDP and GDP per capita: real (day-0 dollars), $ a year; nominal shown in the tooltip ---- */
// Yearly-rate series (gdpYear), extended a day at a time; rebuilt on a new run or when the CPI fills in its first 60 days.
let gdpCache = null;
function gdpSeries() {
  const H = S.hist, n = H.gdp.length;
  if (!gdpCache || gdpCache.hist !== H || gdpCache.len > n || gdpCache.len <= CPI_WIN + 1) gdpCache = { hist: H, len: 0, real: [], nom: [], realPc: [], nomPc: [] };
  const c = gdpCache;
  for (let i = c.len; i < n; i++) { c.real[i] = gdpYear(H.gdpReal, i, false); c.nom[i] = gdpYear(H.gdp, i, false); c.realPc[i] = gdpYear(H.gdpReal, i, true); c.nomPc[i] = gdpYear(H.gdp, i, true); }
  c.len = n; return c;
}
const cvGdp = document.getElementById("cvGdp"), cvGdpPc = document.getElementById("cvGdpPc");
const gdpGeom = { total: null, pc: null };
function drawGdpChart(cv, key) {
  const { ctx, w, h } = prep(cv), G = gdpSeries(), pc = key === "pc", real = pc ? G.realPc : G.real, nom = pc ? G.nomPc : G.nom;
  const len = real.length, [i0, i1] = rangeIdx(len);
  const area = { x0: 44, x1: w - 48, y0: 20, y1: h - 16 };
  let mx = 1; for (let i = i0; i <= i1; i++) mx = Math.max(mx, real[i] || 0);
  const py = yAxis(ctx, area, 0, mx * 1.05, shortUSD, 3);
  const px = i => area.x0 + (i1 === i0 ? 0 : (i - i0) / (i1 - i0) * (area.x1 - area.x0));
  ctx.textAlign = "left"; ctx.fillStyle = COL.muted; ctx.fillText(`day ${i0}`, area.x0, area.y1 + 9);
  ctx.textAlign = "right"; ctx.fillText(`${i1}`, area.x1, area.y1 + 9);
  line(ctx, real, i0, i1, px, py, COL.s1);
  gdpGeom[key] = { legendEnd: area.x0 };   // one line (real), so no legend; nominal is in the tooltip
  const labs = [[real[i1], real[i1] == null ? 0 : py(real[i1])]].filter(l => l[0] != null).sort((a, b) => a[1] - b[1]);
  for (let k = 1; k < labs.length; k++) if (labs[k][1] - labs[k - 1][1] < 13) labs[k][1] = labs[k - 1][1] + 13;
  ctx.textAlign = "left"; ctx.fillStyle = COL.text;
  for (const [v, y] of labs) ctx.fillText(shortUSD(v), area.x1 + 6, Math.min(y, area.y1 + 4));
  const d = ui.hoverGdpKey === key ? ui.hoverGdp : null;   // (only the chart under the mouse)
  if (d != null && d >= i0 && d <= i1) {
    const hx = Math.round(px(d)) + .5;
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
    for (const [arr, col] of [[real, COL.s1]]) if (arr[d] != null) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, py(arr[d]), 5, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(hx, py(arr[d]), 4, 0, 7); ctx.fill(); }
  }
  Object.assign(gdpGeom[key], { area, i0, i1, real, nom });
}
function drawGdp() { if (graphShown("gdp")) drawGdpChart(cvGdp, "total"); if (graphShown("gdpPc")) drawGdpChart(cvGdpPc, "pc"); }
for (const [cv, key] of [[cvGdp, "total"], [cvGdpPc, "pc"]]) {
  cv.addEventListener("mousemove", e => {
    const g = gdpGeom[key]; if (!g || !g.area) return;
    const r = cv.getBoundingClientRect(), a = g.area;
    const f = Math.min(1, Math.max(0, (e.clientX - r.left - a.x0) / (a.x1 - a.x0)));
    const d = Math.round(g.i0 + f * (g.i1 - g.i0)); ui.hoverGdp = d; ui.hoverGdpKey = key;
    if (g.real[d] == null) hideChartTip();
    else {
      const unit = key === "pc" ? " a person a year" : " a year", yoy = d - 365 >= 1 && g.real[d - 365] > 0 ? (g.real[d] / g.real[d - 365] - 1) * 100 : null;
      showChartTip(`Day ${d}${key === "pc" ? `: ${fmtNum(S.hist.pop[d])} people` : ""}<br><span class="sw" style="background:${COL.s1}"></span>Real <b>${fmtUSD(g.real[d], 0)}</b>${unit} <span style="opacity:.7">(day-0 dollars)</span><br><span style="opacity:.7">In that day's dollars: ${fmtUSD(g.nom[d], 0)}${unit}</span>`
        + (yoy == null ? "" : `<br>Real growth over the past year: <b>${fmtPct(yoy, 1)}</b>`), e.clientX, e.clientY);
    }
    drawGdp();
  });
  cv.addEventListener("mouseleave", () => { ui.hoverGdp = null; hideChartTip(); drawGdp(); });
}

/* ---- Technology by industry: the three furthest ahead (at the range's last day) plus the average of all 11 ---- */
const TECH_G = IND.map((_, g) => g).filter(g => g !== BANK);
const techAvg = () => { const t = S.hist.tech; return t[0].map((_, i) => { let s = 0, n = 0; for (const g of TECH_G) if (t[g][i] != null) { s += t[g][i]; n++; } return n ? s / n : null; }); };
const cvTech = document.getElementById("cvTech");
let techGeom = null;
function drawTech() {
  const { ctx, w, h } = prep(cvTech);
  const t = S.hist.tech, avg = techAvg(), len = avg.length, [i0, i1] = rangeIdx(len);
  const top = TECH_G.slice().sort((a, b) => (t[b][i1] || 0) - (t[a][i1] || 0) || a - b).slice(0, 3), cols = [COL.s1, COL.s2, COL.s3];
  // Legend items laid out first, wrapping onto more rows when the chart is narrow (five charts to a row).
  const legItems = top.map((g, k) => [IND[g].ind, cols[k], false]).concat([["Average of all 11", COL.muted, true]]), legPos = [];
  { let x = 36, y = 7; for (const [n] of legItems) { const wd = 18 + ctx.measureText(n).width; if (x > 36 && x + wd > w - 4) { x = 36; y += 13; } legPos.push([x, y]); x += wd + 14; } }
  const area = { x0: 36, x1: w - 44, y0: legPos[legPos.length - 1][1] + 13, y1: h - 16 };
  let mx = 1; for (const g of top) for (let i = i0; i <= i1; i++) if (t[g][i] > mx) mx = t[g][i];
  const py = yAxis(ctx, area, 1, Math.max(1.1, 1 + (mx - 1) * 1.08), v => v.toFixed(v < 2 ? 2 : 1) + "×", 3);
  const px = i => area.x0 + (i1 === i0 ? 0 : (i - i0) / (i1 - i0) * (area.x1 - area.x0));
  ctx.textAlign = "left"; ctx.fillStyle = COL.muted; ctx.fillText(`day ${i0}`, area.x0, area.y1 + 9);
  ctx.textAlign = "right"; ctx.fillText(`${i1}`, area.x1, area.y1 + 9);
  ctx.setLineDash([4, 3]); line(ctx, avg, i0, i1, px, py, COL.muted, 1.5); ctx.setLineDash([]);
  for (let k = top.length - 1; k >= 0; k--) line(ctx, t[top[k]], i0, i1, px, py, cols[k]);
  { ctx.textAlign = "left"; let end = 0;   // legend, at the positions worked out above
    legItems.forEach(([n, c, dash], k) => { const [x, y] = legPos[k];
      ctx.fillStyle = c; if (dash) { ctx.fillRect(x, y - 1, 5, 2); ctx.fillRect(x + 8, y - 1, 6, 2); } else ctx.fillRect(x, y - 1, 14, 3);
      ctx.fillStyle = COL.muted; ctx.fillText(n, x + 18, y); end = Math.max(end, x + 18 + ctx.measureText(n).width); });
    techGeom = { legendEnd: end }; }
  const labs = top.map((g, k) => [t[g][i1], cols[k]]).concat([[avg[i1], COL.muted]]).filter(l => l[0] != null).map(([v, c]) => [v, py(v), c]).sort((a, b) => a[1] - b[1]);
  for (let k = 1; k < labs.length; k++) if (labs[k][1] - labs[k - 1][1] < 12) labs[k][1] = labs[k - 1][1] + 12;
  ctx.textAlign = "left";
  for (const [v, y, c] of labs) { ctx.fillStyle = c === COL.muted ? COL.muted : COL.text; ctx.fillText(v.toFixed(2) + "×", area.x1 + 6, Math.min(y, area.y1 + 4)); }
  const d = ui.hoverTech;
  if (d != null && d >= i0 && d <= i1) {
    const hx = Math.round(px(d)) + .5;
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
    for (const [v, col] of top.map((g, k) => [t[g][d], cols[k]]).concat([[avg[d], COL.muted]])) if (v != null) {
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, py(v), 5, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(hx, py(v), 4, 0, 7); ctx.fill();
    }
  }
  Object.assign(techGeom, { area, i0, i1, top, avg, w });
}
cvTech.addEventListener("mousemove", e => {
  if (!techGeom) return;
  const r = cvTech.getBoundingClientRect(), a = techGeom.area;
  const f = Math.min(1, Math.max(0, (e.clientX - r.left - a.x0) / (a.x1 - a.x0)));
  const d = Math.round(techGeom.i0 + f * (techGeom.i1 - techGeom.i0)), t = S.hist.tech; ui.hoverTech = d;
  const rows = TECH_G.filter(g => t[g][d] != null).sort((a, b) => t[b][d] - t[a][d] || a - b).map(g => `${esc(IND[g].ind)} ${t[g][d].toFixed(2)}×`);
  const bt = S.hist.btCum, yr = bt[d] - bt[Math.max(0, d - 365)];
  showChartTip(`Day ${d}: average <b>${techGeom.avg[d] == null ? DASH : techGeom.avg[d].toFixed(2) + "×"}</b> output per worker vs day 0<br>${rows.join(" · ")}<br><span style="opacity:.7">Breakthroughs in the past year: ${yr}; share of payroll on research: ${(S.hist.rsAvg[d] * 100).toFixed(1)}%</span>`, e.clientX, e.clientY);
  drawTech();
});
cvTech.addEventListener("mouseleave", () => { ui.hoverTech = null; hideChartTip(); drawTech(); });

/* ---- Interest rates: each bank's mortgage rate, the interbank overnight rate, and what each kind of business loan pays, %/yr ---- */
const cvRate = document.getElementById("cvRate");
const LOAN_SER = [["rBizL", "Business loans", "#334155"], ["rFound", "Founder loans", "#c026d3"], ["rFund", "Fund loans", "#0891b2"]];
const BANK_COLS = ["#2a78d6", "#eb6834", "#1a9e77", "#8b5cc4", "#d4a20b", "#d92d5b", "#3fa7c9", "#7a5c3a"];
const bankCol = id => { const ids = Object.keys(S.hist.bkRate).map(Number).sort((a, b) => a - b); return BANK_COLS[Math.max(0, ids.indexOf(id)) % BANK_COLS.length]; };
let rateGeom = null;
// Interbank overnight rate swings day to day (lending some days, none on others), so the chart shows its 30-day average.
const IB_AVG = 30;
function ibSmooth() {
  const r = S.hist.ibRate, out = new Array(r.length); let sum = 0, n = 0;
  for (let i = 0; i < r.length; i++) {
    if (r[i] != null) { sum += r[i]; n++; }
    const j = i - IB_AVG; if (j >= 0 && r[j] != null) { sum -= r[j]; n--; }
    out[i] = n ? sum / n : null;
  }
  return out;
}
function drawRate() {
  const { ctx, w, h } = prep(cvRate);
  const H = S.hist, ib = ibSmooth(), len = H.rate.length, [i0, i1] = rangeIdx(len);
  const ids = Object.keys(H.bkRate).map(Number).filter(id => H.bkRate[id].slice(i0, i1 + 1).some(v => v != null)).sort((a, b) => a - b);
  const open = ids.filter(id => H.bkRate[id][i1] != null), gone = ids.filter(id => H.bkRate[id][i1] == null);
  const loans = LOAN_SER.map(([k, n, c]) => [H[k] || [], n, c]).filter(([a]) => a.slice(i0, i1 + 1).some(v => v != null));
  const items = open.map(id => [S.firms[id].name + " mortgages", bankCol(id), false]).concat(loans.map(([, n, c]) => [n, c, false])).concat([["Interbank (30-day avg)", COL.muted, true]]).concat(gone.length ? [[gone.length === 1 ? "Failed bank" : "Failed banks", COL.grid, false]] : []);
  const gap = 14, sw = 14, place = []; { let x = 36, row = 0; ctx.font = FONT;   // legend rows along the top, wrapping when they don't fit
    for (const [n] of items) { const tw = ctx.measureText(n).width; if (x > 36 && x + sw + 4 + tw > w - 4) { row++; x = 36; } place.push([x, 6 + row * 13, tw]); x += sw + 4 + tw + gap; } }
  const rows = place.length ? place.at(-1)[1] / 13 + 0.5 | 0 : 0;
  const area = { x0: 36, x1: w - 40, y0: 20 + 13 * rows, y1: h - 16 };
  let mx = 0;
  for (const id of ids) for (let i = i0; i <= i1; i++) mx = Math.max(mx, H.bkRate[id][i] || 0);
  for (let i = i0; i <= i1; i++) mx = Math.max(mx, ib[i] || 0);
  for (const [a] of loans) for (let i = i0; i <= i1; i++) mx = Math.max(mx, a[i] || 0);
  const py = yAxis(ctx, area, 0, Math.max(1, mx * 1.08), t => `${+t.toFixed(1)}%`, 3);
  const px = i => area.x0 + (i1 === i0 ? 0 : (i - i0) / (i1 - i0) * (area.x1 - area.x0));
  ctx.textAlign = "left"; ctx.fillStyle = COL.muted; ctx.fillText(`day ${i0}`, area.x0, area.y1 + 9);
  ctx.textAlign = "right"; ctx.fillText(`${i1}`, area.x1, area.y1 + 9);
  for (const id of gone) line(ctx, H.bkRate[id], i0, i1, px, py, COL.grid, 1.5);
  line(ctx, ib, i0, i1, px, py, COL.muted, 1);
  for (const [a, , c] of loans) line(ctx, a, i0, i1, px, py, c, 1.5);
  for (const id of open) line(ctx, H.bkRate[id], i0, i1, px, py, bankCol(id));
  ctx.textAlign = "left";
  items.forEach(([n, c, dash], k) => { const [x, y] = place[k];
    ctx.fillStyle = c; ctx.fillRect(x, y + (dash ? 0.5 : 0), sw, dash ? 1.5 : 3);
    ctx.fillStyle = COL.muted; ctx.fillText(n, x + sw + 4, y + 1); });
  const legendAll = rows <= 2 && place.every(([x, , tw]) => x + sw + 4 + tw <= w);
  const labs = open.map(id => [H.bkRate[id][i1], bankCol(id)]).concat(loans.map(([a, , c]) => [a[i1], c])).concat([[ib[i1], COL.muted]]).filter(l => l[0] != null).map(([v, c]) => [v, py(v), c]).sort((a, b) => a[1] - b[1]);
  for (let k = 1; k < labs.length; k++) if (labs[k][1] - labs[k - 1][1] < 12) labs[k][1] = labs[k - 1][1] + 12;
  if (labs.length && labs.at(-1)[1] > area.y1 + 4) labs.at(-1)[1] = area.y1 + 4;   // a stack pushed below the axis moves up instead of overlapping
  for (let k = labs.length - 2; k >= 0; k--) if (labs[k + 1][1] - labs[k][1] < 12) labs[k][1] = labs[k + 1][1] - 12;
  ctx.textAlign = "left";
  for (const [v, y, c] of labs) { ctx.fillStyle = c === COL.muted ? COL.muted : COL.text; ctx.fillText(`${v.toFixed(1)}%`, area.x1 + 6, y); }
  const d = ui.hoverRate;
  if (d != null && d >= i0 && d <= i1) {
    const hx = Math.round(px(d)) + .5;
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
    for (const [v, col] of ids.map(id => [H.bkRate[id][d], bankCol(id)]).concat(loans.map(([a, , c]) => [a[d], c])).concat([[ib[d], COL.muted]])) if (v != null) {
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, py(v), 5, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(hx, py(v), 4, 0, 7); ctx.fill();
    }
  }
  rateGeom = { area, i0, i1, ids, open, legendAll };
}
cvRate.addEventListener("mousemove", e => {
  if (!rateGeom) return;
  const r = cvRate.getBoundingClientRect(), a = rateGeom.area, H = S.hist;
  const f = Math.min(1, Math.max(0, (e.clientX - r.left - a.x0) / (a.x1 - a.x0)));
  const d = Math.round(rateGeom.i0 + f * (rateGeom.i1 - rateGeom.i0)); ui.hoverRate = d;
  const rows = rateGeom.ids.filter(id => H.bkRate[id][d] != null).sort((x, y) => H.bkRate[x][d] - H.bkRate[y][d])
    .map(id => `<span class="sw" style="background:${bankCol(id)}"></span>${esc(S.firms[id].name)}: <b>${H.bkRate[id][d].toFixed(2)}%</b> mortgages, ${H.bkSav[id][d].toFixed(2)}% savings`);
  const ibv = ibSmooth()[d], bv = H.bizRate[d];
  const lrows = LOAN_SER.map(([k, n, c]) => [(H[k] || [])[d], n, c]).filter(([v]) => v != null).map(([v, n, c]) => `<br><span class="sw" style="background:${c}"></span>${n}: <b>${v.toFixed(2)}%</b> on average, on what's owed`);
  showChartTip(`Day ${d}<br>${rows.join("<br>")}` + lrows.join("") + (ibv == null ? "" : `<br>Interbank overnight (30-day avg): ${ibv.toFixed(2)}%`) + (bv == null ? "" : `<br><span style="opacity:.7">A new business loan today: ${bv.toFixed(2)}% on average from the cheapest bank</span>`), e.clientX, e.clientY);
  drawRate();
});
cvRate.addEventListener("mouseleave", () => { ui.hoverRate = null; hideChartTip(); drawRate(); });


/* ---- Small line charts that used to be header tiles (one generic drawer) ----
   Each: title with tooltip, one line (Gini has two on the same 0-1 axis), current value at the line's end, hover crosshair + tooltip. */
const inflSeries = () => S.hist.cpi.map((_, i) => inflation(i));
const bkYear = () => S.hist.bkCum.map((v, i) => v - S.hist.bkCum[Math.max(0, i - 365)]);
const perYear = a => a.map((v, i) => v - a[Math.max(0, i - 365)]);
const MINIS = [
  { id: "pop", title: "Population", tip: "People alive today, children included. It started at 100; it grows when births outpace deaths (Settings > Birth rate).",
    series: [{ d: () => S.hist.pop }], fmt: v => fmtNum(v), int: true, lo: 0,
    extra: d => `<br><span style="opacity:.7">${fmtNum(S.hist.birthCum[d])} born, ${fmtNum(S.hist.deathCum[d])} died since day 0</span>` },
  { id: "births", title: "Births and deaths per year", tip: "Babies born and people who died in the past 365 days (since day 0 during the first year).",
    series: [{ d: () => perYear(S.hist.birthCum), name: "Births" }, { d: () => perYear(S.hist.deathCum), name: "Deaths" }], fmt: v => fmtNum(v), int: true, lo: 0, legend: true },
  { id: "ages", title: "Population by age", full: true, custom: true, tip: "Everyone alive today in 10-year age bands, youngest at the bottom. Each bar is centred and split into children, people working for a business, market makers (running funds, no employer), adults out of work and retirees. Hover a band for its numbers.",
    series: [{ name: "Children" }, { name: "Working" }, { name: "Market makers", col: "#d9a514" }, { name: "Out of work", col: "var(--s3)" }, { name: "Retired", col: "var(--s4)" }], legend: true },
  { id: "capital", title: "Business capital", full: true, tip: "What all businesses' buildings and machines would cost to replace today, after wear and tear. Buildings come from the builders and last decades (about 3% wears out a year); machines come from manufacturers and wear out about 10% a year. Businesses buy more when the extra output is worth more than the interest and wear; storms and earthquakes destroy some.",
    series: [{ d: () => S.hist.capB, name: "Buildings" }, { d: () => S.hist.capM, name: "Machines" }], fmt: v => shortUSD(v), axis: v => shortUSD(v), lo: 0, legend: true,
    extra: () => `<br><span style="opacity:.7">Today: ${fmtC(coLoanTotal(), 0)} owed on business loans for capital; ${fmtC(S.kScrap, 0)} scrapped and ${fmtC(S.kLostDis, 0)} destroyed by disasters since day 0</span>` },
  { id: "techAll", title: "Technology (overall)", tip: "How much the town's workers produce per hour with today's methods, against day 0 (1.00× = day 0): each industry's technology, weighted by how many people work in it today. Banks aren't counted. Technology by industry shows each one.",
    series: [{ d: () => S.hist.techAll || [] }], fmt: v => v.toFixed(2) + "×", axis: v => v.toFixed(v < 2 ? 2 : 1) + "×", ref: 1 },
  { id: "msupply", title: "Money supply (M1)", full: true, get ref() { return typeof S !== "undefined" && S ? S.total / 100 : null; },
    tip: "M1: money people and businesses can spend any day, their cash plus their bank savings. Dashed line: the town's base money, which never changes. M1 grows above it as banks lend savings back out: a loan's money gets spent and saved again, while the first saver still has theirs.",
    series: [{ d: () => S.hist.m1 || [], name: "M1" }], fmt: v => shortUSD(v), axis: v => shortUSD(v), lo: 0 },
  { id: "mm", title: "Market makers", tip: "How many townspeople work as market makers each day. A market maker runs a fund for a living. Townspeople invest in shares only through a fund; each market maker decides what its fund holds, offers to buy shares a little under what it thinks they're worth to it and sell a little over, and charges its clients a yearly fee. People join when they expect the fees and their trading to pay more than their job, and quit when they don't.",
    series: [{ d: () => S.hist.mmN || [] }], fmt: v => fmtNum(v), int: true, lo: 0 },
  { id: "fundBS", title: "Funds' balance sheet", tip: "What all the market makers' funds hold together: money on hand (what came in today and isn't banked yet; banked each evening, so usually near zero), savings at their banks, and shares at today's share prices. Borrowed: what they owe banks, on the other side of the books. What the funds are worth to their clients is the first three less what they owe.",
    series: [{ d: () => S.hist.fbStk || [], name: "In shares" }, { d: () => S.hist.fbDep || [], name: "In the bank" }, { d: () => S.hist.fbCash || [], name: "On hand" }, { d: () => S.hist.mmBor || [], name: "Borrowed" }], fmt: v => shortUSD(v), axis: v => shortUSD(v), lo: 0, legend: true },
  { id: "mmFund", title: "Money in market maker funds", tip: "What the funds are worth to the people in them (their money, kept in bank savings, and shares at today's share prices, less what they owe), and what the funds have borrowed from banks to buy more shares.",
    series: [{ d: () => S.hist.mmFund || [], name: "In funds" }, { d: () => S.hist.mmBor || [], name: "Borrowed" }], fmt: v => shortUSD(v), axis: v => shortUSD(v), lo: 0, legend: true },
  { id: "firms", title: "Businesses", tip: "Open businesses today. Each industry starts with one; low earners open competitors, and empty ones close.",
    series: [{ d: () => S.hist.firms }], fmt: v => fmtNum(v), int: true, lo: 0 },
  { id: "tenure", title: "Median days in job", tip: "Half of working people have been in their current job longer than this. Workers switch for a raise on a smooth curve: the bigger the raise, the likelier.", series: [{ d: () => S.hist.tenure }], fmt: v => fmtNum(v), int: true },
  { id: "unemp", title: "Unemployed", tip: "Adults under retirement age without a job today (children and retirees don't count). They earn nothing and apply somewhere every day; a grown child at home is supported by their parent meanwhile.",
    series: [{ d: () => S.hist.unemp }], fmt: v => fmtNum(v), int: true },
  { id: "own", title: "Homeowners", tip: () => "Share of households (an adult on their own, with any children and grown children still at home) living in a home they own. The US is about 65%." + ` The bank's rate on new mortgages today: ${S.rate.toFixed(2)}%/yr (it sets it for the most profit). Business loans: ${bizRateAvg().toFixed(2)}%/yr on average (mortgage rate + its risk premium), ${fmtC(bizLoanTotal(), 0)} owed by founders on ${S.bl.filter(l => !l.closed).length} startup loans and ${fmtC(coLoanTotal(), 0)} by businesses for capital; ${S.bizDefaults} have closed owing. Owners who left for another job kept ${S.handoffs} businesses running with their staff; ${S.bizSales} were sold to a new owner instead of closing.`,
    series: [{ d: () => S.hist.own }], fmt: v => v + "%", axis: v => v + "%", lo: 0, hi: 100 },
  { id: "homes", title: "Homes", tip: "Homes standing in town today, each apartment counted as one. Rises as builders finish homes, falls when one is torn down.",
    series: [{ d: () => S.hist.homesN || [] }], fmt: v => fmtNum(v), int: true },
  { id: "homeless", title: "Homeless", tip: "People with no home, children included: their household was evicted, or couldn't pay the cheapest empty rent. Grown children living with a parent aren't homeless.",
    series: [{ d: () => S.hist.homeless }], fmt: v => fmtNum(v), int: true },
  { id: "bk", title: "Bankruptcies per year", tip: "Bankruptcy filings in the past 365 days (since day 0 during the first year). Each wipes the citizen's debt: the bank loses what's left after a lost home, landlords lose unpaid rent. For 7 years banks count them as far likelier to default.",
    series: [{ d: bkYear }], fmt: v => fmtNum(v), int: true,
    extra: d => `<br><span style="opacity:.7">${fmtNum(S.hist.bkCum[d])} filed in total since day 0</span>` },
  { id: "infl", title: "Inflation (1 yr)", tip: "How much the consumer price index (the CPI chart: a fixed basket of everyday goods plus rent) rose over the past 365 days. Blank for the first year. Dashed line = 0%. Log scale: equal steps are equal ratios of prices (+100% doubles them, -50% halves them).",
    series: [{ d: inflSeries }], fmt: v => fmtPct(v, 1), ref: 0, logPct: true },
  { id: "top10", title: "Top 10% share of wealth", tip: "Share of all adults' net worth held by the richest 10% of adults (children own nothing). 10% would be perfectly equal; 100% means they hold everything.",
    series: [{ d: () => S.hist.top10 }], fmt: v => v.toFixed(0) + "%", axis: v => v + "%", lo: 0 },
  { id: "gini", title: "Inequality (Gini)", full: true, tip: "Gini score: 0 means everyone has the same, 1 means one person has it all. Net worth counts cash, savings, shares at market price, homes and rent owed to them, minus mortgages and debt. Income is what each adult received over the last 28 days (wages, dividends, rent, interest). Adults only: children own and earn nothing.",
    series: [{ d: () => S.hist.gini, name: "Net worth" }, { d: () => S.hist.giniInc, name: "Income (28 days)" }], fmt: v => v.toFixed(2), axis: v => v.toFixed(1), lo: 0, hi: 1, legend: true },
  { id: "retsave", title: "Retirement savings", full: true, tip: "What's put away for retirement, at today's share prices. Retirement accounts: what people put in from their pay (some save nothing, most 2-10%), locked until they retire. Pension funds: what businesses that offer a pension have set aside to pay their workers' pensions. Both are invested across the whole stock market.",
    series: [{ d: () => S.hist.raVal.map(v => v / 100), name: "Retirement accounts" }, { d: () => S.hist.pfVal.map(v => v / 100), name: "Pension funds" }], fmt: shortUSD, axis: shortUSD, lo: 0, legend: true,
    extra: d => `<br><span style="opacity:.7">${S.hist.penBiz[d].toFixed(0)}% of businesses offer a pension; ${S.hist.penCov[d].toFixed(0)}% of workers work at one</span>` },
  { id: "retinc", title: "What retirees get per year", full: true, tip: "Money each retiree received on average over the past 365 days (since day 0 during the first year): pensions from businesses they worked for, what they drew from their retirement account, and their other income (dividends, rent and savings interest). On top of this they spend down their savings.",
    series: [{ d: () => perYear(S.hist.retPen).map(v => v / 100), name: "Pension" }, { d: () => perYear(S.hist.retRA).map(v => v / 100), name: "Retirement account" }, { d: () => perYear(S.hist.retOth).map(v => v / 100), name: "Other income" }], fmt: shortUSD, axis: shortUSD, lo: 0, legend: true },
];
{
  const host = document.getElementById("cvWorkers").closest(".row2");
  for (let i = 0; i < MINIS.length;) {
    const full = MINIS[i].full, grp = full ? [MINIS[i]] : MINIS.slice(i, i + 2).filter(m => !m.full);
    i += grp.length;
    const row = document.createElement("div"); row.className = "row2"; row.style.cssText = "flex: 1.2 1 0; margin-top: 10px" + (grp.length === 1 ? "; grid-template-columns: 1fr" : "");
    row.innerHTML = grp.map(m => `<div class="sec"><div class="sec-h"><b data-tip="${esc(typeof m.tip === "function" ? "Share of households living in a home they own. The US is about 65%." : m.tip)}">${esc(m.title)}</b>${m.legend ? `<span class="spacer"></span><span class="legend">${m.series.map((x, k) => `<span><i style="background:${x.col || `var(--s${k + 1})`}"></i>${x.name}</span>`).join("")}</span>` : ""}</div><div class="cv-wrap"><canvas id="cvMini_${m.id}"></canvas></div></div>`).join("");
    host.parentNode.insertBefore(row, host);
  }
}
const MINI_COLS = [COL.s1, COL.s2, COL.s3, COL.s4];
for (const m of MINIS) {
  m.cv = document.getElementById("cvMini_" + m.id); m.geom = null; m.hover = null;
  m.cv.addEventListener("mousemove", e => {
    if (!m.geom) return;
    if (m.custom) { pyramidHover(m, e); return; }
    const r = m.cv.getBoundingClientRect(), a = m.geom.area, f = Math.min(1, Math.max(0, (e.clientX - r.left - a.x0) / (a.x1 - a.x0)));
    const d = Math.round(m.geom.i0 + f * (m.geom.i1 - m.geom.i0)); m.hover = d;
    const vs = m.series.map(x => x.d()[d]);
    if (vs[0] == null) hideChartTip();
    else showChartTip(`Day ${d}: ` + (m.series.length === 1 ? `<b>${m.fmt(vs[0])}</b>` : "") + (m.series.length > 1 ? m.series.map((x, k) => `<br><span class="sw" style="background:${MINI_COLS[k]}"></span>${x.name} <b>${vs[k] == null ? DASH : m.fmt(vs[k])}</b>`).join("") : "") + (m.extra ? m.extra(d) : ""), e.clientX, e.clientY);
    drawMini(m);
  });
  m.cv.addEventListener("mouseleave", () => { m.hover = null; hideChartTip(); drawMini(m); });
}
// Inflation on a log scale: plot ln(1 + rate), ticks at round rates.
const LOG_TICKS = [-90, -75, -50, -25, 0, 25, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
const lp = v => Math.log(1 + v / 100);
function drawMini(m) {
  if (m.custom) return drawPyramid(m);
  const { ctx, w, h } = prep(m.cv);
  const ds = m.series.map(x => x.d().map(v => v == null ? null : m.logPct ? lp(Math.max(-99, v)) : v)), len = ds[0].length, [i0, i1] = rangeIdx(len);
  const area = { x0: 36, x1: w - 50, y0: 6, y1: h - 16 };
  let mn = Infinity, mx = -Infinity;
  for (const dd of ds) for (let i = i0; i <= i1; i++) if (dd[i] != null) { mn = Math.min(mn, dd[i]); mx = Math.max(mx, dd[i]); }
  if (!(mn <= mx)) { mn = 0; mx = 1; }
  if (m.ref != null) { mn = Math.min(mn, m.ref); mx = Math.max(mx, m.ref); }
  if (m.int) mx = Math.max(mx, 3);
  if (m.lo != null) mn = m.lo; else if (m.pad) { const p = (mx - mn) * 0.1 || 1; mn -= p; mx += p; }
  if (m.hi != null) mx = m.hi; else if (m.lo != null) mx *= 1.08;
  let py;
  if (m.logPct) {   // ticks: the round rates inside the range (plus the nearest one each side), labels sized to fit
    const p = (mx - mn) * 0.08 || 0.1; mn -= p; mx += p;
    const tk = LOG_TICKS.filter(t => lp(t) >= mn && lp(t) <= mx), show = tk.length > 5 ? tk.filter((t, k) => t === 0 || k % 2 === (tk.indexOf(0) % 2)) : tk;
    ctx.font = FONT; area.x0 = Math.max(36, 8 + Math.max(...show.map(t => ctx.measureText(`${t}%`).width)));
    py = v => area.y1 - (v - mn) / (mx - mn) * (area.y1 - area.y0);
    ctx.textAlign = "right"; ctx.fillStyle = COL.muted; ctx.lineWidth = 1;
    for (const t of show) { const y = Math.round(py(lp(t))) + .5; ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(area.x0, y); ctx.lineTo(area.x1, y); ctx.stroke(); ctx.fillText(`${t}%`, area.x0 - 4, y); }
  } else py = yAxis(ctx, area, mn, mx, m.axis || (v => fmtNum(v)), 3);
  const px = i => area.x0 + (i1 === i0 ? 0 : (i - i0) / (i1 - i0) * (area.x1 - area.x0));
  if (m.ref != null) { const y = Math.round(py(m.logPct ? lp(m.ref) : m.ref)) + .5; ctx.strokeStyle = COL.axis; ctx.setLineDash([3, 3]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(area.x0, y); ctx.lineTo(area.x1, y); ctx.stroke(); ctx.setLineDash([]); }
  ctx.textAlign = "left"; ctx.fillStyle = COL.muted; ctx.fillText(`day ${i0}`, area.x0, area.y1 + 9);
  ctx.textAlign = "right"; ctx.fillText(`${i1}`, area.x1, area.y1 + 9);
  for (let k = ds.length - 1; k >= 0; k--) line(ctx, ds[k], i0, i1, px, py, MINI_COLS[k]);
  const raw = m.series.map(x => x.d());
  const labs = ds.map((dd, k) => dd[i1] == null ? null : [m.fmt(raw[k][i1]), py(dd[i1])]).filter(Boolean).sort((a, b) => a[1] - b[1]);
  for (let j = 1; j < labs.length; j++) if (labs[j][1] - labs[j - 1][1] < 13) labs[j][1] = labs[j - 1][1] + 13;
  ctx.textAlign = "left"; ctx.fillStyle = COL.text;
  for (const [t, y] of labs) ctx.fillText(t, area.x1 + 6, Math.min(y, area.y1 + 4));
  const d = m.hover;
  if (d != null && d >= i0 && d <= i1 && ds[0][d] != null) {
    const hx = Math.round(px(d)) + .5;
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
    ds.forEach((dd, k) => { if (dd[d] == null) return; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, py(dd[d]), 5, 0, 7); ctx.fill(); ctx.fillStyle = MINI_COLS[k]; ctx.beginPath(); ctx.arc(hx, py(dd[d]), 4, 0, 7); ctx.fill(); });
  }
  m.geom = { area, i0, i1 };
}
// Population pyramid: today's people in 10-year bands, centred bars split by what they do.
const PYR_BAND = 10, PYR_TOP = 90, PYR_COLS = [COL.s1, COL.s2, "#d9a514", COL.s3, COL.s4];
function pyramidData() {
  const n = PYR_TOP / PYR_BAND + 1, rows = Array.from({ length: n }, () => [0, 0, 0, 0, 0]);
  for (const c of S.live) {
    const a = (S.day - c.born) / 365, b = Math.min(n - 1, Math.floor(a / PYR_BAND));
    rows[b][isMinor(c) ? 0 : c.retired ? 4 : c.job >= 0 ? 1 : c.mm ? 2 : 3]++;   // (market makers have no employer, but they are working, not unemployed)
  }
  return rows;
}
const pyrLabel = b => b * PYR_BAND >= PYR_TOP ? `${PYR_TOP}+` : `${b * PYR_BAND}-${b * PYR_BAND + PYR_BAND - 1}`;
function drawPyramid(m) {
  const { ctx, w, h } = prep(m.cv), rows = pyramidData(), n = rows.length;
  const area = { x0: 44, x1: w - 44, y0: 4, y1: h - 4 }, cx = (area.x0 + area.x1) / 2, half = (area.x1 - area.x0) / 2;
  const mx = Math.max(1, ...rows.map(r => r.reduce((a, b) => a + b, 0))), bh = (area.y1 - area.y0) / n, sc = half * 2 / mx;
  ctx.font = FONT; ctx.textBaseline = "middle";
  rows.forEach((r, b) => {
    const tot = r.reduce((a, v) => a + v, 0), y = area.y1 - (b + 1) * bh, hgt = Math.max(2, bh - 2), hov = m.hover === b;
    let x = cx - tot * sc / 2;
    r.forEach((v, k) => { if (!v) return; ctx.fillStyle = PYR_COLS[k]; ctx.globalAlpha = m.hover == null || hov ? 1 : 0.45; ctx.fillRect(x, y + 1, Math.max(1, v * sc - (v * sc > 3 ? 1 : 0)), hgt); x += v * sc; });
    ctx.globalAlpha = 1;
    ctx.textAlign = "right"; ctx.fillStyle = COL.muted; ctx.fillText(pyrLabel(b), area.x0 - 6, y + bh / 2);
    ctx.textAlign = "left"; ctx.fillStyle = COL.text; ctx.fillText(fmtNum(tot), Math.max(cx + tot * sc / 2, cx) + 6, y + bh / 2);
  });
  ctx.textBaseline = "alphabetic";
  m.geom = { area, bh, n };
}
function pyramidHover(m, e) {
  const r = m.cv.getBoundingClientRect(), g = m.geom, y = e.clientY - r.top, b = Math.floor((g.area.y1 - y) / g.bh);
  if (b < 0 || b >= g.n) { m.hover = null; hideChartTip(); drawPyramid(m); return; }
  m.hover = b; const row = pyramidData()[b], tot = row.reduce((a, v) => a + v, 0);
  showChartTip(`Ages ${pyrLabel(b)}: <b>${fmtNum(tot)}</b>` + m.series.map((x, k) => row[k] ? `<br><span class="sw" style="background:${PYR_COLS[k]}"></span>${x.name} <b>${fmtNum(row[k])}</b>` : "").join(""), e.clientX, e.clientY);
  drawPyramid(m);
}
function drawMiniTip(m) {
  drawMini(m);
  if (typeof m.tip === "function") { const b = m.cv.closest(".sec").querySelector(".sec-h b"), t = m.tip(); if (b.dataset.tip !== t) b.dataset.tip = t; }
}
function drawMinis() { for (const m of MINIS) if (graphShown("m_" + m.id)) drawMiniTip(m); }

/* ---- Histogram: citizens by cash ---- */
/* ---- Richest 5 citizens by net worth ---- */
const cvHist = document.getElementById("cvHist");
let richest = [], richAt = null;
function drawHist() {   // (each net worth worked out once a day: sorting with it took most of a second in a town of 1,000)
  if (!richAt || richAt.S !== S || richAt.day !== S.day || richAt.n !== S.cit.length) {
    const w = S.cit.map(netWorth), ix = S.cit.map((_, i) => i).sort((x, y) => w[y] - w[x] || S.cit[x].id - S.cit[y].id).slice(0, 5);
    richest = ix.map(i => S.cit[i]); richAt = { S, day: S.day, n: S.cit.length, v: ix.map(i => w[i] / 100) };
  }
  drawBars(cvHist, "rich", richAt.v, v => fmtUSD(v), shortUSD, COL.s1, richest.map(c => c.name));
}
cvHist.addEventListener("mousemove", e => {
  const r = cvHist.getBoundingClientRect(), my = e.clientY - r.top;
  const hit = (cvHist._geom || []).find(b => my >= b.y0 && my < b.y1 && richest[b.g]);
  ui.bars.rich = hit ? hit.g : null;
  if (hit) {
    const c = richest[hit.g];
    showChartTip(`<b>${esc(c.name)}</b> · ${c.mm ? "Market maker" : c.job < 0 ? "Unemployed" : esc(IND[indOf(c)].ind)}<br>Net worth ${fmtC(netWorth(c))}<br>Cash ${fmtC(c.cash)} · savings ${fmtC(c.dep)}${c.hold.length ? " · shares " + fmtC(shareValue(c)) : ""}${stakesOf(c).length ? " · in funds " + fmtC(stakeOf(c), 0) : ""}${c.mm && c.mmF != null ? "<br>Runs " + esc(fundText(S.cit[c.mmF])) : ""}<br>Homes ${homesOf(c).length} worth ${fmtC(homeValue(c))}${loanOf(c) + owes(c) ? " · owes " + fmtC(loanOf(c) + owes(c)) : ""}${c.hold.length ? "<br>Owns " + esc(ownsText(c)) : ""}<br>Click for details`, e.clientX, e.clientY);
    cvHist.style.cursor = "pointer";
  } else { hideChartTip(); cvHist.style.cursor = ""; }
  drawHist();
});
cvHist.addEventListener("mouseleave", () => { ui.bars.rich = null; hideChartTip(); drawHist(); });
cvHist.addEventListener("click", () => { const g = ui.bars.rich; if (g == null || !richest[g]) return; setTab("cit"); openDetail(richest[g].id); });

/* ---- Horizontal bars per industry (workers, wages) ---- */
function drawBars(cv, key, values, fmt, axisFmt, color, labels = IND.map(g => g.ind)) {
  const { ctx, w, h } = prep(cv);
  const max = Math.max(1e-9, ...values.map(v => v ?? 0));
  // Gutter fits the longest name; the right edge leaves room for the top bar's value label, always drawn outside the bar.
  const gut = Math.min(Math.round(w * 0.38), Math.ceil(Math.max(...labels.map(l => ctx.measureText(l).width))) + 12);
  const area = { x0: Math.max(60, gut), x1: w - 10 - Math.ceil(ctx.measureText(fmt(max)).width), y0: 2, y1: h - 16 };
  const { hi, ticks } = niceTicks(0, max, 3);
  const px = v => area.x0 + v / hi * (area.x1 - area.x0);
  ctx.lineWidth = 1; ctx.fillStyle = COL.muted;
  let lastR = -Infinity;   // skip a tick label that would overlap the one before it
  for (const t of ticks) {
    const x = Math.round(px(t)) + .5; ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(x, area.y0); ctx.lineTo(x, area.y1); ctx.stroke();
    const txt = axisFmt(t), tw = ctx.measureText(txt).width, cx = Math.min(x, area.x1 - 10), left = t === 0 ? cx : cx - tw / 2;
    if (left < lastR + 6) continue;
    ctx.textAlign = t === 0 ? "left" : "center"; ctx.fillText(txt, cx, area.y1 + 9); lastR = left + tw;
  }
  const rh = (area.y1 - area.y0) / values.length, bh = Math.max(3, Math.min(14, rh - 4));
  const maxI = values.indexOf(Math.max(...values.map(v => v ?? -1)));
  const hov = ui.bars[key];
  const geom = [];
  values.forEach((v, g) => {
    const cy = area.y0 + g * rh + rh / 2;
    ctx.fillStyle = hov === g ? COL.text : COL.muted; ctx.textAlign = "right"; ctx.fillText(fitText(ctx, labels[g], area.x0 - 10), area.x0 - 6, cy);
    if (v != null && v > 0) {
      ctx.fillStyle = hov === g ? "#5598e7" : color;
      const bw = Math.max(2, px(v) - area.x0);
      ctx.beginPath(); ctx.roundRect(area.x0, cy - bh / 2, bw, bh, [0, Math.min(4, bh / 2), Math.min(4, bh / 2), 0]); ctx.fill();
      if (g === maxI) { ctx.fillStyle = COL.text; ctx.textAlign = "left"; ctx.fillText(fmt(v), area.x0 + bw + 5, cy); }
    }
    geom.push({ g, y0: cy - rh / 2, y1: cy + rh / 2 });
  });
  cv._geom = geom; cv._vals = values; cv._fmt = fmt;
}
const cvWorkers = document.getElementById("cvWorkers"), cvWages = document.getElementById("cvWages");
function drawWorkers() { drawBars(cvWorkers, "w", workerCounts(), v => String(v), t => String(t), COL.s1); }
function drawWages() { drawBars(cvWages, "p", S.hist.wage.map(a => a.at(-1) == null ? null : a.at(-1) / 100 / HOURS_WEEK), v => fmtUSD(v) + "/hr", shortUSD, COL.s1); }
for (const [cv, key, redraw, label] of [[cvWorkers, "w", () => drawWorkers(), "workers"], [cvWages, "p", () => drawWages(), "an hour"]]) {
  cv.addEventListener("mousemove", e => {
    const r = cv.getBoundingClientRect(), my = e.clientY - r.top;
    const hit = (cv._geom || []).find(b => my >= b.y0 && my < b.y1);
    ui.bars[key] = hit ? hit.g : null;
    if (hit) { const v = cv._vals[hit.g]; showChartTip(`<b>${esc(IND[hit.g].ind)}</b><br>${v == null ? "No payday yet" : cv._fmt(v) + " " + label}`, e.clientX, e.clientY); } else hideChartTip();
    redraw();
  });
  cv.addEventListener("mouseleave", () => { ui.bars[key] = null; hideChartTip(); redraw(); });
}

/* ---- Citizen cash sparkline (detail panel) ---- */
const cvCit = document.getElementById("cvCit");
function drawCitizen(c) {
  const { ctx, w, h } = prep(cvCit);
  const data = c.cashHist.map(v => v / 100), n = data.length;
  const firstDay = S.day - n + 1;
  const area = { x0: 46, x1: w - 6, y0: 6, y1: h - 16 };
  const py = yAxis(ctx, area, 0, Math.max(...data, 1), shortUSD, 4);
  const px = i => area.x0 + (n <= 1 ? 0 : i / (n - 1) * (area.x1 - area.x0));
  ctx.fillStyle = COL.muted; ctx.textAlign = "left"; ctx.fillText(`day ${Math.max(0, firstDay)}`, area.x0, area.y1 + 9);
  ctx.textAlign = "right"; ctx.fillText(`${S.day}`, area.x1, area.y1 + 9);
  line(ctx, data, 0, n - 1, px, py, COL.s1);
  cvCit._geom = { area, n, firstDay, data };
  if (ui.hoverCit != null && ui.hoverCit < n) {
    const hx = Math.round(px(ui.hoverCit)) + .5;
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, area.y0); ctx.lineTo(hx, area.y1); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, py(data[ui.hoverCit]), 5, 0, 7); ctx.fill();
    ctx.fillStyle = COL.s1; ctx.beginPath(); ctx.arc(hx, py(data[ui.hoverCit]), 4, 0, 7); ctx.fill();
  }
}
cvCit.addEventListener("mousemove", e => {
  const g = cvCit._geom; if (!g) return;
  const r = cvCit.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left - g.area.x0) / (g.area.x1 - g.area.x0)));
  const i = Math.round(f * (g.n - 1)); ui.hoverCit = i;
  showChartTip(`Day ${g.firstDay + i}<br>${fmtUSD(g.data[i])}`, e.clientX, e.clientY);
  renderDetail();
});
cvCit.addEventListener("mouseleave", () => { ui.hoverCit = null; hideChartTip(); renderDetail(); });

/* =============================================================================
   DATA TABLE (shared component — house-style section 3a)
   ========================================================================== */
let openPopEl = null;
function closePop() { if (openPopEl) { openPopEl.remove(); openPopEl = null; } }
function openPop(content, x, y) {
  closePop();
  const p = document.createElement("div"); p.className = "pop"; p.appendChild(content);
  document.body.appendChild(p); openPopEl = p;
  const w = p.offsetWidth, h = p.offsetHeight;
  p.style.left = Math.max(6, Math.min(x, innerWidth - w - 6)) + "px";
  p.style.top = Math.max(6, Math.min(y, innerHeight - h - 6)) + "px";
  return p;
}
document.addEventListener("mousedown", e => { if (openPopEl && !openPopEl.contains(e.target) && !e.target.closest(".fbtn,#bCols")) closePop(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closePop(); });

const _fitCtx = document.createElement("canvas").getContext("2d");
function labelFit(label) {
  _fitCtx.font = "600 11.5px " + getComputedStyle(document.body).fontFamily;
  return Math.ceil(Math.max(...label.split(/\s+/).map(w => _fitCtx.measureText(w).width))) + 34;
}
const DT_BUF = 30;   // rows drawn beyond the view, either side
class DataTable {
  constructor(o) {
    this.o = o; this.lsKey = "econ.table." + o.key;
    this.colMap = Object.fromEntries(o.columns.map(c => [c.id, c]));
    const st = lsGet(this.lsKey) || {};
    this.st = Object.assign({ order: [], hidden: [], deleted: [], widths: {}, sort: o.defaultSort || null, filters: {}, freeze: 0 }, st);
    this.st.order = this.st.order.filter(id => this.colMap[id]);
    for (const c of o.columns) if (!this.st.order.includes(c.id)) this.st.order.push(c.id);
    if (this.st.sort && !this.colMap[this.st.sort.id]) this.st.sort = o.defaultSort || null;
    for (const id of Object.keys(this.st.filters)) if (!this.colMap[id]) delete this.st.filters[id];
    this.build();
  }
  save() { lsSet(this.lsKey, this.st); }
  visCols() { return this.st.order.filter(id => !this.st.hidden.includes(id) && !this.st.deleted.includes(id)).map(id => this.colMap[id]); }
  // Default width is at least wide enough for the label's longest word plus the sort arrow
  // and filter button, so a header wraps between words instead of clipping one.
  // A column is as wide as its own setting, its label and (unless the user set a width) its widest cell's text, so no
  // single-line cell is ever clipped (Eighteenth round: "Loan owed" at 120px clipped "$185,320 · 15.0%").
  width(c) { return this.st.widths[c.id] || Math.max(c.w || 90, labelFit(c.label), (this.fit && this.fit[c.id]) || 0); }
  fitCells(cols) {
    // Measured in the page itself (the table's tabular digits are wider than a canvas measures): every cell's overflow,
    // read in one pass after one layout, then the columns widened.
    const trs = this.tbody.rows; if (!trs.length) return false;
    const over = cols.map(() => 0);
    for (const tr of trs) for (let i = 0; i < cols.length; i++) { const td = tr.cells[i]; if (td) { const x = td.scrollWidth - td.clientWidth; if (x > over[i]) over[i] = x; } }
    const fit = this.fit || (this.fit = {}); let grew = false;
    cols.forEach((c, i) => {
      if (!(over[i] > 0) || this.st.widths[c.id]) return;
      fit[c.id] = this.width(c) + over[i] + 1; grew = true;
      const col = this.table.querySelector(`col[data-id="${c.id}"]`); if (col) col.style.width = this.width(c) + "px";
    });
    if (grew) this.table.style.width = cols.reduce((a, c) => a + this.width(c), 0) + "px";
    return grew;
  }
  text(c, r) { const v = c.get(r); return v == null || v === "" ? DASH : c.fmt ? c.fmt(v, r) : String(v); }
  isBlank(v) { return v == null || v === "" || (typeof v === "number" && !isFinite(v)); }
  passes(r) {
    for (const [id, f] of Object.entries(this.st.filters)) {
      const c = this.colMap[id]; if (!c) continue;
      const v = c.get(r);
      if (f.blank === "blank" && !this.isBlank(v)) return false;
      if (f.blank === "value" && this.isBlank(v)) return false;
      if (f.values && !f.values.includes(this.isBlank(v) ? DASH : this.text(c, r))) return false;
      if (f.min != null && (this.isBlank(v) || v < f.min)) return false;
      if (f.max != null && (this.isBlank(v) || v > f.max)) return false;
    }
    return true;
  }
  filterActive(id) { const f = this.st.filters[id]; return !!f && (f.blank || f.values || f.min != null || f.max != null); }
  anyFilter() { return Object.keys(this.st.filters).some(id => this.filterActive(id)); }
  rows() {
    const all = this.o.getRows(), rows = all.filter(r => this.passes(r));
    const s = this.st.sort;
    if (s && this.colMap[s.id]) {
      const c = this.colMap[s.id], dir = s.dir === "asc" ? 1 : -1;
      rows.sort((a, b) => {
        const va = c.get(a), vb = c.get(b), ba = this.isBlank(va), bb = this.isBlank(vb);
        if (ba || bb) return ba === bb ? 0 : ba ? 1 : -1;   // blanks always last
        if (c.type === "num") return (va - vb) * dir;
        return String(va).localeCompare(String(vb)) * dir;
      });
    }
    return { rows, total: all.length };
  }
  build() {
    const host = this.o.el; host.innerHTML = "";
    this.wrap = document.createElement("div"); this.wrap.className = "dt-wrap";
    this.table = document.createElement("table"); this.table.className = "dt";
    this.wrap.appendChild(this.table); host.appendChild(this.wrap);
    this.renderHead(); this.renderBody(); this.bind();
    // Scrolled past the rows drawn: draw the ones now in view (next frame; while a day is being worked out, once it's done).
    let queued = false;
    this.wrap.addEventListener("scroll", () => {
      const rh = this.rowH || 25, a = this.wrap.scrollTop / rh, b = (this.wrap.scrollTop + this.wrap.clientHeight) / rh, d = this.drawn;
      if (queued || !d || (a >= d[0] && b <= d[1]) ) return;
      queued = true; requestAnimationFrame(() => { queued = false; if (typeof dayGen !== "undefined" && dayGen) { dirty = true; lastTable = 0; } else this.renderBody(); });
    });
  }
  frozenOffsets(cols) {
    const off = {}; let x = 0;
    cols.forEach((c, i) => { if (i < this.st.freeze) { off[c.id] = x; x += this.width(c); } });
    return off;
  }
  renderHead() {
    const cols = this.visCols(), off = this.frozenOffsets(cols), nF = Math.min(this.st.freeze, cols.length);
    const total = cols.reduce((s, c) => s + this.width(c), 0);
    this.table.style.width = total + "px";
    let cg = `<colgroup>`; for (const c of cols) cg += `<col data-id="${c.id}" style="width:${this.width(c)}px">`; cg += `</colgroup>`;
    const s = this.st.sort;
    let hd = `<thead><tr>`;
    cols.forEach((c, i) => {
      const cls = [c.type === "num" ? "num" : "", this.filterActive(c.id) ? "filtered" : "", i < nF ? "frz" : "", i === nF - 1 ? "frz-last" : ""].join(" ");
      const arrow = s && s.id === c.id ? `<span class="arrow">${s.dir === "asc" ? "▲" : "▼"}</span>` : "";
      const fb = c.filter === false ? "" : `<button class="fbtn" data-f="${c.id}" aria-label="Filter">▾</button>`;
      hd += `<th class="${cls}" data-id="${c.id}" draggable="true" data-tip="${esc(c.tip)}" style="${i < nF ? `left:${off[c.id]}px` : ""}"><div class="th-in">${c.type === "num" ? fb + arrow : ""}<span class="lbl">${esc(c.label)}</span>${c.type === "num" ? "" : arrow + fb}</div><div class="rz"></div></th>`;
    });
    hd += `</tr></thead><tbody></tbody>`;
    this.table.innerHTML = cg + hd;
    this.tbody = this.table.querySelector("tbody");
  }
  renderBody() {
    if (!S) return;
    const cols = this.visCols(), off = this.frozenOffsets(cols), nF = Math.min(this.st.freeze, cols.length);
    const { rows, total } = this.rows(); this.lastRows = rows;
    const sel = this.o.selectedId ? this.o.selectedId() : null;
    // Only the rows in view (and DT_BUF either side) are drawn; spacers stand in for the rest, so a table of 1,000 people
    // costs what 60 rows do. Scrolling draws the next ones (onScroll).
    const rh = this.rowH || 25, top = this.wrap ? this.wrap.scrollTop : 0, vh = this.wrap && this.wrap.clientHeight || 800;
    const i0 = Math.max(0, Math.floor(top / rh) - DT_BUF), i1 = Math.min(rows.length, Math.ceil((top + vh) / rh) + DT_BUF);
    this.drawn = [i0, i1];
    let html = i0 > 0 ? `<tr class="dt-sp" style="height:${i0 * rh}px"><td colspan="${cols.length}"></td></tr>` : "";
    for (let ri = i0; ri < i1; ri++) {
      const r = rows[ri], id = this.o.rowKey(r);
      html += `<tr data-k="${id}"${sel === id ? ' class="sel"' : ""}>`;
      cols.forEach((c, i) => {
        const v = c.get(r), t = this.text(c, r);
        const cls = [c.type === "num" ? "num" : "", c.drill ? "drill" : "", i === 0 ? "c0" : "", c.neg && c.neg(v) ? "neg" : "", i < nF ? "frz" : "", i === nF - 1 ? "frz-last" : ""].join(" ");
        html += `<td class="${cls}" data-c="${c.id}" style="${i < nF ? `left:${off[c.id]}px` : ""}">${esc(t)}</td>`;
      });
      html += `</tr>`;
    }
    if (i1 < rows.length) html += `<tr class="dt-sp" style="height:${(rows.length - i1) * rh}px"><td colspan="${cols.length}"></td></tr>`;
    this.tbody.innerHTML = html;
    { const tr = this.tbody.querySelector("tr:not(.dt-sp)"); if (tr && tr.offsetHeight > 0 && tr.offsetHeight !== this.rowH) { this.rowH = tr.offsetHeight; if (!this._refit) { this._refit = true; this.renderBody(); this._refit = false; return; } } }
    if (this.fitCells(cols) && nF > 1 && !this._refit) { this._refit = true; this.renderBody(); this._refit = false; return; }   // (frozen columns' offsets follow the new widths)
    this.shown = rows.length; this.total = total;
    if (this.o.onRender) this.o.onRender(this);
  }
  refresh() { this.renderHead(); this.renderBody(); }
  rowByKey(k) { return this.o.getRows().find(r => String(this.o.rowKey(r)) === String(k)); }
  setFilter(id, f) { if (f) this.st.filters[id] = f; else delete this.st.filters[id]; this.save(); this.refresh(); }
  clearFilters() { this.st.filters = {}; this.save(); this.refresh(); }
  sortBy(id) {
    const c = this.colMap[id], s = this.st.sort;
    this.st.sort = s && s.id === id ? { id, dir: s.dir === "asc" ? "desc" : "asc" } : { id, dir: c.type === "num" ? "desc" : "asc" };
    this.save(); this.refresh();
  }
  bind() {
    const T = this, tb = this.table;
    tb.addEventListener("click", e => {
      if (e.target.closest(".rz")) return;
      const fb = e.target.closest(".fbtn");
      if (fb) { e.stopPropagation(); const r = fb.getBoundingClientRect(); T.openFilter(fb.dataset.f, r.left, r.bottom + 4); return; }
      const th = e.target.closest("th[data-id]");
      if (th) { if (T.justResized || T.justDragged) return; T.sortBy(th.dataset.id); return; }
      const td = e.target.closest("td"); if (!td) return;
      const row = T.rowByKey(td.parentElement.dataset.k); if (!row) return;
      const col = T.colMap[td.dataset.c];
      if (col && col.drill) { col.drill(row); return; }
      if (T.o.onRowClick) T.o.onRowClick(row);
    });
    tb.addEventListener("contextmenu", e => {
      const th = e.target.closest("th[data-id]");
      if (th) {
        e.preventDefault(); const c = T.colMap[th.dataset.id];
        const box = document.createElement("div");
        box.innerHTML = `<div class="menu-item" data-a="hide">Hide “${esc(c.label)}”</div><div class="explain">${esc(c.tip)}</div>`;
        box.querySelector('[data-a="hide"]').onclick = () => { T.st.hidden.push(c.id); T.save(); T.refresh(); closePop(); };
        openPop(box, e.clientX, e.clientY); return;
      }
      const td = e.target.closest("td.c0");
      if (td && T.o.rowMenu) {
        e.preventDefault(); const row = T.rowByKey(td.parentElement.dataset.k); if (!row) return;
        const box = document.createElement("div");
        for (const item of T.o.rowMenu(row)) { const d = document.createElement("div"); d.className = "menu-item"; d.textContent = item.label; d.onclick = () => { closePop(); item.run(); }; box.appendChild(d); }
        openPop(box, e.clientX, e.clientY);
      }
    });
    // Resize: drag a header's right edge. Only that column changes; table width follows.
    tb.addEventListener("pointerdown", e => {
      const rz = e.target.closest(".rz"); if (!rz) return;
      e.preventDefault(); e.stopPropagation();
      const th = rz.parentElement, id = th.dataset.id, c = T.colMap[id];
      th.draggable = false;
      const startX = e.clientX, startW = T.width(c), colEl = tb.querySelector(`col[data-id="${id}"]`), startTable = tb.offsetWidth;
      rz.classList.add("on"); document.body.style.cursor = "col-resize";
      const move = ev => { const nw = Math.max(24, Math.round(startW + ev.clientX - startX)); T.st.widths[id] = nw; colEl.style.width = nw + "px"; tb.style.width = (startTable - startW + nw) + "px"; };
      const up = () => { rz.classList.remove("on"); document.body.style.cursor = ""; removeEventListener("pointermove", move); removeEventListener("pointerup", up); th.draggable = true; T.save(); T.justResized = true; setTimeout(() => T.justResized = false, 50); if (T.st.freeze) T.refresh(); };
      addEventListener("pointermove", move); addEventListener("pointerup", up);
    });
    // Reorder: drag a header onto another.
    let dragId = null;
    tb.addEventListener("dragstart", e => { const th = e.target.closest("th[data-id]"); if (!th) return; dragId = th.dataset.id; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragId); });
    tb.addEventListener("dragover", e => {
      const th = e.target.closest("th[data-id]"); if (!th || !dragId) return; e.preventDefault();
      tb.querySelectorAll("th").forEach(t => t.classList.remove("drop-l", "drop-r"));
      const r = th.getBoundingClientRect(); th.classList.add(e.clientX < r.left + r.width / 2 ? "drop-l" : "drop-r");
    });
    tb.addEventListener("dragleave", e => { const th = e.target.closest("th"); if (th) th.classList.remove("drop-l", "drop-r"); });
    tb.addEventListener("drop", e => {
      const th = e.target.closest("th[data-id]"); if (!th || !dragId) return; e.preventDefault();
      const r = th.getBoundingClientRect(), after = e.clientX >= r.left + r.width / 2, target = th.dataset.id;
      if (target !== dragId) {
        const o = T.st.order.filter(id => id !== dragId); let at = o.indexOf(target) + (after ? 1 : 0);
        o.splice(at, 0, dragId); T.st.order = o; T.save();
      }
      dragId = null; T.justDragged = true; setTimeout(() => T.justDragged = false, 50); T.refresh();
    });
    tb.addEventListener("dragend", () => { dragId = null; tb.querySelectorAll("th").forEach(t => t.classList.remove("drop-l", "drop-r")); });
  }
  openFilter(id, x, y) {
    const T = this, c = this.colMap[id], cur = Object.assign({}, this.st.filters[id] || {});
    const box = document.createElement("div");
    const apply = () => { const f = {}; if (cur.blank) f.blank = cur.blank; if (cur.values) f.values = cur.values; if (cur.min != null) f.min = cur.min; if (cur.max != null) f.max = cur.max; T.setFilter(id, Object.keys(f).length ? f : null); };
    let inner = `<h4>Filter: ${esc(c.label)}</h4>`;
    if (c.type === "num") {
      inner += `<div class="rangebox"><div><span>At least</span><input type="number" step="any" data-r="min" value="${cur.min ?? ""}"></div><div><span>At most</span><input type="number" step="any" data-r="max" value="${cur.max ?? ""}"></div></div>`;
    } else {
      inner += `<input type="search" placeholder="Search values"><div class="links"><a data-l="all">Select all</a><a data-l="none">Select none</a></div><div class="list"></div>`;
    }
    inner += `<div class="blanks"><label><input type="radio" name="bl" value=""${!cur.blank ? " checked" : ""}>Any</label><label><input type="radio" name="bl" value="value"${cur.blank === "value" ? " checked" : ""}>Has a value</label><label><input type="radio" name="bl" value="blank"${cur.blank === "blank" ? " checked" : ""}>Blank only</label></div>
      <div class="foot"><a class="clr" style="color:var(--accent);cursor:pointer">Clear this filter</a><button class="btn sm done">Done</button></div>`;
    box.innerHTML = inner;
    if (c.type === "num") {
      box.querySelectorAll("[data-r]").forEach(inp => inp.addEventListener("input", () => { const v = inp.value.trim(); cur[inp.dataset.r] = v === "" ? null : +v; apply(); }));
    } else {
      const all = [...new Set(this.o.getRows().map(r => this.isBlank(c.get(r)) ? DASH : this.text(c, r)))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      const list = box.querySelector(".list"), search = box.querySelector("input[type=search]");
      const selected = () => cur.values || all;
      const draw = () => {
        const q = search.value.toLowerCase();
        list.innerHTML = all.filter(v => v.toLowerCase().includes(q)).map(v => `<label><input type="checkbox" value="${esc(v)}"${selected().includes(v) ? " checked" : ""}>${esc(v)}</label>`).join("");
      };
      list.addEventListener("change", e => {
        const v = e.target.value, s = new Set(selected()); e.target.checked ? s.add(v) : s.delete(v);
        cur.values = s.size === all.length ? undefined : [...s]; apply();
      });
      search.addEventListener("input", draw);
      box.querySelector('[data-l="all"]').onclick = () => { cur.values = undefined; apply(); draw(); };
      box.querySelector('[data-l="none"]').onclick = () => { cur.values = []; apply(); draw(); };
      draw();
    }
    box.querySelectorAll('input[name="bl"]').forEach(r => r.addEventListener("change", () => { cur.blank = r.value || undefined; apply(); }));
    box.querySelector(".clr").onclick = () => { T.setFilter(id, null); closePop(); };
    box.querySelector(".done").onclick = closePop;
    openPop(box, x, y);
    const first = box.querySelector("input[type=search],input[type=number]"); if (first) first.focus();
  }
  openColumns(x, y) {   // tick to show or hide; × deletes a column from this table for good (saved; "Restore" brings them back)
    const T = this, box = document.createElement("div");
    box.innerHTML = `<h4>Columns</h4><input type="search" placeholder="Search columns"><div class="list"></div>
      <div class="foot"><label style="display:flex;gap:6px;align-items:center;white-space:nowrap">Freeze first <select class="frz-sel">${[0,1,2,3,4].map(n => `<option${n === T.st.freeze ? " selected" : ""}>${n}</option>`).join("")}</select> columns</label><a href="#" class="restore"></a></div>`;
    const list = box.querySelector(".list"), search = box.querySelector("input"), rest = box.querySelector(".restore");
    const draw = () => {
      const q = search.value.toLowerCase();
      list.innerHTML = T.st.order.filter(id => !T.st.deleted.includes(id)).map(id => T.colMap[id]).filter(c => c.label.toLowerCase().includes(q))
        .map(c => `<label><input type="checkbox" value="${c.id}"${T.st.hidden.includes(c.id) ? "" : " checked"}><span class="cl">${esc(c.label)}</span><button class="cdel" data-id="${c.id}" title="Delete this column for good">×</button></label>`).join("");
      const n = T.st.deleted.length; rest.textContent = n ? `Restore ${n} deleted` : ""; rest.hidden = !n;
    };
    list.addEventListener("change", e => {
      const id = e.target.value; T.st.hidden = T.st.hidden.filter(h => h !== id); if (!e.target.checked) T.st.hidden.push(id);
      T.save(); T.refresh();
    });
    list.addEventListener("click", e => {
      const b = e.target.closest(".cdel"); if (!b) return; e.preventDefault();
      const id = b.dataset.id; T.st.deleted.push(id); delete T.st.filters[id]; if (T.st.sort && T.st.sort.id === id) T.st.sort = T.o.defaultSort || null;
      T.save(); T.refresh(); draw();
    });
    rest.addEventListener("click", e => { e.preventDefault(); T.st.deleted = []; T.save(); T.refresh(); draw(); });
    search.addEventListener("input", draw);
    box.querySelector(".frz-sel").addEventListener("change", e => { T.st.freeze = +e.target.value; T.save(); T.refresh(); });
    draw(); openPop(box, x, y); search.focus();
  }
  csv() {
    const cols = this.visCols();
    const rows = this.lastRows;
    const q = s => /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    const lines = [cols.map(c => q(c.label)).join(",")].concat(rows.map(r => cols.map(c => q(this.text(c, r))).join(",")));
    return { text: lines.join("\n"), count: rows.length };
  }
}

/* ---- Businesses table ---- */
const bizCount = f => S.cit.filter(c => c.job === f.id).length;
const indRows = () => openFirms().sort((a, b) => a.g - b.g || a.id - b.id).map(f => ({ i: f.id, g: IND[f.g], f }));
const tInd = new DataTable({
  key: "biz", el: document.getElementById("hostInd"), rowKey: r => r.i,
  defaultSort: null, getRows: indRows,
  columns: [
    { id: "name",    label: "Business",            type: "text", w: 150, get: r => r.f.name, tip: "Each industry starts with one founding business (\"Co.\"); people who earn little for a while, or anyone where prices run well over cost, can open competitors." },
    { id: "ind",     label: "Industry",            type: "text", w: 100, get: r => r.g.ind, tip: "The part of the economy it's in. Shoppers buy from the cheapest business in an industry that has stock." },
    { id: "good",    label: "Makes",               type: "text", w: 108, get: r => r.g.good, tip: "The good it produces and sells to citizens." },
    { id: "kind",    label: "Kind",                type: "text", w: 82,  get: r => r.g.kind, tip: "How much citizens prioritize it. Essentials come first; extras are bought only if cash is left for essentials until payday." },
    { id: "price",   label: "Price",               type: "num",  w: 116,  get: r => r.f.price, fmt: (v, r) => r.f.g === BANK ? `${v}% / ${r.f.sav}%` : fmtUSD(v), tip: "This business's price for one unit today, set once a week for the most profit: a markup over its cost per unit that depends on how many customers a higher price loses, 3% above or below its chosen price as a test, and, where a newcomer could easily move in, kept just under the price that would draw one when that earns more over the years a business can expect to last than the full price would with a rival (a business behind a barrier, like startups being off or no one able to fund a rival, charges what its customers will bear). Builders sell homes at market value; a bank's price is its rate on new mortgages / the rate it pays on savings, both set by itself for the most profit (business loans cost that plus a risk premium)." },
    { id: "pvi",     label: "Price vs industry",   type: "num",  w: 74,  get: r => (r.f.price / indPrice(r.f.g) - 1) * 100, fmt: v => fmtPct(v), neg: v => v < 0, tip: "How far its price is from its industry's average today. Cheapest sells first." },
    { id: "workers", label: "Workers",             type: "num",  w: 70,  get: r => bizCount(r.f), drill: r => showWorkersOf(r.i), tip: "Citizens working here today. Click a number to see who they are." },
    { id: "rate",    label: "Pay rate",            type: "num",  w: 84,  get: r => r.f.hr > 0 ? r.f.hr / 100 : null, fmt: v => fmtUSD(v) + "/hr", tip: "Its hourly rate for a beginner (a 1.0× worker). Each worker earns this × their productivity here, for a 40-hour week, paid on payday for the days worked. It moves at most once a week: up when it's short of workers or losing them to better jobs, down when more people want the job than it needs (or someone out of work offers to do it for less). Losing money doesn't cut it." },
    { id: "wage",    label: "Weekly wage per worker", type: "num", w: 84, get: r => r.f.weeklyWage == null ? null : r.f.weeklyWage / 100, fmt: v => fmtUSD(v), tip: "What its workers earn a week on average at its current rate (40 hours). Blank until its first payday." },
    { id: "pension", label: "Offers pension",      type: "text", w: 96,  get: r => penOn(r.f) ? "Yes" + (r.f.pen.u > 0 && penLiab()[r.f.id] > 0 ? ` · ${Math.round(r.f.pen.u * navMkt() / penLiab()[r.f.id] * 100)}% funded` : "") : r.f.pen && r.f.pen.u > 0 ? "No (old plan)" : "No",
      tip: "Whether it offers a pension: 1.5% of final pay for each year worked there, paid from 65. It pays into its own fund on top of wages; older workers value a pension more and pick it at the same pay. It decides once a year: yes if its staff value the pension at least as much as it costs. \"Funded\": its fund vs what it owes. \"Old plan\": it stopped, but still pays what was earned." },
    { id: "founded", label: "Opened on day",       type: "num",  w: 66,  get: r => r.f.founded, tip: "Day it opened. Founding businesses opened on day 0." },
    { id: "founder", label: "Founder",             type: "text", w: 90,  get: r => (r.f.starter ?? r.f.founder) ? S.cit[(r.f.starter ?? r.f.founder) - 1].name + (S.cit[(r.f.starter ?? r.f.founder) - 1].dead ? " (died)" : "") : null, tip: "Who started it. Blank for founding businesses." },
    { id: "owner",   label: "Owner now",           type: "text", w: 110, get: r => !r.f.founder ? null : S.cit[r.f.founder - 1].name + (r.f.inherited != null && (r.f.soldDay == null || r.f.inherited > r.f.soldDay) ? ` (inherited day ${r.f.inherited})` : r.f.soldDay != null ? ` (bought day ${r.f.soldDay})` : S.cit[r.f.founder - 1].job !== r.f.id ? " (away)" : ""),
      tip: "Who owns and runs it now. \"Away\": they took a job elsewhere and kept it, so its staff run it; they keep their shares and dividends and keep paying any loan. \"Bought\": they bought it from its last owner instead of letting it close. Blank for founding businesses." },
    { id: "cost",    label: "Startup cost",        type: "num",  w: 80,  get: r => r.f.founder ? r.f.cost / 100 : null, fmt: v => fmtUSD(v, 0), tip: "What opening it cost: its first buildings (from the builders) and machines (from manufacturers), so the money became its own capital. Weeks of the average wage at the time, more for clinics, schools, factories and utilities, less for repair shops and restaurants. Blank for founding businesses." },
    { id: "bloan",   label: "Loan owed",           type: "num",  w: 120,  get: r => r.f.g === BANK ? (bookOf(r.f).BL + bookOf(r.f).CL) / 100 : r.f.loan != null || r.f.cls.length ? ((r.f.loan != null ? S.bl[r.f.loan].bal : 0) + coLoanOf(r.f)) / 100 : null, fmt: (v, r) => fmtUSD(v, 0) + (r.f.g !== BANK && r.f.loan != null ? ` · ${S.bl[r.f.loan].rate.toFixed(1)}%` : ""), tip: "What it owes the bank: the founder's loan that paid for opening it (shown with its yearly rate; it's the founder's own, and if the business closes owing, the rest becomes their debt) plus loans the business took in its own name for buildings and machines (if it can't pay those, the bank takes its cash and capital and writes off the rest). The bank's row: all business loans it has out." },
    { id: "stock",   label: "Stock",               type: "num",  w: 60,  get: r => Math.floor(r.f.stock), fmt: v => fmtNum(v), tip: "Units made but not yet sold." },
    { id: "spoil",   label: "Lost per day",        type: "num",  w: 60,  get: r => r.g.spoil * 100, fmt: v => v + "%", tip: "Share of unsold stock lost each day. Services are 100%: unused time can't be saved. Power is sold by the day, so it counts as a service. Household goods barely spoil." },
    { id: "made",    label: "Made per day",        type: "num",  w: 64,  get: r => r.f.made, fmt: v => fmtNum(v, 1), tip: "Units produced today: the sum of each worker's productivity × output per worker × its technology × what its buildings and machines add (more per worker helps, with less from each addition), minus what its researchers didn't make." },
    { id: "rs",      label: "Research",            type: "num",  w: 64,  get: r => r.f.g === BANK ? null : r.f.rs * 100, fmt: v => fmtNum(v, 1) + "%", tip: "Share of its payroll (its workers' time) spent on research instead of producing. It learns how much from what its past research earned: more when breakthroughs paid back the lost output, less when they didn't." },
    { id: "tech",    label: "Tech",                type: "num",  w: 56,  get: r => r.f.tech, fmt: v => v.toFixed(2) + "×", tip: "Its technology: output per worker vs day 0 (1.00×). Each research breakthrough adds 5-15% for good; behind its industry's best, it copies about 10% of the gap a year. New businesses start at their industry's average." },
    { id: "kb",      label: "Buildings",           type: "num",  w: 84,  get: r => r.f.g === BANK ? null : capValB(r.f) / 100, fmt: v => fmtUSD(v, 0), tip: "What the buildings it owns would cost to put up again today, after wear (about 3% a year). Leased ones are its landlord's. More building space per worker raises output, by less each time." },
    { id: "prop",    label: "Property",            type: "text", w: 74,  get: r => r.f.g === BANK ? null : tenure(r.f) || "None", tip: "Owned: it owns its building and lot. Leased: it rents them from a landlord. Both: some of each. None: it has lost its space and is looking for some." },
    { id: "pval",    label: "Property value",      type: "num",  w: 100, get: r => r.f.g === BANK || !(ownedProp(r.f) > 0) ? null : ownedProp(r.f) / 100, fmt: v => fmtUSD(v, 0), tip: "What the property it owns is worth: like recent sales of business property, or (none lately) what it would cost to buy an empty lot and put the buildings up again. Counted in its value. Blank if it leases." },
    { id: "brent",   label: "Rent per month",      type: "num",  w: 76,  get: r => r.f.g === BANK || !(bizRentOf(r.f) > 0) ? null : bizRentOf(r.f) / 100, fmt: v => fmtUSD(v, 0), tip: "What it pays its landlord a month for the space it leases. Blank if it owns. Paid a month ahead; each month the landlord sets it again." },
    { id: "km",      label: "Machines",            type: "num",  w: 100,  get: r => r.f.g === BANK ? null : capValM(r.f) / 100, fmt: v => fmtUSD(v, 0), tip: "What its machines and equipment would cost to buy new today, after wear and tear (about 10% a year). Bought from manufacturers. A business buys more when the extra output is worth more than the interest and wear, paying from its owners' share of payday first and borrowing the rest." },
    { id: "sold",    label: "Sold today",          type: "num",  w: 60,  get: r => r.f.sold, tip: "Units bought today." },
    { id: "short",   label: "Turned away today",   type: "num",  w: 72,  get: r => r.f.short, tip: "Shoppers who could have paid but found every business in the industry sold out. They count toward the sales it plans its price, output and hiring on." },
    { id: "cash",    label: "Business cash",       type: "num",  w: 86,  get: r => r.f.cash / 100, fmt: v => fmtUSD(v), tip: "Money the business is holding. Most goes out on payday; it belongs to the owners (their shares' book value). Cash from new shares goes to wages, not dividends." },
    { id: "sp",      label: "Share price",         type: "num",  w: 76,  get: r => r.f.sp / 100, fmt: v => fmtUSD(v, v < 10 ? 2 : 0), tip: "Price of one share, set by trading: each day buyers and sellers meet in one auction per business. Cents shown under $10." },
    { id: "nshares", label: "Shares",              type: "num",  w: 80,  get: r => r.f.shares, fmt: v => fmtNum(v), tip: "Shares it has. A business opens with as many as make a share worth about $10; one that keeps turning shoppers away sells new ones, to raise cash for wages, when its share price is good." },
    { id: "mcap",    label: "Market value",        type: "num",  w: 104, get: r => r.f.sp * r.f.shares / 100, fmt: v => fmtUSD(v), tip: "Share price × shares: what all of it is worth at today's price." },
    { id: "dy",      label: "Dividend yield",      type: "num",  w: 70,  get: r => divYear(r.f) / r.f.sp * 100, fmt: v => v.toFixed(1) + "%", tip: "Dividends per share over the last year ÷ share price (businesses under a year old: annualized). Buyers want about 7% at a 2% savings rate." },
    { id: "issued",  label: "Shares sold",         type: "num",  w: 64,  get: r => r.f.issued, fmt: v => fmtNum(v), tip: "New shares it has sold to raise cash for wages while short-handed." },
    { id: "open",    label: "Openings today",      type: "num",  w: 68,  get: r => r.f.openings, tip: "Jobs it would fill today: the workers its weekly price decision said it needs to make what it expects to sell (or one, with nobody working)." },
    { id: "apps",    label: "Applicants today",    type: "num",  w: 74,  get: r => r.f.applicants, tip: "Workers who applied today. The most productive are hired first." },
    { id: "laidoff", label: "Laid off total",      type: "num",  w: 64,  get: r => r.f.laidOff, tip: "Workers it has let go." },
    { id: "owners",  label: "Owners",              type: "num",  w: 60,  get: r => r.f.owners.length, drill: r => showOwnersOf(r.i), tip: "Citizens who own a stake in it. Click a number to see who they are." },
    { id: "topown",  label: "Biggest owner",       type: "text", w: 104, get: r => { const o = r.f.owners[0]; return o ? `${S.cit[o.ci].name} ${stakePct(r.f, o.shares)}%` : null; }, tip: "The owner with the largest stake, and how much they own." },
    { id: "divs",    label: "Paid to owners",      type: "num",  w: 92,  get: r => r.f.divTotal / 100, fmt: v => fmtUSD(v), tip: "All dividends it has paid its owners." },
    { id: "sales",   label: "Total sales",         type: "num",  w: 92,  get: r => r.f.totalSales / 100, fmt: v => fmtUSD(v), tip: "Everything it has ever sold, in dollars." },
  ],
  rowMenu: r => [{ label: "Show its workers", run: () => showWorkersOf(r.i) }, { label: "Show its owners", run: () => showOwnersOf(r.i) }, { label: "Copy business name", run: () => navigator.clipboard?.writeText(r.f.name) }],
  onRowClick: r => showWorkersOf(r.i),
  onRender: () => updateToolbar(),
});

/* ---- Citizens table ---- */
const tCit = new DataTable({
  key: "cit", el: document.getElementById("hostCit"), rowKey: r => r.id,
  defaultSort: { id: "id", dir: "asc" }, getRows: () => S.live,
  selectedId: () => ui.detailId,
  columns: [
    { id: "id",       label: "#",              type: "num",  w: 40,  get: c => c.id, tip: "Citizen number." },
    { id: "name",     label: "Name",           type: "text", w: 82,  get: c => c.name, tip: "Made-up name, fixed by the seed." },
    { id: "age",      label: "Age",            type: "num",  w: 46,  get: c => Math.floor(ageOf(c)), tip: "Age in years. Children (under 18) live with a parent; each person picks their own retirement age (see Plans to retire at); people die around 78." },
    { id: "status",   label: "Status",         type: "text", w: 92,  get: lifeStatus, tip: "Child (under 18), Working, Unemployed (an adult under retirement without a job) or Retired." },
    { id: "planRet",  label: "Plans to retire at", type: "num", w: 70, get: c => inWorkforce(c) && c.planAge != null ? c.planAge : null, tip: "The age they plan to retire at: when a year of free time (the Retired year is worth setting × their full pay) beats a year's pay as age slows them, plus any pension it adds. They save toward it, and at that age retire if their money and pension cover their essentials and housing for the rest of their expected life; if not, they put it off a year. Re-planned every birthday. Blank for children and retirees." },
    { id: "hh",       label: "Household",      type: "text", w: 110, get: c => householdText(c), tip: "Whose home they live in and how many people live there. Children live with a parent until 18; grown children stay until they can afford rent." },
    { id: "kids",     label: "Children",       type: "num",  w: 60,  get: c => S.live.filter(x => x.par === c.id - 1).length || null, tip: "Their children alive today. Blank if none." },
    { id: "job",      label: "Job",            type: "text", w: 100, get: c => c.mm && !c.dead ? "Market maker" : c.job < 0 ? (isMinor(c) ? "Child" : c.retired ? "Retired" : "Unemployed") : IND[indOf(c)].ind, tip: "The industry they work in today, Market maker (runs a fund for a living), or Child, Retired, Unemployed." },
    { id: "biz",      label: "Business",       type: "text", w: 130, get: c => c.job < 0 ? null : S.firms[c.job].name, tip: "The business they work for." },
    { id: "founded",  label: "Businesses started", type: "num", w: 70, get: c => c.founded, tip: "Businesses they've opened themselves, after a stretch of low pay or where prices ran well over cost." },
    { id: "idle",     label: "Days unemployed", type: "num", w: 74,  get: c => c.job < 0 ? c.idleDays : null, tip: "How long they've been out of work this time. The longer they look, the less they ask: they offer to work for less than a business pays, with no floor. Blank if they have a job." },
    { id: "laid",     label: "Times laid off", type: "num",  w: 62,  get: c => c.laidOff, tip: "How many times an industry has let them go." },
    { id: "home",     label: "Home",           type: "text", w: 88,  get: c => homeStatus(c), tip: "Owns the home they live in, rents it, lives with family (a child, or a grown child not yet moved out), or has none." },
    { id: "nhomes",   label: "Homes owned",    type: "num",  w: 62,  get: c => homesOf(c).length, tip: "Homes they own, including ones they rent out." },
    { id: "hcost",    label: "Rent or mortgage", type: "num", w: 80, get: c => c.home < 0 ? null : housingCost(c) / 100, fmt: v => fmtUSD(v, 0), tip: "What they pay each month for the home they live in. Zero for owners with no mortgage." },
    { id: "cash",     label: "Cash",           type: "num",  w: 78,  get: c => c.cash / 100, fmt: v => fmtUSD(v), tip: "Money in their pocket right now. About a month of living costs; the rest goes in the bank." },
    { id: "dep",      label: "Savings",        type: "num",  w: 82,  get: c => c.dep / 100, fmt: v => fmtUSD(v), tip: "Money in the bank, earning that bank's savings rate." },
    { id: "bank",     label: "Bank",           type: "text", w: 100, get: c => S.firms[c.bk].name, tip: "The bank holding their savings. Savers look around now and then and move to a bank paying half a point or more above theirs; when a bank fails, its savers go to the bank that takes it over." },
    { id: "debt",     label: "Mortgage left",  type: "num",  w: 84,  get: c => loanOf(c) ? loanOf(c) / 100 : null, fmt: v => fmtUSD(v, 0), tip: "What they still owe the bank on their homes. Blank if nothing." },
    { id: "bizLoan",  label: "Business loan",  type: "num",  w: 80,  get: c => bizLoanOf(c) ? bizLoanOf(c) / 100 : null, fmt: v => fmtUSD(v, 0), tip: "What they still owe the bank on a loan to open their own business. They repay it monthly, over the term they picked, from their own pay and savings. Blank if none." },
    { id: "owedDebt", label: "Debt",           type: "num",  w: 76,  get: c => owes(c) > 0 ? owes(c) / 100 : null, fmt: v => fmtUSD(v, 0), tip: "Owed to the bank after losing a home that sold for less than its mortgage (plus interest), and rent left unpaid when evicted (owed to that landlord). Part of each paycheck and spare savings goes to it. Blank if none." },
    { id: "bkUntil",  label: "Bankrupt until day", type: "num", w: 80, get: c => c.bkUntil > S.day ? c.bkUntil : null, fmt: v => fmtNum(v), tip: "They went bankrupt: debt wiped, and until this day (7 years after filing) banks count them as far likelier to default, so any loan costs them more. Blank if not." },
    { id: "hval",     label: "Homes value",    type: "num",  w: 86,  get: c => homesOf(c).length ? homeValue(c) / 100 : null, fmt: v => fmtUSD(v, 0), tip: "Market value of the homes they own." },
    { id: "fund",     label: "In funds",       type: "num",  w: 78,  get: c => stakesOf(c).length ? stakeOf(c) / 100 : null, fmt: v => fmtUSD(v, 0), tip: "Their money in market makers' funds, at today's share prices. People invest in shares only through a fund. Blank if none." },
    { id: "fundBy",   label: "Fund",           type: "text", w: 110, get: c => stakesOf(c).length ? stakesOf(c).slice().sort((a, b) => b.u - a.u).map(s => S.cit[mgrOf(S.cit[s.m]).id - 1].name).join(", ") : null, tip: "The market maker whose fund holds their money (more than one only while they move it, or after inheriting)." },
    { id: "shares",   label: "Own shares",     type: "num",  w: 78,  get: c => c.hold.length ? shareValue(c) / 100 : null, fmt: v => fmtUSD(v, 0), tip: "Shares they hold themselves, at today's share prices: only founders (and their heirs) in their own business, and banks' owners. Blank if none." },
    { id: "pension",  label: "Pension",        type: "num",  w: 76,  get: c => c.pens.length ? penYear(c) / 100 : null, fmt: v => fmtUSD(v, 0), tip: "Yearly pension earned so far from businesses they've worked for that offer one (1.5% of their final pay there for each year worked), paid monthly once they retire at 65+. Retirees: what they're being paid. Cut if that business closed without enough in its fund. Blank if none." },
    { id: "rasave",   label: "Retirement savings", type: "num", w: 84, get: c => c.ra > 0 ? raValue(c) / 100 : null, fmt: v => fmtUSD(v, 0), tip: "Their retirement account at today's share prices: part of each paycheck, invested across the whole stock market, locked until they retire, then drawn down monthly. Passed to their heirs when they die. Blank if empty." },
    { id: "worth",    label: "Net worth",      type: "num",  w: 82,  get: c => netWorth(c) / 100, fmt: v => fmtUSD(v, 0), tip: "Cash, savings, retirement account, money in funds and shares (at today's share prices), homes and unpaid rent owed to them, minus mortgages and debt. Below zero when they owe more than they have." },
    { id: "owns",     label: "Owns",           type: "text", w: 130, get: c => ownsText(c), tip: "Businesses they own a stake in themselves (as founder, heir or bank owner), with the share of each they own." },
    { id: "pay",      label: "Last paycheck",  type: "num",  w: 76,  get: c => c.lastPay == null ? null : c.lastPay / 100, fmt: v => fmtUSD(v), tip: "What they got on the most recent payday: the hours they worked since the one before at their hourly pay. Blank before their first one." },
    { id: "hourly",   label: "Pay rate",       type: "num",  w: 84,  get: c => c.job < 0 ? null : hourly(c, S.firms[c.job]) / 100, fmt: v => fmtUSD(v) + "/hr", tip: "What they earn an hour now: their business's rate × their productivity there (less, if they were hired by offering to work for less). Blank if they have no job." },
    { id: "prod",     label: "Productivity",   type: "num",  w: 70,  get: c => isMinor(c) ? null : prodShown(c), fmt: v => v.toFixed(2) + "×", tip: "Output vs a beginner in the same industry (1×). Grows with years there, classes and talent; top workers reach ~2-3× in farming, 5-10× in healthcare. Unemployed: their last industry." },
    { id: "tenure",   label: "Days in job",    type: "num",  w: 60,  get: c => c.job < 0 ? null : S.day - c.jobSince, tip: "Days since they started their current job. Each year in the same job makes them a little more loyal. Blank if they have no job." },
    { id: "expd",     label: "Days in this industry", type: "num", w: 74, get: c => c.job < 0 ? null : c.exp[indOf(c)], tip: "Days of experience in their current industry, including earlier stints. Gains slow down with time; mastery takes 2 years in farming, 10 in healthcare." },
    { id: "denied",   label: "Turned down",    type: "num",  w: 60,  get: c => c.turnedDown, tip: "Applications rejected because the industry wasn't hiring or picked someone more productive." },
    { id: "top",      label: "Wants most",     type: "text", w: 104, get: c => topWant(c), tip: "Their most urgent unmet want right now. A dash means nothing is at the buying threshold." },
    { id: "classes",  label: "Classes taken",  type: "num",  w: 62,  get: c => c.classes, tip: "Education purchases so far." },
    { id: "switches", label: "Job changes",    type: "num",  w: 60,  get: c => c.switches, tip: "How many times they've moved to a better-paying job." },
    { id: "earned",   label: "Earned total",   type: "num",  w: 86,  get: c => c.earned / 100, fmt: v => fmtUSD(v), tip: "All wages received since day 0." },
    { id: "divsum",   label: "Dividends total", type: "num", w: 86,  get: c => c.hold.length ? c.divs / 100 : null, fmt: v => fmtUSD(v), tip: "All dividends received from the industries they own since day 0." },
    { id: "spent",    label: "Spent total",    type: "num",  w: 86,  get: c => c.spent / 100, fmt: v => fmtUSD(v), tip: "Everything they've bought since day 0." },
  ],
  rowMenu: c => [{ label: "Open details", run: () => openDetail(c.id) }, { label: "Copy citizen #", run: () => navigator.clipboard?.writeText(String(c.id)) }],
  onRowClick: c => openDetail(c.id),
  onRender: () => updateToolbar(),
});

/* ---- Homes table ---- */
const STREETS = ["Oak", "Maple", "Pine", "Cedar", "Elm", "Birch", "Ash", "Willow", "Spruce", "Aspen", "Hickory", "Juniper"];
const address = h => `${(h.x + 1) * 10 + 100} ${STREETS[h.y % STREETS.length]} St` + (h.apt ? ` #${h.un}` : "");
const bedTxt = b => b === 0 ? "Studio" : `${b} bed`;
function houseStatus(h) {
  if (h.sale) return h.fore ? "Foreclosed, for sale" : h.ownerF >= 0 ? "New, for sale" : "For sale";
  if (h.occ < 0) return "Empty";
  return h.occ === h.ownerC ? "Owner lives here" : "Rented";
}
const ownerName = h => h.ownerF >= 0 ? S.firms[h.ownerF].name : h.ownerC >= 0 ? S.cit[h.ownerC].name : null;
const tHome = new DataTable({
  key: "home", el: document.getElementById("hostHome"), rowKey: h => h.id,
  defaultSort: { id: "id", dir: "asc" }, getRows: () => liveHouses(),
  columns: [
    { id: "id",     label: "#",              type: "num",  w: 40,  get: h => h.id + 1, tip: "Home number." },
    { id: "addr",   label: "Address",        type: "text", w: 134, get: h => address(h), tip: "Where it sits on the map; an apartment adds its number in the building." },
    { id: "type",   label: "Type",           type: "text", w: 84,  get: h => h.apt ? "Apartment" : "House", tip: "A house has its lot to itself. An apartment shares its lot with the other apartments in its building; each is sold, rented, repaired and mortgaged on its own, and anyone can own one." },
    { id: "aptB",   label: "Building",       type: "num",  w: 86,  get: h => h.apt ? h.bldg : null, fmt: v => `Bldg ${v}`, tip: "Which apartment building it's in (blank for a house). Sort or filter by it to see the building's apartments together." },
    { id: "status", label: "Status",         type: "text", w: 120, get: h => houseStatus(h), tip: "For sale, rented, lived in by its owner, or empty." },
    { id: "owner",  label: "Owner",          type: "text", w: 120, get: h => ownerName(h), drill: h => h.ownerC >= 0 && (setTab("cit"), openDetail(h.ownerC + 1)), tip: "Who owns it. A builder owns a new home until it sells. Click to open the owner." },
    { id: "occ",    label: "Lives here",     type: "text", w: 90,  get: h => h.occ >= 0 ? S.cit[h.occ].name : null, drill: h => h.occ >= 0 && (setTab("cit"), openDetail(h.occ + 1)), tip: "Who lives in it. Blank if empty. Click to open them." },
    { id: "value",  label: "Value",          type: "num",  w: 84,  get: h => houseValue(h) / 100, fmt: v => fmtUSD(v, 0), tip: "Market value: what recent sales of comparable homes say it would sell for, allowing for its size, quality, location and condition." },
    { id: "beds",   label: "Size",           type: "num",  w: 60,  get: h => h.bed, fmt: v => bedTxt(v), tip: "Bedrooms, 1 to 4 (apartments can also be studios, which sleep one). A household needs one for the adult who heads it, one for each other adult living there and one per two children. Bigger homes cost more to build and rent." },
    { id: "qual",   label: "Quality",        type: "num",  w: 70,  get: h => h.q, fmt: v => QUAL_NAMES[v], tip: "Basic, Standard, Good or Luxury. Nicer homes cost more to build and rent." },
    { id: "ask",    label: "Asking price",   type: "num",  w: 84,  get: h => h.sale ? h.sale.ask / 100 : null, fmt: v => fmtUSD(v, 0), tip: "Today's ask. The seller picks where it starts and cuts it daily, at the speed that pays them best, until someone buys." },
    { id: "rent",   label: "Rent per month", type: "num",  w: 76,  get: h => h.occ >= 0 && h.occ !== h.ownerC ? h.rent / 100 : h.occ < 0 && h.ownerC >= 0 ? h.rentAsk / 100 : null, fmt: v => fmtUSD(v, 0), tip: "The tenant's rent, or the asking rent if empty (the landlord picks the start and cuts it daily until let). Blank if the owner lives there." },
    { id: "owed",   label: "Rent owed", type: "num", w: 70, get: h => h.owed > 0 ? h.owed / 100 : null, fmt: v => fmtUSD(v, 0), tip: "Unpaid rent the tenant is behind by. Blank if caught up." },
    { id: "ratio",  label: "Price ÷ yearly rent", type: "num", w: 80, get: h => { const r = h.occ >= 0 && h.occ !== h.ownerC ? h.rent : h.occ < 0 && h.ownerC >= 0 ? h.rentAsk : S.mkt.rent * rentF(h); return r ? houseValue(h) / (r * 12) : null; }, fmt: v => v.toFixed(1), tip: "Value divided by a year of its rent (market rent if the owner lives there): years of rent to buy it." },
    { id: "cond",   label: "Condition",      type: "num",  w: 70,  get: h => h.cond, fmt: v => fmtNum(v), tip: "0 to 100. Drops about 12 a year; each repair adds 1. At 0 it's torn down and the owner keeps the empty lot, to rebuild or sell." },
    { id: "loan",   label: "Mortgage left",  type: "num",  w: 84,  get: h => h.loan != null ? S.loans[h.loan].bal / 100 : null, fmt: v => fmtUSD(v, 0), tip: "What its owner still owes the bank on it." },
    { id: "lsale",  label: "Last sold for",  type: "num",  w: 84,  get: h => h.lastSale != null ? h.lastSale / 100 : null, fmt: v => fmtUSD(v, 0), tip: "Price at its most recent sale. Blank if never sold." },
    { id: "lday",   label: "Last sold on day", type: "num", w: 70, get: h => h.lastSaleDay, tip: "Day of its most recent sale." },
    { id: "built",  label: "Built on day",   type: "num",  w: 64,  get: h => h.built, tip: "Day it was built. 0 for homes there at the start." },
  ],
  rowMenu: h => [{ label: "Open owner", run: () => { if (h.ownerC >= 0) { setTab("cit"); openDetail(h.ownerC + 1); } } }, { label: "Copy address", run: () => navigator.clipboard?.writeText(address(h)) }],
  onRowClick: h => { const ci = h.occ >= 0 ? h.occ : h.ownerC; if (ci >= 0) { setTab("cit"); openDetail(ci + 1); } },
  onRender: () => updateToolbar(),
});

/* ---- Map: a top-down street map, a little house or shop on every lot (Nathan, 2026-12-10: mockup C) ----
   Colour = status, size = value (or rent); a price tag only on homes for sale (or for rent, in Rent view); hover for the rest. */
const cvMap = document.getElementById("cvMap");
ui.mapLabel = ["value", "rent", "traffic"].includes(lsGet("econ.mapLabel")) ? lsGet("econ.mapLabel") : "value";
let mapGeom = [], mapRuins = 0;
const MAP_COL = { sale: "#f43f5e", rent: "#3b82f6", own: "#475569", empty: "#ffffff", biz: "#8b5cf6", apt: "#14b8a6" };
const MAP_EDGE = { sale: "#be123c", rent: "#1d4ed8", own: "#1e293b", empty: "#94a3b8", biz: "#6d28d9", apt: "#0f766e" };
// The icons, drawn in a 24×24 box centred on (cx, by), its bottom edge at by; s = the box's side in px.
function mapIcon(ctx, kind, cx, by, s, fill, edge) {
  const k = s / 24, X = x => cx + (x - 12) * k, Y = y => by + (y - 24) * k;
  ctx.lineWidth = 1.5; ctx.lineJoin = "round"; ctx.fillStyle = fill; ctx.strokeStyle = edge; ctx.beginPath();
  if (kind === "house") { ctx.moveTo(X(3), Y(12)); ctx.lineTo(X(12), Y(4)); ctx.lineTo(X(21), Y(12)); ctx.lineTo(X(21), Y(23)); ctx.lineTo(X(3), Y(23)); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else if (kind === "shop") { ctx.rect(X(3), Y(10), 18 * k, 13 * k); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(X(2), Y(10)); ctx.lineTo(X(4), Y(5)); ctx.lineTo(X(20), Y(5)); ctx.lineTo(X(22), Y(10)); ctx.stroke(); }
  else if (kind === "apt") { ctx.rect(X(5), Y(1), 14 * k, 22 * k); ctx.fill(); ctx.stroke(); ctx.strokeStyle = "#ffffff"; ctx.beginPath();
    for (let r = 0; r < 4; r++) for (const x of [9, 13]) { ctx.moveTo(X(x), Y(5 + 4 * r)); ctx.lineTo(X(x + 2), Y(5 + 4 * r)); } ctx.stroke(); }
  else if (kind === "ruin") { ctx.moveTo(X(3), Y(22)); ctx.lineTo(X(21), Y(22)); ctx.moveTo(X(6), Y(22)); ctx.lineTo(X(9), Y(16)); ctx.lineTo(X(12), Y(19)); ctx.lineTo(X(14), Y(14)); ctx.lineTo(X(18), Y(22)); ctx.stroke(); }
}
// A small price tag under an icon.
function mapTag(ctx, txt, cx, y, col) {
  ctx.font = '700 9.5px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif'; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const tw = ctx.measureText(txt).width + 6; ctx.fillStyle = "rgba(255, 255, 255, 0.9)"; ctx.beginPath(); ctx.roundRect(cx - tw / 2, y - 6, tw, 12, 3); ctx.fill();
  ctx.fillStyle = col; ctx.fillText(txt, cx, y + 0.5);
}
const lotAddr = lot => `${(lot % MAP_W + 1) * 10 + 100} ${STREETS[Math.floor(lot / MAP_W) % STREETS.length]} St`;
function propStatus(P) {
  if (P.occ < 0) return P.sale ? "Empty, for lease or sale" : "Empty, for lease";
  return P.of === P.occ ? "Owned by the business" : `Leased from ${propOwnerName(P) || DASH}`;
}
const kUSD = c => { const d = c / 100; return d >= 1e6 ? "$" + (d / 1e6).toFixed(1) + "M" : d >= 1000 ? "$" + Math.round(d / 1000) + "K" : "$" + Math.round(d); };
/* Streets on the map: each segment a strip between two corners, main roads wider. In Traffic view its colour is how
   much slower than free flow it was at the peaks (grey: free, amber, red: twice as slow and worse), and the line's loop
   is drawn over it, with its stops. Hover a street for its owner, toll, cars, condition and value. */
const segName = s => { const [ax, ay] = nodeXY(s.a), [bx, by] = nodeXY(s.b); return ay === by ? `${STREETS[(ay / BLK) % STREETS.length]} St, ${ax}–${bx}` : `${ordinal(ax / BLK + 1)} Ave, ${ay}–${by}`; };
const ordinal = n => n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th");
function drawStreets(ctx, nodeP, road, w, h) {
  if (!S.st) return;
  const traffic = ui.mapLabel === "traffic";
  for (const s of S.st.seg) {
    const [x0, y0] = nodeP(s.a), [x1, y1] = nodeP(s.b), wd = s.main ? road : road * 0.6;
    let col = s.main ? "#dbe3ec" : "#eef2f6";
    if (traffic) { const r = Math.max(s.tt[0], s.tt[1]) / segFree(s), k = Math.max(0, Math.min(1, (r - 1) / 1)); col = r < 1.03 ? (s.main ? "#cbd5e1" : "#e2e8f0") : `hsl(${Math.round(45 - 45 * k)}, 90%, ${Math.round(60 - 12 * k)}%)`; }
    ctx.fillStyle = ui.mapHover === "s" + s.id ? "#111827" : col;
    if (y0 === y1) ctx.fillRect(x0 - wd / 2, y0 - wd / 2, x1 - x0 + wd, wd); else ctx.fillRect(x0 - wd / 2, y0 - wd / 2, wd, y1 - y0 + wd);
    const pad = 3; mapGeom.push({ id: "s" + s.id, x0: Math.min(x0, x1) - wd / 2 - (y0 === y1 ? 0 : pad), x1: Math.max(x0, x1) + wd / 2 + (y0 === y1 ? 0 : pad), y0: Math.min(y0, y1) - wd / 2 - (y0 === y1 ? pad : 0), y1: Math.max(y0, y1) + wd / 2 + (y0 === y1 ? pad : 0) });
  }
  if (traffic && openFirms(TRN).length) {   // the transit loop and its stops
    const L = trLoop(); ctx.strokeStyle = "rgba(13, 148, 136, 0.85)"; ctx.lineWidth = 2.5; ctx.beginPath();
    L.forEach(([n], k) => { const [x, y] = nodeP(n); if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = "#0d9488"; for (const [n] of L) { const [x, y] = nodeP(n); ctx.beginPath(); ctx.arc(x, y, 3, 0, 2 * Math.PI); ctx.fill(); }
  }
}
// Traffic view: the last weekday's morning drives, replayed (20 minutes of town time a second, 6:30 to 10:00).
const MAP_T0 = 390, MAP_T1 = 600, MAP_SPEED = 20;   // replay: 6:30 to 10:00, 20 minutes a second
const MAP_PAUSE_T = 480;   // (8:00)
// Which morning the cars show (rp, the replay): the last whole day's drives (kept, since the next day's commute replaces
// S.cm while it is worked out). Playing slow, its clock runs once from 6:30 to 10:00 (rp.t); paused, it stops where it
// is; playing fast, no cars.
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
let rp = null;
function startReplay() {   // (a day with no drives, a weekend or the first: held 1.5 s)
  const none = S.day % 7 >= 5 || !S.cm || !S.cm.am || !S.cm.am.length;
  rp = { S, cm: S.cm, day: S.day, weekend: S.day % 7 >= 5, none, t: MAP_T0, end: none ? MAP_T0 + 1.5 * MAP_SPEED : MAP_T1 };
}
function drawCars(ctx, nodeP) {
  if (ui.mapLabel !== "traffic" || playing === "fast") return;
  if (!rp || rp.S !== S) startReplay();
  if (playing === "slow" && rp.none) { mapTag(ctx, `${DAY_NAMES[rp.day % 7]} · no drives to work`, 90, 12, "#1e293b"); return; }
  const cm = rp.cm; if (!cm || !cm.am) return;
  const t = Math.min(rp.t, MAP_T1 - 0.01); let n = 0;   // (paused: the clock stands still, the cars where they were)
  for (const tr of cm.am) {
    if (!(t >= tr.ts[0] && t < tr.t1)) continue;
    let k = 0; while (k + 1 < tr.ts.length && tr.ts[k + 1] <= t) k++;
    if (k >= tr.path.length) continue;
    const sid = tr.path[k] >> 1, d = tr.path[k] & 1, s = S.st.seg[sid], [ax, ay] = nodeP(d ? s.b : s.a), [bx, by] = nodeP(d ? s.a : s.b);
    // along the segment at its free speed, then waiting at its end in the queue
    const u = Math.min(1, (t - tr.ts[k]) / segFree(s)), off = 1.6 * (d ? -1 : 1), x = ax + (bx - ax) * u + (ay === by ? 0 : off), y = ay + (by - ay) * u + (ay === by ? off : 0);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = "#dc2626"; ctx.fillRect(x - 2, y - 2, 4, 4); n++;
  }
  const hh = Math.floor(t / 60), mm = Math.floor(t % 60);
  mapTag(ctx, `${rp.weekend ? "Friday" : DAY_NAMES[rp.day % 7]} ${hh}:${String(mm).padStart(2, "0")} · ${n} ${n === 1 ? "car" : "cars"} on the road`, 90, 12, "#1e293b");
}
// The map as of the last whole day (all but the cars), kept so that while a day is being worked out (dayGen) the moving
// cars can still be drawn over it without reading the half-done day.
let mapBg = null, mapNodeP = null;
function drawMap() {
  if (tab !== "map") return;
  if (dayGen || slowReady) {   // (playing slow: the cars still drive on the day before the one just worked out)
    if (!mapBg || ui.mapLabel !== "traffic" || mapBg.width !== cvMap.width || mapBg.height !== cvMap.height) return;
    const ctx = cvMap.getContext("2d"), dpr = devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(mapBg, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawCars(ctx, mapNodeP); return;
  }
  const { ctx, w, h } = prep(cvMap);
  // Lots in blocks of BLK × BLK, with a street between blocks (the street grid: Streets in the model).
  const road = 8, NX = S.st ? S.st.NX : Math.floor(MAP_W / BLK) + 1, NY = S.st ? S.st.NY : Math.ceil(MAP_H / BLK) + 1;
  const cw = (w - NX * road) / MAP_W, rowH = (h - NY * road) / MAP_H;
  if (!(cw > 0 && rowH > 0)) return;   // the map isn't laid out yet (hidden or zero width): nothing to draw
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h);
  const xOf = x => road + x * cw + Math.floor(x / BLK) * road, yOf = y => road + y * rowH + Math.floor(y / BLK) * road;
  const nodeP = n => { const i = n % NX, j = Math.floor(n / NX); return [i * (BLK * cw + road) + road / 2, j * (BLK * rowH + road) + road / 2]; };
  mapGeom = [];
  drawStreets(ctx, nodeP, road, w, h);
  // The town centre, where the businesses are: a soft patch.
  { const ccx = xOf(TOWN_CX) + cw / 2, ccy = yOf(TOWN_CY) + rowH / 2;
    ctx.fillStyle = "rgba(254, 243, 199, 0.6)"; ctx.beginPath(); ctx.roundRect(ccx - cw * 1.5, ccy - rowH * 1.3, cw * 3, rowH * 2.6, 12); ctx.fill(); }
  const lotBottom = y => yOf(y) + rowH - 1, iconMax = Math.max(7, Math.min(cw * 0.75, rowH * 0.8));
  { const used = new Set(liveHouses().map(x => x.lot)); let n = 0;   // lots where a building was destroyed and nothing has been built since: shown for 3 years
    for (const i of bizLotIdx()) if (S.lots[i].biz.u >= BIZ_EMPTY_U) used.add(i);
    for (const [lot, day] of Object.entries(S.dis ? S.dis.rubble : {})) {
      if (used.has(+lot) || S.day - day > 1095) continue; n++;
      const lx = +lot % MAP_W, ly = Math.floor(+lot / MAP_W);
      mapIcon(ctx, "ruin", xOf(lx) + cw / 2, lotBottom(ly), iconMax * 0.8, "none", "#b45309");
    }
    mapRuins = n; }
  // Each home's amount (value, or rent in Rent view); icons are sized against the town's largest.
  const amtOf = hs => { const st = hs.sale ? "sale" : hs.occ < 0 ? "empty" : hs.occ === hs.ownerC ? "own" : "rent";
    return ui.mapLabel === "rent" ? (st === "rent" ? hs.rent : st === "empty" ? hs.rentAsk : S.mkt.rent * rentF(hs)) : (hs.sale ? hs.sale.ask : houseValue(hs)); };
  const homes = liveHouses(), aMax = Math.max(1, ...homes.map(amtOf)), sizeOf = a => iconMax * (0.55 + 0.45 * Math.sqrt(Math.max(0, a) / aMax));
  let shown = 0;
  const aptB = new Map(), tags = [];                                    // apartment buildings, by lot; price tags drawn last, over the icons
  for (const hs of homes) {
    if (hs.apt) { if (!aptB.has(hs.lot)) aptB.set(hs.lot, []); aptB.get(hs.lot).push(hs); continue; }
    const cx = xOf(hs.x) + cw / 2, by = lotBottom(hs.y), cy = yOf(hs.y) + rowH / 2;
    const st = hs.sale ? "sale" : hs.occ < 0 ? "empty" : hs.occ === hs.ownerC ? "own" : "rent", a = amtOf(hs), hov = ui.mapHover === hs.id;
    mapIcon(ctx, "house", cx, by, sizeOf(a), hov ? "#111827" : MAP_COL[st], hov ? "#111827" : MAP_EDGE[st]);
    if (ui.mapLabel === "rent" ? st === "empty" && hs.ownerC >= 0 : st === "sale") tags.push([ui.mapLabel === "rent" ? fmtUSD(a / 100, 0) + "/mo" : kUSD(a), cx, by + 6, MAP_EDGE[st === "sale" ? "sale" : "empty"]]);
    mapGeom.push({ id: hs.id, x0: cx - cw / 2, x1: cx + cw / 2, y0: cy - rowH / 2, y1: cy + rowH / 2 });
    shown++;
  }
  // Apartment buildings: a tall teal building with how many apartments in the corner (and the cheapest ask, if any are
  // for sale); hover lists them.
  let nApt = 0;
  for (const [lot, us] of aptB) {
    const lx = lot % MAP_W, ly = Math.floor(lot / MAP_W), cx = xOf(lx) + cw / 2, by = lotBottom(ly), cy = yOf(ly) + rowH / 2, hov = ui.mapHover === "a" + lot;
    const s = iconMax * 1.05; mapIcon(ctx, "apt", cx, by, s, hov ? "#111827" : MAP_COL.apt, hov ? "#111827" : MAP_EDGE.apt);
    { ctx.font = '700 9px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif'; ctx.textAlign = "center"; ctx.textBaseline = "middle";   // the count badge
      const nt = String(us.length), bw = Math.max(13, ctx.measureText(nt).width + 6), bx = cx + s * 0.38, yb = by - s + 2;
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(bx - bw / 2, yb - 6.5, bw, 13, 6.5); ctx.fill();
      ctx.strokeStyle = hov ? "#111827" : MAP_EDGE.apt; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = hov ? "#111827" : MAP_EDGE.apt; ctx.fillText(nt, bx, yb + 0.5); }
    const forSale = us.filter(x => x.sale); if (ui.mapLabel !== "rent" && forSale.length) tags.push([kUSD(Math.min(...forSale.map(x => x.sale.ask))) + (forSale.length > 1 ? "+" : ""), cx, by + 6, MAP_EDGE.sale]);
    mapGeom.push({ id: "a" + lot, x0: cx - cw / 2, x1: cx + cw / 2, y0: cy - rowH / 2, y1: cy + rowH / 2 });
    nApt += us.length;
  }
  // Business buildings: a shop, purple when in use, outlined when empty; it grows with the building.
  let nBiz = 0, nLeased = 0, nEmpty = 0;
  for (const i of bizLotIdx()) {
    const P = S.lots[i].biz, lx = i % MAP_W, ly = Math.floor(i / MAP_W), cx = xOf(lx) + cw / 2, by = lotBottom(ly), cy = yOf(ly) + rowH / 2;
    const fr = Math.min(1, Math.sqrt(P.u / LOT_U)), hov = ui.mapHover === "b" + i, empty = P.occ < 0;
    mapIcon(ctx, "shop", cx, by, iconMax * (0.6 + 0.45 * fr), hov ? "#111827" : empty ? "#ffffff" : MAP_COL.biz, hov ? "#111827" : empty ? "#c4b5fd" : MAP_EDGE.biz);
    mapGeom.push({ id: "b" + i, x0: cx - cw / 2, x1: cx + cw / 2, y0: cy - rowH / 2, y1: cy + rowH / 2 });
    if (empty) nEmpty++; else { nBiz++; if (P.of !== P.occ) nLeased++; }
  }
  if (ui.mapLabel !== "traffic") for (const [t, x, y, c] of tags) mapTag(ctx, t, x, y, c);
  { const ccx = xOf(TOWN_CX) + cw / 2, ty = yOf(TOWN_CY) + rowH * 1.6, t = "Town centre";   // on the street below the centre, over everything
    ctx.font = '600 9px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif'; const tw = ctx.measureText(t).width + 8;
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)"; ctx.beginPath(); ctx.roundRect(ccx - tw / 2, ty - 6, tw, 12, 4); ctx.fill();
    ctx.fillStyle = "#92400e"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(t, ccx, ty + 0.5); }
  ctx.textBaseline = "alphabetic";
  if (ui.mapLabel === "traffic") {   // keep the map without its cars, then draw them
    if (!mapBg) mapBg = document.createElement("canvas");
    mapBg.width = cvMap.width; mapBg.height = cvMap.height; mapBg.getContext("2d").drawImage(cvMap, 0, 0); mapNodeP = nodeP;
  }
  drawCars(ctx, nodeP); ctx.textBaseline = "alphabetic";
  const forSale = liveHouses().filter(x => x.sale).length;
  const nFirms = openFirms().filter(f => f.g !== BANK && hasSpace(f)).length;
  { const mc = document.getElementById("mapCount"); mc.textContent = `${shown} ${shown === 1 ? "house" : "houses"}` + (aptB.size ? ` · ${nApt} apartments (${aptB.size} ${aptB.size === 1 ? "bldg" : "bldgs"})` : "") + ` · ${forSale} for sale · ${nFirms} ${nFirms === 1 ? "business" : "businesses"} (${nLeased} leased) · ${nEmpty} empty business ${nEmpty === 1 ? "space" : "spaces"}` + (mapRuins ? ` · ${mapRuins} ruined ${mapRuins === 1 ? "lot" : "lots"}` : "");
    mc.title = `${shown} houses; ${nApt} apartments in ${aptB.size} apartment buildings; ${forSale} homes for sale; ${nFirms} businesses on ${nBiz} lots (${nLeased} leased); ${nEmpty} empty business spaces`; }
  ui.mapDrawn = { homes: shown + nApt, houses: shown, apts: nApt, aptBldgs: aptB.size, biz: nBiz, empty: nEmpty };
  disUI();
}
cvMap.addEventListener("mousemove", e => {
  const r = cvMap.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
  const hit = mapGeom.find(g => mx >= g.x0 && mx < g.x1 && my >= g.y0 && my < g.y1);
  ui.mapHover = hit ? hit.id : null;
  if (hit && typeof hit.id === "string" && hit.id[0] === "a") {
    const lot = +hit.id.slice(1), us = liveHouses().filter(x => x.apt && x.lot === lot).sort((a, b) => a.un - b.un);
    const rows = us.map(x => { const r = x.occ >= 0 && x.occ !== x.ownerC ? ` · rent ${fmtC(x.rent, 0)}/mo` : x.occ < 0 && x.ownerC >= 0 ? ` · asking rent ${fmtC(x.rentAsk, 0)}/mo` : "";
      return `#${x.un} · ${bedTxt(x.bed)} ${QUAL_NAMES[x.q]} · ${esc(houseStatus(x))} · ${fmtC(x.sale ? x.sale.ask : houseValue(x), 0)}${r} · ${esc(ownerName(x) || DASH)} · cond ${Math.round(x.cond)}`; });
    showChartTip(`<b>${esc(lotAddr(lot))}</b> · apartment building ${us[0] ? us[0].bldg : ""}, ${us.length} ${us.length === 1 ? "apartment" : "apartments"}<br>${rows.join("<br>")}`, e.clientX, e.clientY);
    cvMap.style.cursor = "";
  } else if (hit && typeof hit.id === "string" && hit.id[0] === "s") {
    const s = S.st.seg[+hit.id.slice(1)], o = S.cit[s.oc], slow = Math.max(s.tt[0], s.tt[1]) / segFree(s);
    showChartTip(`<b>${esc(segName(s))}</b> · ${s.main ? "main road" : "side street"}<br>Owner ${esc(o ? o.name : DASH)} · toll ${fmtC(s.toll, 2)} a car<br>Last week ${s.last ? s.last.cars : 0} cars, ${fmtC(s.last ? s.last.rev : 0, 0)} in tolls<br>Peak ${slow < 1.005 ? "free flowing" : (100 * (slow - 1)).toFixed(0) + "% slower than free flow"} · condition ${Math.round(s.cond)}<br>Worth ${fmtC(segValue(s), 0)}${s.lastSale ? ` · last sold ${fmtC(s.lastSale.price, 0)} on day ${s.lastSale.day}` : ""}`, e.clientX, e.clientY);
    cvMap.style.cursor = "";
  } else if (hit && typeof hit.id === "string") {
    const i = +hit.id.slice(1), P = S.lots[i].biz, f = P.occ >= 0 ? S.firms[P.occ] : null;
    const rentTxt = P.occ < 0 ? `Asking rent ${fmtC(P.rentAsk, 0)}/mo` : P.of === P.occ ? `Market rent ${fmtC(bizRentMkt(i), 0)}/mo (it pays none)` : `Rent ${fmtC(P.rent, 0)}/mo${P.owed > 0 ? ` · behind ${fmtC(P.owed, 0)}` : ""}`;
    showChartTip(`<b>${esc(lotAddr(i))}</b> · ${f ? esc(f.name) + " (" + esc(IND[f.g].ind) + ")" : "empty business building"}<br>${esc(propStatus(P))}${P.occ < 0 ? ` · owner ${esc(propOwnerName(P) || DASH)}` : ""}<br>Value ${fmtC(propVal(i), 0)}${P.sale ? ` · asking ${fmtC(P.sale.ask, 0)}` : ""}<br>Building ${P.u.toFixed(1)} homes' worth of space<br>${rentTxt}`, e.clientX, e.clientY);
    cvMap.style.cursor = f ? "pointer" : "";
  } else if (hit) {
    const h = S.houses[hit.id];
    const rentTxt = h.occ >= 0 && h.occ !== h.ownerC ? `Rent ${fmtC(h.rent, 0)}/mo` : h.occ < 0 && h.ownerC >= 0 ? `Asking rent ${fmtC(h.rentAsk, 0)}/mo` : "";
    showChartTip(`<b>${esc(address(h))}</b> · ${esc(houseStatus(h))}<br>Value ${fmtC(houseValue(h), 0)}${h.sale ? ` · asking ${fmtC(h.sale.ask, 0)} (cut ${(100 * (1 - Math.exp(-(h.sale.k || 0)))).toFixed(2)}% a day)` : ""}<br>${h.bed ? `${h.bed} bedroom${h.bed > 1 ? "s" : ""}` : "Studio"} · ${QUAL_NAMES[h.q]}${rentTxt ? "<br>" + rentTxt : ""}${h.owed > 0 ? `<br>Behind on rent: ${fmtC(h.owed, 0)}` : ""}<br>Owner ${esc(ownerName(h) || DASH)}${h.occ >= 0 && h.occ !== h.ownerC ? ` · lives here ${esc(S.cit[h.occ].name)}` : ""}<br>Condition ${Math.round(h.cond)}${h.loan != null ? ` · mortgage left ${fmtC(S.loans[h.loan].bal, 0)}` : ""}${h.lastSale != null ? `<br>Last sold ${fmtC(h.lastSale, 0)} on day ${h.lastSaleDay}` : ""}`, e.clientX, e.clientY);
    cvMap.style.cursor = "pointer";
  } else { hideChartTip(); cvMap.style.cursor = ""; }
  drawMap();
});
cvMap.addEventListener("mouseleave", () => { ui.mapHover = null; hideChartTip(); drawMap(); });
cvMap.addEventListener("click", () => { if (ui.mapHover == null) return;
  if (typeof ui.mapHover === "string" && ui.mapHover[0] === "a") return;
  if (typeof ui.mapHover === "string") { const P = S.lots[+ui.mapHover.slice(1)].biz; if (P && P.occ >= 0) { hideChartTip(); showWorkersOf(P.occ); } return; }
  const h = S.houses[ui.mapHover]; const ci = h.occ >= 0 ? h.occ : h.ownerC; if (ci >= 0) { hideChartTip(); setTab("cit"); openDetail(ci + 1); } });
{
  const seg = document.getElementById("segMapLabel");
  const sync = () => seg.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === ui.mapLabel));
  seg.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; ui.mapLabel = b.dataset.v; lsSet("econ.mapLabel", ui.mapLabel); sync(); drawMap(); });
  sync();
}

let tab = lsGet("econ.tab") || "ind";
const TABLES = { ind: tInd, cit: tCit, home: tHome };
const activeTable = () => TABLES[tab] || null;
function setTab(t) {
  tab = t; lsSet("econ.tab", t);
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("on", b.dataset.tab === t));
  document.getElementById("hostInd").hidden = t !== "ind";
  document.getElementById("hostCit").hidden = t !== "cit";
  document.getElementById("hostHome").hidden = t !== "home";
  document.getElementById("hostMap").hidden = t !== "map";
  document.getElementById("tableBar").hidden = t === "map";
  if (t !== "cit") closeDetail();
  if (activeTable()) { activeTable().renderBody(); updateToolbar(); } else drawMap();
}
document.querySelectorAll(".tab").forEach(b => b.onclick = () => setTab(b.dataset.tab));
function updateToolbar() {
  const T = activeTable(); if (!T || T.shown == null) return;
  const noun = { ind: "businesses", cit: "citizens", home: "homes" }[tab];
  document.getElementById("count").textContent = T.shown === T.total ? `${T.total} ${noun}` : `Showing ${T.shown} of ${T.total} ${noun}`;
  document.getElementById("bClear").disabled = !T.anyFilter();
}
document.getElementById("bCols").onclick = e => { const r = e.target.getBoundingClientRect(); if (openPopEl) { closePop(); return; } activeTable()?.openColumns(r.left, r.bottom + 4); };
document.getElementById("bClear").onclick = () => activeTable().clearFilters();
function download(name, text) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
document.getElementById("bCsv").onclick = () => download(`econ-${{ ind: "businesses", cit: "citizens", home: "homes" }[tab]}-seed${S.seed}-day${S.day}.csv`, activeTable().csv().text);
function showWorkersOf(fi) { tCit.clearFilters(); tCit.setFilter("biz", { values: [S.firms[fi].name] }); setTab("cit"); }
function showOwnersOf(g) { tCit.clearFilters(); tCit.setFilter("owns", { values: [...new Set(S.firms[g].owners.map(o => ownsText(S.cit[o.ci])))] }); setTab("cit"); }

/* ---- Citizen detail ---- */
const detailEl = document.getElementById("detail");
function openDetail(id) { ui.detailId = id; detailEl.hidden = false; renderDetail(); tCit.renderBody(); }
function closeDetail() { ui.detailId = null; detailEl.hidden = true; hideChartTip(); if (tCit.tbody) tCit.renderBody(); }
document.getElementById("dClose").onclick = closeDetail;
document.addEventListener("keydown", e => { if (e.key === "Escape" && !detailEl.hidden && !openPopEl) closeDetail(); });
function lifeStatus(c) { return c.dead ? "Died" : isMinor(c) ? "Child" : c.retired ? "Retired" : c.job >= 0 || c.mm ? "Working" : "Unemployed"; }
let hhCache = { day: -1, size: null };
function householdText(c) {
  if (hhCache.day !== S.day || hhCache.n !== S.cit.length) { const sz = new Array(S.cit.length).fill(0); for (const x of S.live) sz[headOf(x).id - 1]++; hhCache = { day: S.day, n: S.cit.length, size: sz }; }
  const h = headOf(c), n = hhCache.size[h.id - 1];
  return (h === c ? "Own" : h.name) + ` · ${n}`;
}
// A fund in a line: its market maker's money in it, clients' money, what it owes, its fee.
function fundText(F) { const m = mgrOf(F); return `${F.name}: ${fmtC(Math.max(0, fundAssets(F)), 0)} (own ${fmtC(ownUnits(F) * navOf(F), 0)}, clients' ${fmtC(clientMoney(F), 0)}${bizLoanOf(F) ? `, borrowed ${fmtC(bizLoanOf(F), 0)}` : ""}) · fee ${(feeNow(m) * 100).toFixed(2)}% · spread ${(sprNow(m) * 100).toFixed(1)}%`; }
function familyText(c) {
  const kids = S.live.filter(x => x.par === c.id - 1).sort((a, b) => a.born - b.born), par = c.par >= 0 ? S.cit[c.par] : null;
  const parts = [`Age ${Math.floor(ageOf(c))}`, lifeStatus(c).toLowerCase()];
  if (par) parts.push(`parent ${par.name}${par.dead ? ` (died day ${fmtNum(par.died)})` : ""}`);
  if (c.with >= 0 && S.cit[c.with] !== par) parts.push(`lives with ${S.cit[c.with].name}`);
  if (kids.length) parts.push(`${kids.length} ${kids.length === 1 ? "child" : "children"}: ` + kids.map(k => `${k.name} (${Math.floor(ageOf(k))})`).join(", "));
  const dead = S.cit.filter(x => x.dead && x.par === c.id - 1).length; if (dead) parts.push(`${dead} died`);
  return parts.join(" · ");
}
// Detail tooltip: where their productivity comes from, and the industry's typical ceiling.
function prodTip(c) {
  const g = c.job >= 0 ? indOf(c) : c.lastG, yrs = c.exp[g] / 365;
  return `${c.job < 0 ? "Last worked in " : ""}${IND[g].ind}, vs a beginner there: ${yrs.toFixed(1)} years in it, ${c.classes} classes, talent ${c.talent.toFixed(2)}×. Masters here reach ~${(IND[g].top ** params.skillGap).toFixed(1)}×.`;
}
function renderDetail() {
  if (ui.detailId == null) return;
  const c = S.cit.find(x => x.id === ui.detailId); if (!c) { closeDetail(); return; }
  document.getElementById("dName").textContent = c.name;
  const hm = c.home >= 0 ? S.houses[c.home] : null;
  const dh = dwelling(c) >= 0 ? S.houses[dwelling(c)] : null;
  document.getElementById("dFam").textContent = familyText(c);
  document.getElementById("dSub").textContent = `Citizen #${c.id} · ` + (c.job < 0 ? (isMinor(c) ? "child" : c.retired ? `retired since day ${fmtNum(c.retiredDay)}` : `unemployed for ${c.idleDays} days`) : `works at ${S.firms[c.job].name}`) + (hm ? ` · ${homeStatus(c) === "Owns" ? "owns" : "rents"} ${address(hm)}` : dh ? ` · lives with family at ${address(dh)}` : " · homeless") + (c.hold.length ? ` · owns ${ownsText(c)}` : "") + (c.bkUntil > S.day ? ` · bankrupt, no mortgage until day ${fmtNum(c.bkUntil)}` : "");
  const stats = [["Cash", fmtC(c.cash)], ["Savings", fmtC(c.dep)], ["Net worth", fmtC(netWorth(c), 0)],
    ["In funds", stakesOf(c).length ? fmtC(stakeOf(c), 0) : DASH, "Their money in market makers' funds, at today's share prices."], ["Own shares", c.hold.length ? fmtC(shareValue(c), 0) : DASH, "Shares they hold themselves (founders and banks' owners), at today's share prices."], ["Homes owned", `${homesOf(c).length}${homesOf(c).length ? " · " + fmtC(homeValue(c), 0) : ""}`], ["Mortgage left", loanOf(c) ? fmtC(loanOf(c), 0) : DASH], ["Business loan", bizLoanOf(c) ? fmtC(bizLoanOf(c), 0) : DASH], ["Debt", owes(c) > 0 ? fmtC(owes(c), 0) + (c.rentDebt > 0 ? (c.debt > 0 ? ` · ${fmtC(c.rentDebt, 0)} rent` : " rent") : "") : c.rentClaim > 0 ? `Owed ${fmtC(c.rentClaim, 0)} rent` : DASH],
    ["Last paycheck", fmtC(c.lastPay)], ["Pay rate", c.job < 0 ? DASH : fmtC(hourly(c, S.firms[c.job])) + "/hr", "Their business's hourly rate × their productivity there."], [homeStatus(c) === "Rents" ? "Rent per month" : "Mortgage per month", hm ? fmtC(housingCost(c), 0) : DASH], ["Productivity", prodShown(c).toFixed(2) + "×", prodTip(c)],
    ["Last dividend", fmtC(c.lastDiv)], ["Plans to retire at", inWorkforce(c) && c.planAge != null ? `${c.planAge}` : DASH, "When a year of free time beats a year's pay as age slows them (plus any pension it adds). They save toward it and retire then if their money and pension cover their essentials and housing for life; otherwise they put it off a year."], ["Pension per year", c.pens.length ? fmtC(penYear(c), 0) : DASH, "Earned so far from businesses with a pension; paid monthly once retired."], ["Retirement savings", c.ra > 0 ? fmtC(raValue(c), 0) : DASH, "Their retirement account at today's share prices; locked until they retire."]];
  if (c.mm && c.mmF != null) { const F = S.cit[c.mmF], own = ownUnits(F) * navOf(F);
    stats.push(["Fund they run", fmtC(Math.max(0, fundAssets(F)), 0), "Their fund's money (in bank savings) and shares at today's prices, less what it owes."], ["Their own / clients'", `${fmtC(own, 0)} / ${fmtC(clientMoney(F), 0)}`, `${S.cit.filter(p => p !== c && stakeIn(p, F)).length} clients.`], ["Borrowed", bizLoanOf(F) ? fmtC(bizLoanOf(F), 0) : DASH, "What the fund owes banks."], ["Fee · spread", `${(feeNow(c) * 100).toFixed(2)}% · ${(sprNow(c) * 100).toFixed(1)}%`, "Yearly fee on clients' money, and how far under and over its own price for a share it bids and offers (each learned for its own profit)."]); }
  document.getElementById("dStats").innerHTML = stats.map(([k, v, t]) => `<div><div class="k"${t ? ` data-tip="${esc(t)}"` : ""}>${k}</div><div class="v">${v}</div></div>`).join("");
  document.getElementById("dWants").innerHTML = IND.map((g, i) => g.w === 0 ? "" : `<div class="want-row"><span class="nm">${esc(g.wantLabel || g.good)}</span><span class="bar"><i style="width:${Math.min(100, c.want[i]).toFixed(1)}%"></i></span><span class="n">${Math.round(c.want[i])}</span></div>`).join("");
  document.getElementById("dHold").innerHTML = c.hold.length || stakesOf(c).length ? stakesOf(c).map(s => { const F = S.cit[s.m];
    return `<div><span>${esc(F.name)}</span><span class="d">${F.U > 0 ? (100 * s.u / F.U).toFixed(1) : 0}% of it${s.out > 0 ? " · asked back" : ""}</span><span>${fmtC(s.u * navOf(F), 0)}</span></div>`; }).join("") + c.hold.slice().sort((a, b) => S.firms[b.f].sp * b.shares - S.firms[a.f].sp * a.shares).map(h => { const f = S.firms[h.f];
    return `<div><span>${esc(f.name)}</span><span class="d">${fmtNum(h.shares)} of ${fmtNum(f.shares)} · ${stakePct(f, h.shares)}%</span><span>${fmtC(f.sp * h.shares)}</span></div>`; }).join("") : `<div><span class="d">${DASH}</span></div>`;
  document.getElementById("dBuys").innerHTML = c.log.length ? c.log.map(b => `<div><span class="d">Day ${b.day}</span><span>${esc(IND[b.g].good)}${b.f != null ? ` <span class="d">(${esc(S.firms[b.f].name)})</span>` : ""}</span><span>${fmtC(b.p)}</span></div>`).join("") : `<div><span class="d">${DASH}</span></div>`;
  drawCitizen(c);
}

/* =============================================================================
   TILES, RENDER LOOP, RUN CONTROLS
   ========================================================================== */
const TILES = [
  ["day", "Day", "Days simulated so far."],
];
document.getElementById("tiles").innerHTML = TILES.map(([k, l, t]) => `<div class="tile" data-tip="${esc(t)}"><div class="k">${l}</div><div class="v" id="tile-${k}"></div></div>`).join("");
function renderTiles() {
  const el = document.getElementById("tile-day"); el.textContent = fmtNum(S.day); el.className = "v";
}

/* =============================================================================
   GRAPH SECTIONS, HIDE AND DELETE (Nathan, 2026-12-06: "organize all the graphs into sections ... add a way to both hide and
   permanently delete a graph. A hidden graph should be able to be brought back in the settings menu.")
   Each graph is one .sec cell; sections are full-row headings in #mid-card's 5-column grid. Hidden and deleted graphs are kept in
   localStorage ("econ.graphs") and skipped when drawing. Deleted ones never come back; hidden ones are listed under Settings.
   ========================================================================== */
const graphState = Object.assign({ hidden: [], deleted: [], log: [], collapsed: [], pinned: [] }, lsGet("econ.graphs") || {});
for (const k of ["collapsed", "pinned"]) if (!Array.isArray(graphState[k])) graphState[k] = [];
// Drag-reordered graphs (Nathan, 2026-12-09): graphState.order[section title] = graph ids in the saved order; Pinned uses graphState.pinned.
if (!graphState.order || typeof graphState.order !== "object" || Array.isArray(graphState.order)) graphState.order = {};
{ // Price graphs were once named by their place in the industry list ("price4"); they are named by industry now, so a
  // saved pin, hide or log setting still finds its graph when industries are added or removed.
  const OLD = ["farm", "util", null, "health", "tex", "transit", "rest", "mfg", "edu", "ent", "repair"];
  const ren = id => { const m = /^price(\d+)$/.exec(id); return m && OLD[+m[1]] ? "price-" + OLD[+m[1]] : id; };
  for (const k of ["hidden", "deleted", "log", "pinned"]) if (Array.isArray(graphState[k])) graphState[k] = graphState[k].map(ren);
}
function graphShown(id) { return !graphState.hidden.includes(id) && !graphState.deleted.includes(id); }
const cvSec = id => document.getElementById(id).closest(".sec");
const GRAPHS = [
  ...PANELS.map(P => ({ id: P.id, sec: P.cv.closest(".sec"), draw: null })),   // drawn together by drawPrices
  ...[["money", "cvMoney", drawMoney], ["rich", "cvHist", drawHist], ["save", "cvSave", drawSave], ["vel", "cvVel", drawVel], ["index", "cvIndex", drawIndex],
    ["cpi", "cvCpi", drawCpi], ["bizMv", "cvBizMv", drawBizMv], ["bizTr", "cvBizTr", drawBizTr], ["bigMac", "cvBigMac", drawBigMac], ["gdp", "cvGdp", () => drawGdpChart(cvGdp, "total")],
    ["gdpPc", "cvGdpPc", () => drawGdpChart(cvGdpPc, "pc")], ["tech", "cvTech", drawTech], ["rate", "cvRate", drawRate], ["worth", "cvWorth", drawWorth],
    ["workers", "cvWorkers", drawWorkers], ["wages", "cvWages", drawWages]].map(([id, cv, draw]) => ({ id, sec: cvSec(cv), draw })),
  ...MINIS.map(m => ({ id: "m_" + m.id, sec: m.cv.closest(".sec"), draw: () => drawMiniTip(m) })),
];
for (const g of GRAPHS) { g.title = g.sec.querySelector(".sec-h b").textContent; g.sec.dataset.graph = g.id; }
// Graphs with long legends or many labels take two of the five columns, so the plot itself isn't squeezed (Nathan, 2026-12-06).
const WIDE_GRAPHS = ["money", "m_msupply", "tech", "worth", "bizMv", "bizTr", "m_retsave", "m_retinc", "m_births", "m_ages", "m_capital", "m_gini"];
for (const g of GRAPHS) if (WIDE_GRAPHS.includes(g.id)) g.sec.classList.add("g-wide");
const GRAPH_SECTIONS = [
  ["Goods & services prices", PANELS.slice(0, 10).map(P => P.id)],
  ["Housing", ["homePrice", "bldPrice", "rent", "ratio", "m_homes", "m_own", "m_homeless"]],
  ["Cost of living", ["cpi", "m_infl", "bigMac"]],
  ["Money & banking", ["money", "save", "vel", "rate", "m_msupply"]],
  ["Stock market", ["index", "bizMv", "bizTr", "m_mm", "m_mmFund", "m_fundBS"]],
  ["Output & growth", ["gdp", "gdpPc", "m_techAll", "tech", "m_capital"]],
  ["Businesses & jobs", ["m_firms", "m_unemp", "m_tenure", "workers", "wages", "m_bk"]],
  ["Wealth & inequality", ["rich", "worth", "m_top10", "m_gini"]],
  ["People & retirement", ["m_pop", "m_births", "m_ages", "m_retsave", "m_retinc"]],
];
{
  const card = document.getElementById("mid-card"), byId = Object.fromEntries(GRAPHS.map(g => [g.id, g])), placed = new Set();
  // Each graph's settings wheel (Nathan, 2026-12-06): one gear in its top-right corner opens Full screen, Pin to top, Log scale, Hide and Delete.
  const ic = d => `<svg viewBox="0 0 16 16">${d}</svg>`;
  const acts = `<span class="g-acts"><button type="button" class="g-btn g-gear" data-act="menu" data-tip="Graph settings" aria-label="Graph settings" aria-haspopup="menu">`
    + `<svg viewBox="0 0 24 24" style="stroke-width:1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>`
    + `<span class="g-menu" role="menu" hidden>`
    + `<button type="button" class="g-mi" data-act="full" role="menuitem">${ic('<path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/>')}<span class="g-full-l">Full screen</span></button>`
    + `<button type="button" class="g-mi" data-act="pin" role="menuitem">${ic('<path d="M6 2h4M7 2v4.5L4.5 9h7L9 6.5V2M8 9v5"/>')}<span class="g-pin-l">Pin to top</span></button>`
    + `<button type="button" class="g-mi g-log" data-act="log" role="menuitem">${ic('<path d="M2 14V2M2 14h12M4 12c3 0 4-2 5-4s2-5 5-5"/>')}<span class="g-log-l">Log scale</span></button>`
    + `<button type="button" class="g-mi" data-act="hide" role="menuitem">${ic('<path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/><path d="M2.5 13.5l11-11"/>')}Hide</button>`
    + `<button type="button" class="g-mi" data-act="del" role="menuitem">${ic('<path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.8 6.5v5M9.2 6.5v5"/>')}Delete</button>`
    + `</span></span>`;
  for (const g of GRAPHS) g.sec.insertAdjacentHTML("beforeend", acts);
  const sections = GRAPH_SECTIONS.map(([title, ids]) => ({ title, graphs: ids.map(id => { placed.add(id); return byId[id]; }) }));
  // A graph listed in two sections belongs to the later one (the first list slices PANELS, which reaches into the housing graphs).
  sections.forEach((s, i) => { s.graphs = s.graphs.filter(g => !sections.slice(i + 1).some(t => t.graphs.includes(g))); });
  for (const g of GRAPHS) if (!placed.has(g.id)) sections[sections.length - 1].graphs.push(g);   // a graph added later and not listed above
  // Pinned (Nathan, 2026-12-06): graphs pinned from their settings wheel move to this section at the top, in the order pinned.
  sections.unshift({ title: "Pinned", pinned: true, graphs: [] });
  for (const s of sections) {
    // Each section collapses on its own (Nathan, 2026-12-06): click its title band; remembered with the other graph settings.
    s.head = document.createElement("button"); s.head.type = "button"; s.head.className = "g-sec-h";
    s.head.innerHTML = `<svg class="g-chev" viewBox="0 0 16 16"><path d="M4 6l4 4 4-4"/></svg><span>${esc(s.title)}</span><span class="g-sec-n"></span>`;
    s.head.addEventListener("click", () => { const c = graphState.collapsed; graphState.collapsed = c.includes(s.title) ? c.filter(x => x !== s.title) : [...c, s.title]; tip.classList.remove("show"); hideChartTip(); applyGraphs(); });
    card.appendChild(s.head);
    for (const g of s.graphs) card.appendChild(g.sec);
  }
  card.querySelectorAll(":scope > .row2").forEach(r => r.remove());
  var chartsBar = card.querySelector(":scope > .charts-bar");
  var graphSections = sections, graphById = byId;
  card.addEventListener("click", e => {
    const b = e.target.closest(".g-btn, .g-mi"); if (!b) return;
    const sec = b.closest(".sec"), id = sec.dataset.graph, act = b.dataset.act;
    if (act === "menu") { const m = sec.querySelector(".g-menu"), open = m.hidden; closeGraphMenus(); m.hidden = !open; sec.classList.toggle("menu-open", open); return; }
    closeGraphMenus();
    if (act === "full") { setFullGraph(sec.classList.contains("g-full") ? null : sec); return; }
    if (act === "pin") { graphState.pinned = graphState.pinned.includes(id) ? graphState.pinned.filter(x => x !== id) : [...graphState.pinned, id]; tip.classList.remove("show"); hideChartTip(); applyGraphs(); return; }
    if (act === "log") { graphState.log = graphState.log.includes(id) ? graphState.log.filter(x => x !== id) : [...graphState.log, id]; applyGraphs(); return; }
    if (act === "del" && !confirm("Delete this graph? It won't come back.")) return;
    if (sec.classList.contains("g-full")) setFullGraph(null);
    graphState[act === "del" ? "deleted" : "hidden"].push(id);
    tip.classList.remove("show"); hideChartTip(); applyGraphs();
  });
  document.addEventListener("click", e => { if (!e.target.closest(".g-acts")) closeGraphMenus(); });
  document.addEventListener("keydown", e => { if (e.key !== "Escape") return; if (document.querySelector(".g-menu:not([hidden])")) closeGraphMenus(); else setFullGraph(null); });
}
function closeGraphMenus() { document.querySelectorAll(".g-menu:not([hidden])").forEach(m => { m.hidden = true; m.closest(".sec").classList.remove("menu-open"); }); }
// Full screen: one graph fills the window over a dimmed page until Esc, a click outside it, or its menu's "Exit full screen".
var fullBackdrop = document.body.appendChild(Object.assign(document.createElement("div"), { className: "g-backdrop", hidden: true }));
fullBackdrop.addEventListener("click", () => setFullGraph(null));
function setFullGraph(sec) {
  const cur = document.querySelector("#mid-card > .sec.g-full");
  if (cur === sec) return;
  if (cur) { cur.classList.remove("g-full"); cur.querySelector(".g-full-l").textContent = "Full screen"; }
  if (sec) { sec.classList.add("g-full"); sec.querySelector(".g-full-l").textContent = "Exit full screen"; }
  fullBackdrop.hidden = !sec; document.body.classList.toggle("graph-full", !!sec);
  tip.classList.remove("show"); hideChartTip(); dirty = true;
}
function applyGraphs() {
  graphState.hidden = [...new Set(graphState.hidden)].filter(id => !graphState.deleted.includes(id));
  graphState.deleted = [...new Set(graphState.deleted)];
  lsSet("econ.graphs", graphState);
  ui.logIds = graphState.log.slice();
  for (const g of GRAPHS) { g.sec.hidden = !graphShown(g.id); const on = graphState.log.includes(g.id); g.sec.classList.toggle("log-on", on); g.sec.querySelector(".g-log-l").textContent = on ? "Log scale: on" : "Log scale: off"; }
  // Saved pins are kept even when this version has no graph by that id (a graph renamed or not built yet), so a deploy
  // never drops them; only the ones that exist are shown.
  graphState.pinned = [...new Set(graphState.pinned)].filter(id => !graphState.deleted.includes(id));
  const pins = graphState.pinned.filter(id => graphById[id]);
  const order = [];
  for (const s of graphSections) {
    s.cur = s.pinned ? pins.map(id => graphById[id]) : orderedSection(s).filter(g => !pins.includes(g.id));
    order.push(s.head, ...s.cur.map(g => g.sec));
  }
  if (order.some((n, i) => n.previousElementSibling !== (i ? order[i - 1] : chartsBar))) chartsBar.after(...order);
  for (const g of GRAPHS) g.sec.querySelector(".g-pin-l").textContent = graphState.pinned.includes(g.id) ? "Unpin" : "Pin to top";
  for (const s of graphSections) {
    const shown = s.cur.filter(g => graphShown(g.id)), shut = graphState.collapsed.includes(s.title);
    s.head.hidden = !shown.length; s.head.classList.toggle("shut", shut); s.head.setAttribute("aria-expanded", String(!shut));
    s.head.querySelector(".g-sec-n").textContent = shut ? `${shown.length} graph${shown.length === 1 ? "" : "s"}` : "";
    if (shut) for (const g of s.cur) g.sec.hidden = true;
  }
  const el = document.getElementById("hiddenGraphs"), hid = GRAPHS.filter(g => graphState.hidden.includes(g.id));
  el.innerHTML = `<div class="hg-h"><b>Hidden graphs</b><span class="spacer"></span>${hid.length > 1 ? `<button class="btn sm" data-show="all">Show all</button>` : ""}</div>`
    + (hid.length ? hid.map(g => `<div class="hg-row"><span>${esc(g.title)}</span><button class="btn sm" data-show="${g.id}">Show</button></div>`).join("")
      : `<div class="hg-none">None. Use a graph's settings wheel (top right) to hide it.</div>`);
  dirty = true;
}
/* Drag to reorder (Nathan, 2026-12-09): grab a graph by its title row and move it within its own section (Pinned included);
   it can never leave that section. Saved: graphState.pinned for Pinned, graphState.order[title] for the others. */
function orderedSection(s) {   // a section's graphs in saved order; ids not saved (new graphs) follow in code order, unknown saved ids are skipped
  const own = new Set(s.graphs.map(g => g.id)), saved = [...new Set(graphState.order[s.title] || [])].filter(id => own.has(id));
  const seen = new Set(saved);
  return [...saved.map(id => graphById[id]), ...s.graphs.filter(g => !seen.has(g.id))];
}
function graphSectionOf(id) { return graphState.pinned.includes(id) ? graphSections[0] : graphSections.find(s => !s.pinned && s.graphs.some(g => g.id === id)); }
// Move graph `id` to just before graph `beforeId` (null = end of its section). Refused (false) when the two are in different sections.
function reorderGraph(id, beforeId) {
  const s = graphSectionOf(id);
  if (!s || id === beforeId || (beforeId && graphSectionOf(beforeId) !== s)) return false;
  if (s.pinned) {
    const ids = graphState.pinned.filter(x => x !== id), i = beforeId ? ids.indexOf(beforeId) : -1;
    ids.splice(i < 0 ? ids.length : i, 0, id); graphState.pinned = ids;
  } else {
    const ids = orderedSection(s).map(g => g.id).filter(x => x !== id), i = beforeId ? ids.indexOf(beforeId) : -1;
    ids.splice(i < 0 ? ids.length : i, 0, id); graphState.order[s.title] = ids;
  }
  applyGraphs(); return true;
}
{
  const card = document.getElementById("mid-card");
  let drag = null;
  const shownSecs = (s, skip) => s.cur.filter(g => g.id !== skip && graphShown(g.id) && !g.sec.hidden).map(g => g.sec);
  const endDrag = () => { document.body.classList.remove("g-dragging"); if (drag) drag.sec.classList.remove("g-drag-ph"); drag = null; };
  card.addEventListener("pointerdown", e => {
    if (e.button !== 0 || e.pointerType === "touch" || drag) return;
    const h = e.target.closest(".sec-h"), sec = h && h.closest("#mid-card > .sec");
    if (!sec || e.target.closest("button, input, select, a, .g-acts") || sec.classList.contains("g-full")) return;
    const s = graphSectionOf(sec.dataset.graph); if (!s) return;
    const next = shownSecs(s, sec.dataset.graph).find(x => sec.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING);
    drag = { sec, id: sec.dataset.graph, s, x: e.clientX, y: e.clientY, on: false, origNext: next || null, before: next ? next.dataset.graph : null };
  });
  document.addEventListener("pointermove", e => {
    if (!drag) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.on = true; drag.sec.classList.add("g-drag-ph"); document.body.classList.add("g-dragging"); closeGraphMenus(); tip.classList.remove("show"); hideChartTip();
    }
    const others = shownSecs(drag.s, drag.id), all = [...others, drag.sec], rs = all.map(x => x.getBoundingClientRect());
    const inside = rs.some(r => e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom);
    const x0 = Math.min(...rs.map(r => r.left)), x1 = Math.max(...rs.map(r => r.right)), y0 = Math.min(...rs.map(r => r.top)), y1 = Math.max(...rs.map(r => r.bottom));
    if (e.clientX < x0 || e.clientX > x1 || e.clientY < y0 || e.clientY > y1) {   // outside its section: show it back where it started
      drag.before = drag.origNext ? drag.origNext.dataset.graph : null; drag.out = true;
      if (drag.sec.nextElementSibling !== drag.origNext && drag.origNext) drag.origNext.before(drag.sec);
      else if (!drag.origNext) others.length ? others[others.length - 1].after(drag.sec) : 0;
      return;
    }
    drag.out = false;
    if (!inside || !others.length) return;   // in a gap between graphs: keep the current spot
    const i = others.findIndex(x => { const r = x.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
    if (i < 0) return;   // over the placeholder itself
    const r = others[i].getBoundingClientRect(), after = e.clientX > r.left + r.width / 2;
    const tgt = after ? others[i + 1] || null : others[i];
    if (tgt) tgt.before(drag.sec); else others[others.length - 1].after(drag.sec);
    drag.before = tgt ? tgt.dataset.graph : null;
  });
  const finish = commit => {
    if (!drag) return; const d = drag, on = d.on; endDrag();
    if (on && commit && !d.out && d.before !== (d.origNext ? d.origNext.dataset.graph : null)) reorderGraph(d.id, d.before); else if (on) applyGraphs();   // applyGraphs puts the DOM back in saved order
  };
  document.addEventListener("pointerup", () => finish(true));
  document.addEventListener("pointercancel", () => finish(false));
  document.addEventListener("keydown", e => { if (e.key === "Escape" && drag && drag.on) finish(false); });
}
document.getElementById("hiddenGraphs").addEventListener("click", e => {
  const b = e.target.closest("[data-show]"); if (!b) return;
  graphState.hidden = b.dataset.show === "all" ? [] : graphState.hidden.filter(id => id !== b.dataset.show);
  applyGraphs();
});
function drawGraphs() {
  if (GRAPHS.some(g => !g.draw && graphShown(g.id) && !g.sec.hidden)) drawPrices();   // any shown price-style chart (goods, home price, rent...), wherever it sits
  for (const g of GRAPHS) if (g.draw && graphShown(g.id) && !g.sec.hidden) g.draw();
}

let dirty = true, lastTable = 0;
applyGraphs();
function renderAll(forceTables) {
  renderTiles(); disUI(); drawGraphs();
  const now = performance.now();
  if (forceTables || now - lastTable > 250) { if (activeTable()) activeTable().renderBody(); else drawMap(); renderDetail(); lastTable = now; }
}

// playing: false, "slow" (at the traffic's pace, the cars shown) or "fast" (days as fast as they can be worked out).
let playing = false;
const bPlay = document.getElementById("bPlay"), bSlow = document.getElementById("bSlow");
function setPlaying(p) {
  if (p === "slow" && playing !== "slow") {   // to the map's Traffic view, the current morning from 6:30
    if (tab !== "map") setTab("map");
    if (ui.mapLabel !== "traffic") document.querySelector('#segMapLabel button[data-v="traffic"]').click();
    cvMap.scrollIntoView({ block: "nearest" }); startReplay();
  }
  if (!p && playing === "fast") { startReplay(); rp.t = MAP_PAUSE_T; }   // paused after playing fast: the latest morning, at the rush
  playing = p; slowReady = false;
  bPlay.textContent = p === "fast" ? "❚❚ Pause" : "⏩ Play fast"; bSlow.textContent = p === "slow" ? "❚❚ Pause" : "▶ Play slow";
  bPlay.classList.toggle("primary", p !== "slow"); bSlow.classList.toggle("primary", p === "slow");
}
// Playing runs days as fast as the computer allows. A day of a town this size takes about a second to work out, so it
// is worked out in steps (tickSteps): each frame runs steps for ~FRAME_TICK_MS and then lets the page draw and respond.
// The page is redrawn when a day is done, never from a half-done day (dayGen: the day in progress). Hovering the map, a
// table or a citizen waits for the day to finish (finishDay below); a click or key finishes it first, then acts.
const FRAME_TICK_MS = 50;
let dayGen = null;
function finishDay() { if (!dayGen) return; const g = dayGen; dayGen = null; while (!g.next().done); dirty = true; if (playing === "slow") slowReady = true; }
// Playing slow, the next day is worked out in the background while the cars of the last one drive (rp); it is shown
// (slowReady: worked out, not yet drawn) once they've all arrived, and its own morning starts.
let slowReady = false, lastFrame = performance.now();
function frame() {
  requestAnimationFrame(frame);   // first, so a drawing error never stops the clock
  const now = performance.now(), dt = Math.min(0.25, (now - lastFrame) / 1000); lastFrame = now;
  if (playing === "slow" && rp) rp.t += dt * MAP_SPEED;
  if ((playing && !slowReady) || dayGen) {
    const t0 = performance.now();
    if (!dayGen) dayGen = tickSteps();
    while (performance.now() - t0 < FRAME_TICK_MS) if (dayGen.next().done) { dayGen = null; dirty = true; if (playing === "slow") slowReady = true; break; }   // at most one day a frame, so each is drawn
  }
  if (playing === "slow" && slowReady && rp && rp.t >= rp.end) { slowReady = false; startReplay(); }   // the cars have arrived: on to the day worked out meanwhile
  if (dirty && !dayGen && !slowReady) { dirty = false; try { renderAll(false); } catch (e) { console.error(e); } }
  else if (tab === "map" && ui.mapLabel === "traffic" && playing === "slow") { try { drawMap(); } catch (e) { console.error(e); } }   // (the cars move)
}
for (const ev of ["mousedown", "click", "keydown", "input", "change", "wheel"]) window.addEventListener(ev, e => { if (ev !== "wheel" || e.target.closest && e.target.closest("canvas")) finishDay(); }, true);
for (const ev of ["mousemove", "mouseleave", "mouseover"]) window.addEventListener(ev, e => {
  if (dayGen && e.target.closest && e.target.closest("#cvMap, #detail, table, .tbl, #hostInd, #hostCit, #hostHome")) e.stopImmediatePropagation();
}, true);

// Every start is a new town: a random seed unless one is given (the self-test passes its own).
function reset(seed) {
  dayGen = null;   // (a half-done day of the old town is dropped)
  seed = seed == null ? 1 + Math.floor(Math.random() * 99999) : Math.max(1, Math.floor(+seed || 1));
  newSim(seed); closePop(); renderAll(true);
}
bPlay.onclick = () => setPlaying(playing === "fast" ? false : "fast");
bSlow.onclick = () => setPlaying(playing === "slow" ? false : "slow");
document.getElementById("bReset").onclick = () => { setPlaying(false); reset(); };
document.addEventListener("keydown", e => {
  if (e.code === "Space" && !e.target.closest("input,select,textarea,button")) { e.preventDefault(); setPlaying(playing ? false : "fast"); }
});
for (const [id, key] of [["segPriceMode", "priceMode"], ["segRange", "range"]]) {
  const seg = document.getElementById(id);
  const sync = () => seg.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === ui[key]));
  seg.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; ui[key] = b.dataset.v; lsSet("econ." + key, ui[key]); sync(); renderAll(false); });
  sync();
}
new ResizeObserver(() => { dirty = true; }).observe(document.querySelector(".grid"));

/* =============================================================================
   BOOT (+ optional headless self-test via #selftest, or #run=N to pre-advance)
   ========================================================================== */
reset();
setTab(tab);
const tabH = /tab=(\w+)/.exec(location.hash); if (tabH) setTab(tabH[1]);   // #tab=map opens that tab (for screenshots)
const runN = /run=(\d+)/.exec(location.hash); if (runN) { for (let i = 0; i < +runN[1]; i++) tick(); renderAll(true); }
if (location.hash.includes("settings")) toggleSettings(true);
requestAnimationFrame(frame);

if (location.hash.includes("selftest")) { const s = document.createElement("script"); s.src = "selftest.js"; document.body.appendChild(s); }
