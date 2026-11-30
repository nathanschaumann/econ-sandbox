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

## 2026-11-29 — Experience, hiring, settings menu
- Experience counts per industry (days worked there, kept if you leave and come back). (The flat 1-year formula and the Experience bonus setting were replaced; see "Skill ceilings per industry" below.)
- Pay is split by productivity; workers compare what they'd earn as a newcomer elsewhere.
- Hiring: an industry takes applicants only when it turned shoppers away (openings = shoppers turned away ÷ output per worker) or has nobody, at most 3 a day, most productive first. Rejected applicants are counted.
- RICH_CAP raised 5 → 20. Why: with owners collecting dividends, cash piled up with a few owners and prices sank to the floor; letting the very rich want more extras keeps that money moving. Healthcare can still sit near $0.01 for a while when it's overstaffed and other industries aren't hiring.
- Sliders live behind a Settings menu (top right); its button shows how many are changed from default.

## 2026-11-29 — Realistic healthcare demand
- Checkups: doctor-visit want now grows on its own (rate 0.14), about 1 checkup a person a year.
- Sickness default 3%/day → 0.5%/day (about 2 sick visits a year). Why: Nathan asked for realism; checkups + sickness ≈ 3 visits/person/year, roughly the US average. Slider stops now 0–5%.
- A visit now takes much more work (0.12 per worker-day, was 0.8) and starts at $40, so Healthcare needs ~8 workers in steady demand instead of 1–2. Why: with so few workers, one extra worker meant a big glut and the price sat at $0.01.

