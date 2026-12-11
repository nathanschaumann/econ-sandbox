# Rules — Econ Sandbox

The rules the sim follows today, by topic, and why. Read the topic you're touching before changing a rule; when a rule
changes, revise it here in place in the same commit (no dated entries). How each rule came about (rounds, traces,
before/after numbers) is in `HISTORY.md`, which nobody needs to read. "Nathan, date" marks a rule the owner set himself;
those stay unless he reopens them. Names in `code` are in `sim.js` unless marked `ui.js`.

## Standing principles
- **Every agent chooses for its own profit or wellbeing, with the information it would really have** (Nathan,
  2026-12-02 plan; restated 2026-12-04 and 2026-12-06). People, businesses, banks, landlords and builders each weigh
  their own options; public facts (prices, posted rates, sales records, banks' lending figures) are shared, private ones
  (someone's savings) are not.
- **No arbitrary caps, floors or fixed formulas** (Nathan, 2026-12-04: "no arbitrary caps"). Where a limit exists it is
  either the law (10% reserve, 8% bank equity), a setting, a physical fact (40-hour week, people per home), or a numeric
  guard that rarely binds. Two exceptions still stand: the minimum-output rule (see Capital) and the last business in a
  trade never closing (see Businesses).
- **No momentum** (Nathan, 2026-12-06: "if the stock price is going up, that tells you nothing"). No agent bets on a
  past price trend: not share buyers, not home buyers (`homeGainExp` is gone), not builders (`m.risk = 0`).
- **Every choice has some randomness** (Nathan, 2026-12-11: "every single decision from every single person should have
  an element of randomness, sometimes smaller sometimes bigger"; people and businesses, lasting quirks and day-to-day
  noise, mostly small and now and then big, always on). Where an agent weighs options, each option's worth or cost to
  it is multiplied by `feel`: its lasting quirk for that kind of choice (most within ~8% of 1, one in ten ~25%) times
  the day's noise for that option (most within ~4%, one in twenty ~30%); both average exactly 1, so no one leans to
  paying or charging more. Choices that are costly to undo use a lasting
  `liking` for the particular option instead of the day's mood (which home someone likes). Applied to: which shop
  (price plus trip), what a unit of a good is worth to a shopper, which job to apply for and how ready they are to
  leave, the spending plan, commuting by foot, line or car and whether a car would pay, homes' appeal, opening asks for
  homes and rents (home and business), what a share is worth to a would-be buyer, whether founding pays, when to
  retire (quirk only), a business's posted price and hiring, how much it invests in buildings and machines and which
  machine maker it buys from, where it sets up (`siteLot`) and whether it moves (`tenantAlt`), a builder's design and
  lot (`bestDesign`, `bestSite`), how fast a seller or landlord cuts an ask (`homeCut`, `rentCut`), and a bank's target
  return on a loan. Plain valuations (a lot's or a startup's estimate, no chooser) have none. Drawn from a hash of
  the seed, the chooser, the kind of choice, the day and the option (`nzHash`), not from a random stream, so the run
  stays the same for the same seed and no other stream moves.
- **Prices move only on real trades** (Nathan, 2026-12-06). A share price is the last sale; a home's value moves only
  when a comparable sells; nothing is repriced by an estimate or an unfilled order.
- **Money is integer cents and adds up exactly; no money is created** (Nathan, 2026-12-02: no central bank, no bank
  money creation). Pocket cash + business tills + every bank's vault = `S.total` = 100 × "Starting cash", every day.
  Scarce money is handled by behaviour inside that limit (prices, rates), never by lending rules.
- **Determinism.** Same seed, same run. `newSim` sets `S = null` first; each feature's randomness has its own stream
  (research `S.rrng`, life `S.lrng`, disasters `S.dis.rng`, land, saver moves), so switching a feature off leaves the rest
  of the run the same. Chrome and Node differ in the last digit of some `Math.pow`/`exp` results; the self-test is
  judged in Chrome.
- **Identities checked daily** (self-test): money adds up; each bank's savings + equity + overnight borrowing = vault +
  mortgages + debt principal + founders' loans + company loans + overnight lending (`depositsBacked`); total `finWorth`
  (shares at book value) = all money.

## Starting town
- **A town of 1,000** (Nathan, 2026-12-11: "up the town from 100 people to 1000 people"; "town is 1000 people"):
  `N_CIT` 1,000 people on a 50 × 35 map of lots (`MAP_W`, `MAP_H`). Homes scale with the adults (`N_HOUSE` per 100).
  Each trade starts with about one business per 100 people (at most one per starting worker; banks 2; transit 1), its
  starting workers dealt out among them in turn, so a bigger town starts with businesses the size of a small town's, not
  one giant per trade (which drew a flood of newcomers and a boom and bust in machine orders). The starting builders'
  crew is 3 per 100 people.
- **One simple start** (Nathan: "the starting situation can be simplistic"). Equal cash for adults, random owners
  ("Industry owners" each), new homes, no mortgages, share prices from expected dividends. No calibrated start.
- **Two market makers and their funds** (Nathan, 2026-12-07: "town should start with a couple of market makers, and
  townspeople should not start with shares of anything besides shares in the market makers themselves"; "bank owners can
  keep their stakes"). The `MM_START` (2) working-age adults with the most savings leave their jobs to run funds
  (`startMMs`). After the first payroll is paid in, every business splits its shares to about `SHARE_PX0` ($10) each, and
  every stake in a business other than a bank goes into a fund for units worth the same at the opening price (a market
  maker's own into their fund, everyone else's, biggest first, into the smaller fund; `startFunds`). Funds also start
  with cash: each adult puts their savings free to invest (`investable`) into their fund (Nathan, 2026-12-07: "a mix of
  cash and shares"). Bank owners keep their bank shares.
- **Starting prices** (Nathan approved, 2026 US): groceries $12/day, power & water $5, doctor visit $170, a transit
  ride $2, meals out $15, household goods $25, classes $100, shows $15, an electric car $20,000, a charge (10 kWh) $4, a
  car repair $100; homes $90,000, rent $600/month; $10,000 an adult; payday 14 days. `IND` holds each trade's weights, output, spoilage, skill ceiling and startup weeks.
- Day-0 businesses: each pays the rate at which its crew is the crew it would choose at its price (`initRates`); owners
  put in its first payroll by their shares (`startTills`); manufacturing is staffed for the wear on everyone's machines
  too (`coldStart`); banks start with `BANK_EQ0` (2% of all money) of equity each.
- The start holds far more money than people want to hold, so prices and pay rise several-fold in the first year or two
  (not removed: the starting numbers are Nathan's).

## People: spending and saving
- **Spending vs saving is each payer's own choice** (Nathan, 2026-12-02; `spendPlan`). Once a day a payer smooths
  spending at their bank's savings rate over the years they expect to live: their money (cash, savings, shares,
  retirement account) plus expected income (pay falling with age, × their chance of a job from the town's ~3-year
  record, less housing and loan payments) until their own planned retirement, then their pension. They also save toward
  retirement (spend at most what still passes the retirement test at the planned age) and keep a **rainy-day fund**
  (`rainyFund`): the household's own daily costs × the town's typical spell out of work.
- **Household's own costs** (`ownDay`): groceries and power for the people they pay for, plus their own rent or mortgage
  (the homeless: the cheapest empty home's ask). Pocket money, the rainy-day fund and every "month's cushion" (before
  buying a home, a repair, a rebuild, paying into retirement, judging a seller pressed, debt collection) use it. A
  renter-to-be living with family still budgets rent at `essDay` (the town figure).
- **Every good is bought up to what it's worth to the household** (`essWorth`, `unitWorthK`). Its usual budget (a ~3-month
  average, `PLAN_HABIT`) is shared over its wants, weighted by `IND.w` (essentials 3) and the goods' starting relative
  prices; a unit is worth that fair share, plus what it has set aside for that want since it last bought (`RELIEF`), so the
  longer it goes without, the more it pays. Above that it goes without. Essentials come first (groceries, power, doctor),
  paid from cash then savings; buying past the budget is allowed only at the going price (the cheapest seller with
  stock); a dearer seller is bought from only within the day's budget. Repairs are judged by what they add to the home.
- Wants grow with each industry's tech (cheaper goods bought in larger amounts). A turned-away shopper counts as one lost
  sale until their want grows another unit; when they later buy, the businesses that counted them take it back (`f.back`).
- **Pocket cash** (`cashKeep`): 30 days × √(2 ÷ savings rate) of the household's own costs; above that it is banked daily.
- **Health** (Nathan asked for realism; sickness by age, Nathan 2026-12-03): ~1 checkup a year plus sickness at US
  rates by age (`SICK_AGE`, NAMCS 2019; "Sickness" setting is a multiple).
- **Ages and households** (Nathan): births to adults 20-40 with a home (rate ÷ 2.1 since every adult is a single parent),
  Gompertz deaths (~78 years), children with a parent to 18; whoever someone lives with pays for minors and jobless
  adults; family takes in the homeless and broke retirees. The dead stay in `S.cit` with `dead: true`.
- **Estates**: business loans, then debts, from cash, savings, then shares; the rest written off. Heirs: children, else
  parent, else siblings, else all adults. Homes pass with their mortgages.

## Retirement and pensions
- **Retirement is each person's choice, planned and saved for** (Nathan, 2026-12-02/03). Output and pay fall 1.5% a year
  from 50 (to 30% at least). Each worker's planned age (`retPlanAge`, re-planned on birthdays) is the first age when a
  year of free time (worth "Retired year is worth" × a year of full pay) beats that year's pay plus any pension it adds.
  At that age (`retireDue`) they retire if money + pensions cover a year of essentials and housing for each year they
  expect to live, essentials at today's prices (`essCostY`); otherwise a year later. No age floor.
- **Pensions** (Nathan: not every employer offers one, and it matters in choosing a job): one pooled fund holds every
  employer fund and personal account. 1.5% of final pay a year of service, from 65, vesting at once. A business offers one
  when staff value it ≥ 1.05× its cost (`PEN_ON`), stops under 0.9×; contributions at most 25% of wages. A pension job is
  worth wage × (1 + its value to that worker).
- **Retirement accounts**: 0-15% of pay (none for ~30%), locked until retirement, drawn down to 90, passed to heirs, safe
  from bankruptcy.

## Jobs and pay
- **Hourly pay**: each business posts one rate `f.hr` for a 1.0× worker; a worker earns rate × productivity × their own
  undercut share, 40 hours a week, accrued daily, paid on payday (`settleJob`).
- **Pay answers only to the job market** (Nathan), as a bargain (`rateChoice`, weekly at most). A worker's worth is
  labour's share of one more worker's output value (`labShare`); the rate is the even split between that and the
  worker's outside option, never above the worth. Short-handed or losing workers: outside option = the best rate others
  hiring in its trade post; raises only, and only while the hire's output still sells
  (r ≤ (wanted ÷ (now + one worker))^(1/e)); with no unmet demand the hire is worth its marginal revenue; demand read as
  inelastic: no raise, unless it wants at least one more worker's output (then held to what sells). A raise goes to the
  whole crew, so it goes at most to (worth + n × rate) ÷ (n + 1). Turning applicants away: outside option = what a
  job-seeker would take (`askShare` of the going rate); cuts only. **Losing money is never a reason to cut pay.**
- **Hiring**: each next hire only while what they add (diminishing returns, after today's earlier hires) is worth more
  than their pay. Job seekers turned down go down their list of openings the same day.
- **Job switching on a smooth curve** (Nathan): daily, each worker compares their last 28 days' pay with the best open
  job, counted against pay × (1 + loyalty) (0-10% by id, +1 point a year); `HOP_PTS` 5% more → ~1% within 30 days,
  25% → 25%, 50% → 75%, 60%+ → at once ("Raise to switch at once" stretches it). The unemployed take the best job daily.
- **Undercutting: each side weighs it** (Nathan: "no floor"; `undercutDay`). Someone out of work asks the share of a rate
  at which a job now beats looking on (lower the longer they look, no floor); a business values a worker by (worth − pay)
  × how long they'd stay; the incumbent worker may match. Never the founder.
- **Skill** (Nathan asked for realism): each trade has a ceiling and years to master; lognormal talent; classes help.
- **Builders' crews**: each worker beyond its staff is drawn at the rate that brings them within the plan's span
  (`drawRates`, `rateAt`), paid to the whole crew; a builder raises no further than that planned rate (`f.crewHr`).
  Banks value the next worker directly.

## Businesses: prices, output, payroll, closing
- **One pricing rule: the most profit** (Nathan: "there should only be one pricing rule"). Weekly (`priceWeek`) a business
  learns its demand elasticity from small tests (±3% for two weeks each, `PX_TEST`), shrunk toward a prior, never above
  0; prices at e/(e−1) over marginal cost; when demand reads inelastic it raises a full step; at most "Price change per
  week" a week; selling nothing all week, it cuts a step (not under marginal cost). A business making nothing holds its price.
- **Marginal cost** = pay per unit at its rate ÷ labour's share; stock beyond the norm counts cheaper (it would spoil).
  An owner-operator alone counts its labour at the lesser of its rate and the town's going rate (`costHr`): to its owner
  the day costs what they could earn elsewhere. A startup waiting for its kit costs a unit at the multiplier it will have
  (`kxP`).
- **Spoilage per trade** (Nathan: a doctor visit doesn't spoil like food): groceries 15%/day, household goods
  2%, services 100%.
- **Output**: units wanted at the new price (4-week average moved by its elasticity), plus for goods closing the gap to
  half a day's stock over a week. The forecast is never above the whole town's demand curve (`townDemand`, see "What
  sellers know" below; for manufacturing plus machine orders), through its own units wanted and its rivals' posted sales.
  It counts dearer rivals' posted sales only where those rivals can't match its price on their cost as their posted pay
  and sales show it (`pubCost`). **Services** keep the capacity where the chance of a
  day that busy equals marginal cost at that capacity ÷ price (newsvendor, `busy`).
- **Sold out and can't hire** (`noHands`, mode "clear"): when it sells out with shoppers turned away and its openings go
  unfilled, it prices at least where wanted units come down to what it makes; it still plans and hires to grow.
- **Entry decides how high prices go** (Nathan: no fixed markup cap; firms with real barriers may charge what they like).
  The entry price is the cheapest price at which a newcomer would come (see Startups). A business whose own price decides
  it compares limit pricing (0.99 × entry price) with its full price and a chance P of a newcomer once a newcomer's
  premises could be up (`entryLag`: the builders' queue, `buildWait`); P = 0 if no builder/manufacturer can fit out premises,
  otherwise the chance of an opening over its horizon at the town's public record of openings in that trade on days its
  cheapest price was above its entry price (`entryThreat`, `entryRecordDay`, `S.abv`: started from the town's record,
  and that from the US rate of new businesses, ~13% of businesses a year, each as if a year of such days had shown it).
  Nobody sees would-be founders' savings. Limit pricing counts only what it can make.
- **Layoffs**: only when output beats need two decisions running (`PX_EXCESS`), least productive first, never the
  founder or the last worker. A machine maker's test uses the output it wants with surplus stock running off.
- **Payouts: the business keeps what is worth more inside it** (Nathan, 2026-12-02; `keepCash`). A payroll cushion sized
  from its own record of cash swings, a builder's crew money for planned homes; then capital that pays, then paying off
  loans dearer than its owners' required yield, then dividends.
- **A payroll it can't make**: till, then savings (paid by transfer, not out of the vault's cash), then a wage loan (only
  what its own cash flow can repay, `wageLoan`; needs a year of age), then the owners put in their own money
  (`ownersBridge`) up to what the coming payday's sales carry, if carrying on beats closing for them. The rest is paid pro
  rata and workers go until the payroll fits what a payday of sales carries. Unpaid wages count against its earnings
  record (`owedShort`). A bank pays wages from equity above what it chooses to hold (`eqFree`).
- **Owner-operators alone draw what is left** (`solo`): not a missed payroll; whether running it is worth it is their own
  job-market choice (`mineOf`). Before a lone founder leaves, its co-owners may offer more pay if that costs less than
  the business earns over its capital sold (`c.disc`, `f.fdisc`).
- **Owners choose to stop** (`ownersEarnY`): on a short payday, after the layoffs, and whenever it stands empty, the owners
  compare its earnings record (free cash growth a payday; for a young business weighed with its founder's forecast by
  how far such forecasts can be trusted, `forecastSpread`; a day-0 business with neither, its expected dividends,
  `earnView`) at their required yield (`ownReq`) with what closing would fetch (`closeFetch`: the property it owns at
  business-property value, its machines sold secondhand today). At or below, with a rival open, they let the crew go /
  close. Builders do this once they hold no prepaid orders. An empty business whose rate is under what keeps a worker in
  essentials raises it to that if the business still beats closing after the raise. **The last business in a trade never
  closes** (it keeps looking for staff): a newcomer can't yet judge an empty trade (see Open problems).
- **Hand-off and sale** (Nathan approved): an owner may sell the whole stake to someone for whom it pays better than
  their job, at its value (at least its cash plus `closeFetch`); the price pays the founder's loan first. Closing: savings
  first, property and capital sold to cover loans, machines sold secondhand (see Capital) or scrapped; the founder's
  unpaid loan becomes their debt.
- **Required yield** (Nathan, 2026-12-07: each owner their own): a person wants what their money earns elsewhere
  (`oppRate`: the higher of their bank's savings rate and the dearest loan they pay) plus
  their own premium for risk (`riskPremium`: their risk aversion 2-6, the same taste that sizes their share holdings,
  × `PREMIUM_PER_RA` 1.25%, so 2.5-7.5%). A business's owners decide together, weighted by shares (`ownReq`): capital,
  payouts, loan prepayment, closing, share values, builders' margins. Landlords and building investors use their own
  (`reqYieldOf`). Where nobody in particular chooses (a newcomer's horizon, market rent of business property, a home's
  income value to a buyer in general, pension funds) the adults' average (`reqYield`). No floor.
  **A fund asks what its clients ask** (`fundReq`): the unit-weighted average of its unit holders' own required yields
  (its market maker's stake included), not the rate on its own margin loans. A fund's loans are its market maker's bet
  on closing price gaps; when they counted, one fund's small loan at 200%+ became the required yield of every business it
  held, so their share values, capital and closing tests followed it (seed 1, day 91-93: the farm's `ownReq` 9% to 109%,
  the market's value $7.5M to $2.9M in a day).

## Capital: buildings and machines
- **Capital** (Nathan: "machines and buildings that businesses invest in"): buildings (from builders, 3%/yr wear) and
  machines (from manufacturers, 10%/yr) multiply output (Cobb-Douglas weights `aB`, `aM` per trade). Builders and
  repairers use no buildings (`aB` 0): they work on customers' lots.
- **How much** (`capWant`, `unitCostLR`): sized for the output it would sell at the price it would charge with its inputs
  right (`f.yK`), at the cheapest mix, at its owners' required yield; paid from the owners' cut then company loans
  (young businesses may borrow: the machines back the loan).
- **How fast** (`kPace`, each payday): a newsvendor choice per stock. A unit short for a payday costs its marginal
  product for that payday; a unit too many costs its price less what it would fetch (buildings: `S.mkt.bq`; machines:
  secondhand today). It orders up to the quantile of its target where those balance, never above its estimate. How far
  the target could be off: the spread of its own payday sales (`f.sxV`) over the paydays of its record, together with
  (startups) how far founders' forecasts have been off (`forecastSpread`). Young or erratic businesses hold back;
  steady ones close most of the gap at once.
- **Minimum-output rule** (`K_FLOOR` 0.05 / `K_CAP` 50 in `capMult`): still in place. Without it, businesses waiting for
  kit make nothing and towns collapse (again with the rules above: 2 of 4 towns in a 4-town, 5-year run). Hiring ignores
  the floor (no one is hired to work without machines).
- **Machines**: bought from makers' stock (`buyMachines`). Orders are manufacturing demand counted once, when placed
  (`machDemand`, `machDemandDay`), and only what buyers actually spend rather than withdraw. A buyer pays a dearer maker at
  most the cheapest price plus a machine's keep for the wait; when supply is short, machines go first to the buyer with
  the fewest per worker (`mPer`). The maker plans its crew on ~half a year of orders (`REV_Y_DAYS`) and delivers a queue
  over the span that costs least (`mfgSpan`).
- **Secondhand machines** (`usedBids`, `sellCapital`, `machFetch`): a machine sold by a closing business (or one whose
  bank collects a defaulted loan) goes to businesses short of machines, highest bid first, all at the last needed
  buyer's bid. A buyer bids at most a new machine plus its keep over the makers' queue (no maker: its marginal product
  at mid-gap), for no more than its gap and its free cash; it spends its machine budget on them first. Unwanted machines
  are scrapped. The same walk prices a business's machines for closing, share values and loan security (`closeFetch`,
  `newKitFetch`).
- **Buildings** are built to order; a buyer values them at the price plus the interest lost while waiting (`waitPrice`).
  Builders serve orders and owners' rebuilds by what pays them most per unit of output, then oldest (`deliverOrders`).

## Startups and entry
- **Who and when** (Nathan, 2026-12-02): daily each person in the workforce compares what founding would pay them
  (`ownTake`: their own pay there at their own productivity plus the expected profit) with what they have now
  (`ownPayNow`: their job's pay × (1 + their loyalty), what staying is worth to them, as when weighing another job; out of
  work: their trade's pay × `askShare`) and with the best opening left (`bestOpening`). As soon as founding beats that
  (Nathan: no fixed waiting period) they try trades where founding pays, best first (`tryG`); anyone may also open where a
  newcomer's profit over its horizon beats its cost. No limit on businesses per trade or openings a day.
- **What sellers know** (Nathan, 2026-12-07: every agent decides with the information it would really have). No
  business, founder or bank sees a household's budget or wants, a rival's costs or tests, or anyone's savings. What is
  public: posted prices, each business's posted sales (units sold; builders: orders), pay and headcount, the town's
  sales and technology records, and the town's household survey (`townSurveyDay`, every 30 days: each person at their
  household's income or spending per head, whichever is more, averaged in twentieths; the median money of people in
  the workforce). A rival's cost of a unit is read as its payroll over its sales ÷ labour's share (`pubCost`); how much
  a trade's customers respond to price, from its sellers' margins over those costs (a most-profit seller's margin is
  1 ÷ that slope). **The town's demand curve** (`townDemand`, `demandTable`): each twentieth wants the public norm of
  the good (IND rate a person, children half; extras scaled by how far its means go past the essentials, as households'
  own wants grow, `richOf` at average taste), never less in all than the best month of the trade's posted sales in a year
  (`S.qRec`); a higher price leaves out the twentieths with less first; how much of a budget a purchase may take is read
  off today's sales. An empty trade uses each twentieth's worth of a unit (`worthTable`). Builders and repairers use a
  constant slope.
- **The newcomer's forecast** (`entryView`/`entryViewNow`): what the town would buy (`townDemand`; an empty trade,
  `worthTable`); the price n+1 sellers settle at (Cournot on each seller's cost as the public figures show it, searched over
  the whole curve, `entrantPrice`), shares in proportion to margins, at most a cent under the cheapest; businesses opened
  but not yet making counted; where demand doesn't respond to price, the price is expected to fall to the dearest seller
  still needed. It sizes its own kit (its full share, a half, a quarter … 1/128, whichever earns most after the waits for
  machines `machWait` and buildings `buildWait`), at its own costs (machines at the founder's loan rate), financed as a
  typical founder would be (the survey's median money, `typicalOwn`). Its crew is the
  people it can hire at the going rate (`Lmax`) or any higher rate it chooses to pay everyone (`draw`); it makes at least
  its founder's full day (`ownQ`). Founders record their planned output (`f.planQ`) for the next founder.
- **Horizon** (`entryYears`): 1 ÷ (owners' required yield + the town's closures per business-year).
- **Track record** (`suTrack`): realised ÷ expected profit by trade, ratio of sums, shrunk toward the town's, counting
  young startups for the months they've run; founders, banks and incumbents scale forecasts by it. A founder values
  their own stake at their own forecast in the first year (`f.ev0`), then the larger of dividends and what it earns.
- **Startup cost** = the planned kit × "Startup costs"; premises the cheapest of leasing, buying, or a lot plus building
  (`spaceOptions`), each with its wait and a payroll reserve for it (`o.wc`). A kit with no buildings waits for no builder.
- **Financing** (`financeTerms`): the founder puts in what they can keeping a month of costs; a loan is taken only if the
  expected profit covers cost, interest and the expected loss from defaulting (`defaultCost`). **Refused founders save
  up** to the smallest stake at which a bank would lend, spending at the pace that maximises their own gain (`goalShare`),
  asking every 30 days, giving up after their horizon.
- **Shares**: a new business issues its startup cost ÷ `SHARE_PX0` shares ($10 each), all the founder's; they sell them
  to the funds (`openingAsk`).
- **New banks** (Nathan: "someone can start a new bank just like any other business"): opened when an equal share of what
  the town's banks earn on loans (at the terms of loans signed in the last 90 days) beats over its horizon the equity it
  must put in (`S.bankEq`). Each loan counts at what it's expected to bring in, (1 − pd) × rate − pd × loss, at the odds
  its bank priced it at, not its rate: dear loans to likely defaulters don't make banking look rich (the day-0 book, priced
  without odds, counts at its rate less the loss record). No yearly limit, no count limit.

## Banks
- **Several banks**, each with its own vault, savers, loans, equity and rates (`f.rate` mortgages, `f.sav` savings). Day 0:
  First Bank and Second Bank. Banks close only by failing.
- **Legal minimums, not lending triggers** (`canLend`): 10% reserve on savings (`RESERVE`), equity ≥ 8% of loans
  (`CAP_REQ`). `lendCap` (what a bank could lend today) is public: nobody asks a bank for more than it has (Nathan,
  2026-12-06: "builders should switch to smaller projects").
- **Equity is each bank's own profit choice** (Nathan, 2026-12-02; `bankEqNeed`): it keeps a buffer over the 8% where the
  chance of a year's losses eating through it × the cost of falling short equals what a kept cent costs its owners;
  profit goes to equity until there, the rest is paid out (released equity is not a dividend record: `f.capBack`). Below
  that it sells new shares to its biggest savers and the retirement pool (`bankRaise`), counting loans it turned away
  for want of money while equity earns more than owners require.
- **Savings rate**: monthly, the rate from 0 to its lending rate that pays it best (`savRateFor`): savings it would win
  from rivals or lose to them (savers who'd move at each gap: its own from its books, each rival's from that rival's
  books, `saverShares`, so a bank with no savers yet still sees whom it could win), times what a dollar of savings earns
  it, less the interest on all its savings, counting the pocket cash its savers would bank. A dollar earns its own
  lending rate × the share of its lendable money lent out; only as much as its rivals are short overnight earns the
  overnight rate instead, when that pays more (fixed 2026-12-10: every dollar used to count at the overnight rate
  whenever a rival was short, so savings paid more than loans). A bank whose vault turns savers away raises it the same
  day to what brings in enough (`bankRescueSav`); if its lending rate then falls below that, it reviews the rate the
  first day its vault pays savers again.
- **Moving banks** (savers, the market makers' funds and businesses, monthly when interest is paid): to the best-paying bank when a year's extra
  interest on their balance beats their own cost of switching (`saverCost`: hours of their own time at what an hour of
  it earns them, from 2 hours for the least loyal, who chase the best rate, to 200 for the most loyal, spread
  geometrically by their own base loyalty: 2 × 100^(loyalty ÷ 10%), `SAVER_HOURS_LO`/`_HI`; not the years in their
  job, which bind them only to their employer. Nathan, 2026-12-10. A fund: its market maker's cost. A business: `firmSwitchCost`, two hours at its
  hourly rate). Banks judge who'd move with the same costs.
- **Scarcity price** (`b.lam`): +0.25 points on a day it turns away a borrower who'd have taken the offer and whom its
  equity allowed; −0.1 on a day it turns nobody away; no ceiling. The quarterly base-rate test moves the base rate.
  (Still fixed steps: see Open problems.)
- **Interbank overnight market** (`interbankDay`): short banks borrow from those above reserve; a lender asks what the
  money is worth to it (its savings rate plus its own `b.lam`), a short bank bids up to its own rate.
- **Failure**: equity below zero, or refusing withdrawals 30 days running. The bank with most equity takes its savers and
  loans, buying the loans at what it expects them to bring in (`bookWorth`: each loan's balance less its expected loss
  over what's left of it, at the odds and loss share it was priced at); savers and overnight lenders share the shortfall;
  owners lose everything. No deposit insurance.
- **Loss record** (`S.bkLoss`): losses ÷ loans on the books at the month's start, weighted by dollars lent, fading a 36th
  a month. Feeds equity buffers and bank founding.

## Loans
- **Each loan priced for its borrower** (Nathan: loans judged on expected profit and risk; refuse beyond the profit peak).
  Default odds = track record (mortgages town-wide; business loans by trade; founders' loans and construction loans each
  their own record, `bizDefaultRate(g, kind)`, `conBase`) × how the odds move with payment burden, savings cushion and
  past record (bankruptcy, past defaults). That shape is learned monthly from the town's loan record (`pdFit`: each
  loan's burden, cushion and record at signing, the loan-years it ran and whether it defaulted; most-likely fit, starting
  from a weak prior belief). Loss if default = what collateral doesn't cover × the written-off share. The bank offers the
  lowest rate that earns its own rate (the same for businesses and people) up to the profit peak, after **its owners' cost of the risk to their stake**
  (`stakeCost`: one loan near the size of the equity costs a lot, many small ones almost nothing). Borrowers ask the
  banks they shop (see Housing) and take the cheapest offer that still pays them.
- **Terms**: the borrower picks the term (1-30 years, `BL_TERMS`) whose payments are worth least to them at what their own
  money earns, plus the cost of payments pushing them under (`coTerm`, `mortTerm`, `defaultCost`, `ruinP`: Brownian first
  passage on their own cash swings; a person's income swings as a job does at the town's unemployment record, and a
  default costs a home buyer what they put in plus the foreclosure bill).
- **Kinds**: mortgages (fixed rate, the term the borrower picks, "Down payment" setting; whether income carries the
  payment is priced, not capped); founders'
  loans (personally guaranteed); company loans (`coLoan`, the business's capital backs them); wage loans (24 months,
  unsecured, after a year, only what cash flow repays); construction loans (`conLoan`, below); rebuild loans
  (`rebuildOnCredit`, a mortgage on the home being built, only if the rebuilt home is worth more than it costs); repair
  loans (`repairLoan`, only repairs that pay, money set aside in `c.repFund`).
- **Construction loans** (Nathan, 2026-12-02): promised up to the crew cost of the next home; drawn as the work is done
  on paydays; interest only on what's drawn; repaid first from the sale. Priced from construction loans' own record of
  defaults per dollar paid out and losses (`conBase`, `conLGD`; before any record, builders' closure rate), not the
  finished home's value; the builder's cushion and record move the odds. Unsold after 2 years, or the builder defaults
  or closes: the bank takes the home and lot and sells it.
- **Debt and bankruptcy** (Nathan asked for both): a home sold short leaves debt; foreclosure bills 8%; evicted tenants
  owe arrears. Collection each payday: 25% of income above basics and housing plus savings above a month's cushion; bank
  first. Walking away from an under-water home is a choice weighed a year ahead (`walkAway`). Bankruptcy when debt
  exceeds a year's income or hasn't fallen in a year; it's priced into later loans, not barred.

## Shares and the order book
- **Stock market** (Nathan asked for one): a business issues as many shares as make one worth about `SHARE_PX0` ($10;
  a constant, so it can become $1) when it's founded (its startup cost ÷ $10) and on day 0. Each business has a
  **standing order book** (`S.book`, Nathan, 2026-12-06): a new order trades at once against the best resting ones at
  their price; the rest waits. `f.sp` = last trade (a bank's new-share sale and a forced sale's last resort count too).
- **Nobody picks their own stocks** (Nathan, 2026-12-07: "if someone wants to invest in the market, they must do so
  through a market maker"). People buy no shares. The only people holding shares themselves are founders (and their
  heirs) in their own business and banks' owners ("founders keep their own shares, and sell directly to the market
  makers"); they sell into waiting bids when short of cash and, on their look days, what they hold beyond what they want
  (`wantStock`, `bestAsk`). The bidders are the funds and the retirement pool, so founders sell only to them.
- **What a share is worth** (`fundPS`, Nathan, 2026-12-06: what the owner will actually get): cash per share (less the
  wages its workers have earned since the last payday, `wagesOwed`: a debt that grows daily and payday clears, so paying
  wages doesn't change the value; Nathan, 2026-12-11) + expected
  dividends ÷ its owners' required yield (`ownReq`); if closing is the owners' better choice, what closing pays
  (`closeValPS`, with its capital at `closeFetch`). A business under a year old is valued on `ownersEarnY` (its founder's forecast, its
  record taking over), not early payouts scaled up. Each person's value = fundamentals × market mood × their own view
  (`valueOf`, `OPINION_SD`). No momentum.
- **Valued on what it can pay now** (Nathan, 2026-12-10, after funds bid up a dying business on its last year's
  dividends and lost half their wealth when it closed): a year's dividends count only up to what it earns its owners
  now (`divYear`: at most its recent paydays' change in free cash, `flowM`, a year; not banks). A business with no
  workers (looking for staff, `f.vacant`) is valued at what closing would pay (`fundPS`).
- **Trading activity** (Nathan, 2026-12-06): each person has a fixed activity 0..1 (`investAct`): the most active look
  daily, the most passive every 90 days (`LOOK_MAX_DAYS`, `lookChance`), at funds and (holders) at their own shares.
- **New businesses' shares** (`openingAsk`, Nathan, 2026-12-06): the founder asks high and lowers each day nobody buys;
  the funds' bids take them.
- **New shares**: a business turning shoppers away 7+ days, priced at or above value, may issue enough to pay the extra
  wages (at most every 90 days, `ISSUE_GAP`); the funds buy them.
- **Stock index**: total return chained daily over businesses open both days; a closing business counts one last day at
  what its owners got (`f.closePS`). Its daily variance (`S.idxV`) is what banks count when a fund's shares are their security.

## Market makers and their funds
(Nathan, 2026-12-06: "townspeople choose it", "learn it for profit"; 2026-12-07: "people should be able to park their
money with a market maker", "market makers can compete for clients by charging lower fees or posting larger returns",
"market makers shouldn't divide their money evenly across all businesses, they should be profit seeking".)
- **A fund** per market maker (`makeFund`): a non-person record in `S.cit` (`F.fund`, like the retirement pool) holding
  money (clients'), shares, and loans in its own name.
- **Its money is in a bank account** (Nathan, 2026-12-10: "each fund keeps its cash in a bank account, like any saver"):
  savings `F.dep` at bank `F.bk` (its market maker's bank at first), earning that bank's savings rate monthly like anyone's
  (the interest is its clients' income, as dividends are). What comes in during a day (`F.cash`: clients' money, share
  sales, dividends, loans) is banked that evening (`fundBankDay`): a saver keeps pocket cash for days of its own living
  costs (`cashKeep`) and a fund has none. What goes out (shares bought, clients paid back, loan payments, a bank's new
  shares) is drawn from it, as far as its bank's vault can pay (`fundLiq`, `withdraw`); payments to a bank (loans, new bank
  shares) go bank to bank (`ibPay`). It counts as a saver everywhere: its bank's books, the money check (in the vault),
  a failed bank's losses (`cutDeposits`), its bank's model of who moves (`saverShares`), and the monthly moves to the
  best-paying bank, at its market maker's cost of switching (`saverCost` of the market maker: their hours at their
  loyalty × what an hour earns them; the person deciding is the market maker, so the people's rule fits better than a
  business's two hours of wages). Before 2026-12-10 the money sat as pocket cash outside the banks, backing no loans.
- Clients own units
  (`p.fu`); a unit is worth (money + shares at their last price − loans) ÷ units (`navOf`), so gains and losses are
  shared pro rata. Money in buys units at that value; money asked back is paid from the fund's money, the fund selling
  into waiting bids only at or above its own reservation price for that business; what can't be paid waits (`s.out`).
- **Fee**: a yearly share of clients' money (not the market maker's own stake), taken daily as new units for the market
  maker. Learned for profit like the spread: `MM_FEE_WIN` days `MM_FEE_STEP` higher, then lower; keep what earned more.
- **What it holds** (`fundPlan`, `fundWant`): each business that beats its savings rate (its own bank's, `fundRf`) gets er ÷ (risk aversion ×
  variance) of the fund's money, at most all of it (the market maker's own value and risk aversion; er = a year's
  dividends plus closing the gap to its value, over the price; variance = earnings risk `f.fv`, plus the common swing of all businesses' earnings values `S.vfv` on the whole book;
  never share-price swings: Nathan, 2026-12-07, "the funds shouldn't be influenced by price volatility").
  The plan is sized to at least the fund's money less the cash it keeps (clients put the rest in to hold shares and
  sized their stakes by their own risk aversion), but that floor only as far as the plan's return over its savings rate
  is worth its risk (`kRaw(rf)`; Nathan, 2026-12-10: the rest stays in its savings when shares don't clearly beat the
  bank), more when its expected return over a loan's rate is worth its risk
  (its own spread plus the index's swings on every dollar). The fund's money is counted at the market maker's own values
  (`fundEq`), so its own sales don't mark it down and push its asks lower. **Quotes**: the reservation price (where it
  wants exactly what it holds; `fundResPx`, closed form) ± its learned spread, sized toward the target at those prices;
  bids within the money it can draw today (beyond money asked back, the next loan payment and the cash it keeps), best expected return
  first.
- **Cash it keeps** (`fundCashWant`; Nathan, 2026-12-07: funds keep cash for their own reasons, no fixed percentage):
  up to where one more dollar of cash saves as much in expected forced-sale losses as it would earn a year more in shares
  than in its savings (the plan's expected return over its savings rate; the cash is in its savings account), or, while it
  owes, as it would save paying down its dearest loan, if that is more (that loan's rate over its savings rate, `fundLoanRate`;
  Nathan, 2026-12-11: the funds weigh the cash they keep against what their loans cost). A day's payouts (clients paid back plus loan payments, from its own
  record of the last `MM_REC` days, `F.payRec`) beyond its cash are raised by selling into waiting bids, each dollar
  losing d: the discount below the market maker's own values it would take selling its holdings into today's bids,
  best first, for the largest day on record (what the bids can't raise waits for cash to come in: no sale, no loss). So it keeps the j-th largest
  day on record, j = days × that yearly cost ÷ (365 × d): little when clients rarely cash out or bids sit near value,
  more when big withdrawals meet thin bids.
- **Borrowing** (`fundBorrow`, on the market maker's look days; Nathan, 2026-12-07: a fund borrows only when the
  expected return beats the loan's interest; 2026-12-10: only for shares it can actually buy): a loan left waiting in
  bids nobody fills, or in its savings, costs the loan's rate and earns only its savings rate, so it borrows only when
  its last bids all filled (none of its own still waiting in the book), and at most (a) what its bids would need today,
  placed as its quotes place them (best expected return first), to buy everything other sellers now offer at or below
  its bid prices, beyond its own money for shares (`fundFillable`), and (b) what the plan's return and risk alone want at
  a loan's rate (`kRaw`; never the floor of its own money, which doesn't fall as the rate rises) beyond its shares and
  all its money, the cash it keeps included (it never borrows to hold cash: that comes from its own money). It asks the
  banks for all, half or a quarter of that, priced like any loan (`fundQ`, `offerFrom`):
  default = the fund's equity running out within a year (`ruinP`) on its record's drift and swings (before a month of
  record, its holdings' price swings and the index's) after paying this loan's interest at the rate offered (`riskAt`,
  `q.ruin`: a dearer loan is likelier to go bad, as for any borrower), loss = what the shares fetch in a hurry. The term
  is the one whose payments are worth least at the offered rate (the odds don't depend on it). It repays its dearest loan
  (from cash or savings, beyond what it keeps and what it owes leaving clients and tomorrow's loan payments) with money
  the plan at the loan's rate no longer wants, or money that waited in its unfilled bids and can't buy anything today. A payment due that its cash doesn't cover is raised by selling shares
  into every waiting bid, best first (`fundRaise`, `any`): missing payments would make the whole loan its market maker's
  own debt. Three missed payments, or a fund owing more than it has at its market maker's own values, makes the rest its
  market maker's own debt (`bizDefault`), collected or written off as any.
- **Clients** (any adult, in funds other than their own) look at their own pace (`lookChance`): each fund's expected
  return over their savings rate after its posted fee, forward-looking from what it holds at their own values and its
  money at its bank's savings rate, less its loans' interest (no
  momentum), plus how its record has beaten the funds' average (skill), and its variance (holdings' risk blended with its
  record's swings as the record grows, `MM_REC` days weighing as much; `fundOutlook`). They pick the fund with the best
  return for its risk, hold E ÷ (risk aversion × variance) of what they could put at risk (investable savings plus
  stakes) there, ask back what's in any other fund, and hold nothing if no fund beats savings. Anyone short of a month's
  costs or in debt asks back what they need; buying a home, they ask back the down payment first (`raiseCash`).
- **Joining**: someone in the workforce with at least `MIN_ORDER` to put in, on their look days, when an equal share of
  the fees the funds' clients pay plus their own money's share of the gaps between prices and values (`S.gapEma`) beats
  their pay (out of work: what they'd take, `askShare`); one a day. **Quitting**: after `MM_TRY` days, when the last
  month's take (fees plus their own stake's part of the fund's spread earnings) is under the town's average pay; also on
  retiring or dying. Market makers are out of the workforce.
- **Closing a fund** (`closeFund`): clients, holdings, loans and business property move to the largest other fund at both
  funds' unit values (nobody gains or loses); with no other fund, loans become the market maker's own and everything is
  shared out in kind by claim (a claim is never below zero: a fund worth less than its loans leaves its clients
  nothing, and the market maker who takes on the loans everything); a broke fund pays the banks its cash and the rest is its market maker's debt.
- **Banks raising equity** sell new shares to the funds (what each plan wants at that price, from spare cash) and the
  retirement pool (`bankRaise`); a forced sale's last resort is the fund with the most cash that values the share at
  the price.
- **Estates and bankruptcy**: stakes pay estate debts and bankruptcy as far as the funds can pay today; the rest of the
  units pass to the heirs in equal parts.

## Housing
### Values
- **No land estimate anywhere** (Nathan, 2026-12-02: "with a home on it, only the land+home price matters; without one,
  supply and demand set land").
- **Homes are valued from comparable sales, in dollars** (`S.mkt.th`): log(price) = level + β·log(size × quality) +
  γ·log(location) − κ·wear + δ·apartment; the level moves `COMP_GAIN` (15%) toward each sale and stays put when nothing
  sells; β, γ, κ, δ refit on two years of sales, held near `COMP0` (0.55, 0.45, 0.6, −0.15). A sale is left out only for
  what an appraiser can see: a foreclosure or a seller in collection. Used for asks, mortgage collateral, net worth.
- **The market rent** (`S.mkt.rent`) is the mean of current leases (often a handful); it no longer enters any home's
  value, but still feeds `essDay`, landlords' rent yardstick and an owner's own `keepWorth`/`repairWorth` (see Open).
- **Empty lots by supply and demand** (`lotValues`): recent empty-lot sales weighed with the builders' bid (the best
  design's profit at the cheapest crew cost), discounted for when the lot would really be built on (`lotDiscount`,
  `S.lotWait`).
- **Keeping a home costs** the cheaper of repairing it and running it down (`keepMonth`); a rent stream is worth the more
  of "kept up" and "run down" (`incomeValue`).

### Selling and letting
- **Asks start high and come down** (Nathan, 2026-12-03). Every home for sale or empty home to let starts where its owner
  chooses (`startZ`) and is cut daily at the speed worth most to them (`cutPlan`, any speed, narrowed from the `CUT_KS`
  grid), from the market's record of how fast homes sell or let at each ask (`hzFit`), the holding cost (wear as a share of
  the price, `wearRate`, less rent coming in) and their waiting cost (mortgage or savings rate; a builder its loan rate
  plus normal profit; a foreclosing bank its rate plus its shortage). The ask stops at the plan's lowest (`HZ_LO`). Pressed
  sellers (in debt or under 14 days of costs) plan to a deadline against what a bank's sale would fetch (`forcedWorth`).
  An owner delists when keeping is worth more (`keepWorth`). Sale asks are measured against the larger of the comparables'
  value and what the home would really let for (`saleRef`, `rentValue`, `letWorth`); rentals against a wage yardstick
  (`letRef`).
- **Landlords choose their rents** (Nathan, 2026-12-02; `askFor`): a sitting tenant's renewal is the rent that maximises
  rent × the share of time let, λ ÷ (λ + μ), from the letting and tenancy records. The lowest rent is a cent (letting
  costs nothing an empty home doesn't). Landlords cash out when a year of rent less upkeep earns less than their savings
  rate (`holdPays`).
- **Buyers bid**: each has the most they'd pay; the top bidder pays the runner-up's most (at least the ask).

### Choosing, buying, renting
- **Each household values a home by its own taste** (Nathan, 2026-12-03; `tasteOf`, `homeShape`). A standard home is worth
  R a month = the smaller of what the household would put on housing (its means plus what it pays now, less groceries
  and power) and its next-best option (the cheapest empty home's ask per standard home); a home is worth R × (size ×
  quality)^0.55 × location^0.45 × e^(−κ·wear − 0.15·apartment − 0.5·bedrooms short) less the commute: what getting to
  work and back from it would cost them a month (`commuteMonth`: the cheapest of walking, the transit line and their own
  car, their time at `VOT` of their pay; see Streets). Renters take the empty home worth most less its rent; at renewal they move when another is
  better by more than a week's income. The homeless rent any home their cash covers.
- **Buy vs rent** (Nathan, 2026-12-02): a renter buys when the home's worth to them less the full monthly cost of owning
  (interest at the bank's offer, the down payment's lost interest, `keepMonth`; **no expected price change**) beats what
  they have. Whether income carries the payment is the bank's call. The homeless buy whenever a bank lends.
- **Buying to let**: anyone not buying to live in may buy to let, valuing the rent they'd really get (`letWorth`), on a
  mortgage past the down payment; banks count that rent as income (`mortQ`).
- **How often people shop** (Nathan, 2026-12-07): the household head's `investAct` sets the chance of checking listings
  today (most passive every ~6 months, `HOME_LOOK_MAX_DAYS`) and how many banks they ask for a mortgage quote (their own
  bank, up to all, `homeBanks`). The homeless and renters whose rent just rose or who are behind get +0.5
  (`HOME_PRESS_BOOST`).

### Building
- **Builders build the most profitable design** (Nathan, 2026-12-03; `bestDesign`, `bestSite`): a house of 1-4 bedrooms or
  a building of 2-30 apartments (studio to 4 bedrooms), any of four qualities, on a lot it owns if one pays, else the
  best-located free lot. Profit = each home's expected price (today's comparables: no trend) discounted for how long it
  would take to sell (Nathan, 2026-12-09; `buildK`): 180 days to build, then the homes competing for buyers ahead of it
  (`homesAhead`: every home listed for sale, whoever owns it, every empty home to let, since a renter who buys leaves a rental
  empty, and every other builder's planned homes; Nathan: "builders should take into account other homes being built")
  divided by the pace of sales (`newSaleRate`: a running record of every home sale, fading over ~2 years, `S.saleRec`).
  The carrying cost is the builder's own rate (`buildRate(f)`) **compounded** over the whole time (`carryK`), plus the
  finished home's wear while it waits unsold (`newWear`). No supply cutoff: building stops where that cost eats the margin.
  Less building at its own crew cost and the lot. A builder that can't finance its best design builds the best its money
  plus the biggest bank's `lendCap` covers. Built stock is sunk.
- **Crews** (Nathan: "hire while one more worker's homes are worth more than their pay"; `buildPlans`): over the next 180
  days it lists orders owed, orders expected at its quote (worth marginal revenue), and homes for sale it can fund, and
  adds a worker while their work is worth more than what the crew's pay rises by. At its weekly decision it lets go the
  workers beyond that crew, least productive first, never the founder (`builderLayoffs`; Nathan: "each business should
  decide in a profit maximizing way"): no waiting period.
- **Construction prices** (Nathan, 2026-12-02: "construction prices fall when buyers can't pay"): each builder quotes a
  price a unit of building, priced like a shop but tested over months; never below its crew cost. The going (lowest)
  quote values business buildings. Construction output per worker was doubled (Nathan, 2026-12-06).
- **Apartments** (Nathan, 2026-12-03): each is its own home record sharing a lot; building cost × (0.9 + 0.02 × (n − 1));
  at most 30 per building. A fire burns the whole building.
- **Building permits** (setting, default 5 a year): caps buildings put up for sale in any 365 days, a house or a whole
  apartment building each (Nathan: no zoning). Owners rebuild their own destroyed home without one.
- **Repairs and wear**: condition drops ~12 a year; at 0 the home is torn down (the owner keeps the lot). Owners buy a
  repair when it adds more than it costs, counting the extra time it keeps the home standing (`repairWorth`).

### Business property
- **Business real estate** (Nathan): every business but a bank stands on lots; a lot holds a home or a business. Values
  = replacement cost × recent business-property sales' price ÷ replacement cost; market rent = value × (required yield +
  wear) ÷ 12.
- **Rents**: owners choose an empty building's ask like landlords (`askFor`); a sitting tenant renews at its next-best
  cost (`renewRent`, `tenantAlt`), never above the ask to a newcomer. Tenants compare on rent day and move if another
  building or a lot pays better (`tenantMoves`). Empty buildings are listed after 60 days and sold to a builder after a
  year; for sale they use a single best ask (`sellerAsk`). Investors buy a listed business building when its rent yields
  at least their own required yield.
- **Bare lots go back to free land**: a business lot with no building on it, empty a month, is sold to a builder at the
  builders' bid; if no builder bids above zero it returns to the town's free land, still owed to its owner (`L.sell`):
  whoever later buys it, or the builder who builds a home on it and sells it, pays that owner rather than the builders'
  owners (`landToSeller`; an owner who died or closed: the builders' owners as before). Kept as a business lot, it was
  land no one could use, and the town's free land shrank.
- **Location** (Nathan, 2026-12-11: businesses value land by how close it is to occupied homes; edge lots are worth less;
  each trade cares a different amount): shoppers buy from the seller whose price plus trip is lowest, the trip being the
  trip from their home to its lot by the streets (`lotGap`: the off-peak drive, worn roads slower, in lots at side-street
  speed; Nathan, 2026-12-11: "fold it into traffic") × `TRIP_K` (1%) of the price a lot × the trade's reliance on customers coming in
  (`walkOf`: restaurants, entertainment 1; groceries 0.8; doctors, classes 0.6; household goods 0.5; rides 0.3;
  utilities, repairs, builders, banks 0). The trip is time, not money; whether they buy at all is unchanged. A lot's
  worth to a business a year (`locValY`): walk × `TRIP_K` × its trade's sales per business × (1 − 1/(sellers + 1): a
  business alone in its trade keeps its customers anywhere) × how much nearer the lot is to the occupied homes (mean
  distance, `locDay`) than the farthest lot (its mean trip to every occupied home, by the streets). Businesses pick land (`siteLot`), a building to lease or buy
  (`spaceOptions`, `leaseFor`) and moves (`tenantAlt`) on cost less that worth. An empty lot is worth at least the
  business bid: the trade that values nearness most, over the most central lot still free (with central land to spare
  the premium is competed away), capitalised at the required yield (`lotValues`).

## Streets, traffic and cars
(Nathan, 2026-12-11: "add cars, streets, intersections, traffic, actual driving, and a single transit line around the city
that is privately owned. A business needs to manufacture the cars, a business needs to repair the cars, there needs to be
a gas station. The roads also need to be maintained, and the roads are privately owned and every road is a toll road.
People have to drive to work, working hours vary slightly but are common enough to still cause traffic." Scope answers:
minute-by-minute cars; each street segment for sale; electric cars powered by Utilities with a charging station; the line
replaces the Transit trade, and people without cars ride it or walk; main roads plus side streets; cars per working
adult; streets start spread among citizens.)
- **The streets** (`streetsInit`): a corner every `BLK` (5) lots each way, joined by street segments (157 in all). The
  lines x = 10, 25, 40 and y = 10, 25 are main roads (50 km/h, `CAP_MAIN` 10 cars a minute each way); the rest side
  streets (30 km/h, `CAP_SIDE` 4: stop signs and lights). A lot is `LOT_M` 200 m; walking 5 km/h. A lot reaches the
  streets at its block's nearest corner (its driveway: no toll).
- **Owners and tolls**: each segment belongs to a citizen (at the start dealt among the adults from a shuffled list,
  `streetsOwners`; a dead owner's passes to the oldest adult they lived with, else the oldest in town) and charges a toll
  a car (`TOLL0` 25¢ at the start), paid by the driver as they turn onto it (cash, then savings), and income to its owner.
  Once a week (`streetWeek`) the owner moves the toll a step (10%, at least 5¢) the way that raised the week's takings
  last time, and back when they fell. A street that took nothing in a week cuts its toll (with no cars, a higher toll
  looks no worse than a lower one: tolls on empty side streets used to climb ~10% a week forever, to $1,000+ a car in
  two years); a free street that cars used tries charging.
- **Wear and upkeep**: a road wears `ROAD_DAY` a day and `ROAD_CAR` a car (condition 0-100); a worn road is slower (half
  speed at 0). Below `ROAD_FIX` (85) its owner buys road work from Home repair (a unit restores `ROAD_PTS` a block),
  up to as good as new, spending at most the week's takings and keeping a month of their own costs.
- **Buying and selling streets**: a segment is worth its takings less upkeep a year (a ~half-year average) at the
  required yield (`segValue`); each person reads that through their own fixed view of it (`segView`, spread as views of
  shares). Each week the looking investor (look day, money free to invest) who values it most buys it at the midpoint
  of the two values, when theirs is above its owner's.
- **Getting to work** (`commuteDay`, weekdays): every working adult with a home goes from home to their workplace's lot
  (a bank, with no lot, works from the town centre) and back. Each business starts its shift at its own time (`shiftOf`:
  7:00 to 9:30 in 15-minute steps, most around 8:00-8:45) for `WORK_MIN` (8.5 h). Each commuter walks, rides the line
  or drives their own car, whichever costs them least: money plus their time at `VOT` (half) of their hourly pay. A
  driver leaves as late as yesterday's drive allows plus a margin of their own (3-10 minutes), on the route that costs
  them least at yesterday's minutes and today's tolls (drivers whose time is worth within ~10% route alike).
- **Traffic, minute by minute** (`stDrive`): each segment passes at most its capacity a minute each way and takes at
  least its length at the limit; cars move through the network in time order, each queueing behind those ahead, so the
  peaks where shifts start and end together are slow. Each segment's minutes are remembered from day to day
  (`TT_KEEP` 0.8), and drivers plan on them.
- **The transit line** (replaces the Transit trade): one business runs buses round a loop of main roads (x 10-40, y
  10-25), both ways, every `TR_H` (10) minutes, stopping at every corner on it, in the cars' traffic (+`TR_DWELL` half a
  minute a stop). A ride is a unit of its output at its price, bought per trip; when the day's rides are sold out, the rest
  walk (rides turned away, for its pricing). It prices like any business but no rival can open (no entry threat).
- **Cars**: an electric car is bought from Car making and lasts `CAR_LIFE` (15) years. Driving uses charge (`CHG_KM`:
  a unit of Charging, 10 kWh, is ~55 km) and wears the car (`AREP_KM`: a $100 repair every ~1,250 km); both are wants
  bought like other goods (Charging an essential). A car whose charge has run out (`CHG_FLAT`) or that has broken down
  (`AREP_DOWN`) stays home until charged or repaired. When choosing how to get to work, a km costs those at today's
  prices. At the start `CAR_SHARE0` (60%) of working adults have a car of random age.
- **Buying a car** (`carBuy`): on their look days someone without a car who would drive if they had one weighs what it
  saves them a month (the cheapest other way less driving, 21.7 working days) against its cost a month (price × (their
  savings rate + 1/life) ÷ 12), and buys from the cheapest car maker with one in stock, from cash and savings, keeping two
  months of their costs. None in stock: each maker they could have paid counts a sale turned away. No car loans yet.
- **Charging** draws its power from Utilities as it charges (`inp`: half a unit of power a charge, `powerFor`,
  `powerPay`), paid out of the sale, at the cheapest utility with power left today; with none, it can't sell. Its cost of a
  unit counts the power (`inpCost` in `margCost`, `pubCost`, `unitCostLR`).
- **Measures**: `S.cm` holds the day's commuters by mode, minutes, late arrivals and the morning drives (for the map's
  Traffic view).

## Research and disasters
- **Research** (Nathan: "add research spending"): each business sends the share of its workers that maximises its output
  after the gain; breakthroughs multiply tech 1.05-1.15; rivals close 10% of the gap a year.
- **Disasters** (Nathan: "random (unlikely) events that destroy capital"): Off / Rare / Normal / Frequent. Fires only
  (Nathan, 2026-12-10: "take out earthquakes and floods"): each building, a home, an apartment building or a business
  building, burns down with chance ~0.3% a year. No insurance: a destroyed home's mortgage becomes the owner's debt;
  owners rebuild (on credit if it pays) or sell the lot to a builder. A business whose building burns loses its stock and
  closes 14 days; a tenant looks for new space.

## Measures and charts
- **CPI**: fixed basket from days 0-60, then frozen; goods and rent. Its rent, and the rent chart, is the median current
  rent at full condition, not the average (Nathan, 2026-12-11: with few homes let, one odd lease swung the average). **GDP**: expenditure side (household purchases, rent and imputed
  rent, new construction at what was paid, machines), yearly rate from the last 30 days, real = ÷ CPI.
- **Hours to buy the basket** (Nathan's "Big Mac index"); saving rate and money velocity over whole pay periods.
- **Charts** (Nathan, 2026-12-06): nine sections, five graphs a row, each price its own graph; every graph can be hidden
  or deleted (`econ.graphs`, `ui.js`). Charts, not header chips (only Day stays); no wellbeing score; no land in the UI.
  Per-business market value and total return (`S.hist.biz`).
- Single-line text fits at 1280 px; tables widen columns to their widest cell (`DataTable.fitCells`, `ui.js`).

## Settings (`PARAM_DEFS` in `ui.js`)
Price change per week, Raise to switch at once, Skill gaps,
Startup costs, Research payoff, Payday every, How fast wants grow, Sickness, Retired year is worth, Birth rate,
Disasters, Building permits, Starting mortgage rate, Starting savings rate, Down payment, Starting cash, Industry owners.
Kept limits besides these: 10% reserve and 8% equity (law),  40-hour week, 30 apartments a
building, want meter −50..200, retirement contributions ≤ 15% and pensions ≤ 25% of wages, share issues 90 days apart,
output at old age ≥ 30%, bank closed after 30 days refusing withdrawals, the minimum-output rule, the last business in a trade staying open.

## Open problems
- **Speed at 1,000 people** (2026-12-11): about 1 s a simulated day in Node (a 100-person town ran ~0.06 s). The page
  stays responsive by working a day out in steps (`tickSteps`, ~50 ms a frame; the same day as `tick`) and drawing only
  whole days, the tables only their rows in view. Everyone does about ten times the looking (funds, banks, lots, jobs);
  the cost is spread over startups (~25%), share trading, housing and loan pricing (~900 mortgage quotes a day, each
  pricing ~550 rates in `offerFrom`). The longest single step left is share trading (`stockDay`, ~200 ms).
- **Car makers sell few cars** in the first months: 60% of workers start with cars lasting 15 years, so a maker built for
  daily sales starves and cuts its price; no car loans, and nobody sells a car secondhand.
- **Home repair** employs a large share of the workforce (also at 100 people on main: 10-22 of ~40 workers in year 1),
  and the CPI roughly triples or quadruples in the first year (the start's spare money).
- **Startups**: ~80% close within 3 years, mostly when the founder leaves for a job; founders' forecasts still run high
  (a newcomer's expected price where demand doesn't respond, e.g. repairs, is unsolved).
- **Minimum-output rule** (`K_FLOOR`/`K_CAP`): removing it needs startups not to wait months for machines and buildings.
- **Last business in a trade** still never closes. Letting it close (owners' test only) empties trades for good: a
  newcomer's forecast for an empty trade sees no productivity (`entryViewNow`: `per` = 0 with no sellers) and little or
  no demand (`worthTable` from today's wants), so nobody refills it; once manufacturing empties, no one can start
  anything. In a 1-year seed-1 trace with the guard off, health, transit, restaurants, manufacturing, schools and
  entertainment emptied and stayed empty 150-250 days. Fix entry's view of an empty trade first.
- **One-person businesses** make most short paydays (sales under a full wage).
- **Required yields still follow the savings rate's spikes**: a bank in trouble paying ~38% on savings lifts everyone's
  `oppRate`, so in seed 1 the median `ownReq` went from ~7% to ~45% in years 3-4 even with no fund loans counting.
- **Secondhand machines** often fetch little (median 1-70% of new across businesses in a seed-2 trace): few businesses
  have a gap at once.
- **Machine maker** crews still swing with investment waves; it can over-stock.
- **Young banks** can make one loan many times their equity (construction promises aren't in `canLend`; company loans to
  young builders are priced at the trade's low prior).
- **Market rent from a few leases** still drives `essDay` (and so `investable` and other cushions), landlords' yardstick
  and owners' keep/repair sums; "Price ÷ yearly rent" reads oddly.
- **Home glut** (eased 2026-12-09, not gone): asks fall to `HZ_LO` and each sale pulls the level down; builders mostly
  put up Basic studios. Builders now weigh time to sell (see Building): seed 44123 peaks at 86 homes for ~73 households
  (was ~99) and ends year 7 with 88 homes, 16 empty (was 98 / 24), price $49k (was $14k). Still open: new homes sell
  at 3-5× their crew cost at the comparables' price, so building pays even with a multi-year wait, and a burst of cheap
  sales speeds the sales record and sets off a few more buildings (seed 44123 years 6-7: 83 → 88 homes); the comparables
  price still goes stale when nothing sells (it dipped to $27k at day 2100). Tried 2026-12-09 (not kept): unsold
  listings as evidence in the comparables (each unsold day pulls the level down toward what the ask, adjusted for the
  home's features, says). In seed 44123 the stale stretch has asks 10-50% ABOVE the level, so "worth at most the ask"
  never binds then; a bound that tightens below the ask the longer a listing sits (ask × (typical days to sell ÷ days
  listed)^(1/the record's ask sensitivity)) does track the asks down with no stale high, but a lower level means cheaper
  homes, more sales, a faster sales record and more building: more empty homes, not fewer (see HISTORY.md). The glut's
  driver is the sales pace builders read, not the price level. Earlier, tried (not kept): builders forecasting a new home's price from
  rents, as the price-to-rent ratio buyers paid (moving 15% toward each comparable sale, from the comparables' level
  before the first sale) × today's market rent, and as today's rent capitalised at the buyers' blended mortgage and
  savings rate. Both made builders build more, not less: rents jump in the first year or two (the start's spare money)
  well ahead of sale prices, so the forecast ran 1.5-2× the comparables during the boom when the glut is built
  (4 towns × 5 years: 4.9 and 5.6 homes a year vs 4.0, empty homes 14.0 and 15.1 vs 11.4, real GDP/person $9.4k and
  $7.3k vs $9.9k; seed 44123 ended with 33 empty vs 24). Falling rents did pull the forecast down later, but crew costs
  fall too, so building still paid. What the line-up (`homesAhead`) misses is that a buyer who rents today leaves a
  home empty: counting empty homes to let as ahead too cut seed 44123's early building (84 homes, 11 empty at day 1200
  with the rent forecast) but builders built again in years 5-7 (98 homes, 28 empty), and on its own did nothing for
  seed 44123; both were noisy on 4 towns (one collapse).
- **"Price change per week" cap** (Nathan: remove it): tried pricing with no cap, moving only to prices that still pay
  on the touchiest / least touchy reading the business's own record allows (a band from its estimate's error), and
  capping inelastic and sell-out prices by the households' demand curve. Prices still blew up in some towns (4 towns ×
  5 years: average CPI 165,000, real GDP/person $8,591 vs $9,646). Kept for now.
- **"Raise to switch at once"** (Nathan: switching should come from each person's own loyalty): tried switching as soon
  as an offer beats pay × (1 + own loyalty), employers reading the town's loyalty spread. Unemployment 10.7% (vs 2.7%),
  one collapse, real GDP/person $8,568: without the search friction the curve gave, crews and founders churn. Kept for now.
- **Shares still trade at ~0.6 of their value** (traced 2026-12-08, seeds 1-2). Three causes, none fixed yet:
  - *Two risk scales*: values use a premium of risk aversion × `PREMIUM_PER_RA` (1.25%, i.e. a market variance of 1.25%
    a year at a full stake), while the funds size holdings by mean-variance on `RV0` (14.6% a year, per business and
    for the common swing) and then on measured `f.fv`/`S.vfv` (100-500% a year). At a price equal to value a fund with
    risk aversion 4 wants ~8% of its money in shares (seed 1, day 10: the farm's reservation price 499 against a value
    of ~950), so prices settle where expected returns reach ~60% a year. Tying `RV0` to `PREMIUM_PER_RA` (4 towns × 5
    years) lifted price/value to 0.88 on its own but real GDP fell to $9,162; on top of `fundReq` funds borrowed at ~47%
    and GDP fell to $8,988.
  - *Measured earnings risk is mostly the valuation's own jumps*: in 3-year traces about half of the squared 90-day
    changes of `fundPS` come from flips between carrying on and closing (`earnView` against `divYear`), the rest from
    `ownReq` and lumpy trailing dividends; the market's dividends themselves vary ~5% a year.
  - *Tiny trades reprice whole businesses*: index days of ±20-60% come from $1-3 trades between funds (often among
    20+ small funds with opinions ±26% apart) setting the farm's last price; fund unit values, clients' fund records
    (`F.rV`, 200-1500% a year) and banks' fund-loan pricing (`fundQ`) all read those marks. Clients judging funds without
    the record (holdings' risk only) cut early withdrawals (day 10: $1.5M asked back per fund to none) but alone left
    GDP lower ($9,674).
- **Fund loans** run ~33% a year (~45-55% since funds bank their money, 2026-12-10): funds expect a share's gap to its value to close within a year (`fundPlan`'s er), so
  borrowing at that rate still pays them, and banks lend since the shares cover most of a default. Mortgages ~11%,
  company loans ~19% in a 4-town, 5-year run. Funds' cash swings widely (from none to most of a fund's book): the
  largest payout day on record sets it, and an early wave of withdrawals is kept in mind for `MM_REC` days.
- **Private information still read**: a newcomer's crew (`Lmax`, `draw`) from every worker's own pay, loyalty and
  productivity; machine makers' demand (`machDemand`) from buyers' own price tests (`evE`); the town's builder crew cost
  (`S.bcu`) from builders' own books; founders' planned output (`f.planQ`) and businesses' machine budgets.
- **Fixed numbers left**: `PREMIUM_PER_RA` (the scale of a person's risk taste), `MOVE_CAP` still limiting new-share
  issue and forced-sale prices.
- **Price level**: the first-year surge from the start's spare money; some towns drift down as money piles into vaults.
- High inequality (Gini ~0.7).
- **Bank lending rate still moves in fixed steps** (`b.lam` ±0.25/0.1 a day, base-rate test ±0.5 a quarter, 1.5% floor).
  Tried: pricing scarce money as a sealed-bid auction over each bank's month of applications, with the base at a lent
  dollar's cost. Borrowers' bids run to hundreds of points (small loans, buyers with a large housing gain), and with the
  base at cost the savings rate and lending rate chase each other (each set from the other) and through the overnight
  rate; rates swung 1-150% and credit to the funds exploded. A replacement needs the savings rate and the lending rate
  chosen together, and banks' market power (few banks) in the base rate.
  Tried again 2026-12-09 (Nathan's plan: the surcharge set so a month's applicants' demand fits the bank's money, with
  loyalty slowing savers' bank moves): same failure, surcharges jumping to 100-700 points (see HISTORY.md). Known
  side faults it found (`savRateFor` counting every savings dollar at the overnight rate; banks with no savers paying
  ~0%) were fixed 2026-12-10. Savings still swing wholesale between banks because a few rich savers hold most of them
  and even 200 hours of their time is worth less than a year's interest gap on it.
  With loyalty (2026-12-10) the rest stick, so banks pay further under their loan rates; in some towns money then drains
  into the market-maker funds' idle cash, lending shrinks and unemployment rises (4 towns × 5 years: 1.97% → 3.22%; see
  HISTORY.md). Traced: the funds' spare money sat as pocket cash outside the banks (backing no loans); since 2026-12-10 it
  is in their bank savings (see "Market makers and their funds"). Lending recovers and unemployment falls, but banks now
  lend the funds' money back to the funds. Funds then borrowed at 50%+ for share bids that often didn't fill; since
  2026-12-10 they borrow only for shares sellers offer at their prices and repay idle money (see "Borrowing"), which
  brought real output back near main's (HISTORY.md, 2026-12-10). Fund loans still run ~45-55% (see "Fund loans").
- **New-bank equity floors** (`BANK_EQ0`: 2% of all money to found one, 1% as the raise floor) are still fixed.
