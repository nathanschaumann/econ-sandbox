# Decisions — Econ Sandbox

- **2026-11-28 · Daily budget, not "buy while you can afford it".** The spec's first rule (buy one unit
  whenever affordable) let money pile up with satisfied citizens and drove every price to $0.01 by
  ~day 1,500. Now: each citizen spreads cash over the days to payday; essentials may go over budget.
- **2026-11-28 · Extras' wants grow with spare cash** (up to 5× for someone holding 10+ weeks of
  essentials). Without it, savers hoard and prices deflate to the cent floor.
- **2026-11-28 · Unsold stock spoils 30%/day; price drops when more than a day's output is left over.**
  Stops stock piling up forever and makes price respond to oversupply.
- **2026-11-28 · An industry with no workers attracts joiners** with its cash on hand plus a week of
  output if people are being turned away. Otherwise an emptied industry never recovers.
- **2026-11-28 · Prices are small multiples (one panel per industry), not one 10-line chart.** Ten
  colors can't be told apart; "% of start" puts them on a shared scale.
- **2026-11-28 · Slider value badges always show** (house style hides them until touched), because
  every slider already has a live value in a sandbox.

## 2026-11-28 — Business owners
- Each industry has 100 shares owned by random citizens ("Industry owners" slider, default 3, applies on reset; random stakes, at least 1 share each).
- On payday the payout (cash minus "Kept back") is split: "Owners' cut" (default 20%) to owners by shares, the rest to workers by skill. A business with no workers pays nothing.
- Cash a business keeps is not given to owners; it shows in their net worth as "Shares value" (business cash × their stake). Why: Nathan's rule — kept cash still belongs to the owners, as shares, not as cash.
- Inequality and the "Citizens by net worth" chart use net worth (cash + shares value).