## 2026-11-29 — Spoilage per industry
- Unsold stock lost per day: Groceries 15%, Clothing and Household goods 2%, everything else 100% (services; Housing and Power count as sold by the day). Replaces one 30% rate. Why: Nathan pointed out a doctor visit doesn't "spoil" like food; unused service time is simply lost.
- Services' prices drop when 20%+ of the day's capacity goes unused (they can't build stock). A part-finished unit carries over so small industries can still sell.
- "Turned away" now counts only shoppers who could have paid. Why: otherwise a price nobody can afford kept rising forever (Healthcare hit the $10,000 cap).

## 2026-11-29 — Layoffs and unemployment
- An industry with unsold output (the same test that lowers its price) for "Layoffs after" days in a row (default 7; off/3/7/14/30) lets its least productive worker go, keeping at least one.
- Unemployed citizens earn nothing, spend savings, and apply to one random industry every day; they're hired only into openings, most productive first. No unemployment benefits.
- Result over 6 seeds × 5,000 days: no days at the $0.01 floor; ~100 layoffs per run; unemployment is usually 0–1 people, peaking at 3–7.

## 2026-11-29 — Competing businesses
- Each industry starts with one founding business ("<Industry> Co.", randomly owned as before) and can hold up to 5.
- Startups: anyone earning under half the average weekly wage (or unemployed) for "Start a business after" days in a row (default 30; off/14/30/60/90) opens a business in the industry turning away the most shoppers. They own 100% and start at the industry's average price. At most one a day. No startup cost.
- Shoppers buy from the cheapest business with stock; when all are sold out, each business they could have paid counts them as turned away. Each business sets its own price; industry price on charts = output-weighted average.
- A business with no workers closes (cash paid to its owners as a final dividend) unless it's the last one in its industry. An idle business that nobody could pay cuts its price, so a dead industry can come back.
- Result over 6 seeds × 5,000 days: about 40–45 businesses open at a time, ~600 startups and ~600 closures per run (lots of churn), no $0.01 days, inequality ~0.5 (down from ~0.6).

## 2026-11-29 — Startup cost
- Opening a business costs "Startup cost" (default $100; $0–$500) from the founder's cash, which becomes the business's starting cash (they still own it via shares). Founders must have the savings.
- Result over 6 seeds × 5,000 days: ~22–26 businesses open (was ~44), ~90 startups per run (was ~650). One seed had a stretch of $0.01 days (384 of 4,700).

## 2026-11-29 — Realistic 2026 US starting numbers (Nathan approved the suggestion list)
- Prices: Groceries $12/day, Power & water $5, Housing $30/day, Doctor visit $170, Clothing $40, Rides $10, Meals out $15, Household goods $25, Classes $100, Shows & games $15. Starting cash $10,000. Startup cost $5,000 (slider $0-$20k).
- Defaults: payday 14 days, owners' cut 30%, 10 owners per founding business.
- Output per worker set so every industry brings in about $66 per worker-day at those prices; starting jobs split by how much work each industry needs (Construction gets the most, because rent is the biggest expense). Everyone starts with a full year in their job.
- Spending rule replaced: daily budget = average income over the last 28 days + 0.5%/day of savings above a cushion of 120 days of essentials (was: spread all cash until payday). Why: with $10,000 each, spending savings down sent prices up ~3x in the first months; people now live on income and keep a rainy-day fund.
- "Rich" for extras is now cash vs 180 days of essentials (was 2 pay periods).
- Result over 4 seeds x 3,000 days: prices settle at ~0.5-1x the starting prices, wages ~$260-270/week, spending ~$380/person/week, inequality ~0.68, unemployment ~0.

## 2026-11-29 — Every worker knows every open job
- Wages were never fixed: each payday a business splits its sales (after its buffer and the owners' cut) among its workers, so a short-handed one already pays each worker more. The problem was that nobody noticed: job seekers looked at one random industry a day, so with Job-switch chance at 0.5% the only clinic sat empty for ~100 days and Doctor visits hit ~60x ($10,200).
- Nathan's rule: assume every worker always knows every available job. Each day every worker compares every business with openings (turning shoppers away, or nobody working) and applies to the best-paying one if it pays 20%+ more. Job-switch chance (default 2%/day) is now the daily chance a worker will switch for any raise at all, even $1. (A job-ads version was tried first and rejected.)
- Result over 4 runs x ~5.5 years: worst single-good price spike ~6x (was 60x); no $0.01 prices; wages ~$330-370/week; inequality ~0.58; about 4-5 job changes per person a year (high vs real life).

## 2026-11-29 — Businesses seek profit when pricing
- Owners and workers are both paid out of sales, so a business's profit = its sales revenue.
- Rules: turning shoppers away -> raise 3%/day; lots left over -> cut 3%/day (as before). New: a little left over (the old "no change" zone where Groceries sat at $14.76) -> test cuts 3%/day, compare each week's sales with the week before, undo the week and hold 4 weeks once a cut loses money.
- Tried and rejected: full two-way price testing (also testing higher prices with leftovers). Essentials get bought from savings at any price, so every business kept raising, drained everyone's savings, and 70-85% ended up unemployed with prices in the thousands.
- Startups now also enter industries paying 50%+ above the average wage, priced 5% under the cheapest business there.
- Result over 4 seeds x 3,000 days: prices ~0.8x start, wages ~$340-410/week, inequality ~0.57, unemployment ~0.2%.

## 2026-11-29 — Homes, rent, mortgages, a bank, home repair, and a map
- Nathan's picks: Construction builds homes; a new Home repair industry gets upkeep; the bank lends only its deposits (money stays fixed); homes start with random owners, some owning several.
- 104 homes for 100 people. Each home goes to one random citizen; owners live in one and rent out the rest; everyone else rents. Start: $90,000 a home, $600/month rent.
- Rent is a monthly lease, paid a month ahead. At renewal it goes up a third of the price step if under 5% of homes are empty, down if more. Empty homes cut their asking rent weekly. Tenants move for 15%+ cheaper; a tenant who can't pay falls behind instead of being evicted: the lease rolls on, the unpaid part is owed (arrears are only a record, no money moves), they pay arrears first next rent day, can't move to a cheaper home while behind, and are evicted if still a full month or more behind (the arrears stay with them as debt to the landlord; see the debt section below). Rent never drops below about 1.5 repair visits a month.
- Buying: renters buy if the bank will lend (down payment setting, payment under 35% of income, reserves above 10% of savings) and owning costs no more than their rent. Owners with lots of savings buy as landlords at a 7%+ rental yield. Two buyers bid a home up. Asks start 5% over value and drop 2%/week; voluntary sellers stop at 85% of value.
- Sellers: homes empty 60+ days, owners short of cash, a small random chance for landlords, foreclosures after 3 missed payments, and builders.
- Market value = running average of sale prices, scaled by condition (half value at 0). Condition drops ~12/year; each repair adds 1; at 0 the home is torn down.
- Builders build only while under 5% of homes sit empty and a worker's share of a home beats 1.2x the average wage; a home takes 1,000 worker-days. They pay workers the value of what they built each period, not the lump sale.
- Bank: savings above about a month of costs go in the bank and earn the savings rate; it lends from its vault; mortgage interest is its income. Money check = pocket cash + business cash + bank vault.
- Everyday wants raised 1.38x: without the 37 people who used to "make housing", output had nowhere to go and prices deflated ~10x.
- Results, 4 seeds x 3,000 days: home price $70-125k, rent $420-750/month, price-to-rent 10-15 years, 67-83% own, 0-8 homeless, wages ~$450-1,000/week. Evictions with the one-month grace: ~5-15 a year (was ~20-45 without it); still above the real-world few percent of renters.
- Also: checkbox column removed from tables; Skill folded into Productivity.

## 2026-11-29 — Leftover debt, unpaid rent, walking away, bankruptcy
- Nathan asked for negative net worth and bankruptcy. A home sold for less than its mortgage (foreclosure, a forced or voluntary sale, or a teardown) no longer writes the gap off: the borrower keeps it as debt. Foreclosures also bill 8% of the loan in bank costs. Debt counts against net worth, so net worth can go below zero.
- Unpaid rent (Nathan, later the same day): a tenant evicted while behind keeps the arrears as debt to that landlord, tracked per landlord. Only citizens rent homes out, so the landlord is always a citizen. It's a claim, not money: it counts against the tenant's net worth and for the landlord's ("rent owed to them"), so total net worth still equals all money. No interest.
- Money still adds up: savings = bank vault + mortgages + bank-debt principal (rent debt isn't the bank's). Interest on bank debt (mortgage rate, monthly) is money the bank is owed but hasn't collected, so it counts in the bank's shares value until paid or wiped.
- Collection, each payday, while they have a home: 25% of income above a day's basic costs and their rent or mortgage, plus savings above two months of those costs. The bank's debt is paid first, then unpaid rent, straight to the landlord. Nothing is taken while homeless, and landlords don't refuse debtors, so the evicted can rent again. Debtors can't buy homes; homes they don't live in are sold to pay it.
- Why those limits: taking income without leaving room for rent, or savings down to one month, set off repeat evictions of the same debtors (evictions ~+15%) and more homelessness.
- Walking away: an owner owing 1.2× or more of the home's value has a 0.2%/day chance of stopping payments, which leads to foreclosure and leftover debt.
- Bankruptcy: total debt over a year's income, or not below its lowest point for a year (new debt on top of old doesn't restart that clock; after at least 30 days, and once any extra homes have sold). Cash and savings above $1,000 and all business shares (sold to the richest citizen not in debt) go to the debts first; the rest is wiped: the bank takes its usual loss, landlords simply lose unpaid rent. No mortgage for 7 years; their own home stays theirs.
- UI: Citizens table "Debt" (bank plus rent) and "Bankrupt until day"; detail "Debt" (marks rent, or shows rent owed to a landlord); Bankruptcies tile.
- Result over 8 seeds x 3,000 days: 1.1-4.4 bankruptcies a year (was ~0.03 before unpaid rent counted), almost all from unpaid rent; someone is below zero net worth on most days (1,800-2,700 of 3,000); evictions 4.6-14.6 a year (was 4.5-14.8); homeless 0.5-2.2 on average (was 0.5-1.9; mean 1.14 vs 1.15); home price averages $91-140k (was $91-129k, no consistent shift; seed 8 runs high either way); 72-81% own (unchanged). Real US filings are ~0.4 per 100 adults a year.

## 2026-11-29 — Saving rate chart
- "Saving rate" = 1 − spending ÷ income over a trailing window of about 30 days, in percent, recorded daily (blank until a full window exists). The window is a whole number of pay periods (28 days at the default 14-day payday), not exactly 30: with 30, some windows held three paydays and some two, and the line spiked +30% every 420 days. Can go negative when people draw down savings.
- Income = everything citizens receive that goes through the income record: wages, business dividends, rent received, savings interest.
- Spending = goods and services bought, rent paid (including back rent), mortgage payments (interest and principal) and debt payments. Buying a home (down payment) and savings moves aren't spending; bankruptcy sweeps and share sales to pay debts aren't either.
- Rent counts on both sides (a landlord's income, a tenant's spending), so it nets out in the total, as it would for a household sector. Mortgage principal counts as spending (it's paying off a loan, not saving) — a simple, consistent choice rather than the national-accounts treatment.
- Chart sits full width under "Where the money is"; one line, no legend, zero line shown when the series goes negative.

## 2026-11-29 — Skill ceilings per industry
- Nathan asked for realism: depending on the industry, top workers can be far more than 2× a beginner.
- Productivity is now shown vs a beginner in that industry (typical talent, no classes, no experience = 1.00×). Each industry has a ceiling (`top`, a fully trained typical worker) and years to master it (`master`): Farming 2.2× / 2 yrs, Textiles 2.2× / 2, Transit 2× / 2, Restaurants 2.5× / 3, Utilities, Manufacturing, Home repair 3× / 4, Construction 3.5× / 5, Education and Entertainment 5× / 8, Healthcare 6× / 10, Banking 6× / 8.
- Experience climbs on a slowing curve (about 95% of the gain at `master` years), not a 365-day step. Classes give a share of the ceiling that's bigger in high-skill industries (about 20% of it in farming, 36% in healthcare) and fill in over a few years of classes (about 27 a year are bought). The flat 2× cap is gone.
- Talent: each citizen gets a seeded lognormal talent (median 1, spread 0.3, kept between 0.35 and 3). It counts more in high-skill industries, so a gifted doctor can pass 10× while a gifted farmer tops out near 3×.
- Output and pay: a seasoned typical worker (10 years, fully schooled) makes 2 output units in every industry, the same as a fully trained worker in the old model, so each industry's output per worker keeps its old scale. Why: scaling to the starting worker instead left long-run output ~35% lower, and prices rose 2-3×, home prices reached $130-170k and 5-8 people were homeless. Starting job counts divide by what a typical starter makes, so each industry still starts staffed for its demand.
- Start: everyone has 0-10 random years in their starting industry (was exactly one year).
- Unemployed: Productivity shows what they'd bring to the industry they last worked in (the best-fit choice would always pick a high-ceiling industry, since every industry's beginner is 1×).
- Setting: "Experience bonus" replaced by "Skill gaps" (0.5×-1.5×, default 1×), which scales every ceiling and the talent effect. No "everyone equal" stop: with no gaps at all, output never grows past the start and 10% end up unemployed.
- Result, 4 seeds × 3,000 days (before → after): weekly wage $640-730 → $730-1,020; unemployment 0.1-0.2% → 0.1-0.3%; inequality 0.46-0.49 → 0.42-0.44; prices vs start 1.0-1.7× → 1.0-3.0× (Classes and Shows & games now run highest, 1.9-3.0×); home price $91-100k → $90-133k (one seed a little over the $125k target); owners 74-78% → 80-83%; homeless 0.7-1.3 → 0.2-2.2. Productivity before: almost everyone at the old cap (4× a newcomer). After, median / 90th percentile / best: Farming ~2.0 / 2.4 / 2.4×, Transit ~2.0 / 2.2 / 2.5×, Utilities ~3.0 / 3.5 / 3.8×, Education ~4.5 / 6.5 / 10.4×, Healthcare up to 6.5×, Banking 5.5-7×.

## 2026-11-29 — Stock market
- Nathan asked for a stock market. Every business now has its own share count (`f.shares`, 1,000 at opening, was a fixed 100) so stakes can be finer and new shares can be issued. `f.owners` and each citizen's `c.hold` always match; stakes show as a % of `f.shares`.
- Share price (`f.sp`, cents) is set by one call auction per business per day, at the price that trades the most shares. If nothing trades, the price moves halfway toward an unfilled bid above it or ask below it.
- What a share is worth to a citizen: last year's dividends per share ÷ the yield buyers want (savings rate + 5%, at least the landlords' 7%) + the business's cash per share, times a shared market mood (slow random walk), momentum (last month's move, capped at ±30%) and their own monthly-changing opinion (±15%). Young businesses annualize what they've paid; before any dividend, a guess from sales.
- Buyers: savings beyond a cushion (120 days of essentials, at least two months of costs) and, for non-owners, a down payment on a typical home; on 10% of days they put half of it into whichever of three businesses looks cheapest to them, bidding at most 5% over the price. Sellers: anyone short of cash or in debt (5% under the price), profit-takers (price 30%+ over their view, sell 10%), and rebalancers (95%+ of their money in shares, sell 10% of the biggest).
- New shares: a business turning shoppers away 7 days running whose price is at or above its dividend-and-cash value sells 5% more (at most every 90 days). The cash goes to wages over the next 4 paydays, not to dividends, so it can outbid others for workers. Startups don't sell shares at founding (the founder owns 100%, first price = startup cost ÷ shares).
- Bankruptcy sells shares on the market, to the best bids down to 80% of the day's opening price; anything left goes to the richest citizen not in debt at that discount. Intraday sales never price below yesterday's close × the discount, so several sales in a day can't knock a price down repeatedly.
- Landlords may count half their shares toward buying a rental home and sell them (at least 90% of the price) to pay. Why: without it, owners put spare savings into shares instead of rentals, landlords shrank (~20 → ~12) and 86-91% owned their home. Counting 30% of shares instead keeps wages near before but ownership at 84-87%; 50% was picked to keep ownership in the 67-83% band.
- Net worth uses market value (shares × price). The money check uses book value: `finWorth` counts shares as their slice of business cash, which adds up to all money exactly; `netWorth = finWorth − book + market + homes`. The self-test checks both (total finWorth = all money; total net worth minus homes = all money + market value − book value).
- Stock index: market-cap weighted, 100 on day 0, chained day to day over businesses open both days using yesterday's share counts, so openings, closings and new shares don't move it. Chart sits next to Saving rate; hover shows the day's and last 30 days' trades and dollar volume.
- Result, seeds 1-4 × 3,000 days (after day 300; before → after): weekly wage $728-1,023 → $651-895; unemployment 0.1-0.3% → 0.1-0.3%; inequality 0.42-0.44 → 0.41-0.45 (now with shares at market value); home price $90-133k → $91-117k; own 80-83% → 77-84%; homeless 0.2-2.2 → 0.2-0.5. Index: falls to 38-58 in the first ~3 years (goods prices settle below their starting levels, so dividends fall), then climbs to 235-356, ending 167-293; volatility ~15%/yr; worst drawdowns 34-50%; price ÷ yearly dividend 13-19 (median ~15, a ~7% yield). ~660-820 trades a year, $3-5M a year traded; 55-93 share issues per run raising $0.5-0.8M. Shares at market value ~$19-28M vs savings ~$1.7-2.1M and homes ~$8-10M.

