# 1-Page Spec — Econ Sandbox

## What it does
A local, single-file market you can watch and poke at: 100 citizens earn wages in 10 industries,
spend on what they want most, and prices move with supply and demand.

## Data model / core logic
- **Money:** USD. 100 citizens × $100.00 = $10,000, the whole money supply. Firms start at $0.
  No money is created or destroyed (v1), so every dollar is always somewhere you can see.
- **One tick = one day.** Payday every 7 days.
- **The 10 industries** (one firm each, PROVISIONAL), each making one good:

| # | Industry | Good | Kind | Want grows |
|---|---|---|---|---|
| 1 | Farming | Groceries | Essential | Fast (daily) |
| 2 | Utilities | Power & water | Essential | Fast |
| 3 | Construction | Housing (rent-nights) | Essential | Fast |
| 4 | Healthcare | Doctor visits | Essential, random spikes | When sick |
| 5 | Textiles | Clothing | Basic | Slow |
| 6 | Transit | Rides | Basic | Medium |
| 7 | Restaurants | Meals out | Comfort | Medium |
| 8 | Manufacturing | Household goods | Comfort | Slow |
| 9 | Education | Classes | Investment (raises the buyer's productivity) | Slow |
| 10 | Entertainment | Shows & games | Luxury | Medium |

- **Workers:** everyone has a job; start ~10 per industry. Each worker makes a set number of
  units per day (differs by industry). On payday a firm keeps 10% of its cash as a buffer and
  splits the rest equally among its workers (so wages = that industry's sales).
- **Job switching:** each day ~2% of workers compare industry wages and move if another pays 20%+ more.
- **Wants:** each citizen has a 0–100 want meter per good, rising daily at the good's rate ×
  a personal taste (random 0.5–1.5). Each day they buy, most-urgent first (essentials weighted
  up), one unit per good while they can afford it. Unmet essentials lower their wellbeing.
- **Prices:** start $1–$8 by good. Each day: sold out → price +3%; more than 3 days of stock
  unsold → price −3%.
- **Randomness:** seeded, so the same seed replays the same run.
- **Known-tricky bits:** deadlock on day 1 (firms have no cash until people buy — fine, since
  citizens spend first and payday comes on day 7); price spirals; one industry eating all the workers.

## Layout skeleton (desktop, no-scroll)
- **Left:** play / pause / step / ×100 fast-forward / reset, seed, sliders (price-adjust speed,
  job-switch rate, buffer %, want growth, payday interval).
- **Middle:** charts — prices over time, wealth spread (histogram + inequality score),
  workers and weekly wage per industry.
- **Right:** tabs for Industries table and Citizens table (full house-style table); clicking a
  citizen shows their cash history, wants and recent purchases.

## Structural decisions to LOCK
- [ ] Closed money supply (no bank, no taxes, no money printing) in v1
- [ ] One firm per industry (no competition between firms) — PROVISIONAL
- [ ] Wages = firm's sales split among workers (no fixed salaries) — PROVISIONAL
- [ ] No unemployment in v1

## Out of scope / later
Banks and loans, government and taxes, competing firms, owners and profits, firms buying from
each other, CSV export of whole runs.

## Ship target
- Repo: `~/Claude Projects Github/Games/econ-sandbox` (local only; open `index.html` in Chrome, no server or deploy)