## 2026-11-29 — Homes and businesses value, consumer price index
- Nathan asked to track the total value of all homes, of all businesses, and a consumer price index. Three new daily series: total market value of standing homes (sum of each home's value in its condition), total market value of open businesses (share price × shares, the "Market value" column summed), and the CPI.
- CPI is a fixed-basket (Laspeyres) index, 100 on day 0. Basket = every shopped good (all industries except Construction, since homes are assets, and Banking) plus rent. Prices are each industry's output-weighted average price and the market rent, already in the price history.
- Why the basket is measured, then frozen: day-0 want rates aren't what people end up buying (wants differ by wealth and the first weeks are a start-up transient). So quantities are measured over days 0-60 (sales of each industry, and rent paid, divided by that industry's average price over those days) and then never change; the index moves only with prices. Days 0-59 are filled in on day 60, once the basket exists. Weights come to: Groceries 24%, Power & water 9%, Doctor visits 3%, Clothing 11%, Rides 8%, Meals out 10%, Household goods 6%, Classes 7%, Shows & games 9-10%, Repairs 3-4%, rent 9-10% (the same across seeds 1-4). Repairs stay in: owners buy them like any household cost.
- Inflation (1 yr) = the CPI now ÷ the CPI 365 days ago; blank in the first year. Tile, plus the CPI chart's hover.
- Charts: "What homes and businesses are worth" (Homes blue, Businesses orange, the same orange as business cash in "Where the money is"; no new colors, so nothing new to validate) and "Consumer prices (CPI)" with a dashed line at 100. They form a new row between Saving rate / Stock index and the industry bar charts. Homes and Businesses legend is drawn inside the chart (title plus legend didn't fit one line at 1280).
- Layout: a fifth chart row can't fit at 1280×800 without squashing the price panels, so the left card now scrolls and each chart row keeps a minimum height (about 100 px of plot). At 800 px tall the two bar charts sit below the fold; at 1050 px tall everything shows.
- Tiles: "Own their home" → "Homeowners" (it was clipped at 1280). Value tiles for homes and businesses were left out: 11 tiles already take the whole row at 1280, so the new charts' end labels carry those numbers.
- Result, seeds 1-4 × 3,000 days (after day 300): homes $6-15M in total, businesses $5-48M (at day 3,000, homes $7.6-14.6M, businesses $23-39M). CPI by year: year 1 falls 38-54% (prices settle below their starting levels), year 2 -7 to +46%, year 3 +21 to +42%, year 4 +69 to +138% (prices catch up), then roughly flat (-23% to +26% a year); ends at 138-221. A model quirk, not an index quirk: prices swing a lot.

## 2026-11-29 — Construction crew size; why wages fell after the stock market
- Problem: at seed 1 around day 600, 40 of 100 people worked in Construction. Cause (traced): a builder that wants to build counted as needing 1 ÷ `per` = 1,000 workers, so it hired the maximum 3 a day, every day. Builders pay each worker the value of what they build (~$600-800/week, 2-3× other wages) as long as their cash lasts, so after a home sale or a new share issue almost everyone applied. 30-75 workers piled in within ~2 weeks, the cash ran out in ~3 weeks and they scattered. It happened before the skill ceilings too (peaks of 17-40) and got bigger with them and with the stock market (peaks of 44-77).
- Fix: a builder hires a crew, not "everyone". Homes short = how many more it would take to get back to 5% empty; the crew is sized to build them in about 270 days (`BUILD_DAYS`, assuming 1.5 output units a worker), split across builders, at most 10 in all (`BUILD_MAX`). About 3 workers for one home; up to 10 in a boom. A builder with its full crew isn't listed as hiring, so job seekers try the next-best opening instead of queuing at it (without this, 13-18 people sat unemployed at seed 8).
- Kept as is: builders still pay the value of what was built, and still pay nothing while they have no cash (before their first sale), 12-25% of builder pay days.
- Result, seeds 1-8 × 3,000 days (before → after): Construction workers peak 44-77 → 3-10, average 1.3-2.8 → 0.8-1.5; seed 1 day 600: 0 (after a 45-worker rush at day 531) → 3. Unemployment 0.1-0.3% → 0.1-0.2%; inequality 0.40-0.45 → 0.40-0.45; home price $71-117k → $87-109k; own 77-89% → 72-85%; homeless 0-1.4 → 0.2-1.0; stock index lows 31-67, highs 166-356 → lows 30-67, highs 244-391. Self-test adds `constructionCrew` (would fail on the old code).
- Lower wages after the stock market (seeds 1-4 $728-1,023 → $651-895): checked and left alone. Payday still splits 70% wages / 30% dividends (29.5% after). Measured over seeds 1-8, prices fell as much as wages (1.65× → 1.38× starting prices), so what a week's pay buys rose 5% ($507 → $533 at starting prices). Dollar wages here follow how much the bank has lent: money is fixed, mortgages turn vault money into savings, and people spend part of their savings. With the market, landlords pay for rentals partly by selling shares instead of borrowing, so mortgages are ~20% smaller ($1.51M → $1.22M) and so are savings and prices. Proof: switching off only the "count 50% of shares" rule gives $1.03k/week wages and 2.0× prices, while what pay buys stays ~$516; across every variant tried, what pay buys stayed at $507-536.

## 2026-11-29 — Money velocity chart
- Nathan asked to graph the money velocity. Daily series `hist.vel` = yearly spending ÷ all money, blank until a full window exists. Window = whole pay periods (`SAVE_DAYS` rounded to paydays, 28 days at the default), the same trick as the Saving rate, so paydays don't alias into spikes.
- Spending = what businesses sell to citizens (each firm's daily revenue on goods and services) plus rent paid (back rent included). Left out: home sales, share trades, loans and debt payments, since those swap assets rather than buy output. Counted in a day total (`S.sp`) at the sale and the three rent payments, not from `totalSales`, which also holds home sales.
- Money stock = all money (`S.total`), not just cash. Why: it's the one fixed number, so the line moves only with spending; savings and the bank's vault are still money that can be spent, and a cash-only stock would shift as people move money into savings.
- Chart "Money velocity", one line, end label like "4.2×"; hover says "× a year" plus the tooltip sentence. Layout: Saving rate | Money velocity, Stock index | CPI, then homes and businesses worth full width, so the grid stays three rows.
- Self-test adds `velocitySeries`, `velocityChartDrawn`, `velocityTitleFits` (all pass at 1280×800 and 1680×1050).
- Result, seeds 1-4 × 3,000 days (after day 300): starts ~1.6-2.1× in year one, then 6-7× typical (median 6.2-7.2, 10th-90th percentile 1.5-9.2×, highs 8.3-11.0×). Tracks the CPI level closely (correlation 0.99 in every seed): money is fixed, so higher prices mean more dollars spent. Not tied to the year's inflation rate (0.03-0.22).

## 2026-11-29 — Total net worth of all citizens
- Nathan asked to graph and track the total of all citizens' net worth. New daily series `hist.netWorth` = Σ `netWorth(c)` over all citizens (market value: cash + savings + shares at market price + homes − mortgages − debt, ± rent owed). Third line "Citizens' net worth" (the existing green) on the homes-and-businesses chart, now titled "Total wealth"; legend and end labels as before, and the hover shows all three values. It overlaps the other two lines, since citizens own the homes and businesses. No tile: 11 tiles already fill the row at 1280. Self-test adds `netWorthSeries` and `netWorthChart` (series finite, last day equals the sum; legend fits the chart).
