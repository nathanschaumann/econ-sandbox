"use strict";
/* =============================================================================
   MODEL
   ========================================================================== */
const IND = [
  { id: "farm",    ind: "Farming",       good: "Groceries",       kind: "Essential",  w: 3,   rate: 69, price: 12,   per: 5.5 , spoil: 0.15, top: 2.2, master: 2, capWk: 16, rd: 1, aB: 0.1, aM: 0.2 },
  { id: "util",    ind: "Utilities",     good: "Power & water",   kind: "Essential",  w: 3,   rate: 62.1, price: 5,   per: 13 , spoil: 1, top: 3, master: 4, capWk: 40, rd: 0.75, aB: 0.15, aM: 0.15 },
  { id: "build",   ind: "Construction",  good: "New homes",       kind: "Homes",      w: 3,   rate: 0,  price: 90000, per: 0.002 / 0.55, spoil: 0, shop: false, wantLabel: "Housing", top: 3.5, master: 5, capWk: 8, rd: 0.5, aB: 0, aM: 0.06 },   // aB 0: builders and repairers work on their customers' lots, not in a building of their own
  { id: "health",  ind: "Healthcare",    good: "Doctor visits",   kind: "Essential",  w: 3,   rate: 0.14, price: 170, per: 0.39, spoil: 1, top: 6, master: 10, capWk: 30, rd: 0.3, aB: 0.08, aM: 0.12 },
  { id: "transit", ind: "Transit",       good: "Rides",           kind: "Basic",      w: 2,   rate: 15, trip: true, price: 2, per: 150, spoil: 1, top: 2, master: 2, capWk: 12, rd: 0.7, aB: 0.05, aM: 0.25 },
  { id: "rest",    ind: "Restaurants",   good: "Meals out",       kind: "Comfort",    w: 1.2, rate: 13.8, price: 15,   per: 4.4, spoil: 1, top: 2.5, master: 3, capWk: 10, rd: 0.5, aB: 0.08, aM: 0.04 },
  { id: "mfg",     ind: "Manufacturing", good: "Household goods", kind: "Comfort",    w: 1.2, rate: 4.14,  price: 25,  per: 2.6, spoil: 0.02, top: 3, master: 4, capWk: 24, rd: 1, aB: 0.1, aM: 0.2 },
  { id: "edu",     ind: "Education",     good: "Classes",         kind: "Investment", w: 1,   rate: 2.76,  price: 100,  per: 0.66, spoil: 1, top: 5, master: 8, capWk: 20, rd: 0.3, aB: 0.09, aM: 0.03 },
  { id: "ent",     ind: "Entertainment", good: "Shows & games",   kind: "Luxury",     w: 1,   rate: 13.8, price: 15,   per: 4.4, spoil: 1, top: 5, master: 8, capWk: 6, rd: 0.7, aB: 0.1, aM: 0.05 },
  { id: "repair",  ind: "Home repair",   good: "Repairs",         kind: "Upkeep",     w: 1,   rate: 0,  price: 150, per: 0.44, spoil: 1, top: 3, master: 4, capWk: 4, rd: 0.4, aB: 0, aM: 0.08 },
  { id: "bank",    ind: "Banking",       good: "Mortgages",       kind: "Finance",    w: 0,   rate: 0,  price: 6.5, per: 1, spoil: 0, shop: false, top: 6, master: 8, capWk: 20, rd: 0, aB: 0, aM: 0 },   // capWk: a new bank's equity
  // Cars (Nathan, 2026-12-11): electric cars, their charging (power bought from Utilities: inp) and their repairs. size: a day's want per
  // person the town's starting businesses are sized for (cars, charging and repairs are wanted by driving, not as wants that grow on their own).
  { id: "cars",    ind: "Car making",    good: "Electric cars",   kind: "Durable",    w: 1,   rate: 0, size: 0.003, dur: true, price: 20000, per: 0.02, spoil: 0, top: 3, master: 4, capWk: 30, rd: 1, aB: 0.15, aM: 0.3 },
  { id: "charge",  ind: "Charging",      good: "Charging",        kind: "Essential",  w: 3,   rate: 0, size: 1, price: 4, per: 60, spoil: 1, top: 2, master: 2, capWk: 20, rd: 0.5, aB: 0.1, aM: 0.4, inp: { g: 1, q: 0.5 } },
  { id: "autorep", ind: "Car repair",    good: "Car repairs",     kind: "Upkeep",     w: 2,   rate: 0, size: 0.045, price: 100, per: 4, spoil: 1, top: 3, master: 4, capWk: 8, rd: 0.4, aB: 0.1, aM: 0.1 },
];
const NG = IND.length, H = 3, EDU = 7, B = 2, REP = 9, BANK = 10, CARS = 11, CHG = 12, AREP = 13, N_CIT = 1000, SHARES = 1000;
const BUY_AT = 40, PASS_AT = [BUY_AT, 10, -20], WANT_FLOOR = -50, RICH_CAP = 20, INC_DAYS = 28, SAVE_DAYS = 30, START_INC = 6600, RELIEF = 50;
// Pricing (see "4. Prices" in tick and priceWeek): one rule for every business that sells to shoppers. It sets the
// price (and the output and staff to go with it) for the most profit, from its own sales. Once a week (each business on
// its own weekday) it:
// - Learns how its customers respond to its price. Its posted price sits PX_TEST above or below its chosen price, two
//   weeks up then two down (a small deliberate test; the 4-week cycle keeps paydays from looking like a response). Each
//   week's change in units wanted (sold + turned away) against the change in its price gives a reading of its demand
//   elasticity (customers switching to a rival who is cheaper count as part of it). Readings are pooled with weight PX_KEEP
//   a week (older weeks count less), weighted by how far the price moved, and shrunk toward PX_E0 (worth PX_PRIOR of
//   price variation). The estimate is never above 0 (demand never rises with the price); no lower limit.
// - Prices where marginal revenue = marginal cost: price = cost × e / (e − 1) when demand is elastic (e below −PX_ELASTIC).
//   When it looks inelastic, a higher price brings in more and costs less, so it raises by a full step. Its chosen price
//   moves at most the "Price change per week" setting a week.
// - Marginal cost: the pay for a unit of output at its hourly rate, ÷ labour's share of output (1 − aB − aM: more output
//   also needs more buildings and machines). Stock on hand is worth less: a unit it already has replaces one it would
//   otherwise make X days later, and loses (1 − spoil)^X meanwhile, so with X days of extra stock it counts that much less.
//   A service down to its last worker, who makes more than it sells, counts only the share of its capacity it sells.
// - Sets output to match: units wanted at the new price (the last 4 weeks' average, moved by the price change at its
//   elasticity, with no limit on how far it moves), plus for goods that keep, the gap to STOCK_NORM of a day's sales closed over
//   RD_DAYS. It hires (daily) while it makes less than that, and once a week lets go of workers whose output it doesn't
//   need: least productive first, never the founder or its last worker.
// - Weighs the threat of a newcomer (see entryView: what a would-be founder expects from the town's demand, at the price
//   n+1 sellers would settle at, over its horizon entryYears). That gives the "entry price": the cheapest price in the
//   industry above which a newcomer would come. A business whose own price decides it (every rival already charges more)
//   and whose most-profit price is above it compares, over the horizon: (a) limit pricing, just under the entry price
//   (PX_LIMIT, with its test on top), keeping its customers; (b) the most-profit price, with chance P a newcomer opens
//   once its premises could be up (entryLag: founders open as soon as it pays), after which it keeps businesses/(businesses + 1)
//   of its sales at the entry price. It picks the larger. P (the threat of entry, entryThreat): 0 if
//   there's no builder or manufacturer to fit out premises; otherwise the chance of an opening over its horizon at the
//   town's public record of how often businesses open in its trade while its price is above the entry price. No limit on how many businesses an industry has, or
//   how many open a day.
// - Sold nothing all week (nobody even asked): it learns nothing about its customers, and cuts a step (not below its
//   marginal cost).
const PX_TEST = 0.03, PX_KEEP = 0.85, PX_PRIOR = 0.003, PX_E0 = -3, PX_ELASTIC = 1.05, PX_WEEKS = 4, PX_OUT = 2, PX_LIMIT = 0.99, ENTRY_POOL = 20, PX_EXCESS = 2, PX_SLACK = 0.1,
  STOCK_NORM = 0.5, RD_DAYS = 7;
// Job switching (see jobHop): the chance an employed worker takes a better open job within 30 days, by the raise it
// offers over their own last 30 days of pay (counted against pay × (1 + loyalty)). Points are [raise, 30-day chance],
// joined by a smooth (monotone) curve; at the last point or above they switch that day. The "Raise to switch at once"
// setting stretches the curve along the raise axis (default 60%).
const HOP_PTS = [[0, 0], [0.05, 0.01], [0.25, 0.25], [0.5, 0.75], [0.6, 1]], HOP_WIN = 30;
// Loyalty: each worker's own pay bonus a new job must beat, 0-LOY_MAX of pay, plus LOY_YEAR a year in the same job
// (back to their own base on switching).
const LOY_MAX = 0.10, LOY_YEAR = 0.01;
// Undercutting (Nathan, 2026-12-02): each side weighs it. See undercutDay.
// Grid of shares of a rate a person out of work considers asking (1 = the full rate).
const UC_GRID = 0.01;
// Hourly pay (see "5. Payday" and "Hourly rates" in tick). Each business posts one hourly rate, f.hr, in cents for a 1.0×
// worker (a beginner, the "Productivity" column's 1.00×); each worker earns f.hr × their productivity there × c.disc (1, or
// less for someone hired on their own lower offer) for HOURS_WEEK hours a week, paid on payday for the days worked.
// Once a week (at most) a business picks the rate that earns it the most (rateChoice), up to what one more worker's work is
// worth; it cuts only when the job market lets it, never because it is losing money. A payroll its cash can't cover comes from a
// company loan over WAGE_LOAN_MONTHS (as much as a bank will price and lend); past that it pays
// what it can and lets workers go. OWNER_SHARE: the share of sales owners took under the old profit sharing, used to
// set day-0 rates and a new business's dividend guess.
const HOURS_WEEK = 40, OWNER_SHARE = 0.3, WAGE_LOAN_MONTHS = 24;
// Productivity (see prodRel): talent spread; classes for ~63% of the class gain; output units of a seasoned worker; a typical starting worker's years in the job.
const TALENT_SD = 0.3, CLASS_K = 80, SEASONED_EFF = 2, START_YEARS = 5;
// Housing and banking. Money is in cents.
const N_HOUSE = 104, MAP_W = 50, MAP_H = 35, START_RENT = 60000, LEASE_DAYS = 30, REPAIR_RATE = 1.64, REPAIR_PTS = 1, DECAY = 12 / 365,
  RESERVE = 0.1, LIST_VACANT_DAYS = 60, MOVE_DAYS = 7,
  PERMIT_DAYS = 365,   // "Building permits" caps the buildings (a house, or an apartment building) builders put up for sale in any PERMIT_DAYS
  GARNISH = 0.25, BK_EXEMPT = 100000, BK_DAYS = 7 * 365, FORE_COST = 0.08;   // debt collection, bankruptcy
// Home values and lots (see "Home values, empty lots and builders" below, and DECISIONS "Housing and land"). Nathan
// (2026-12-02): no land estimate anywhere. A home is valued as a whole from recent comparable sales; an empty lot by supply
// and demand (builders' bids and recent empty-lot sales); builders build when a new home sells for more than its full cost.
// Sizes and qualities: BED_UNITS × QUAL_UNITS is the builder output a home takes (a standard 2-bedroom = 1). On day 0 a
// standard home's building is priced at BLD_SHARE0 of its price (each builder's starting quote; then builders price for
// profit, see "Construction prices").
// Comparables: each arm's-length sale moves the price level COMP_GAIN of the way to what it says (and the spread, S.mkt.sig);
// the size, location and condition adjustments are fitted on the last COMP_DAYS of sales (weighted e^(−age/COMP_TAU)),
// with COMP_RIDGE sales' worth of pull toward COMP0, the usual adjustments (a thin market can't swing them; years of sales
// can). Empty lots: LOT_BID_W = weight of the builders' bid beside recent empty-lot sales. Business property: BIZ_Q_W =
// weight of "replacement cost" beside recent sales. BUILD_T: days from starting a home to selling it.
// Apartments (Nathan, 2026-12-03): a builder may put several apartments on one lot instead of one house; each apartment is
// its own home (sold, let, repaired and mortgaged on its own) sharing the lot with its siblings. Bedrooms 0 = a studio
// (apartments only). An apartment takes the builder output of a house its size × aptF(n) for a building of n: shared
// roof, walls and foundation save APT_SAVE, each further apartment adds APT_STEP (stairs, corridors, fire separation, a
// stronger frame and lifts as it rises). APT0: the comparables' prior on an apartment's price against a house of the same
// size and quality (no yard or own walls); sales refit it. APT_MAX: the most apartments a builder considers on one lot.
const BED_UNITS = [0.5, 0.7, 1, 1.3, 1.65], APT_MAX = 30, APT_SAVE = 0.1, APT_STEP = 0.02, APT0 = -0.15, QUAL_UNITS = [0.75, 1, 1.25, 1.6], QUAL_NAMES = ["Basic", "Standard", "Good", "Luxury"],
  BED_MIX = [0.15, 0.3, 0.4, 0.15], QUAL_MIX = [0.25, 0.4, 0.25, 0.1], BLD_SHARE0 = 0.55, LOC_K = 1.4, LOC_NB = 0.35,
  COMP_DAYS = 730, COMP_TAU = 180, COMP_GAIN = 0.15, COMP_RIDGE = [1, 10, 10, 10, 10], COMP0 = [0.55, 0.45, 0.6, APT0], COMP_SIG0 = 0.1, LOT_BID_W = 2, BIZ_Q_W = 2, BUILD_T = 180;
// Stock market (see stockDay). A business issues shares worth about SHARE_PX0 (cents) each when it's founded (and on day 0,
// after the starting stakes are dealt out in SHARES shares each); f.shares grows when it issues more.
const SHARE_PX0 = 1000;
const MOVE_CAP = 0.05, MOOD_KEEP = 0.995, MOOD_SD = 0.01, OPINION_SD = 0.15,
  MIN_ORDER = 20000, NEED_ASK = 0.95, FORCED_DISC = 0.8, HOME_DISC = 0.9,
  ISSUE_GAP = 90, SHORT_RUN = 7, FUND_PAYDAYS = 4, REV_EMA = 0.03;
// Startup costs and business loans (see "7. Startups" and bizLoanDay). A bank startup costs IND[g].capWk weeks of the average
// wage; any other costs the premises and equipment it plans (entryView), × the "Startup costs" setting, paid to the builders. Founders pay what they can, keeping a month of costs; a bank
// lends the rest over the term they pick (BL_TERMS) at a rate priced for that founder (see "Pricing each loan": what the business should earn
// plus their pay there, their savings, debts and record, and its capital as collateral). The industry's track record is
// its default rate per loan-year (weighted by each loan's expected risk), shrunk toward all industries, shrunk toward
// BL_PRIOR_DR; a default's loss is the share of defaulted debt it ended up writing off, prior BL_PRIOR_LGD.
// Loan terms (BL_TERMS, months: the terms banks write): the borrower picks the term whose payments are worth least to
// them, valued at what their own money earns (a founder: the business's expected return or their savings rate, whichever
// is more; a company: the yield its owners want, reqYield). A bank prices each term for that borrower (a shorter term
// means bigger payments, so a likelier default and a higher rate). Money earning more than the loan's rate makes a long
// term worth more; money earning less, a short one.
const BL_TERMS = [12, 24, 36, 60, 84, 120, 180, 240, 300, 360], BL_PRIOR_DR = 0.08, BL_PRIOR_LGD = 0.5, BL_PW = 10, BL_IW = 5, BL_LW = 2, BL_KEEP = 1 - 1 / (5 * 365);
// Research (see researchDay). Each business sends a share of its workers (f.rs, 0-1) to research instead of
// producing. Its yearly chance of a breakthrough is RD_P × the industry's payoff (IND[g].rd) × the "Research payoff" setting
// × √(rs × its share of the industry's workforce / RS_MAX) (diminishing returns); a breakthrough multiplies its technology
// (f.tech, output per worker) by 1 + RD_GAIN_LO..RD_GAIN_HI. Rivals copy: each closes RD_DIFFUSE of the gap to the industry's
// best a year. Once a year each business estimates what its research has earned (each breakthrough's gain × RD_HORIZON years
// of output) per unit of effort, over a memory of ~RD_MEM years, shrunk toward its industry's record (as if RD_SHRINK_F more
// years of full effort), which is shrunk toward a guess of RD_PRIOR (RD_SHRINK_I years), and moves its share to
// the one that earns the most net of the output it gives up.
const RS_MAX = 0.3, RS_START = 0.05, RD_P = 0.5, RD_GAIN_LO = 0.05, RD_GAIN_HI = 0.15, RD_DIFFUSE = 0.1, RD_HORIZON = 10,
  RD_MEM = 10, RD_SHRINK_F = 3, RD_SHRINK_I = 5, RD_PRIOR = 0.3;
// Ages, births and deaths (see lifeDay). Citizens are born, grow up in their parent's home, work from 18, choose when to
// retire (see retPlanAge; the starting town's RETIRE0+ are already retired) and die at a Gompertz-Makeham rate: MORT_M + MORT_A·e^(MORT_B·age)
// a year, ~78 years on average. Single adults aged FERT_LO-FERT_HI with a home have children: "Birth rate" (a real
// country's two-parent rate) ÷ REPLACE children each over those 20 years. Children need CHILD_NEED of an adult's goods
// (classes in full), bought by whoever they live with. N_CIT is the starting population.
const ADULT = 18, RETIRE0 = 65, FERT_LO = 20, FERT_HI = 40, REPLACE = 2.1, CHILD_NEED = 0.5, TALENT_RHO = 0.5,
  MORT_M = 0.0005, MORT_A = 3.8e-5, MORT_B = 0.09, GROWTH0 = 0.0058;
// Sickness by age (Nathan, 2026-12-03). SICK_AGE: sick
// doctor visits a person makes a year at 1× ("Sickness"), at each age group's middle, straight lines between, flat past
// the ends. Source: NAMCS 2019 National Summary Tables (Santo & Kang, CDC/NCHS) Table 3 visits per 100 people × Table 10
// share NOT for preventive care (checkups are modelled separately, ~1 a year); 75+ split into 75-84 and 85+ by HCUP
// 2008 hospital stays (418 vs 577 per 1,000) and the 2019 population mix (70/30). A sickness adds SICK_WANT to the
// doctor want, ≈ SICK_WANT / RELIEF visits, so the daily chance is visits a year / 365 / that.
const SICK_AGE = [[0.5, 3.19], [2.5, 1.48], [10, 0.78], [20, 1.12], [35, 1.40], [55, 3.10], [70, 5.72], [80, 6.03], [90, 8.32]], SICK_WANT = 80;
function sickVisits(age) {
  const T = SICK_AGE; if (age <= T[0][0]) return T[0][1]; if (age >= T[T.length - 1][0]) return T[T.length - 1][1];
  let i = 1; while (T[i][0] < age) i++;
  const [a0, v0] = T[i - 1], [a1, v1] = T[i]; return v0 + (v1 - v0) * (age - a0) / (a1 - a0);
}
const sickChance = (age, mult) => mult * sickVisits(age) / 365 / (SICK_WANT / RELIEF);   // daily chance of falling sick
// Retirement (Nathan, 2026-12-02: no forced age). Output falls with age: OUT_DROP of a worker's output a year
// past OUT_AGE (at least OUT_MIN of it; studies of older workers find small, steady declines), and their pay with it.
// Each working adult plans their own retirement age (retPlanAge) and saves for it (spendPlan); once a year on their
// birthday they re-plan, and at the planned age retire if they can afford to (retireDue). PEN_AGE: employer pensions are
// paid from this age (the plans' rule), once retired.
const OUT_AGE = 50, OUT_DROP = 0.015, OUT_MIN = 0.3, PEN_AGE = 65;
const outAt = a => a <= OUT_AGE ? 1 : Math.max(OUT_MIN, 1 - OUT_DROP * (a - OUT_AGE));   // output at age a, vs their best
const ageOut = c => outAt((S.day - c.born) / 365);
const FIRST = ["Ava","Ben","Cara","Dev","Eli","Fay","Gus","Hana","Ivan","Jade","Kai","Lena","Milo","Nia","Owen","Pia","Quin","Rosa","Sam","Tara","Uma","Vic","Wren","Xavi","Yara","Zed","Abe","Bea","Cole","Dina","Ezra","Flo","Gil","Hope","Ian","June","Kurt","Lou","Mae","Ned","Opal","Pete","Ruth","Sid","Tess","Ugo","Vera","Walt","Yuki","Zoe"];

const PARAM_DEFS = [
  { id: "priceWeek",  label: "Price change per week",   tip: "The most a business moves its price in a week. Every business prices for the most profit: it tests its price a little up and down to learn how many customers it loses to a higher price (or to a cheaper rival), and sets price over its cost per unit by the markup that earns most. When customers barely respond it keeps raising. Stock it can't sell counts as cheap, so it cuts its price and makes less. Its output and staff follow what it expects to sell.", stops: [2,5,10,20,30], def: 10, badge: v => `${v}%`, tick: v => `${v}` },
  { id: "hopRaise",   label: "Raise to switch at once", tip: "Workers switch for a raise on a smooth curve. At 60%: 5% more pay gives a ~1% chance within 30 days, 25% ~25%, 50% ~75%, 60%+ at once. This stretches the curve.", stops: [30,45,60,90,120], def: 60, badge: v => `${v}%`, tick: v => `${v}` },
  { id: "skillGap",   label: "Skill gaps",              tip: "Scales how far experience, classes and talent lift a worker above a beginner. At 1×, top workers reach about 2-3× in farming and 5-10× in healthcare or banking.", stops: [0.5,0.75,1,1.25,1.5], def: 1, badge: v => `${v}× normal`, tick: v => `${v}` },
  { id: "startCostX", label: "Startup costs",           tip: "Scales what opening a business costs: premises and equipment, paid to the builders. Normally 4 weeks of the average wage for a repair shop, 6 for entertainment, 10 for a restaurant, 20 for a school, 30 for a clinic, 40 for a utility. Founders pay what they can and borrow the rest from the bank, if it will lend.", stops: [0,0.5,1,2,4], def: 1, badge: v => v ? `${v}× normal` : "free", tick: v => `${v}` },
  { id: "research",   label: "Research payoff",         tip: "How easily research pays off. Each business sends some of its workers to research instead of producing (it learns how many from what past research earned); research brings breakthroughs that raise output per worker 5-15% for good, and rivals slowly copy them. Farming and manufacturing gain the most, healthcare and education the least, banking nothing. Off = no research at all.", stops: [0,0.25,0.5,1,2,4], def: 1, badge: v => v ? `${v}× normal` : "off", tick: v => v ? `${v}` : "off" },
  { id: "payday",     label: "Payday every",            tip: "How many days between paychecks. Every two weeks is the most common US schedule.", stops: [1,3,7,14,30], def: 14, badge: v => v === 1 ? "day" : `${v} days`, tick: v => `${v}` },
  { id: "wantMult",   label: "How fast wants grow",     tip: "Speeds up or slows down how fast every want meter rises each day.", stops: [0.5,0.75,1,1.25,1.5,2], def: 1, badge: v => `${v}×`, tick: v => `${v}` },
  { id: "sick",       label: "Sickness",                tip: "How often people fall sick enough to need a doctor, by age, as a multiple of US rates. At 1×: about 1 sick visit a year at 5-14, 1.1 at 15-24, 1.4 at 25-44, 3.1 at 45-64, 5.7 at 65-74, 6 at 75-84 and 8.3 at 85+, plus about 1 checkup a year (CDC/NCHS National Ambulatory Medical Care Survey 2019, visits not for preventive care; 85+ split from 75+ by HCUP 2008 hospital stays). Off = checkups only.", stops: [0,0.5,1,2,5], def: 1, badge: v => v ? `${v}× US rates` : "off", tick: v => v ? `${v}` : "off" },
  { id: "retireWorth", label: "Retired year is worth", tip: "How much people value a year of free time, as a share of a year of their full pay (what they earned before age began to slow them, from 50 on: 1.5% less output, and pay, a year). Each working adult plans to retire at the first age where a year of free time beats that year's pay plus the pension it adds, and saves toward that date; at that age they retire if their savings and pension cover their essentials and housing for their expected remaining life (from the town's death rates), and otherwise put it off a year. 80%: about 63 without a pension, later with one.", stops: [40,60,80,100,150], def: 80, badge: v => `${v}% of pay`, tick: v => `${v}%` },
  { id: "birthRate",  label: "Birth rate",              tip: "Children per woman in a real country with two-parent families (2.1 keeps the population steady). Here every adult is a single parent, so each adult aged 20-40 with a home of their own has this ÷ 2.1 children over those years: at 2.5, about 1.2 each, and the town grows ~0.5%/yr.", stops: [1.5,2.1,2.5,3,4], def: 2.5, badge: v => `${v} per woman`, tick: v => `${v}` },
  { id: "disasters",  label: "Disasters",               tip: "Fires, with no insurance. Normal: each building, a home or a business building, has about a 0.3% chance of burning down each year. A burned home is torn down (its mortgage stays owed), but the land is still the owner's: they rebuild or sell the lot. A business whose building burns loses its stock and closes for at least two weeks; a tenant looks for new space. Rare is a third as often, Frequent three times.", stops: [0,0.3,1,3], def: 1, badge: v => ({ 0: "Off", 0.3: "Rare", 1: "Normal", 3: "Frequent" })[v], tick: v => ({ 0: "Off", 0.3: "Rare", 1: "Norm", 3: "Often" })[v] },
  { id: "permits",    label: "Building permits",        tip: "How many new homes builders may put up for sale each year. Land is limited and the best spots go first, so strict rules mean fewer homes for a growing town and higher prices and rents; loose rules mean more building and cheaper homes. An owner rebuilding their own home after a fire doesn't need one.", stops: [1,2,3,5,8,12,0], def: 5, badge: v => v ? `${v} homes/yr` : "No limit", tick: v => v ? `${v}` : "∞" },
  { id: "mortRate",   label: "Starting mortgage rate",  tip: "Both day-0 banks' rate on new 30-year home loans. After that each bank sets its own rate, for the most profit. Takes effect when you press Reset.", stops: [3,4,5,6.5,8,10], def: 5, badge: v => `${v}%/yr on reset`, tick: v => `${v}` },
  { id: "saveRate",   label: "Starting savings rate",   tip: "Yearly interest both day-0 banks pay on savings at first. After that each bank sets its own: more when it is short of money to lend, less when it has more than it can lend. Takes effect when you press Reset.", stops: [0,0.5,2,4], def: 2, badge: v => `${v}%/yr on reset`, tick: v => `${v}` },
  { id: "downPct",    label: "Down payment",            tip: "Share of a home's price a buyer must pay up front; a bank lends the rest. Buyers also need monthly payments under 35% of their income.", stops: [3.5,5,10,20], def: 10, badge: v => `${v}%`, tick: v => `${v}` },
  { id: "startCash",  label: "Starting cash",           tip: "Money per citizen: all the money in town is 100 × this. Every adult starts with an equal share of it (children have none). Takes effect when you press Reset.", stops: [1000,2500,5000,10000,25000,50000], def: 10000, badge: v => `${fmtUSD(v, 0)} on reset`, tick: v => shortUSD(v) },
  { id: "owners",     label: "Industry owners",     tip: "How many citizens own each industry at the start, picked at random with random stakes. At 100 everyone owns 1% of everything. Takes effect when you press Reset.", stops: [1,2,3,5,10,100], def: 10, badge: v => `${v} on reset`, tick: v => `${v}` },
];

function lsGet(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }

const params = {};
const savedParams = lsGet("econ.params") || {};
for (const d of PARAM_DEFS) params[d.id] = d.stops.includes(savedParams[d.id]) ? savedParams[d.id] : d.def;
if (!lsGet("econ.migr3")) { Object.assign(params, { payday: 14, owners: 10, startCash: 10000 }); lsSet("econ.params", params); lsSet("econ.migr3", 1); }   // one-time: realistic 2026 US defaults
if (!lsGet("econ.migr4")) { params.sick = 1; lsSet("econ.params", params); lsSet("econ.migr4", 1); }   // one-time: sickness became a multiple of US rates by age

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let S = null;                    // the whole simulation state (S.noStartups: self-test fixtures only, no newcomers)
const CIT_HIST_CAP = 2000;       // days of per-citizen cash history kept

function newFirm(g, name, price, founder, foundedDay) {
  return { id: 0, g, name, founder, founded: foundedDay, closed: false, cash: 0, price, stock: 0, made: 0, sold: 0, short: 0,
    totalSales: 0, payPerWorker: null, weeklyWage: null, owners: [], divTotal: 0, openings: 0, applicants: 0, hired: 0, lost: 0, qd: 0, qv: 0, laidOff: 0, pw: { q: 0, d: 0, out: 0, s: 0 }, px: null, yT: null, hireN: null, pxLaid: 0, res: 0,
    shares: SHARES, sp: 1, spPrev: 0, shPrev: 0, divLog: [], revEma: 0, salesPrev: 0, shortRun: 0, lastIssue: -1e9, fund: 0, issued: 0, volDay: 0, tradesDay: 0, fit: 0, loan: null, cost: 0,
    ...techStart(g), rdExp: 0, rdVal: 0, rdHits: 0, rdEst: null,
    kb: 0, km: 0, kx: 1, onB: 0, bo: [], pre: 0, dep: 0, bk: null, mBud: 0, mDaily: 0, cls: [], invTot: 0, yEma: 0, revY: 0, hr: 0, hrDay: -1e9, unf: 0, quits: 0, tdw: 0, bids: 0, payShort: false, fired: 0 };   // capital: buildings, machines (units), output multiplier, units on order, orders to deliver, company loans
}
// A new business starts at its industry's average technology and research share (1× and RS_START when it's the first).
function techStart(g) {
  const fs = S && S.firms ? openFirms(g) : [], on = params.research > 0 && IND[g].rd > 0;
  if (!fs.length) return { tech: 1, rs: on ? RS_START : 0 };
  return { tech: fs.reduce((a, f) => a + f.tech, 0) / fs.length, rs: on ? fs.reduce((a, f) => a + f.rs, 0) / fs.length : 0 };
}
function addFirm(f) { f.id = S.firms.length; S.firms.push(f); return f.id; }

// The start is simple (see coldStart): equal cash, new owners, guessed share prices; the first years settle.
function newSim(seed) {
  S = null;   // nothing from the last run may leak into the new start (reqYield reads S.savAvg when there is one)
  coldStart(seed);
  splitBanks();
  countDeps();
  startMMs();
  makeTrust();
  initRates();
  startTills();
  startFunds();
  recordHistory();
}
// Day 0: each business's owners put in its first payroll as working capital, by their shares, as far
// as their money goes (money only moves), so no business meets its first payday with an empty till.
function startTills() {
  const crew = S.firms.map(() => 0); for (const c of S.cit) if (c.job >= 0) crew[c.job]++;
  for (const f of S.firms) {
    if (f.closed || f.g === BANK || !crew[f.id] || !(f.payPerWorker > 0)) continue;
    const need = Math.ceil(f.payPerWorker * crew[f.id]);
    for (const o of f.owners) { const c = S.cit[o.ci], x = Math.min(Math.floor(need * o.shares / f.shares), Math.max(0, cashAvail(c))); if (x > 0 && payOut(c, x)) f.cash += x; }
  }
}
// Day 0 (Nathan, 2026-12-07: "town should start with a couple of market makers"): the MM_START adults of working age with
// the most savings leave their jobs to run funds.
function startMMs() {
  const mms = S.live.filter(inWorkforce).sort((a, b) => b.cash + b.dep - a.cash - a.dep || a.id - b.id).slice(0, MM_START);
  for (const c of mms) { c.job = -1; makeFund(c); }
}
// Split f's shares into n2 (owners' stakes in proportion, largest remainders first); per-share figures follow.
function splitShares(f, n2) {
  const n = f.shares, k = n2 / n; if (n2 === n) return;
  const ex = f.owners.map(o => o.shares * k), fl = ex.map(Math.floor);
  const ord = ex.map((x, j) => [x - fl[j], j]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let r = 0, left = n2 - fl.reduce((a, b) => a + b, 0); left > 0; r++, left--) fl[ord[r % ord.length][1]]++;
  f.owners.forEach((o, j) => { o.shares = fl[j]; holdOf(S.cit[o.ci], f).shares = fl[j]; });
  for (const o of f.owners) if (o.shares <= 0) S.cit[o.ci].hold = S.cit[o.ci].hold.filter(h => h.f !== f.id);
  f.owners = f.owners.filter(o => o.shares > 0);
  f.shares = n2; f.sp = Math.max(1, Math.round(f.sp / k)); f.dps = (f.dps || 0) / k;
  for (const d of f.divLog) d.ps /= k;
}
// Day 0 (Nathan, 2026-12-07: "townspeople should not start with shares of anything besides shares in the market makers
// themselves"; "bank owners can keep their stakes"): every business splits its shares to about SHARE_PX0 each; every
// stake in a business other than a bank goes into a fund, for units worth the same at the opening price. A market
// maker's own stakes go into their own fund; everyone else's, biggest first, into the fund with less in it so far.
function startFunds() {
  for (const f of S.firms) if (!f.closed) splitShares(f, Math.max(1, Math.round(f.shares * f.sp / SHARE_PX0)));
  const funds = fundRows(), val = c => c.hold.reduce((a, h) => a + (S.firms[h.f].g === BANK ? 0 : S.firms[h.f].sp * h.shares), 0);
  const people = S.cit.filter(c => !c.dead && val(c) > 0).sort((a, b) => b.mm - a.mm || val(b) - val(a) || a.id - b.id);
  for (const c of people) {
    const F = c.mm ? S.cit[c.mmF] : funds.slice().sort((a, b) => fundAssets(a) - fundAssets(b) || a.id - b.id)[0], nav = navOf(F);
    let x = 0;
    for (const h of c.hold.slice()) { const f = S.firms[h.f]; if (f.g === BANK) continue; x += f.sp * h.shares; moveShares(f, c.id - 1, F.id - 1, h.shares); }
    addUnits(c, F, x / nav);
  }
  // Funds start with cash too (Nathan, 2026-12-07: "the funds should start with a mix of cash and shares"): each adult also
  // puts their savings free to invest (investable: beyond their rainy-day fund and a down payment) into their fund, or the
  // smallest fund if they have none.
  const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
  for (const c of S.cit) {
    if (c.dead || isMinor(c) || c.mm) continue;
    const x = investable(c, essDay); if (!(x > 0)) continue;
    const s = stakesOf(c)[0], F = s ? S.cit[s.m] : funds.slice().sort((a, b) => fundAssets(a) - fundAssets(b) || a.id - b.id)[0];
    fundIn(c, F, x);
  }
  for (const F of funds) F.nav = navOf(F);
}
// A bank's sales, for its hourly rate: a day's interest on its loans (mortgages, business and company loans) less a day's
// interest on its savers' savings, in cents.
function bankNet(b) {
  let x = 0; for (const L of [S.loans, S.bl, S.cl]) for (const l of L) if (!l.closed && l.bk === b.id) x += l.bal * l.rate;
  for (const c of S.cit) if (c.bk === b.id) x -= c.dep * b.sav;
  for (const f of S.firms) if (f.dep > 0 && f.bk === b.id && f.g !== BANK) x -= f.dep * b.sav;
  return x / 36500;
}
// Day 0: each business's hourly rate pays its workers what profit sharing would (1 − OWNER_SHARE of its
// sales, by productivity); a bank's comes from its net interest. One with nobody working posts its industry's rate (or the town's).
function initRates() {
  const crew = S.firms.map(() => []); for (const c of S.cit) if (c.job >= 0) crew[c.job].push(c);
  for (const f of S.firms) {
    if (f.closed) continue;
    const units = crew[f.id].reduce((a, c) => a + prodRel(c, f.g), 0), rev = f.g === BANK ? bankNet(f) : f.revEma;
    if (units > 0 && rev > 0) f.hr = (1 - OWNER_SHARE) * rev * 7 / (units * HOURS_WEEK);
    // A seller then pays the rate at which the crew it has is the crew it would choose at its price: its
    // marginal cost at the price ÷ its markup on the elasticity it starts out assuming (PX_E0, as its first review would).
    if (units > 0 && rev > 0 && f.g !== BANK) { const mc = margCost(f), el = -PX_E0; if (mc > 0 && isFinite(mc)) f.hr *= f.price * 100 * (el - 1) / el / mc; }
  }
  const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
  for (const f of S.firms) if (!f.closed && !(f.hr > 0)) f.hr = avgHr(f.g) || avgHr() || minHr(essDay);
  for (const f of S.firms) if (!f.closed && crew[f.id].length) { f.weeklyWage = crew[f.id].reduce((a, c) => a + hourly(c, f), 0) * HOURS_WEEK / crew[f.id].length; f.payPerWorker = f.weeklyWage * params.payday / 7; f.lastWk = f.weeklyWage; }
}
// Day 0: the town's lending is split between two banks, each with its own savers, loans and equity.
// Bank 2 has the same owners as bank 1 (same stakes). Loans alternate between them by size; savers go to whichever bank's
// savings are furthest below what it needs to back its loans with an equal share of the vault. Each bank's equity is
// CAP_DAY0 of its loans (at least BANK_EQ0 of all money), paid in by its owners from their savings (then cash), so it
// is their money in another form. Half the bank staff (rounded down) move to bank 2.
function splitBanks() {
  const b1 = S.firms[BANK], b2 = S.firms[addFirm(newFirm(BANK, "Second Bank", params.mortRate, null, 0))];
  b1.name = "First Bank"; b2.revEma = b1.revEma = b1.revEma / 2;   // half the sales each, as the share price and dividends are halved
  for (const b of [b1, b2]) newBankState(b, params.mortRate, params.saveRate);
  b2.owners = b1.owners.map(o => ({ ...o })); for (const o of b2.owners) S.cit[o.ci].hold.push({ f: b2.id, shares: o.shares });
  b2.divLog = b1.divLog.map(d => ({ day: d.day, ps: d.ps / 2 })); b1.divLog = b2.divLog.map(d => ({ ...d }));
  b2.sp = b1.sp = Math.max(1, Math.round(b1.sp / 2));
  S.cit.filter(c => c.job === BANK).sort((a, b) => a.id - b.id).forEach((c, k) => { if (k % 2) c.job = b2.id; }); accChanged();
  b2.payPerWorker = b1.payPerWorker; b2.weeklyWage = b1.weeklyWage;
  const res0 = b1.res;
  S.loans.slice().sort((x, y) => y.bal - x.bal || x.id - y.id).forEach((l, k) => { l.bk = k % 2 ? b2.id : b1.id; });
  const L = b => S.loans.reduce((a, l) => a + (!l.closed && l.bk === b.id ? l.bal : 0), 0);
  let fromCash = 0;
  for (const b of [b1, b2]) {
    const E = Math.round(Math.max(CAP_DAY0 * L(b), BANK_EQ0 * S.total));
    for (const o of b.owners) {
      const c = S.cit[o.ci]; let x = Math.floor(E * o.shares / b.shares);
      const d = Math.min(x, c.dep); c.dep -= d; x -= d; b.eq += d;
      const y = Math.min(x, c.cash); c.cash -= y; b.eq += y; fromCash += y;
    }
  }
  const tot = res0 + fromCash, D = { [b1.id]: 0, [b2.id]: 0 }, want = b => L(b) - b.eq + tot / 2;
  for (const c of S.cit.slice().sort((a, b) => b.dep - a.dep || a.id - b.id)) {
    const b = want(b1) - D[b1.id] >= want(b2) - D[b2.id] ? b1 : b2; c.bk = b.id; c.debtBk = b.id; D[b.id] += c.dep;
  }
  for (const b of [b1, b2]) b.res = D[b.id] + b.eq - L(b);
  for (const [a, o] of [[b1, b2], [b2, b1]]) if (a.res < 0) { o.res += a.res; ibLend(o, a, -a.res); a.res = 0; }
  S.rate = params.mortRate;
}
function makeState(seed, rng, cit, total, mkt) {
  return { seed, rng, day: 0, fi: 0, fo: 0, sp: 0, cit, firms: [], total, startups: 0, closures: 0,
    houses: [], loans: [], mkt, sales: 0, built: 0, demolished: 0, foreclosures: 0, evictions: 0, bankruptcies: 0, walkaways: 0,
    hist: { bkRate: {}, bkSav: {}, ibRate: [], price: IND.map(() => []), workers: IND.map(() => []), wage: IND.map(() => []),
            citCash: [], firmCash: [], save: [], flowInc: [], flowOut: [], spend: [], vel: [], gini: [], unemp: [], tenure: [], firms: [], rent: [], ratio: [], own: [], homeless: [], deps: [], vault: [],
            index: [], trades: [], vol: [], homesVal: [], bld: [], bizVal: [], netWorth: [], nwParts: [[], [], [], [], [], []], cpi: [], bigmac: [], bmPay: [], bmHead: [], rate: [], bizRate: [], bkCum: [], giniInc: [], top10: [], tech: IND.map(() => []), btCum: [], rsAvg: [], wbLow5: [], wbPoor5: [],
            pop: [], birthCum: [], deathCum: [], ag0: [], ag18: [], ag40: [], ag65: [], heads: [], medAge: [], capB: [], capM: [], invCum: [],
            raVal: [], pfVal: [], penBiz: [], penCov: [], retPen: [], retRA: [], retOth: [],
            gdp: [], gdpReal: [], gdpParts: { cons: [], rep: [], rent: [], imp: [], home: [], bizB: [], mach: [] } },
    rate: params.mortRate, savAvg: params.saveRate, ibl: [], ib: null, failQ: new Set(), bankLog: [], bankFails: 0, bailIns: 0, brng: mulberry32((seed * 1597334677) ^ 0xba4c),
    bl: [], bb: { exp: IND.map(() => 0), def: IND.map(() => 0), fexp: IND.map(() => 0), fdef: IND.map(() => 0), y: IND.map(() => 0), fy: IND.map(() => 0), n: 0, wo: 0 }, mr: { exp: 0, def: 0 }, bizLent: 0, bizDefaults: 0, bizWritten: 0, blRejected: 0, blRejPeople: 0, startCosts: 0, handoffs: 0, bizSales: 0, saleRepaid: 0,
    mood: 0, idx: 100, trades: 0, sharesTraded: 0, volume: 0, issues: 0, issued: 0, forcedSales: 0, tradesDay: 0, volDay: 0, soldBy: {}, bmP: 0, bmH: 0,
    rrng: mulberry32((seed * 2654435761) ^ 0x5eed), rd: { exp: IND.map(() => 0), val: IND.map(() => 0) }, breakthroughs: 0,
    live: cit.slice(), lrng: mulberry32((seed * 2246822519) ^ 0xa9e5), names: new Set(cit.map(c => c.name)), births: 0, deathsN: 0, deaths: [], noHeirs: 0, movedIn: 0, estates: 0, estateLoss: 0, depN: null,
    kref: IND.map(() => ({ b: 0, m: 0 })), cl: [], invDay: 0, invCum: 0, coLent: 0, wageLent: 0, premPaid: 0, coDefaults: 0, coWritten: 0, kSold: 0, kScrap: 0, kLostDis: 0, bDel: 0, gdpD: gdpZero(),
    lotsToBiz: 0, bizRentPaid: 0, bizLeases: 0, propSales: 0, bizEvictions: 0, noSpaceDays: 0, bizConv: 0, noSpaceStarts: 0, noSpaceClosed: 0 };
}
// A worker's own loyalty, 0-LOY_MAX, spread evenly by id (golden-ratio steps) so it uses no random draws.
const baseLoyalty = id => ((id * 0.6180339887498949) % 1) * LOY_MAX;
// Loyalty today: their base plus LOY_YEAR for each year in their current job.
const loyaltyOf = c => (c.loy || 0) + (c.job >= 0 ? LOY_YEAR * Math.max(0, S.day - c.jobSince) / 365 : 0);
// The 30-day chance of taking a job that pays `r` more (0.25 = 25%) than their pay × (1 + loyalty), on the HOP_PTS curve
// (monotone cubic, Fritsch-Carlson, so it never dips), stretched by the "Raise to switch at once" setting.
const HOP_M = (() => {
  const x = HOP_PTS.map(p => p[0]), y = HOP_PTS.map(p => p[1]), n = x.length, d = [], m = new Array(n).fill(0);
  for (let k = 0; k < n - 1; k++) d.push((y[k + 1] - y[k]) / (x[k + 1] - x[k]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let k = 1; k < n - 1; k++) m[k] = d[k - 1] * d[k] > 0 ? (d[k - 1] + d[k]) / 2 : 0;
  for (let k = 0; k < n - 1; k++) { if (!d[k]) { m[k] = m[k + 1] = 0; continue; } const a = m[k] / d[k], b = m[k + 1] / d[k], h = a * a + b * b; if (h > 9) { const t = 3 / Math.sqrt(h); m[k] = t * a * d[k]; m[k + 1] = t * b * d[k]; } }
  return m;
})();
function hopChance30(r) {
  const x = r * HOP_PTS.at(-1)[0] / ((params.hopRaise || 60) / 100);
  if (!(x > 0)) return 0;
  if (x >= HOP_PTS.at(-1)[0]) return 1;
  let k = 0; while (x > HOP_PTS[k + 1][0]) k++;
  const [x0, y0] = HOP_PTS[k], [x1, y1] = HOP_PTS[k + 1], h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
  return Math.min(1, Math.max(0, (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * HOP_M[k] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * HOP_M[k + 1]));
}
// The same chance per day: 1 - (1 - p30)^(1/30); a sure thing (60%+ raise at the default) is 1, the same day.
const jobHop = r => { const p = hopChance30(r); return p >= 1 ? 1 : 1 - Math.pow(1 - p, 1 / HOP_WIN); };
// Does c apply to a job worth bestPay a week today? The unemployed (and anyone whose job pays nothing) always do;
// someone with a job does with the daily chance jobHop gives for the raise over their pay × (1 + loyalty).
const takesJob = (c, mine, bestPay, rnd) => c.job < 0 || mine == null || !(mine > 0) || rnd() < jobHop(bestPay / (mine * (1 + loyaltyOf(c))) - 1);
// Average weekly pay from their paychecks in this job over the last ~30 days (whole pay periods, so paydays don't alias);
// null before their first paycheck here.
function pay30(c) {
  const win = Math.max(1, Math.round(HOP_WIN / params.payday)) * params.payday;
  let s = 0, h = 0; for (const [d, a, hrs] of c.pays || []) if (d > c.jobSince && d > S.day - win) { s += a; h += hrs || 0; }
  return h > 0 ? s / h * HOURS_WEEK : null;                          // per hour paid, as a 40-hour week
}
// Hourly pay. What c earns an hour at business f, in cents: its rate for a 1.0× worker × their productivity there × their
// own discount (c.disc: 1, or less if they were hired on their own lower offer; see "Undercutting").
const HOURS_DAY = HOURS_WEEK / 7;
const hourly = (c, f) => f.hr * prodRel(c, f.g) * (c.job === f.id ? c.disc : 1);
// A week of one adult's essentials (groceries, power, rent) per 40 hours, in cents an hour: only a starting rate for a
// business when nobody in town has a rate yet. Not a floor on pay or on undercut offers.
const minHr = essDay => essDay * 7 / HOURS_WEEK;
// Average posted rate for a 1.0× worker, weighted by headcount: across industry g, or the whole town (g null).
function avgHr(g, skip = null) {   // skip: leave that business out (a worker's pay elsewhere)
  const n = new Array(S.firms.length).fill(0); for (const c of S.cit) if (c.job >= 0) n[c.job]++;
  let s = 0, k = 0; for (const f of S.firms) if (f !== skip && !f.closed && n[f.id] && f.hr > 0 && (g == null || f.g === g)) { s += f.hr * n[f.id]; k += n[f.id]; }
  return k ? s / k : null;
}
// A paycheck of amt cents for hrs hours (f's cash is already reduced by the caller): income, a pension year's accrual,
// the worker's retirement-account contribution.
function payWorker(f, c, amt, hrs, avgWk, essDay, inCash = amt) {   // inCash: the part paid in cash (the rest went into their account)
  c.cash += inCash; c.earned += amt; c.lastPay = amt; c.lastPayDay = S.day;
  c.pays.push([S.day, amt, hrs]); if (c.pays.length > 4) c.pays.shift();
  const P = params;
  if (penOn(f)) { let e = c.pens.find(x => x.f === f.id); if (!e) c.pens.push(e = { f: f.id, yrs: 0, pay: 0, cut: 1, owed: 0 }); const y = amt * 365 / P.payday; e.pay = e.yrs > 0 ? 0.75 * e.pay + 0.25 * y : y; e.yrs += P.payday / 365; }
  // Retirement account: their share of this paycheck, unless they're in debt or short of a month's costs.
  let x = 0;
  const rate = !c.retired ? Math.min(RA_MAX, raBase(c) * Math.min(2, Math.max(0.5, Math.sqrt(avgWk > 0 ? amt * 7 / P.payday / avgWk : 1)))) : 0;
  if (rate > 0 && owes(c) <= 0 && c.cash + c.dep - amt * rate >= 30 * ownDay(c, essDay)) { x = Math.min(Math.max(0, c.cash), Math.floor(amt * rate)); c.cash -= x; c.ra += buyUnits(x); S.raIn += x; S.fi += x; }
  addInc(c, amt - x);
}
// Leaving a job between paydays: the business pays the days worked so far (as far as its spare cash goes; the rest is lost).
function settleJob(c) {
  if (c.job >= 0 && c.acc >= 1 && !S.firms[c.job].closed) {
    const f = S.firms[c.job], amt = Math.max(0, Math.min(Math.floor(c.acc), Math.floor(fLiq(f) - f.pre - f.mBud)));
    if (amt > 0) { fPay(f, amt); c.cash += amt; c.earned += amt; c.lastPay = amt; c.lastPayDay = S.day; c.pays.push([S.day, amt, c.accH]); if (c.pays.length > 4) c.pays.shift(); addInc(c, amt); }
  }
  c.acc = 0; c.accH = 0; c.disc = 1; accChanged();
}
// Laid off (or let go for someone cheaper): paid for the days worked, then unemployed.
function layOff(c, f) { settleJob(c); c.job = -1; c.laidOff++; c.idleDays = 0; f.laidOff++; }
// A business's hourly rate (Nathan, 2026-12-02). Pay is a bargain over the value of one more worker: one more 1.0× worker's work is worth
// v an hour to it (outVal, at today's price); the worker it wants could get o elsewhere; the rate splits the difference
// evenly, (v + o) ÷ 2 (the Nash bargain with equal bargaining power), never above v.
//  - Short of workers most days of the week, or losing them to better jobs: the worker it wants is employed or courted
//    elsewhere, so o = the best rate another business hiring in its industry posts (none: the industry's or town's rate).
//    It raises to the bargain if that is higher; repeated, rates climb toward the value of a worker.
//  - Turning applicants away, or offered work for less: the worker it wants is out of work, so o = what they would take
//    while looking on (their asking share of the going rate). It cuts to that bargain if lower.
//  - Otherwise it holds. Losing money is never a reason to cut.
function rateChoice(f, st, units, hiringNow, U, E, town) {
  const v = outVal(f, units) * labShare(f);
  if (!(v > 0)) return f.hr > 0 ? f.hr : (avgHr(f.g) || town || 1);
  const rivals = hiringNow.filter(o => o !== f && o.g === f.g), Rb = rivals.length ? Math.max(...rivals.map(o => o.hr)) : (avgHr(f.g, f) || avgHr(null, f) || town || f.hr);
  const short = 2 * f.unf > 7, plenty = !short && (f.tdw > 0 || f.bids > 0);
  // Short of hands, it raises toward the worth of one more worker, but its rate is everyone's rate: a raise of
  // Δ to fill one more place costs it Δ on each of its n workers as well, so the most a raise can take it to is where that
  // hire still pays, x = (worth + n × rate) ÷ (n + 1): a business with one or two workers raises most of the way, one with
  // 28 hardly at all.
  // And the raise must still sell the hire's output. A business that sells to shoppers prices at a markup on
  // its cost, which is mostly pay, so a raise of r (x ÷ rate) lifts its price by r and its customers buy r^(−e) as much
  // (its learned elasticity e): the raise pays only while the demand at that price still takes its crew's output plus the
  // hire's, r ≤ (output it wants ÷ (output now + a worker's))^(1/e). With no unmet demand for a hire's output, the hire's
  // output only sells at a lower price: it is worth its marginal revenue, price × (1 − 1/e). Demand that reads inelastic
  // (e ≤ 1): more output brings in less money, so it raises its price instead of its pay.
  if (short || f.quits > 0) {
    const n = st.length; let w = v, rMax = Infinity;
    if (IND[f.g].shop !== false && f.g !== BANK) {
      const el = -(f.px ? f.px.e : PX_E0), y = n > 0 && f.made > 0 ? f.made / n : 0, more = y > 0 && (f.yT || 0) >= f.made + y;
      // Inelastic demand is no reason to hold pay while it makes less than its own plan wants (yT, chosen
      // at its price): the raise only has to sell that output, the same limit as above, which inelastic demand leaves wide.
      if (!(el > 1) && !more) return f.hr;
      if (y > 0) { if (more) rMax = el > 0 ? Math.pow(f.yT / (f.made + y), 1 / el) : Infinity; else w = v * (1 - 1 / el); }
    }
    // A builder raises no further than the rate its crew plan was priced at (f.crewHr, buildPlans): the
    // plan already chose its crew size knowing what each extra hire costs across the whole crew. Without this, its last
    // planned worker's worth (f.mv) sits well above the crew's pay, so without this it would raise to several times the town's
    // rate, which rates never come back from and new builders copy (avgHr).
    const cap = f.g === B && f.crewHr > 0 ? Math.max(f.hr, f.crewHr) : Infinity;
    const x = Math.min(w, (w + Rb) / 2, (w + n * f.hr) / (n + 1), f.hr * rMax, cap); return x > f.hr ? x : f.hr;
  }
  // Turning applicants away, the worker it bargains with is out of work, but not earning nothing for good:
  // looking on, they would take a job at their asking share of the going rate (askShare, for someone a typical spell into
  // looking, of the best rate hiring in its trade), as the undercutting offers count it. The bargain splits the difference
  // from there: (worth + ask × going rate) ÷ 2.
  if (plenty) { const x = (v + askShare(null, S.spell ?? SPELL0) * Rb) / 2; return x < f.hr ? Math.max(1, x) : f.hr; }
  return f.hr;
}
// What a 1.0× worker's work is worth to business f an hour, in cents, at today's prices: its output an hour × its price (a
// builder: what one more worker's work is worth a unit, buildPlans; a bank: its net interest per unit of staff an hour).
// One more worker adds labour's exponent × the average worker's output (Cobb-Douglas on the capital it has: capMult), so
// that share of outVal is what a hire is worth. Builders (outVal is already the next worker's work, f.mv)
// and banks: all of it.
const labShare = f => f.g === B || f.g === BANK ? 1 : 1 - IND[f.g].aB - IND[f.g].aM;
function outVal(f, units) {
  if (f.g === BANK) { const u = units ?? S.cit.reduce((a, c) => a + (c.job === f.id ? prodRel(c, f.g) : 0), 0); return u > 0 ? Math.max(0, f.bkInc ?? bankNet(f)) / (u * HOURS_DAY) : 0; }
  return IND[f.g].per * f.tech * f.kx * (1 - f.rs) * (f.g === B ? (f.mv ?? S.mkt.bld) : cents(f.price)) / seasoned(f.g) / HOURS_DAY;
}
// Someone out of work: the share of a rate at which a job now is worth as much as looking on for a full-pay one. They
// expect to find one at the daily chance h = 1 ÷ (the town's typical spell out of work + the days they have already been
// looking: each day without an offer tells them their own chance is lower), and to keep a job until the town's daily
// job-loss rate s ends it; working now at share d for the job's length is worth as much as waiting for full pay when
// d = h ÷ (h + s). The longer they look, the less they ask (no floor).
const askShare = (c, idle = c.idleDays) => { const h = 1 / ((S.spell ?? SPELL0) + Math.max(0, idle)), s = S.sep ?? SEP0; return h / (h + s); };
// How long business f expects a worker paid share d of its rate to stay: until the town's job-loss rate ends the job or
// they leave for a full-pay job (jobHop at the raise that is, 1/d − 1). Days.
const stayDays = d => 1 / ((S.sep ?? SEP0) + jobHop(1 / Math.max(1e-6, d) - 1));
// What a worker is worth to the business per unit of their output: the margin of its value over their pay (rate × share)
// for as long as it expects them to stay. Only cost per unit of output counts (Nathan): productivity cancels.
const workerVal = (f, v, d) => (v - f.hr * d) * stayDays(d);
// Undercutting. Each day, after hiring, everyone out of work offers to replace a worker for less. For each business with a
// worker it could let go (not the founder) they find the most they could ask that the business would take: it takes the
// offer when the newcomer is worth more to it than its least valuable worker (workerVal: margin per unit of output over the
// expected stay; a cheaper hire is likelier to leave for a full-pay job). They ask that, if it is at least their own
// askShare, in UC_GRID steps, and pick the business where it pays them most. The business counts the offer (f.bids) and
// lets the worker go (paid for the days worked); the newcomer keeps the share (c.disc) while in that job.
// Returns the swaps made [{f, hired, fired}].
function undercutDay() {
  const crew = S.firms.map(() => []), done = new Set(), swaps = [];
  for (const c of S.cit) if (c.job >= 0) crew[c.job].push(c);
  const bidders = S.cit.filter(c => c.job < 0 && inWorkforce(c)).sort((a, b) => b.idleDays - a.idleDays || a.id - b.id);
  if (!bidders.length) return swaps;
  const vals = new Map();
  for (const f of S.firms) if (!f.closed && f.hr > 0) vals.set(f.id, outVal(f, crew[f.id].reduce((a, c) => a + prodRel(c, f.g), 0)));
  for (const c of bidders) {
    const lo = askShare(c);
    let best = null;
    for (const f of S.firms) {
      if (f.closed || !(f.hr > 0) || done.has(f.id)) continue;
      const outs = crew[f.id].filter(w => w.id !== f.founder);
      if (!outs.length) continue;
      const v = vals.get(f.id);
      let worst = null, wv = Infinity;
      for (const w of outs) { const x = workerVal(f, v, w.disc); if (x < wv - 1e-9 || (Math.abs(x - wv) <= 1e-9 && (prodRel(w, f.g) < prodRel(worst, f.g) || (prodRel(w, f.g) === prodRel(worst, f.g) && w.id < worst.id)))) { worst = w; wv = x; } }
      let d = null;
      for (let k = Math.floor(1 / UC_GRID); k * UC_GRID >= lo - 1e-9 && k > 0; k--) if (workerVal(f, v, k * UC_GRID) > wv + 1e-9) { d = k * UC_GRID; break; }
      if (d == null) continue;
      const pay = f.hr * prodRel(c, f.g) * d;
      if (!best || pay > best.pay) best = { f, pay, worst, d };
    }
    if (!best) continue;
    const { f, worst, d } = best;
    f.bids++;
    // The worker it would let go may match the offer: they take the same share rather than look for work, if it is at
    // least what they would ask on their first day out of work (askShare at 0 days); the business, as well off either way,
    // keeps them on those terms (a cut, or a raise when a steadier worker is worth more to it). Then nobody is let go.
    if (d >= askShare(worst, 0) - 1e-9) { if (d !== worst.disc) { worst.disc = d; S.ucMatched = (S.ucMatched || 0) + 1; } continue; }
    layOff(worst, f); f.fired++; S.undercuts = (S.undercuts || 0) + 1;
    crew[f.id] = crew[f.id].filter(w => w !== worst);
    if (c.run > 0) rehired(c, f.hr * prodRel(c, f.g) * d * HOURS_WEEK);
    c.job = f.id; c.jobSince = S.day; c.disc = d; c.offerSince = S.day; accChanged();
    c.postAt = f.hr * prodRel(c, f.g) * d * HOURS_WEEK; c.offerAt = offerValue(c, f, c.postAt);
    crew[f.id].push(c); done.add(f.id); swaps.push({ f, hired: c, fired: worst });
  }
  return swaps;
}
// Output a business doesn't need (see "Pricing"): let go of enough workers to bring output (made a day) down to the
// target (units a day), least productive first (the founder last), never
// the last one. Returns those let go.
function profitLayoffs(f, target, made) {
  const staff = S.cit.filter(c => c.job === f.id).sort((a, b) => (a.id === f.founder) - (b.id === f.founder) || prodRel(a, f.g) - prodRel(b, f.g) || b.id - a.id);
  const total = staff.reduce((a, c) => a + prodRel(c, f.g), 0), cap = staff.length, out = [];
  let left = total;
  for (const c of staff) {
    if (out.length >= cap || staff.length - out.length <= 1 || c.id === f.founder) break;
    if (!(made * (left - prodRel(c, f.g)) / total >= target - 1e-9)) break;   // still makes the target without them
    out.push(c); left -= prodRel(c, f.g);
  }
  for (const c of out) { layOff(c, f); f.pxLaid++; }
  return out;
}
// Output a business makes a day per worker-unit: its industry's output per unit × its technology × capital × (1 − research).
const outPer = f => IND[f.g].per * f.tech * (f.kx || 1) * (1 - f.rs);
// Pay for one unit of output at its hourly rate, in cents (the same for every worker: pay and output both scale with
// productivity), with its capital multiplier averaged over about a month (f.kxs; today's swings with each hire or layoff),
// and the marginal cost of a unit: that ÷ labour's share of output (more output also needs more buildings and machines).
const unitPay = (f, hr = f.hr) => { const x = IND[f.g].per * f.tech * (f.kxs || f.kx || 1) * (1 - f.rs); return x > 0 ? hr * HOURS_DAY * seasoned(f.g) / x : Infinity; };
// What a unit's inputs bought from another trade cost (cents): charging buys power from Utilities (IND inp).
const inpCost = g => { const x = IND[g].inp; return x ? x.q * cents(indPrice(x.g)) : 0; };
const margCost = (f, hr = costHr(f)) => unitPay(f, hr) / (1 - IND[f.g].aB - IND[f.g].aM) + inpCost(f.g);
// A business's cost of a unit as anyone outside it can read it (cents): its payroll a day (the pay it posts, its average
// weekly wage, × its headcount) over its sales a day (units; builders: orders), ÷ labour's share (more output also needs
// more buildings and machines). Its own books (its technology, capital, what each worker makes) are not public. Infinity
// when it sells nothing or pays nobody (nothing to read).
let HEADS = null;
function pubCost(f) {
  if (!HEADS || HEADS.S !== S || HEADS.day !== S.day) { HEADS = { S, day: S.day, n: new Array(S.firms.length).fill(0) }; for (const c of S.cit) if (c.job >= 0) HEADS.n[c.job]++; }
  const n = HEADS.n[f.id] || 0, q = f.g === B ? f.ordRate || 0 : f.qs || 0;
  return n > 0 && f.weeklyWage > 0 && q > 0 ? f.weeklyWage / 7 * n / q / (1 - IND[f.g].aB - IND[f.g].aM) + inpCost(f.g) : Infinity;
}
// The hourly rate a business counts its labour at: its own (its real wages). Its rate answers only to the job market
// (see "Hourly rates"), never to its losses, so a loss can't cut pay, then cost, then price, and spiral down.
// A founder working alone in their own business (its owner-operator) is paid a draw, not a wage: what
// their day costs the owners is what they could earn working for someone else (the town's going rate, f.alt, set at each
// price review), when that is less than the rate it posts.
const costHr = f => f.alt != null ? Math.min(f.hr, f.alt) : f.hr;
// The average weekly wage today (cents), weighted by headcount.
function avgWageNow() {
  const n = new Array(S.firms.length).fill(0); for (const c of S.cit) if (c.job >= 0) n[c.job]++;
  let s = 0, k = 0; for (const f of S.firms) if (!f.closed && f.weeklyWage != null) { s += f.weeklyWage * n[f.id]; k += n[f.id]; }
  return k ? s / k : 0;
}
// Would-be founders for a startup drawn by high profits: anyone in the workforce not running their own business, the
// longest low-paid first, then the lowest paid (see "7. Startups"); the first k.
function founderPool(k = ENTRY_POOL) {
  const pay = c => c.job < 0 ? 0 : S.firms[c.job].weeklyWage || 0;
  return S.cit.filter(c => inWorkforce(c) && !(c.job >= 0 && S.firms[c.job].founder === c.id)).sort((a, b) => b.lowDays - a.lowDays || pay(a) - pay(b) || a.id - b.id).slice(0, k);
}
// Interest paid over `days` on a business loan of `loan` cents at rate % a year, repaid over n months.
function loanInterest(loan, rate, days, n) {
  if (!(loan > 0)) return 0;
  const pay = annuity(loan, rate, n); let bal = loan, x = 0;
  for (let m = 0; m < Math.min(n, Math.round(days / 30)) && bal > 0; m++) { const i = bal * rate / 1200; x += i; bal -= pay - i; }
  return x;
}
// What a loan's payments are worth today to a borrower whose money earns rho a year (fraction): pay × n months discounted.
const termPV = (pay, n, rho) => rho > 0 ? pay * (1 - Math.pow(1 + rho / 12, -n)) / (rho / 12) : pay * n;
// The term a borrower picks at one rate (ratePct) when their money earns rho: the one whose payments are worth least.
function termFor(ratePct, rho) { let bn = BL_TERMS[0], bv = Infinity; for (const n of BL_TERMS) { const v = termPV(annuity(1e6, ratePct, n), n, rho); if (v < bv) { bv = v; bn = n; } } return bn; }
// The term and loan request a borrower picks: for each term, the lowest offer they'd take (accept(o, n)) from any bank,
// its payments valued at rho; the term worth least. Returns { n, q } (q to ask the banks with; the longest term if no
// offer at any term, so the refusal's reason is recorded). Pure: no bank counts anything until the borrower asks.
function pickTerm(qOf, accept, rho, risk) {
  let best = null; const banks = bankList();
  for (const n of BL_TERMS) {
    const q = qOf(n); let o = null;
    for (const b of banks) { const x = offerFrom(b, q); if (x && (!accept || accept(x, n)) && (!o || x.r < o.r)) o = x; }
    if (!o) continue;
    const v = termPV(o.pay, n, rho) + (risk ? risk(o, n) : 0); if (!best || v < best.v) best = { n, q, v };
  }
  if (best) return best;
  const n = BL_TERMS[BL_TERMS.length - 1]; return { n, q: qOf(n) };
}
/* ---- The borrower's own default risk (Nathan, 2026-12-03) ----
   Besides what the payments are worth at what its money earns, the borrower counts the chance it can't keep paying and
   what that would cost it. Its spare cash is a random walk: starting at its cushion b, drifting by d a month (what it
   clears a month before this loan) with swings of s a month (sd); the payment lowers the drift. Falling too deep to
   catch up within three missed payments, within the term, is a default; its chance is Brownian first passage (ruinP),
   and only the extra chance the payments add counts (defaultCost). The swings are
   its own record (flowSeen: free cash between paydays, the same record the payroll cushion uses); a founder with no
   record expects a typical business's swings in that industry, else in town (swingSd). A default costs a business's
   owners the business (its market value); a founder the money they put in and what the business would earn them
   (its horizon (entryYears) of its expected profit). Swinging sales make big short-term payments risky, so long terms win; a steady
   business still picks short when its owners' money earns less than the loan costs. */
// Standard normal CDF (erfc, Numerical Recipes erfcc: fractional error under 1.2e-7).
function normCdf(x) {
  const z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? 1 - r / 2 : r / 2;
}
// Its inverse (bisection; |x| ≤ 8).
function normInv(u) { let lo = -8, hi = 8; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (normCdf(m) < u) lo = m; else hi = m; } return (lo + hi) / 2; }
// Chance cash starting at b > 0, drifting d a month with sd s a month, touches zero within T months.
function ruinP(b, d, s, T) {
  if (b <= 0) return 1;
  if (!(s > 0)) return b + Math.min(0, d) * T <= 0 ? 1 : 0;
  const v = s * Math.sqrt(T), e = -2 * d * b / (s * s);
  const p = normCdf((-b - d * T) / v) + (e > 700 ? (d < 0 ? 1 : 0) : Math.exp(e) * normCdf((-b + d * T) / v));
  return isFinite(p) ? Math.max(0, Math.min(1, p)) : (d < 0 ? 1 : 0);
}
// A business's swings: sd of its free cash a month, from its own payday record (flowSeen).
const ownSwing = f => Math.sqrt(Math.max(0, f.flowV || 0) * 30 / params.payday);
// What a newcomer in g expects its cash to swing a month: the typical recorded business's in g (it takes an equal share
// of the industry, n/(n+1)), else the town's; 0 with no record anywhere.
let SW_CACHE = null;
function swingSd(g) {
  if (!SW_CACHE || SW_CACHE.S !== S || SW_CACHE.day !== S.day) SW_CACHE = { S, day: S.day, v: {} };
  return SW_CACHE.v[g] ??= swingNow(g);
}
function swingNow(g) {
  const rec = fs => fs.filter(f => f.g !== BANK && (f.flowN || 0) >= 3);
  let fs = rec(openFirms(g)), k = fs.length / (fs.length + 1);
  if (!fs.length) { fs = rec(openFirms()); k = 1; }
  return fs.length ? k * fs.reduce((a, f) => a + ownSwing(f), 0) / fs.length : 0;
}
// Expected cost (cents) of the payments of `pay` a month over n months pushing it under, for a borrower whose cash starts
// at buf, clears d a month before them, swings s a month, and loses `lose` if it goes under. Three missed payments in a
// row is a default, and a missed month still brings in its usual flow, so it goes under once the hole is deeper than its
// cushion plus two months' flow. Only the extra chance the payments cause counts (it might go under anyway).
function defaultCost(buf, d, s, lose, pay, n) {
  if (!(lose > 0)) return 0;
  const b = buf + 2 * Math.max(0, d);
  return lose * Math.max(0, ruinP(b, d - pay, s, n) - ruinP(b, d, s, n));
}
// What a typical would-be founder could put in themselves (cents): the median money on hand of the people in the
// workforce, as the town's household survey publishes it (townSurveyDay). A newcomer is judged as financed that way (see entryView).
const typicalOwn = () => S.svy ? S.svy.own : 0;
// How a would-be founder sizes up industry g (see "Pricing" and "7. Startups"), from what is public: its businesses' posted
// prices, sales, pay and headcounts. n open businesses sell Q units a day (~30-day averages) at an average price pRef. The
// town's demand at any price comes from the public household survey (townDemand; builders and repairers: the slope the
// sellers' margins show). A newcomer expects an equal share
// (1/(n+1)) of what the town buys at its price, and expects to price where n+1 sellers settle (entrantPrice, Cournot),
// at most a cent under the cheapest selling price: a deep cut when the incumbents charge far more than that. Its marginal
// cost mcE is the businesses' as their posted pay and sales show it (sales-weighted, pubCost); it pays at least one full-time worker (per =
// a worker's output a day). Over its horizon (entryYears: discounted by the owners' required yield and the town's closure
// record), need = the startup cost + its loan's interest (what a typical would-be founder couldn't put in, typicalOwn,
// at bizRate, over the term they'd pick). gainAt(p) = what it would earn net of need if the cheapest price were p;
// profitH = that at today's cheapest + need; pLim = the lowest p at which gainAt turns positive (the entry price, dollars;
// Infinity if none: nobody buys enough even there). null for
// banks, and for an industry with nobody selling where nobody would buy enough at any price to cover its cost.
// The startup track record (see DECISIONS, "Fixed money stock" and "Startups learn by industry"). Each startup's founder
// wrote down what it would earn a month (f.ev0, entryView's estimate). What it actually earned (sales less wages ÷ labour's
// share, the same costs the estimate counts, nothing after it closed) is compared with that over its first SU_YEARS: a
// startup that closed or passed SU_YEARS counts in full (S.su); one still in its first SU_YEARS counts for the months it
// has run so far (what it earned to date against ev0 × those months), so the record is news from the first month, not
// three years late. Would-be founders (and the banks judging them, and incumbents weighing the threat) scale the estimate
// by the ratio of sums for their own industry, shrunk toward the town's (as if SU_IW startups there had done as well as
// the town's), and the town's shrunk toward 1 (their own unchecked optimism) as if SU_PRIOR startups had earned what was
// expected. Before any record: 1.
const SU_PRIOR = 10, SU_IW = 3, SU_YEARS = 3;
// What it actually earned is on the same footing as the forecast (entryView's pr): sales less wages and less the wear on its
// starting capital (f.wear0 a day, cents); the startup cost itself is the founder's stake, not a cost of each month.
const suReal = f => f.totalSales - (f.suW || 0) - (f.wear0 || 0) * Math.max(0, (f.closed ? f.closedDay ?? S.day : S.day) - f.founded);
let SU_CACHE = null;
function suTrack(g) {
  if (!SU_CACHE || SU_CACHE.S !== S || SU_CACHE.day !== S.day) {
    const t = S.su || {}, r = (t.rG || []).slice(), e = (t.eG || []).slice(); let nP = t.nP || 0, R = t.rP || 0, E = t.eP || 0;
    for (let k = 0; k < NG; k++) { r[k] = r[k] || 0; e[k] = e[k] || 0; }
    for (const f of S.firms) {
      if (f.ev0 == null || !(f.ev0 > 0) || f.suDone || f.closed) continue;
      const m = (S.day - f.founded) / 30; if (m < 1) continue;
      const x = suReal(f) / (SU_YEARS * 12), y = f.ev0 * m / (SU_YEARS * 12);
      r[f.g] += x; e[f.g] += y; R += x; E += y; nP += m / (SU_YEARS * 12);
    }
    const avg = nP > 0 ? E / nP : 0, K = SU_PRIOR * avg, town = E > 0 ? (R + K) / (E + K) : 1, Ki = SU_IW * avg;
    SU_CACHE = { S, day: S.day, town, g: r.map((x, k) => e[k] > 0 ? (x + Ki * town) / (e[k] + Ki) : town) };
  }
  return g == null ? SU_CACHE.town : SU_CACHE.g[g];
}
function suRecordDay() {
  for (const f of S.firms) {
    if (f.ev0 == null || f.suDone || (!f.closed && S.day - f.founded < SU_YEARS * 365)) continue;
    f.suDone = true;
    const real = suReal(f) / (SU_YEARS * 12);
    const t = S.su || (S.su = { n: 0, sum: 0, real: 0, exp: 0 });
    t.n++; t.real += real; t.exp += f.ev0;
    if (f.ev0 > 0) { const mo = Math.max(1, ((f.closed ? f.closedDay ?? S.day : S.day) - f.founded) / 30), x = suReal(f) / mo / f.ev0; t.mN = (t.mN || 0) + 1; t.m1 = (t.m1 || 0) + x; t.m2 = (t.m2 || 0) + x * x; }   // (each one's earnings a month it ran ÷ its forecast: forecastSpread)
    if (f.ev0 > 0) { t.nP = (t.nP || 0) + 1; t.rP = (t.rP || 0) + real; t.eP = (t.eP || 0) + f.ev0; t.rG = t.rG || []; t.eG = t.eG || []; t.rG[f.g] = (t.rG[f.g] || 0) + real; t.eG[f.g] = (t.eG[f.g] || 0) + f.ev0; }
  }
}
const evQ = f => f.g === B ? f.ordRate || 0 : f.qs || 0, evP = f => f.g === B ? bQuote(f) / 100 : f.price, evE = f => f.g === B ? (f.bpx ? f.bpx.e : PX_E0) : f.px ? f.px.e : PX_E0;
const PRICE_SEG = 16, PRICE_LADDER = 1000;   // search steps; PRICE_LADDER: doublings searched for the entry price (a numeric guard, see DECISIONS "Caps removed")
/* ---- What the town would buy at any price (Nathan 2026-12-04: no caps on demand forecasts; 2026-12-07: sellers know only
   what is public) ----
   A newcomer, a bank judging its loan and a seller planning its output need to know how much the town would buy from an
   industry at prices far from today's, a deep cut included. A seller's own weekly tests only show the slope of demand near
   its own price, a poor guide to what people buy when the good is cheap. No seller sees a household's budget or wants, so
   the curve is built from what is published: the town's household survey (townSurveyDay: income or spending per head a day, by
   twentieths of the population), the town's population, technology and sales records, prices, and how people's wants work
   (the public norms: IND rate is what a person wants of a good a day when price is no object; extras grow with how far
   their means go past the essentials, as households' own wants do, richOf, at the town's average taste). Each twentieth
   wants its norm of the good, and never less in all than the town has been seen to buy (the best month in a year of
   posted sales). People buy a good only when its price fits their budget, so a higher price leaves out the twentieths
   with less first. The town buys, at price p, the wants of the twentieths whose means × θ is at least p, where θ (how
   much of a budget one purchase may take) is read off the trade's sales: at their average price p0 the town buys Q0. The
   step from one twentieth to the next is drawn as a straight line (from half its want to the next one's), and above the
   biggest means it falls to 0 in one more such step. At a deep cut everyone buys what they want; at a very high price
   only the best-off, or nobody. Builders and repairers (no shoppers' norm) use a constant slope: D(p) = Q0 × (p/p0)^e. */
// The town's household survey, published every SVY_DAYS days (a public statistic, like a census of household income and
// spending): each person counted at their household's means per head a day (cents): its income over the last INC_DAYS, or
// what it spent a day since the last publication if more (a household living on its savings), ranked, and averaged in
// SVY_K equal slices of the population (xs, biggest first); the median money on hand of the people in the workforce (own);
// the population (pop) and how many are children (kids). No household's own figures are published. Each publication also
// adds to the record of each trade's posted sales a person a day (S.qRec, the last 12). Until the first full window it is
// re-published daily. Run at the end of each day
// (townSurveyDay); read with S.svy.
const SVY_DAYS = 30, SVY_K = 20;
function townSurveyDay() {
  if (S.svy && S.day >= SVY_DAYS && S.day - S.svy.day < SVY_DAYS) return;   // (re-published daily in the first window, while incomes come in)
  const hh = new Map(), per = [];
  const days = Math.max(1, S.day + 1 - (S.svyFrom || 0));             // (the spending window: since the last full publication)
  for (const c of S.live) { const p = payerOf(c); let e = hh.get(p); if (!e) hh.set(p, e = { i: 0, s: 0, n: 0 }); e.i += Math.max(0, c.inc || 0) / INC_DAYS; e.s += Math.max(0, (c.spent || 0) - (c.svS || 0)) / days; e.n++; }
  for (const e of hh.values()) for (let i = 0; i < e.n; i++) per.push(Math.max(e.i, e.s) / e.n);
  per.sort((a, b) => b - a);
  const K = Math.min(SVY_K, per.length), xs = [];
  for (let k = 0; k < K; k++) { const a = Math.floor(k * per.length / K), b = Math.floor((k + 1) * per.length / K); let s = 0; for (let i = a; i < b; i++) s += per[i]; xs.push(b > a ? s / (b - a) : 0); }
  const own = S.cit.filter(inWorkforce).map(c => Math.max(0, cashAvail(c))).sort((x, y) => x - y);
  S.svy = { day: S.day, xs, pop: per.length, kids: S.live.filter(isMinor).length, own: own.length ? own[Math.floor(own.length / 2)] : 0 };
  if (S.day >= SVY_DAYS) {
    for (const c of S.cit) c.svS = c.spent || 0; S.svyFrom = S.day + 1;
    const r = S.qRec || (S.qRec = []); r.push(IND.map((_, g) => openFirms(g).reduce((a, f) => a + (f.qs || 0), 0) / Math.max(1, per.length))); if (r.length > 12) r.shift();
  }
}
// The public norms behind the curve, for each slice of the survey: units of each good a person there wants a day (u[k][g]).
let TD_CACHE = null;
function pubWants() {
  if (!TD_CACHE || TD_CACHE.S !== S || TD_CACHE.day !== S.day) TD_CACHE = { S, day: S.day, v: {} };
  if (TD_CACHE.v.u !== undefined) return TD_CACHE.v.u;
  const sv = S.svy; if (!sv || sv.xs.length < 2) return (TD_CACHE.v.u = null);
  const techW = IND.map((_, g) => { const a = S.hist.tech[g], v = a && a[a.length - 1]; return g === REP || !(v > 0) ? 1 : v; });
  const kid = 1 - (1 - CHILD_NEED) * sv.kids / Math.max(1, sv.pop);   // (children need CHILD_NEED of an adult's goods, classes in full)
  const n0 = IND.map((x, g) => x.rate ? x.rate * params.wantMult * techW[g] / RELIEF * (g === EDU ? 1 : kid) : 0);   // units a day a person wants at the norm
  let e = 0, x = 0; for (let g = 0; g < NG; g++) if (n0[g] > 0) { const v = n0[g] * cents(indPrice(g)); if (IND[g].kind === "Essential") e += v; else x += v; }
  const u = sv.xs.map(b => { const rich = Math.min(RICH_CAP, Math.max(0, x > 0 ? (b - e) / x : 1)); return n0.map((n, g) => IND[g].kind === "Essential" ? n : n * rich); });
  // The norm can't be below what the town has been seen to buy: where the trade's posted sales a person (the best month in
  // the last year, S.qRec) beat it, everyone's want of it is scaled up to that.
  for (let g = 0; g < NG; g++) { const t = u.reduce((a, r) => a + r[g], 0) / u.length, hi = Math.max(0, ...(S.qRec || []).map(r => r[g] || 0)); if (t > 0 && hi > t) for (const r of u) r[g] *= hi / t; }
  return (TD_CACHE.v.u = u);
}
// The table for g: budget levels (xs, falling) against the units wanted by everyone at or above each (cs, rising).
function tdTable(lv) {
  const hs = lv.filter(x => x[1] > 0 && isFinite(x[0]) && x[0] > 0).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  if (hs.length < 2) return null;
  const xs = [hs[0][0] * hs[0][0] / hs[1][0]], cs = [0]; let C = 0;
  for (const [b, n] of hs) { xs.push(b); cs.push(C + n / 2); C += n; }
  const m = hs.length; xs.push(hs[m - 1][0] * hs[m - 1][0] / hs[m - 2][0]); cs.push(C);
  return { xs, cs, Qn: C };
}
function demandTable(g) {
  const u = pubWants(); if (!u || !IND[g].rate) return null;
  const key = "d" + g; if (TD_CACHE.v[key] !== undefined) return TD_CACHE.v[key];
  const sv = S.svy, w = sv.pop / sv.xs.length;                         // people in a slice
  return (TD_CACHE.v[key] = tdTable(sv.xs.map((b, k) => [b, w * u[k][g]])));
}
// The same table for a trade nobody is selling in: each slice at what a unit is worth to it (its means shared over
// everything it wants by weight and relative value, IND w and price, as shoppers decide, see unitWorthK), in cents, with
// its wants a day. No sales to read θ from, so at price p the town buys the wants of the slices to whom a unit is worth p or more.
function worthTable(g) {
  const u = pubWants(); if (!u || !IND[g].rate || IND[g].shop === false) return null;
  const key = "w" + g; if (TD_CACHE.v[key] !== undefined) return TD_CACHE.v[key];
  const sv = S.svy, w = sv.pop / sv.xs.length;
  return (TD_CACHE.v[key] = tdTable(sv.xs.map((b, k) => { let V = 0; for (let j = 0; j < NG; j++) if (IND[j].rate && IND[j].shop !== false) V += IND[j].w * u[k][j] * IND[j].price; return [V > 0 ? b * IND[g].w * IND[g].price / V : 0, w * u[k][g]]; })));
}
// What a unit's worth of weighted want is to the household paying for hp (cents): its money for living (its usual
// spending plan, planE; with no income coming in, what it can draw spread over a typical spell without work) shared over
// everything it wants today by weight and relative value (see essWorth in tick, which multiplies by the good's IND w and price).
function unitWorthK(hp) {
  let V = 0; if (hp.wgDay === S.day) for (let k = 0; k < NG; k++) if (IND[k].rate && IND[k].shop !== false) V += IND[k].w * hp.wg[k] * IND[k].price;
  return V > 0 ? Math.max(hp.planE || 0, hp.inc > 0 ? 0 : cashAvail(hp) / (S.spell ?? SPELL0)) * RELIEF / V : Infinity;
}
// Demand at budget level x on the table: falls as x rises (xs descending, cs rising).
function tdAt(T, x) {
  const { xs, cs } = T, k = xs.length;
  if (x >= xs[0]) return 0; if (x <= xs[k - 1]) return cs[k - 1];
  let a = 0, b = k - 1; while (b - a > 1) { const m = (a + b) >> 1; if (xs[m] > x) a = m; else b = m; }
  return xs[a] === xs[b] ? cs[b] : cs[a] + (cs[b] - cs[a]) * (xs[a] - x) / (xs[a] - xs[b]);
}
// The town's demand curve for g: { D(p) units a day at p dollars, nodes: prices where its slope changes (null: a
// constant-elasticity curve, s its slope) }, through today's Q0 units wanted at p0; eLoc: the sellers' own slope.
function townDemand(g, Q0, p0, eLoc, lr = false) {
  // Manufacturing: the households' curve plus the businesses' machine orders (machDemand; lr: the long run).
  const M = g === MFG ? machDemand(null, lr) : null, T0 = townDemandH(g, Q0, p0, eLoc);
  if (!M) return T0;
  return Object.assign({}, T0, { M: M.D, D: p => T0.D(p) + M.D(p), nodes: T0.nodes ? T0.nodes.concat(Array.from({ length: 12 }, (_, k) => M.p0 * Math.pow(2, k - 1))).sort((a, b) => b - a) : T0.nodes });   // (search points for the machine part: it never falls to 0)
}
function townDemandH(g, Q0, p0, eLoc) {
  if (p0 == null) {                                                    // nobody selling: the households' worths
    const W = worthTable(g); if (!W) return { s: 0, nodes: null, D: () => 0 };
    return { s: null, Qn: W.cs[W.cs.length - 1], nodes: W.xs.map(x => x / 100), D: p => tdAt(W, p * 100) };
  }
  const T = demandTable(g);
  if (!T || !(p0 > 0)) { const s = Math.max(0, -eLoc); return { s, nodes: null, D: p => Q0 * Math.pow(p / p0, -s) }; }
  const { xs, cs } = T, k = xs.length; let x0;
  if (Q0 <= 0) x0 = xs[0]; else if (Q0 >= cs[k - 1]) x0 = xs[k - 1];
  else { let i = 1; while (cs[i] < Q0) i++; x0 = xs[i - 1] - (xs[i - 1] - xs[i]) * (Q0 - cs[i - 1]) / Math.max(1e-12, cs[i] - cs[i - 1]); }
  const f = p0 / x0;                                                   // price per unit of budget level (1/θ … in dollars)
  return { s: null, Qn: cs[k - 1], nodes: xs.map(x => x * f), D: p => tdAt(T, p / f) };
}
// The price (dollars, above lo) at which pr(p) (profit a day) is largest. On the households' curve: every segment between
// two nodes is searched (profit is smooth between them). On a constant-elasticity curve (builders: lo is the cost of a
// unit): the markup s/(s − 1) on it, or none (Infinity) when s ≤ 1 (revenue keeps rising with the price).
function bestPrice(pr, lo, TD) {
  if (TD.nodes) {
    let bp = Infinity, bv = -Infinity;
    const ns = TD.nodes.filter(p => p > lo).concat([lo]).sort((a, b) => a - b);
    for (let i = 0; i < ns.length; i++) {
      const a = ns[i], b = ns[i + 1] ?? ns[i];
      for (let j = 0; j <= PRICE_SEG; j++) { const p = a + (b - a) * j / PRICE_SEG, v = pr(p); if (p > 0 && v > bv) { bv = v; bp = p; } }
    }
    return bp;
  }
  return TD.s > 1 ? lo * TD.s / (TD.s - 1) : Infinity;
}
// The price a newcomer expects once it is open beside n others, N = n + 1 in all (dollars; Infinity: above hi, today's
// cheapest). Shoppers buy from the cheapest seller with stock, and each seller makes what it plans to sell, so sellers
// compete by how much they make: each makes its share of what the town buys at the price, and none would gain by making
// more or less (Cournot): (p − mc) × N × (how many fewer units the town buys for each dollar more) = what the town buys.
// Found by iterating each seller's best reply (see below; mc: the cost of a unit, dollars) up to hi. Builders (a constant-elasticity curve):
// the markup N·s ÷ (N·s − 1).
// On the households' curve the price is found as the sellers themselves would reach it: each, given what
// the others make, picks the price that earns it most on the rest of the town's purchases, (p − mc) × (D(p) − others'),
// searched over the whole curve (bestPrice's segments); the others then make their share at that price, and so on until
// nobody changes (the Cournot equilibrium). A climb from the cost would stop at the first price where the local condition held,
// and the households' curve is a staircase of budgets: one steep step just above the cost would stop it.
function entrantPrice(TD, mc, N, hi) {
  if (!TD.nodes) return N * TD.s > 1 ? mc * N * TD.s / (N * TD.s - 1) : Infinity;
  if (!(TD.D(mc) > 0)) return Infinity;
  const ns = TD.nodes.filter(x => x > mc).concat([mc]).sort((a, b) => a - b);
  const best = Qo => {                                                 // its most-profit price when the others make Qo
    let bp = mc, bv = 0;
    for (let i = 0; i < ns.length; i++) {
      const a = ns[i], b = ns[i + 1] ?? ns[i]; if (!(TD.D(a) > Qo)) break;   // (demand falls with the price: nothing left for it above here)
      for (let j = 0; j <= PRICE_SEG; j++) { const p = a + (b - a) * j / PRICE_SEG, v = (p - mc) * (TD.D(p) - Qo); if (v > bv) { bv = v; bp = p; } }
    }
    return bp;
  };
  let p = Math.min(hi, ns[ns.length - 1]);
  for (let i = 0; i < 60; i++) { const np = best((N - 1) / N * TD.D(p)); if (Math.abs(np - p) <= 1e-4 * p) { p = np; break; } p = i < 30 ? np : (p + np) / 2; }   // (halfway steps after 30, should a staircase make it cycle)
  return p >= hi ? Infinity : p;
}
// How long a newcomer expects a business to last, in years, discounted: 1 ÷ (the owners' required yield + the town's
// closure rate a business-year). The closure rate is the town's record (closures ÷ business-years), started from the US
// record as if EY_PRIOR_Y business-years had shown it (about half of new US businesses close within 5 years, BLS Business
// Employment Dynamics: ~13% a year).
const EY_HAZ0 = 0.13, EY_PRIOR_Y = 10;
const closeRate = () => ((S.closures || 0) + EY_HAZ0 * EY_PRIOR_Y) / ((S.bizDays || 0) / 365 + EY_PRIOR_Y);   // the town's closures per business-year
function entryYears() { return 1 / (closeRate() + reqYield()); }
let EV_CACHE = null;   // entryView answers, kept while nothing they depend on has changed (a day; cleared by an opening)
function entryView(g) {
  if ((IND[g].shop === false && g !== B) || g === BANK || g === TRN) return null;   // (one transit line: nobody can open another)
  const all = openFirms(g), fs = all.filter(f => !f.vacant && f.made > 0);
  // A trade where nobody is making anything still has a forecast: what the town would buy at
  // each price by the public household survey (worthTable), with any business that is open there but not making counted as a newcomer like itself.
  const key = [S.startups, S.firms.length, params.startCostX, S.mkt.bld, S.bb.def[g], S.bb.fdef[g], bizRate(g, "b"), buildWait(), avgHr(g), ...all.map(f => f.price + ":" + f.qs + ":" + f.made + ":" + f.hr + ":" + f.weeklyWage + ":" + (f.ordRate || 0))].join(",");
  if (!EV_CACHE || EV_CACHE.S !== S || EV_CACHE.day !== S.day) EV_CACHE = { S, day: S.day, v: {} };
  const hit = EV_CACHE.v[g]; if (hit && hit.key === key) return hit.view;
  const view = entryViewNow(g, all, fs); EV_CACHE.v[g] = { key, view }; return view;
}
function entryViewNow(g, all, fs) {
  const n = all.length, Q = fs.reduce((a, f) => a + evQ(f), 0), hr = avgHr(g) || avgHr() || 0;
  // Everything here is what an outsider sees: each business's posted price, sales (evQ), pay and headcount (pubCost).
  const empty = !fs.length, wq = fs.map(f => Math.max(evQ(f), 1e-9)), wt = wq.reduce((a, b) => a + b, 0), cP = fs.map(pubCost);
  const cw = fs.map((f, i) => isFinite(cP[i]) ? wq[i] : 0), cwt = cw.reduce((a, b) => a + b, 0);
  let mcE = empty || !(cwt > 0) ? null : fs.reduce((a, f, i) => a + (cw[i] ? cP[i] * cw[i] : 0), 0) / cwt;
  const fsId = new Set(fs.map(f => f.id)), nW = S.cit.reduce((a, c) => a + (c.job >= 0 && fsId.has(c.job)), 0), per = Q / Math.max(1, nW);
  // How much its customers respond to price: nobody outside sees a seller's own tests, but a seller pricing for the most
  // profit sets its margin over cost, (p − c) ÷ p, at 1 ÷ how much its sales fall for each 1% on its price; so the
  // sellers' posted prices over their costs (the sales-weighted average margin) read the trade's slope. No margin to
  // read (every seller at or under its cost, or no costs to read): the prior every new seller starts from (PX_E0).
  const pRef = empty ? null : fs.reduce((a, f, i) => a + evP(f) * wq[i], 0) / wt;
  const lern = cwt > 0 ? fs.reduce((a, f, i) => a + (cw[i] ? Math.max(0, 1 - cP[i] / (evP(f) * 100)) * cw[i] : 0), 0) / cwt : 0, e = lern > 0 ? -1 / lern : PX_E0;
  // The cheapest price that is selling: a newcomer's first quote, before anyone has bought at it, says nothing yet.
  const fsP = fs.filter(f => evQ(f) > 0), pMin = Math.min(...(fsP.length ? fsP : fs).map(evP)), avgWage = avgWageNow();
  const EY = entryYears(), H = EY * 365, TD = townDemand(g, Q, pRef, e, true), young = n - fs.length;
  // Its equipment (the same rule businesses size their capital by, capWant). Output is Cobb-Douglas, Y = A·L^aL·kb^aB·km^aM (capMult), so
  // at the cheapest mix of inputs a unit costs lrE whatever the scale, and each input's spending is its exponent's share of
  // the cost (unitCostLR): with money at the founder's loan rate (most borrow) and new buildings at what the builders'
  // order book makes them cost. It plans to sell its share of what the town buys at its own price (the sellers already
  // there, those just opened and itself), and buys the machines and buildings that make that output cheapest; nothing if
  // its price doesn't cover lrE (no amount of equipment pays then). It pays at least one full-time worker (the founder):
  // when the cheapest mix needs less labour than that, it buys only the equipment that, with one worker, makes its sales.
  // "Startup costs" scales the equipment it buys (1: this plan; 0: none).
  const tS = techStart(g), aB = IND[g].aB, aM = IND[g].aM, aK = aB + aM, aL = 1 - aK, R = S.kref[g], kP = kPrices();
  const rE = bizRate(g, "b"), r0 = rE / 100, bwE = buildWait();
  const wE = (hr || avgHr() || 0) * HOURS_DAY * seasoned(g);          // a seasoned worker's pay a day (cents)
  const A0 = IND[g].per * tS.tech * (1 - tS.rs) / ((aB > 0 && R.b > 0 ? Math.pow(R.b, aB) : 1) * (aM > 0 && R.m > 0 ? Math.pow(R.m, aM) : 1));
  const cbD = (r0 + DEP_B) * waitPrice(kP.b, r0, bwE) / 365, cmD = (r0 + DEP_M) * kP.m / 365;   // a unit of buildings or machines a day: interest and wear
  const lrE = A0 > 0 && wE > 0 && aL > 0 ? Math.pow(wE / aL, aL) * (aB > 0 ? Math.pow(cbD / aB, aB) : 1) * (aM > 0 ? Math.pow(cmD / aM, aM) : 1) / A0 : Infinity;   // its cost of a unit at the cheapest mix (cents)
  // Its share of the town's sales at price p: sellers competing by how much they make (Cournot, see
  // entrantPrice) each make in proportion to their margin over their own marginal cost, (p − c) ÷ the sum of everyone's
  // margins, so a newcomer whose cost is above the incumbents' expects less than an equal share, and nothing where p is
  // under its cost (the incumbents at their cost a unit as their posted pay and sales show it, pubCost; those just opened and
  // itself at lrE).
  // (An incumbent's cost counts at most the newcomer's own: a going business could always make more the way a newcomer
  // would, buying the same kit at the same prices, so it can't expect to be the cheaper one.)
  const lrD = lrE / 100, cI = fs.map((f, i) => Math.min(lrD, cP[i] / 100));
  const shareAt = p => { if (!(p > lrD)) return 0; const m = cI.reduce((a, c) => a + Math.max(0, p - c), 0) + (young + 1) * (p - lrD); return Math.max(0, TD.D(p)) * (p - lrD) / m; };
  const X = params.startCostX;
  // How big: its share of what the town buys is the most it plans for, but a bigger kit waits longer for its
  // machines (manufacturers sell a share of their stock a day, machWait) and its buildings (the builders' order book,
  // buildWait), and makes nothing until then. A founder plans for its whole share or a half, a quarter… of it, whichever
  // earns most over its horizon after the wait and the money it ties up.
  const kitFor = (p, s = 1, wD = wE) => {                             // [buildings, machines] it buys to sell s of its share at its own price p (dollars), paying wD a worker-day
    const q = isFinite(lrE) && p * 100 > lrE ? s * shareAt(p) : 0; if (!(q > 0) || !(aK > 0)) return [0, 0];
    let sp = q * lrE * (wD === wE ? 1 : Math.pow(wD / wE, aL));      // its inputs' cost a day at the cheapest mix (at its own rate)
    if (aL * sp / wD < 1) { const c0 = A0 * (aB > 0 ? Math.pow(aB / cbD, aB) : 1) * (aM > 0 ? Math.pow(aM / cmD, aM) : 1); sp = Math.pow(q / c0, 1 / aK); }   // one worker: less equipment makes q
    return [aB * sp / cbD, aM * sp / cmD];
  };
  // Its price: what earns it most on its own cost (the Cournot price beside the others at lrE), at most a cent under the
  // cheapest (or nobody buys from it).
  const mcAll = (cI.reduce((a, c) => a + c, 0) + (young + 1) * lrD) / (n + 1);   // (the Cournot price counts every seller's own cost: their average)
  let pStar = (Q > 0 || empty) && isFinite(lrE) ? entrantPrice(TD, mcAll, n + 1, empty ? Infinity : Math.max(...fs.map(evP)) * 2) : Infinity;
  if (empty && !isFinite(pStar)) return null;                         // nobody would buy enough at any price to cover its cost
  if (empty) mcE = lrE;
  const entP = p => Math.max(0.01, Math.min(p - 0.01, pStar));   // its price if the cheapest is p
  // The premises for the biggest kit it could choose that has any: a kit sized for its whole share can wait
  // so long for its machines that no premises are worth taking for it (spaceOptions drops those it would wait the whole
  // horizon for), and a half or a quarter of it still could open.
  let sp = null; for (let s = 1, i = 0; i < 8 && !sp; i++, s /= 2) { const kitA = kitFor(entP(pMin), s).map(k => X * k); sp = spaceOptions(g, Math.round(kitA[0] * kP.b) + Math.round(kitA[1] * kP.m), 0, Math.round(kitA[0] * kP.b))[0] || null; }
  const spU = sp && sp.kind !== "land" ? S.lots[sp.lot].biz.u : null;
  // Its premises (see spaceOptions): the cheapest it could have for its full kit; a lot bought or a building bought is part of
  // what it pays up front, a lease's rent a running cost over the horizon, and so is its payroll while it waits for its
  // machines or building. No space to be had: nobody can open.
  const bsel = buildingSeller(), payDay = (avgHr(g) || avgHr() || 0) * HOURS_DAY, rhoY = r0;
  // The crew it can actually hire at the trade's going rate (hr): itself, plus the people out of work
  // and the employed who would rather work for it at that rate (their own rate there, × their productivity in the trade, beats
  // what they earn now with what staying is worth to them, loyaltyOf), less the places other businesses are already trying
  // to fill (yesterday's unfilled openings) and the crews planned by businesses opened in the last month and not yet hired
  // (f.planL). Its plan makes no more than that crew makes.
  // This stops founders counting on hands nobody would give them.
  // It may also offer more than the going rate, to draw a crew it couldn't otherwise: each employed
  // worker it doesn't draw at hr has a rate that would (their pay × (1 + loyalty), raised by what gives even odds of moving
  // within a month, jobHop, as builders' drawRates; per unit of what they'd make there). Its rate is everyone's rate, the
  // founder's too. Its plan (planAt) weighs each such rate against the crew it brings and keeps whichever earns most;
  // the going rate is always one of the choices, so this only adds options.
  let Lmax = 1, claims = 0; const draw = [];
  { let avail = 0;
    for (const f of S.firms) if (!f.closed && f.g !== BANK) { claims += Math.max(0, (f.openings || 0) - (f.hired || 0)); if (f.planL > 0 && S.day - f.founded < 30) claims += Math.max(0, f.planL - 1 - S.cit.reduce((a, c) => a + (c.job === f.id), 0)); }
    let hop = null;
    for (const c of S.live) {
      if (!inWorkforce(c)) continue;
      if (c.job < 0) { avail += prodRel(c, g); continue; }
      const e = S.firms[c.job]; if (e.g === g || e.founder === c.id) continue;
      const pr = prodRel(c, g), mine = hourly(c, e) * (1 + loyaltyOf(c)), there = hr * pr; if (there > mine) { avail += pr; continue; }
      if (!(pr > 0)) continue;
      if (hop == null) { const pd = 1 - Math.pow(0.5, 2 / 30); let lo = 0, hi = 5; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (jobHop(m) < pd) lo = m; else hi = m; } hop = hi; }
      draw.push([mine * (1 + hop) / pr, pr]);
    }
    Lmax = 1 + Math.max(0, avail - claims);
    draw.sort((a, b) => a[0] - b[0]);
    // The rates worth looking at: each that adds to the crew it could draw ([rate, the most it could hire there]).
    let cum = avail; const opts = [];
    for (const [w, pr] of draw) { cum += pr; const L = 1 + Math.max(0, cum - claims), last = opts.length ? opts[opts.length - 1][1] : Lmax; if (w > hr && L >= Math.max(last + 1, last * 1.2)) opts.push([w, L]); }   // (whole workers, then steps of a fifth)
    draw.length = 0; for (const o of opts) draw.push(o); }
  const atP = new Map();
  // "Startup costs" (X) scales the kit it chooses (1: this plan; 0: none).
  const planAt = p => {
    const pe = entP(p); let o = atP.get(pe); if (o) return o;
    const plan = (s, x, wD = wE, Lm = Lmax) => {
      const [kb, km] = kitFor(pe, s, wD).map(k => x * k), kbE = spU != null ? spU : kb, cbE = Math.ceil(kb * kP.b), cmE = Math.ceil(km * kP.m);   // (up to the cent: a kit of a fraction of a cent rounded to nothing, and a newcomer with a nothing kit counted as one nothing pays for)
      const wait = !sp ? Infinity : Math.max(machWait(cmE), sp.kind === "land" && cbE > 0 ? (bsel ? buildWait(cbE / bQuote(bsel)) : Infinity) : 0), wc = Math.round(payDay * wD / wE * (Math.min(wait, H) + params.payday));
      const full = !sp ? Infinity : cmE + sp.up + wc + (sp.kind === "land" ? cbE : 0);
      // Its output from L labour units on that capital: aQ × L^aL (capMult). At price p it makes what pays: up to where one
      // more unit costs p (its own marginal cost), and no more than its share of what the town buys there.
      const aQ = IND[g].per * tS.tech * (1 - tS.rs) * (R.b > 0 ? Math.pow(kbE / R.b, aB) : 1) * (R.m > 0 ? Math.pow(km / R.m, aM) : 1);
      const capQ = x => { if (!(aQ > 0) || !(wD > 0)) return [0, 0]; if (!(aK > 0)) return [Infinity, Infinity]; const L = Math.pow(aL * aQ * x * 100 / wD, 1 / aK); return [aQ * Math.pow(L, aL), L]; };
      let bound = false;
      const ownQ = x => { let [q, L] = capQ(x); if (!(q > 0)) return [0, 0]; const sh = shareAt(x); if (!(sh > 0)) return [0, 0]; if (L < 1) { L = 1; q = aQ; }   // (it pays its founder a full day whatever, so a full day's work costs it nothing more)
      if (!(q <= sh)) { q = sh; L = Math.pow(sh / aQ, 1 / aL); } if (L > Lm) { L = Lm; q = aQ * Math.pow(L, aL); bound = true; } return [q, L]; };
      const wear = (kbE * kP.b * DEP_B + km * kP.m * DEP_M) / 365;  // the wear on that capital a day (cents)
      const [q, L] = ownQ(pe), prDay = q * pe * 100 - Math.max(L, 1) * wD - wear;   // its profit a day (it pays at least one full-time worker)
      const Hw = Math.max(0, H - wait), score = prDay * Hw - full * (1 + rhoY * Math.min(wait, H) / 365);   // over its horizon after the wait, less what it ties up (and the interest on it while it waits)
      return { pe, s, kb: kbE, km, kit: [kb, km], cost: cbE + cmE, cb: cbE, full, wait, wc, Hw, q, L, wear, prDay, score, bound, Lm, hrE: wD / wE * hr };
    };
    const best = (wD, Lm) => { let b = null; for (let s = 1, i = 0; i < 8; i++, s /= 2) { const c = plan(s, 1, wD, Lm); if (!b || c.score > b.score) b = c; if (!(c.kit[0] > 0 || c.kit[1] > 0)) break; } return b; };
    o = best(wE, Lmax);
    // Held back by the crew it can draw at the going rate: each higher rate that draws more (draw), the
    // dearest first only after the cheaper ones, until a rate's crew no longer binds its plan.
    if (o.bound && hr > 0) for (const [w, L] of draw) { const c = best(wE * w / hr, L); if (c.score > o.score) o = c; if (!c.bound) break; }
    if (X !== 1) o = plan(o.s, X, o.hrE > hr ? wE * o.hrE / hr : wE, o.Lm);
    atP.set(pe, o); return o;
  };
  // Where the sellers' own slope reads that demand doesn't respond to price (no Cournot price: N·s ≤ 1,
  // repairs), the newcomer no longer assumes the cheapest price holds whatever is made. Shoppers buy from the cheapest with
  // stock, so when more is made than the town buys (the going sellers' output, what the businesses opened but not yet
  // making plan to make, and its own plan), those left with unsold output undercut, down to the cost of the dearest seller
  // still needed to cover what the town buys (each seller at its own cost; newcomers, itself included, at lrE).
  if (g !== B && !empty && !isFinite(pStar) && !TD.nodes && isFinite(lrE)) {
    const qOwn = planAt(pMin).q, sup = fs.map((f, i) => [cI[i], evQ(f)]);
    for (const f of all) if (!fs.includes(f)) sup.push([lrD, f.planQ > 0 ? f.planQ : 0]);
    sup.push([lrD, qOwn]);
    if (sup.reduce((a, x) => a + x[1], 0) > Q) {
      sup.sort((a, b) => a[0] - b[0]); let cum = 0, pc = lrD;
      for (const [c, q] of sup) { cum += q; pc = c; if (cum >= Q) break; }
      pStar = Math.max(0.01, pc); atP.clear();
    }
  }
  // Where the sellers' slope does give a Cournot price, that price assumes each newcomer makes its equal
  // share. A newcomer can't make less than its plan (a one-worker repairer's full day, 0.44 repairs, was more than each
  // newcomer's share), so what it and the businesses opened but not yet making plan beyond their shares is extra output the
  // town only buys at a lower price, along the same slope: p = pStar x (X / (X + extra))^(1/s).
  if (g !== B && !empty && isFinite(pStar) && !TD.nodes && TD.s > 0 && isFinite(lrE) && pRef > 0) {
    const X = Q * Math.pow(pStar / pRef, -TD.s), sh = X / (n + 1);
    let extra = Math.max(0, planAt(pMin).q - sh);
    for (const f of all) if (!fs.includes(f)) extra += Math.max(0, (f.planQ > 0 ? f.planQ : 0) - sh);
    if (extra > 0 && X > 0) { pStar = Math.max(0.01, pStar * Math.pow(X / (X + extra), 1 / TD.s)); atP.clear(); }
  }
  const kSu = suTrack(g), sc = x => x > 0 ? kSu * x : x;              // how past startups did against what their founders expected (a loss is never scaled: a poor record can't turn it into a profit)
  const rawAt = p => { const o = planAt(p); return o.prDay * o.Hw; };   // before the track record; nothing made while it waits for its capital
  const p0 = planAt(pMin), full = p0.full, kit0 = p0.kit, cbE0 = p0.cb, cost = p0.cost;
  const rhoE = Math.max(0, sc(rawAt(pMin)) / Math.max(1, full) / EY);
  const needAt = p => { const f = planAt(p).full; return f + (isFinite(f) ? loanInterest(Math.max(0, f - typicalOwn()), rE, H, termFor(rE, rhoE)) : 0) + (sp && sp.kind === "lease" ? sp.month * 12 / 365 * (H - 30) : 0); };
  const need = needAt(pMin);
  const gainAt = p => sc(rawAt(p)) - needAt(p);
  // The entry price: the lowest cheapest price at which a newcomer would come. gainAt rises with p up to the newcomer's
  // own best price (pStar), and past it nothing more changes (none if it doesn't pay even there); otherwise the price
  // doubles until it pays, then is narrowed down.
  let pLim = Infinity;
  if (Q > 0 && isFinite(lrE) && sp) {
    let lo = lrE / 100, hi;
    if (isFinite(pStar)) hi = gainAt(pStar + 0.01) >= 0 ? pStar + 0.01 : null;
    else { const top = TD.nodes ? TD.nodes[0] : Infinity; hi = lo * 2; for (let i = 0; i < PRICE_LADDER && gainAt(hi) < 0 && hi < top; i++) { lo = hi; hi *= 2; } if (gainAt(hi) < 0) hi = null; }   // (nobody buys above the top of the households' curve)
    if (hi != null) { let a = gainAt(lo) >= 0 ? lo / 2 : lo, b = hi; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (gainAt(m) >= 0) b = m; else a = m; } pLim = b; }
  }
  return { g, n, Q, qE: p0.q, LE: p0.L, Lmax, hrE: p0.hrE, boundE: p0.bound, wE, wearE: p0.wear, e, s: TD.s, D: TD.D, EY, per, mcE, lrE, pMin, pStar, cost, cb: cbE0, kit: kit0, need, profitH: sc(rawAt(pMin)), rawH: rawAt(pMin), pLim, gainAt, entP };
}
// How soon a newcomer could be selling, in days (at most the horizon Hd): founders open as soon as founding pays them
// (no waiting period), but their premises come from the builders, behind the work already queued (buildWait: public).
const entryLag = Hd => Math.min(Hd, Math.max(0, buildWait()));
// The threat of entry (see "Pricing"): the chance a newcomer opens over its horizon while the industry's cheapest price
// is above the entry price. Nobody can see would-be founders' savings or a bank's answer to them; what is public is how
// often businesses have opened in the trade on days its cheapest price was above its entry price (S.abv, entryRecordDay):
// none if startups are off or there's no builder or manufacturer to fit out premises; otherwise openings at that record's
// rate a day, over the horizon (entryYears): 1 − e^−(rate × days). The record starts from the town's, and the town's from
// the US record (new businesses about as many a year as close, EY_HAZ0 for each business there), each as if a year of such
// days (EY_PRIOR_D) had shown it.
const EY_PRIOR_D = 365;
function entryThreat(v) {
  if (!v || S.noStartups || !openFirms(B).length || !openFirms(MFG).length) return 0;
  const a = S.abv || { d: [], o: [] }; let oT = 0, dT = 0; for (let g = 0; g < NG; g++) { oT += a.o[g] || 0; dT += a.d[g] || 0; }
  const town = (oT + EY_HAZ0 / 365 * Math.max(1, v.n) * EY_PRIOR_D) / (dT + EY_PRIOR_D), rate = ((a.o[v.g] || 0) + town * EY_PRIOR_D) / ((a.d[v.g] || 0) + EY_PRIOR_D);
  return 1 - Math.exp(-rate * v.EY * 365);
}
// The public record behind it, at the end of each day: for each trade, whether its cheapest price is above the price at
// which a newcomer would come (entryView's pLim), and the days it was (S.abv.d); openings on the day after such a day count in S.abv.o (foundBusiness).
function entryRecordDay() {
  const a = S.abv || (S.abv = { d: new Array(NG).fill(0), o: new Array(NG).fill(0), now: new Array(NG).fill(false) });
  for (let g = 0; g < NG; g++) { const v = g === BANK ? null : entryView(g); a.now[g] = !!(v && isFinite(v.pLim) && v.pMin > v.pLim); if (a.now[g]) a.d[g]++; }
}
// The weekly price decision (see "Pricing"). staff: its workers today. Sets f.price (posted), f.px (what it has learned)
// and f.yT (output it wants, units a day); may lay off. Returns the decision for the record.
function priceWeek(f, staff) {
  const w = f.pw, P = params; f.pw = { q: 0, d: 0, out: 0, s: 0 };
  if (!w || w.d < 7) return null;                                     // not a full week of selling (just opened, or closed for repairs)
  const h = f.px || (f.px = { e: PX_E0, sxy: 0, sxx: 0, lp: null, lq: null, pc: f.price, k: f.id % PX_WEEKS, hist: [] }), Q = w.q, p = f.price;
  // Sold out on PX_OUT+ days while a rival still had stock (nobody was turned away): it doesn't see how many more it
  // could have sold, so it doesn't learn from this week (or the next, which it would be compared with).
  const cut = w.out >= PX_OUT && w.s === 0;
  // 1. Learn: this week's change in units wanted against the change in its price.
  if (!cut && h.lp != null && (Q > 0 || h.lq > 0)) {
    const dp = Math.log(p / h.lp), dq = Math.log((Q + 1) / (h.lq + 1));
    h.sxy = PX_KEEP * h.sxy + dp * dq; h.sxx = PX_KEEP * h.sxx + dp * dp;
  }
  h.e = Math.min(0, (h.sxy + PX_PRIOR * PX_E0) / (h.sxx + PX_PRIOR));   // demand never rises with the price
  h.lp = cut ? null : p; h.lq = Q;
  h.hist.push([p, Q / w.d]); if (h.hist.length > PX_WEEKS) h.hist.shift();
  // Units wanted a day at its chosen price: the last weeks' average, each moved to that price at its elasticity.
  //    No limit on how far a price change moves it.
  const rivals = openFirms(f.g).filter(x => x !== f && !x.vacant && x.made > 0);
  const qAt = pc => h.hist.reduce((a, [pi, qi]) => a + qi * Math.pow(pc / pi, h.e), 0) / h.hist.length;
  // A maker's own weeks count its shoppers only; the machines the town's businesses order come on top, at
  // their own response to its price (machDemand): its share of them, and the orders still waiting as output it owes.
  // Orders beyond the usual pipeline it delivers over a payday, the pace its buyers spend their budgets at (buyMachines).
  const Mf = f.g === MFG ? machDemand(f) : null, qM = p => Mf ? Mf.share * Mf.D(p) : 0, qAll = p => qAt(p) + qM(p);
  const elAt = p => { const a = qAt(p), b = qM(p); return a + b > 0 ? (a * -h.e + b * (Mf ? Mf.eps : 0)) / (a + b) : -h.e; };
  // Its stock norm and its orders: buyers take at most ORDER_SHARE of its stock a day, so delivering qM a day needs
  // qM × (1/ORDER_SHARE − 1) carried over besides its shoppers' norm; and orders placed on a payday are spent over the
  // payday, so about qM × payday ÷ 2 of them are always waiting (the pipeline, not a backlog). Only orders beyond that are
  // output it owes.
  const extra = pr => Mf ? qM(pr) * (1 / ORDER_SHARE - 1) + (Mf.back - qM(pr) * params.payday / 2) * RD_DAYS / params.payday : 0;
  const goods = IND[f.g].spoil < 1, qc = qAll(h.pc);
  // Output it wants (units a day) when it expects to sell q a day at price p. Goods that keep: q plus the gap to STOCK_NORM
  // of a day's sales in stock, closed over RD_DAYS (less than q while it has too much stock). A service can't stock up: its
  // capacity is what earns the most when each day's demand swings around q (sd, its own record, scaled to q). One more
  // unit of capacity costs its marginal cost every day and earns its price only on days demand reaches it, so it keeps
  // capacity up to where the chance of a day that busy equals cost ÷ price (the newsvendor's rule on its own sales and
  // costs: below the average when its margin is thin, above it when wide).
  const sd = Math.sqrt(f.qv), mcS = margCost(f);
  //    The cost of a unit of capacity is its marginal cost AT that capacity, not at today's output: on
  //    the buildings and machines it has, output is aQ × L^aL, so the marginal cost scales as output^((1 − aL) ÷ aL) from
  //    what it costs at today's output (mcS). It picks the capacity where the chance of a day that busy equals the
  //    marginal cost there ÷ price.
  const aLf = 1 - IND[f.g].aB - IND[f.g].aM, gam = aLf > 0 && aLf < 1 ? (1 - aLf) / aLf : 0, y0 = f.made > 0 ? f.made : qc;
  const busy = (q, pr) => { const k = mcS / Math.max(1e-9, pr * 100), s = sd * (qc > 0 ? q / qc : 1);
    if (!(gam > 0) || !(y0 > 0)) return k >= 1 ? 0 : Math.max(0, q + normInv(1 - k) * s);
    const kAt = x => k * Math.pow(x / y0, gam);
    if (!(s > 0)) return Math.max(0, Math.min(q, y0 * Math.pow(k, -1 / gam)));
    let lo = 0, hi = q + 8 * s; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (1 - normCdf((m - q) / s) > kAt(m)) lo = m; else hi = m; }
    return (lo + hi) / 2; };
  const target = (q, pr, ex = extra) => Math.max(0, goods ? q + (STOCK_NORM * q - f.stock + ex(pr)) / RD_DAYS : busy(q, pr));
  // 2. Marginal cost, with stock on hand counted as cheap. A service down to its last worker who makes more than it sells
  //    can't shed that capacity: it counts only the share it sells.
  //    A business waiting for buildings or machines it has paid for (a startup on the minimum-output rule, K_FLOOR) costs a
  //    unit on the kit it will have once they come, not on the little it has.
  //    What it makes meanwhile it sells at the price it means to keep.
  //    An owner-operator alone in it counts its own day at what it would earn elsewhere (costHr), so its own rate and price can't chase each other up.
  { const a = staff.length === 1 && staff[0].id === f.founder && f.g !== BANK && f.g !== B && holdOf(staff[0], f) ? avgHr(null, f) : null; f.alt = a > 0 ? a : null; }
  const kxN = f.kxs || f.kx || 1, kxP = f.mBud > 0 || f.onB > 0 ? capMult({ g: f.g, kb: f.kb + f.onB, km: f.km + f.mBud / Math.max(1, kPrices().m) }, staff.reduce((a, c) => a + eff(c, f.g), 0) || 1) : 0;
  const mc0 = kxP > kxN ? margCost(f) * kxN / kxP : margCost(f); let mc = mc0;
  if (goods) { const x = Math.max(0, f.stock - STOCK_NORM * qc) / Math.max(qc, 0.01); mc *= Math.pow(1 - IND[f.g].spoil, x); }
  else if (staff.length === 1 && f.made > qc && f.made > 0) mc *= qc / f.made;
  // 3. Price for the most profit, within a step of last week's choice.
  //    A business that made nothing and has nothing in stock (no workers able to make anything: no machines or no
  //    building, see capMult) has no cost to price from and nothing to sell: it holds its price, as one looking for staff
  //    does, and the units wanted at it show what equipping would earn (see invest).
  const idle = !(f.made > 0) && !(f.stock >= 1);
  const step = 1 + P.priceWeek / 100, el = Mf ? elAt(h.pc) : -h.e, full = idle ? h.pc : Q <= 0 && !(qM(h.pc) > 0) ? Math.max(mc / 100, h.pc / step) : el > PX_ELASTIC ? mc / 100 * el / (el - 1) : h.pc * step;
  //    Unless that would draw a newcomer in (see "Pricing": the entry price, the threat of entry, its horizon (entryYears)): then it
  //    compares limit pricing (just under the entry price) with the full price and the chance of a rival, and takes
  //    whichever earns more over the horizon.
  let want = full, lim = null, threat = null, mode = "full";
  const ev = entryView(f.g);
  if (ev && isFinite(ev.pLim) && !idle) {
    lim = PX_LIMIT * ev.pLim / (1 + PX_TEST);
    if (full > lim && rivals.every(x => x.price > ev.pLim)) {         // its own price decides whether a newcomer comes
      threat = entryThreat(ev);
      // It sells no more than it makes (today's output; goods: plus the stock above its norm, spread over
      // the horizon): customers it turns away at the limit price are no sales of its own, they buy from a dearer rival or
      // draw the newcomer anyway, so holding its price down for them earns it nothing.
      const Hd = ev.EY * 365, T = entryLag(Hd), capQ = f.made + (goods ? Math.max(0, f.stock - STOCK_NORM * qc) / Hd : 0);
      const pi = p => Math.min(qAll(p), capQ) * (p * 100 - mc);   // a newcomer could open once its premises are up (entryLag)
      const eFull = pi(full) * ((1 - threat) * Hd + threat * T) + threat * pi(lim) * ev.n / (ev.n + 1) * (Hd - T), eLim = pi(lim) * Hd;
      if (eLim >= eFull) { want = lim; mode = "limit"; }
    }
  }
  //    Selling out and turning shoppers away, it can't sell more than it makes this coming week (what it
  //    makes now; goods: plus stock above its norm), so a price at which more is wanted than that earns it nothing on the
  //    shoppers it turns away (they buy from a dearer rival) while it can't hire the hands to make more (openings left
  //    unfilled on PX_OUT+ days since its last review; one that can hire makes more instead). It prices at least where what it expects to be wanted (its own
  //    curve) comes down to what it makes; as it hires, output and that price move back toward the markup price.
  //    The output it wants is still what sells at its markup price (pPlan): where one more unit's revenue meets its cost.
  let pPlan = null;
  const noHands = (f.unfP || 0) >= PX_OUT; f.unfP = 0;
  if (!idle && noHands && w.out >= PX_OUT && w.s > 0 && f.made > 0) {
    const capQ = f.made + (goods ? Math.max(0, f.stock - STOCK_NORM * qc) / RD_DAYS : 0);
    if (qAll(want) > capQ) {
      let lo = want, hi = want * 2; for (let i = 0; i < 40 && qAll(hi) > capQ; i++) { lo = hi; hi *= 2; }
      for (let i = 0; i < 40; i++) { const m = Math.sqrt(lo * hi); if (qAll(m) > capQ) lo = m; else hi = m; }
      if (hi > want) { pPlan = want; want = hi; mode = "clear"; }
    }
  }
  const pc =Math.max(0.01, Math.min(h.pc * step, Math.max(h.pc / step, want)));
  // 4. Output to match: what it expects to sell at the new price (it hires toward it daily). Selling out to rivals'
  //    customers, while its price is over its cost, it could also sell to the customers of rivals who charge more, but
  //    only those it can expect to keep: a rival that would lose its customers cuts its price to keep them as long as
  //    selling at this price still covers its own marginal cost (as its posted pay and sales show it, pubCost), so it counts
  //    only the posted sales of rivals that can't. Never more than the whole town buys at that price: its own units wanted
  //    and its rivals' posted sales (Q0, at their average price p0) moved along the town's demand curve (townDemand, from
  //    the public household survey), and at least all of today's market when it
  //    prices at or under p0. Its own curve comes from its own price changes, and when a rival moves its price the same
  //    weeks it reads the rival's customers as its own.
  const all = openFirms(f.g).filter(x => !x.vacant), qOf = x => Math.max(0, x === f ? x.qd : x.qs || 0), Q0 = all.reduce((a, x) => a + qOf(x), 0), p0 = Q0 > 0 ? all.reduce((a, x) => a + qOf(x) * x.price, 0) / Q0 : p;   // (its own units wanted; rivals' posted sales)
  const mkt = Q0 > 0 ? townDemand(f.g, Q0, p0, h.e) : null, qMax = mkt ? Math.max(mkt.D(pc), pc <= p0 ? Q0 + (mkt.M ? mkt.M(pc) : 0) : 0) : Infinity;
  const pq = pPlan != null ? Math.min(pc, pPlan) : pc, q1 = Math.min(qAll(pq), mkt ? Math.max(mkt.D(pq), pq <= p0 ? Q0 + (mkt.M ? mkt.M(pq) : 0) : 0) : Infinity);
  //    Output it plans its capital on (f.yK, see capWant): what it would sell at the price it would charge with its inputs
  //    at their cheapest mix (its long-run cost, unitCostLR, at the owners' required yield): its markup on that cost at its
  //    elasticity, never above today's choice; no more than the whole town buys at that price; nothing if that price
  //    doesn't cover that cost (no amount of capital pays then).
  const lr = unitCostLR(f, ownReq(f), buildWait());
  const pLR = el > PX_ELASTIC ? Math.min(pc, lr / 100 * el / (el - 1)) : pc;
    const MfL = f.g === MFG ? machDemand(f, true) : null, qLR = p => qAt(p) + (MfL ? MfL.share * MfL.D(p) : 0);   // (capital lasts years: the machines' long-run demand, machDemand)
  f.yK = isFinite(lr) && pLR * 100 > lr ? Math.max(0, Math.min(goods ? qLR(pLR) : busy(qAt(pLR), pLR), ev && ev.D ? ev.D(pLR) : Infinity)) : 0;   // (its sales rate: not the stock it would make up)
  // A maker's crew: machine orders come in waves (the town's businesses close their capital gaps over
  //    months, kPace), and a month's orders are one slice of a wave, so the crew isn't planned on the month's orders or on
  //    clearing every waiting order within a week (RD_DAYS). What it can count on is the orders over the half-year (the
  //    same orders, S.mOrdUL), plus the orders already placed and waiting (delivered over a payday: spread
  //    over the half-year they waited so long that startups' wages took their machine budgets); its output keeps (stock
  //    absorbs the weeks in between, and stock above its norm prices lower). Its price still answers to this month's
  //    orders (qM): only the crew is planned on the wave.
  const qMs = p => Mf ? Mf.share * Mf.DL(p) : 0;
  // The orders waiting beyond the pipeline it delivers over the span that costs least (mfgSpan): on
  //    the machines it has, each extra worker adds less (its labour share aL), so rushing a queue out in a payday costs more
  //    a unit than making it over weeks; against that, its buyers wait for machines that would be earning (their required
  //    yield plus wear on the price, a day), which it pays for in what they will pay it.
  const span = Mf ? mfgSpan(f, Math.max(0, Mf.back - qMs(pc) * params.payday / 2), qAt(pc) + qMs(pc), pc) : params.payday;
  const extraC = pr => Mf ? qMs(pr) * (1 / ORDER_SHARE - 1) + (Mf.back - qMs(pr) * params.payday / 2) * RD_DAYS / span : 0;
  const q1c = Mf ? q1 * (qAt(pc) + qMs(pc)) / Math.max(1e-9, qAll(pc)) : q1, exC = Mf ? extraC : extra;
  f.yT = cut && p * 100 > mc ? target(q1c + rivals.filter(x => x.price > p && !(pubCost(x) < pc * 100)).reduce((a, x) => a + (x.qs || 0), 0), pc, exC) : target(q1c, pc, exC);
  // 5. Workers it doesn't need to make what it expects to sell (stock aside: extra stock goes by pricing it lower): it
  //    lets them go once its output has been over that by PX_SLACK, plus two standard errors of its ~4-week sales average
  //    (small sellers' weeks swing a lot), two decisions in a row (PX_EXCESS), and keeps that much.
  //    A machine maker counts its stock too: the businesses buy machines with budgets of money, so a
  //    lower price sells them about as much money's worth and doesn't clear a pile; it needs the output it wants (target: its
  //    stock beyond the norm comes off over RD_DAYS).
  const need = (f.g === MFG ? target(q1c, pc, exC) : goods ? q1c + Math.max(0, exC(pc)) / RD_DAYS : busy(q1, pc)) * (1 + PX_SLACK) + 2 * sd / Math.sqrt(7 * PX_WEEKS);
  h.ex = staff.length > 1 && f.made > need ? (h.ex || 0) + 1 : 0;
  const out = h.ex >= PX_EXCESS ? profitLayoffs(f, need, f.made) : [];
  //    Workers to hire this week (filled day by day, see "6. Job market"): enough, at its output per worker, to make f.yT.
  const left = staff.length - out.length, per = staff.length && f.made > 0 ? f.made / staff.length : 0;
  //    (Randomness in choices: how bold its owners are about growing, and this week's hunch: feel.)
  f.hireN = !left ? 1 : per > 0 ? Math.max(0, Math.ceil((f.yT * feel(f, NZ.hire) - per * left) / per - 1e-9)) : 0;
  h.pc = pc; h.k++;
  //    The price it posts: the one it worked out, by its owners' own leaning and this week's hunch (feel), around which
  //    it tests two weeks above, two below.
  f.price = Math.max(0.01, pc * feel(f, NZ.price) * (1 + PX_TEST * ((h.k >> 1) % 2 ? -1 : 1)));
  return (f.pxLast = { day: S.day, p, pc, want, full, lim, threat, mode, mc, mc0, e: h.e, inel: el <= PX_ELASTIC, Q, laid: out.length, yT: f.yT, need, q1, q1c, span });
}
// The days a maker spreads B units of waiting orders over, on top of the q a day it sells anyway at
// price p (dollars): the span T (a payday to REV_Y_DAYS) that makes the cost of rushing plus its buyers' cost of waiting
// least. On its machines output is Y ∝ U^aL in its labour units U, so a day's labour cost is C(Y) = aL·mc0·Y0·(Y/Y0)^(1/aL)
// from what it makes now (Y0) at its marginal cost now (mc0); delivering B over T costs T·(C(q + B/T) − C(q)), falling with T.
// The buyers wait T/2 days on average for machines that would earn their price × (required yield + wear) a year.
function mfgSpan(f, B, q, p) {
  const P = params.payday, aL = 1 - IND[f.g].aB - IND[f.g].aM, Y0 = f.made, mc0 = margCost(f);
  if (!(B > 0) || !(Y0 > 0) || !(mc0 > 0) || !isFinite(mc0) || !(aL > 0)) return P;
  const C = Y => aL * mc0 * Y0 * Math.pow(Y / Y0, 1 / aL), W = p * 100 * (ownReq(f) + DEP_M) / 365, qb = Math.max(0, q);
  let best = P, bc = Infinity;
  for (let T = P; T <= REV_Y_DAYS; T++) { const c = T * (C(qb + B / T) - C(qb)) + W * B * T / 2; if (c < bc) { bc = c; best = T; } }
  return best;
}
function newCitizen(i, name, job, cash) {
  return { id: i + 1, name, job, cash, taste: null, want: null,
    earned: 0, spent: 0, lastPay: null, classes: 0, switches: 0, divs: 0, lastDiv: null, hold: [], turnedDown: 0, laidOff: 0, idleDays: 0,
    lowDays: 0, founded: 0, raiseBlock: 0, dep: 0, bk: BANK, debtBk: BANK, debt: 0, debtInt: 0, rentDebt: 0, rentTo: [], rentClaim: 0, debtSince: 0, debtLow: 0, debtLowDay: 0, debtBiz: 0, bizDefAmt: 0, bkUntil: 0, bks: 0, home: -1, rentPaid: 0, rentIn: 0, incRing: new Array(INC_DAYS).fill(START_INC), inc: START_INC * INC_DAYS,
    exp: IND.map(() => 0), lastG: Math.max(0, job), jobSince: job >= 0 ? -365 - (i * 37) % 365 : -1, loy: baseLoyalty(i + 1), pays: [], talent: 1, cashHist: [cash], log: [],
    born: 0, par: -1, with: -1, dead: false, retired: false, pens: [], ra: 0, disc: 1, acc: 0, accH: 0 };          // born: day of birth; par: parent's index; with: index of whoever's home they live in (-1 = their own)
}
const randName = (rng, names) => { let name; do { name = FIRST[Math.floor(rng() * FIRST.length)] + " " + String.fromCharCode(65 + Math.floor(rng() * 26)) + "."; } while (names.has(name)); names.add(name); return name; };
// Innate talent: lognormal, median 1, so a few people are far better than the rest.
const randTalent = rng => Math.min(3, Math.max(0.35, Math.exp(TALENT_SD * Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng()))));

// Starting ages: drawn (stratified) from the stable population, births growing GROWTH0 a year at today's death rates, so
// the age mix is already the long-run one (~27% children, ~17% 65+). Returns each person's birth day (day 0 = today).
function startAges(rng, n) {
  const step = 0.1, cdf = []; let l = 1, t = 0;
  for (let a = 0; a < 110; a += step) { t += Math.exp(-GROWTH0 * a) * l * step; cdf.push([a, t]); l *= Math.exp(-(MORT_M + MORT_A * Math.exp(MORT_B * a)) * step); }
  const out = [];
  for (let i = 0; i < n; i++) { const u = (i + rng()) / n * t; const k = cdf.findIndex(x => x[1] >= u); out.push(-Math.floor((cdf[Math.max(0, k)][0] + rng() * step) * 365)); }
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
// Families for a starting town: every child gets a parent FERT_LO-FERT_HI years older (spread out, so few have more than
// 2-3), 80% of adults have a living parent when someone the right age exists, and half of 18-21-year-olds still live at home.
function startFamilies(cit, rng) {
  const yrs = c => -c.born / 365, kids = cit.map(() => 0);
  for (const c of cit.slice().sort((a, b) => b.born - a.born || a.id - b.id)) {
    const minor = yrs(c) < ADULT;
    if (!minor && rng() >= 0.8) continue;
    const cands = cit.filter(p => p !== c && yrs(p) - yrs(c) >= FERT_LO && yrs(p) - yrs(c) < FERT_HI);
    if (!cands.length) continue;
    const w = cands.map(p => 1 / Math.pow(1 + kids[p.id - 1], 2)), tw = w.reduce((x, y) => x + y, 0);
    let u = rng() * tw, k = 0; while (k < cands.length - 1 && (u -= w[k]) > 0) k++;
    const p = cands[k]; c.par = p.id - 1; kids[p.id - 1]++;
  }
  for (const c of cit) if (c.par >= 0 && (yrs(c) < ADULT || (yrs(c) < 22 && rng() < 0.5))) c.with = c.par;
  for (const c of cit) if (c.with >= 0 && yrs(c) >= ADULT && cit[c.with].with >= 0 && yrs(cit[c.with]) >= ADULT) c.with = -1;   // grown children at home only with a parent who has their own home
}
const isHead = c => !c.dead && c.with < 0 && !isMinor(c);
function coldStart(seed) {
  const rng = mulberry32(seed);
  const startCents = params.startCash * 100;
  const names = new Set(); const cit = [];
  // Ages, families; working-age adults get jobs, 65+ are retired.
  const born = startAges(rng, N_CIT), yrs = born.map(b => -b / 365);
  const workIdx = [], consumers = yrs.reduce((a, y) => a + (y < ADULT ? CHILD_NEED : 1), 0);
  yrs.forEach((y, i) => { if (y >= ADULT && y < RETIRE0) workIdx.push(i); });
  const NW = workIdx.length;
  // Starting jobs in proportion to the work each industry needs: daily demand (want growth
  // / relief per purchase, for everyone, children at CHILD_NEED) / output per worker. Every industry gets at least one.
  // Construction, Home repair and Banking get set numbers; shopped goods share the rest.
  const nHouse = Math.round(N_HOUSE / 100 * yrs.filter(y => y >= ADULT).length * 0.95);
  const fixed = { [B]: Math.max(1, Math.round(3 * N_CIT / 100)), [REP]: Math.max(1, Math.round(nHouse * 12 / 365 / IND[REP].per / startEff(REP))), [BANK]: 2 }, nFixed = Object.values(fixed).reduce((a, b) => a + b, 0);
  const sickWant = yrs.reduce((a, y) => a + sickChance(y, params.sick) * SICK_WANT, 0) / consumers;   // the town's sickness, from its own age mix
  const need = IND.map((g, k) => fixed[k] != null ? 0 : ((g.rate || g.size || 0) + (k === H ? sickWant : 0)) / RELIEF * consumers / g.per / startEff(k));
  // Manufacturing also makes every business's machines, and they wear out (DEP_M a year): the town needs
  // its makers for the machines' upkeep too, not only for shoppers' household goods. Each business starts with the machines
  // that pay at the owners' yield (seedCapital), so a worker in trade g wears out wearW(g) manufacturing workers' output a
  // day.
  const r0 = reqYield(), pM = IND[MFG].per * startEff(MFG) * IND[MFG].price;
  const wearW = k => k === BANK ? 0 : IND[k].aM * startEff(k) * IND[k].per * IND[k].price * DEP_M / (r0 + DEP_M) / pM;
  const shopM = need[MFG], nonFixed = NW - nFixed, fixedWear = Object.entries(fixed).reduce((a, [k, n]) => a + n * wearW(+k), 0);
  for (let i = 0; i < 50; i++) {                                      // the makers' own machines wear too: settle the share
    const sum = need.reduce((a, b) => a + b, 0);
    need[MFG] = shopM + need.reduce((a, n, k) => a + n * wearW(k), 0) + fixedWear * sum / nonFixed;
  }
  const needSum = need.reduce((a, b) => a + b, 0);
  const slots = need.map((n, k) => fixed[k] != null ? fixed[k] : Math.max(1, Math.round(n / needSum * (NW - nFixed))));
  while (slots.reduce((a, b) => a + b, 0) > NW) slots[slots.indexOf(Math.max(...slots))]--;   // trim/pad the biggest
  while (slots.reduce((a, b) => a + b, 0) < NW) slots[slots.indexOf(Math.max(...slots))]++;
  const jobs = []; slots.forEach((n, g) => { for (let k = 0; k < n; k++) jobs.push(g); });
  for (let i = jobs.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [jobs[i], jobs[j]] = [jobs[j], jobs[i]]; }
  const jobOf = new Array(N_CIT).fill(-1); workIdx.forEach((i, k) => { jobOf[i] = jobs[k]; });
  const nAdult = yrs.filter(y => y >= ADULT).length;
  for (let i = 0; i < N_CIT; i++) {
    const adult = yrs[i] >= ADULT, c = newCitizen(i, randName(rng, names), jobOf[i], 0);
    c.born = born[i]; if (yrs[i] >= RETIRE0) { c.retired = true; c.retiredDay = 0; }
    c.taste = IND.map(() => 0.5 + rng());
    c.want = IND.map((g, k) => k === H ? rng() * 40 : g.shop === false || k === REP || g.trip || g.size ? 0 : rng() * 50);
    c.talent = randTalent(rng);
    if (!adult) { c.incRing.fill(0); c.inc = 0; c.classes = Math.round(yrs[i] * 20 * rng()); }
    cit.push(c);
    if (jobOf[i] >= 0) c.exp[jobOf[i]] = Math.floor(rng() * Math.min(3651, (yrs[i] - ADULT) * 365 + 1));   // 0-10 years in their starting industry
  }
  // Equal cash for every adult (children have none): all money = N_CIT × Starting cash.
  const adults = cit.filter(c => -c.born / 365 >= ADULT), each = Math.floor(startCents * N_CIT / nAdult);
  adults.forEach((c, k) => { c.cash = each + (k < startCents * N_CIT - each * nAdult ? 1 : 0); c.cashHist = [c.cash]; });
  S = makeState(seed, rng, cit, startCents * N_CIT, { price: IND[B].price * 100, rent: START_RENT });
  S.mkt.bld = S.bcu = BLD_SHARE0 * S.mkt.price; initLots(seed); streetsInit();
  S.hz = { R: hzNew(30), RE: hzNew(365, -1, -20, 5, "R"), B: hzNew(90), S: hzNew(180), P: hzNew(180) }; S.ten = { B: { x: 0, n: 0 } };   // letting and selling records (see hzFit)   // the day-0 quote (builders price for profit from then on)
  S.names = names;
  startFamilies(cit, rng);
  // One founding business per industry (business i = industry i at the start), and in a bigger town about one more
  // per 100 people (never more than its starting workers), so the town starts with businesses the size of a 100-person
  // town's rather than one giant in each trade (Nathan, 2026-12-11, a town of 1,000). Their workers are dealt out in turn.
  IND.forEach((g, gi) => addFirm(newFirm(gi, `${g.ind} Co.`, g.price, null, 0)));
  const firmsOf = IND.map((g, gi) => [gi]);
  IND.forEach((g, gi) => { const K = gi === BANK || gi === TRN ? 1 : Math.max(1, Math.min(slots[gi], Math.round(N_CIT / 100)));
    for (let k = 1; k < K; k++) firmsOf[gi].push(addFirm(newFirm(gi, `${g.ind} Co. ${k + 1}`, g.price, null, 0))); });
  { const dealt = IND.map(() => 0); for (const c of cit) if (c.job >= 0) { const L = firmsOf[c.job]; c.job = L[dealt[c.job]++ % L.length]; } }
  // Ownership: each founding business's SHARES shares go to a few random adults, in random
  // stakes (at least one share each). Everyone gets an equal stake when every adult owns.
  const aIdx = adults.map(c => c.id - 1), nOwn = Math.min(aIdx.length, params.owners);
  S.firms.forEach((f, fi) => {
    const who = shuffledOrder(aIdx.length, rng).slice(0, nOwn).map(k => aIdx[k]);
    const wts = who.map(() => nOwn === aIdx.length ? 1 : 0.3 + rng());
    const wsum = wts.reduce((a, b) => a + b, 0);
    const sh = wts.map(w => 1 + Math.floor((SHARES - nOwn) * w / wsum));
    for (let r = 0, left = SHARES - sh.reduce((a, b) => a + b, 0); left > 0; r++, left--) sh[r % nOwn]++;
    f.owners = who.map((ci, k) => ({ ci, shares: sh[k] })).sort((a, b) => b.shares - a.shares);
    for (const o of f.owners) cit[o.ci].hold.push({ f: fi, shares: o.shares });
  });
  // Opening share prices: what a year of the owners' cut of each business's expected sales is worth.
  { const n = S.firms.map(() => 0); for (const c of cit) if (c.job >= 0) n[c.job]++;
    for (const f of S.firms) f.revEma = n[f.id] * startEff(f.g) * IND[f.g].per * IND[f.g].price * 100; }
  seedCapital();
  placeBizDay0();                                                      // businesses on the central lots (the town grew around its shops)
  // Homes (about 1.04 per household): each goes to one random household head, the way business stakes do, so some own
  // several and some none. Owners live in one of theirs and rent out the rest; everyone else rents.
  const heads = cit.filter(c => c.with < 0 && -c.born / 365 >= ADULT).map(c => c.id - 1);
  const lr = mulberry32((seed * 2654435761) ^ 0x1a2dbeef);            // land draws: their own stream
  const lots = shuffledOrder(MAP_W * MAP_H, rng).map(i => [i, S.lots[i].w * (0.5 + lr())]).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(x => x[0]).filter(i => !S.lots[i].biz);   // the town grew out from its centre
  for (let i = 0; i < nHouse; i++) {
    const h = newHouse(lots[i], 55 + rng() * 45, 0, 1 + mixDraw(BED_MIX, lr()), mixDraw(QUAL_MIX, lr()));
    h.ownerC = heads[Math.floor(rng() * heads.length)];
    S.houses.push(h);
  }
  initComps(S.mkt.price); S.pr0 = S.mkt.price / yrRent();              // the opening price-to-rent ratio
  for (const h of S.houses) { const c = cit[h.ownerC]; if (c.home < 0) { c.home = h.id; h.occ = h.ownerC; } }
  const renters = shuffledOrder(heads.length, rng).map(k => heads[k]).filter(i => cit[i].home < 0);
  for (const h of S.houses) if (h.occ < 0 && renters.length) {
    const ci = renters.pop(); h.occ = ci; cit[ci].home = h.id;
    h.rent = Math.round(START_RENT * rentF(h)); h.due = 1 + Math.floor(rng() * LEASE_DAYS);
  }
  for (const h of S.houses) if (h.occ < 0) { h.rentAsk = Math.round(START_RENT * rentF(h)); h.vacantSince = 0; }
  tenureDay0(seed, heads);
  { const sr = mulberry32((seed * 2654435761) ^ 0x57ee7500); streetsOwners(sr);   // streets to their first owners, cars to their first drivers (their own stream)
    for (const c of S.cit) { if (c.job < 0 || isMinor(c)) continue; if (sr() < CAR_SHARE0) c.car = { age: Math.floor(sr() * CAR_LIFE * 365 * 0.7), km: 0 }; } }
  for (const f of S.firms) f.sp = Math.max(1, Math.round(fundPS(f)));   // opening share prices (the property they own counts)
}

/* ---- Houses, rent, sales, mortgages and savings ---- */
function newHouse(lot, cond, day, bed = 2, q = 1) {
  if (S.lots) { const L = S.lots[lot]; L.had = true; L.own = -1; L.ord = false; }
  return { id: S.houses.length, lot, x: lot % MAP_W, y: Math.floor(lot / MAP_W), cond, built: day, ownerC: -1, ownerF: -1, occ: -1, bed, q,
    rent: 0, owed: 0, due: 0, rentAsk: 0, vacantSince: day, sale: null, loan: null, lastSale: null, lastSaleDay: null, gone: false };
}
const mixDraw = (mix, u) => { let k = 0, t = mix[0]; while (u >= t && k < mix.length - 1) t += mix[++k]; return k; };   // index for a uniform draw u
// The lowest rent a landlord takes: what letting costs it that leaving the home empty doesn't.
// Wear, repairs and its loan's payments are the same either way, and a tenant who can't pay owes the
// rent as a debt (rentClaim), so any rent beats an empty home: a cent. How fast it gets there is its own choice (cutPlan:
// the chance of a better tenant at a higher ask against the rent lost while it waits).
const rentFloor = () => 1;
/* ---- Lots and location ----
   Lots: S.lots[lot] = { w: location weight (mean 1; comparables adjust for it), own: citizen holding it empty (-1: none, i.e. the builders' land),
   ord: a rebuild is on order, paid: what a builder paid for it, had: a home has stood there }. The town centre (where the
   shops and offices are) is the middle of the map. Weight = e^(LOC_K × closeness + LOC_NB × neighbourhood), closeness 1 at
   the centre and 0 at the far corners, neighbourhood a smooth random field in -1..1 (its own random stream). */
const TOWN_CX = (MAP_W - 1) / 2, TOWN_CY = (MAP_H - 1) / 2;
const lotDist = lot => Math.hypot(lot % MAP_W - TOWN_CX, (Math.floor(lot / MAP_W) - TOWN_CY) * 1.5) / Math.hypot(TOWN_CX, TOWN_CY * 1.5);   // 0 centre, 1 far corner
function initLots(seed) {
  const r = mulberry32((seed * 3266489917) ^ 0x1a2d1a2d), n = MAP_W * MAP_H, bumps = [];
  for (let k = 0; k < 6; k++) bumps.push({ x: r() * MAP_W, y: r() * MAP_H, s: 2 + 2 * r(), a: r() < 0.5 ? -1 : 1 });
  const nb = []; for (let i = 0; i < n; i++) { const x = i % MAP_W, y = Math.floor(i / MAP_W); nb.push(bumps.reduce((t, b) => t + b.a * Math.exp(-((x - b.x) ** 2 + (y - b.y) ** 2) / (2 * b.s * b.s)), 0)); }
  const m = Math.max(1e-9, ...nb.map(Math.abs)), raw = nb.map((v, i) => Math.exp(LOC_K * (1 - lotDist(i)) + LOC_NB * v / m)), mean = raw.reduce((a, b) => a + b, 0) / n;
  S.lots = raw.map(v => ({ w: v / mean, own: -1, ord: false, paid: 0, had: false }));
  S.lotWt = S.lots.map(L => L.w); S.hq = []; S.permitLog = []; S.lotSales = 0; S.rebuilds = 0; S.permitWaits = 0;
}
/* ---- Home values, empty lots and builders (Nathan, 2026-12-02: no land estimate anywhere) ----
   Homes: valued as a whole from recent comparable sales. Every arm's-length sale (not a foreclosure, not a seller with
   debts in collection: what the public record shows) is recorded in S.comps: its price (cents), its size and quality
   (units), its lot's location weight and its condition. Each day a weighted sale says log(price) = a + β·log(units) +
   γ·log(location) − κ·(1 − condition/100) + its own surprise; the level a moves COMP_GAIN of the way to each sale (so it's a
   weighted average of recent comparable sales, and stays put when nothing sells), and β, γ, κ are refitted daily on the last
   two years' sales. That values every home: S.mkt.price (e^a: a new standard home on a lot of average location) × units^β ×
   location^γ × e^(−κ·wear). Values move only on sales, not on rents (a few sitting tenants' rents would swing them).
   κ is the gap
   between good-repair and run-down comparable homes: what a repair adds. S.mkt.sig = how far sales scatter around the fit.
   Day 0: the opening prices (P0 × the old condition curve) count as the town's first sales.
   Empty lots: builders bid what a new home there would sell for less its full cost (lotBid); recent empty-lot sales
   (S.lotComps) and the bid value an empty lot (lotValue). Nothing values the ground under a standing home. */
const homeUnits = h => BED_UNITS[h.bed] * QUAL_UNITS[h.q];              // its size × quality (a standard 2-bedroom = 1): what comparables adjust for
const aptF = n => n > 1 ? 1 - APT_SAVE + APT_STEP * (n - 1) : 1;      // builder output an apartment takes in a building of n, vs a house its size
const buildU = h => homeUnits(h) * (h.apt ? aptF(h.nU) : 1);           // builder output it took
const isApt = h => h.apt ? 1 : 0;
const fitB = h => Math.max(1, h.bed);                                   // a studio sleeps one, like a 1-bedroom
const wearOf = c => 1 - Math.max(0, Math.min(100, c)) / 100;           // 0 new … 1 worn out
const homeFactor = (u, w, x, a = 0) => { const t = S.mkt.th; return Math.exp(t[1] * Math.log(u) + t[2] * Math.log(w) - t[3] * x + t[4] * a); };
const valueAt = (h, cond) => S.mkt.price * homeFactor(homeUnits(h), S.lots[h.lot].w, wearOf(cond), isApt(h));   // cents
const houseValue = h => valueAt(h, h.cond);
const rentF = h => houseValue(h) / S.mkt.price;                        // rent scales with value: vs a new standard home on a lot of average location
const lotsVal = c => { if (FRZ) { let v = 0; for (const i of frozenIx().lots.get(c.id - 1) || []) v += lotValue(i); return v; } let v = 0; S.lots.forEach((L, i) => { if (L.own === c.id - 1) v += lotValue(i); }); return v; };   // empty lots they hold
const condF = h => 0.5 + 0.5 * h.cond / 100;                           // the old value-by-condition curve: only sets the day-0 prices
function initComps(P0) {
  const m = S.mkt, hs = S.houses;
  m.th = [0, ...COMP0]; m.sig = COMP_SIG0; m.risk = 0; m.price = 1;
  const f = hs.reduce((a, h) => a + homeFactor(homeUnits(h), S.lots[h.lot].w, wearOf(h.cond), isApt(h)), 0), target = hs.reduce((a, h) => a + P0 * condF(h), 0);
  m.th[0] = Math.log(target / f); m.price = Math.exp(m.th[0]);
  S.comps = hs.map(h => compRow(h, houseValue(h))); S.lotComps = []; S.bizComps = []; m.bq = 1;
  lotValues();
}
const yrRent = () => 12 * Math.max(1, S.mkt.rent);
const compPred = h => S.mkt.th[0] + S.mkt.th[1] * Math.log(homeUnits(h)) + S.mkt.th[2] * Math.log(S.lots[h.lot].w) - S.mkt.th[3] * wearOf(h.cond) + S.mkt.th[4] * isApt(h);
const compRow = (h, price) => ({ day: S.day, z: Math.log(price) - S.mkt.th[0], lu: Math.log(homeUnits(h)), lw: Math.log(S.lots[h.lot].w), x: wearOf(h.cond), a: isApt(h) });
function compSale(h, price) {                                           // an arm's-length sale: moves the level and the spread
  const m = S.mkt, r = Math.log(price) - compPred(h);
  S.comps.push(compRow(h, price)); m.th[0] += COMP_GAIN * r; m.sig = Math.sqrt(m.sig * m.sig + COMP_GAIN * (r * r - m.sig * m.sig));
  m.price = Math.exp(m.th[0]);
}
// Daily: refit the size, location and condition adjustments on recent sales (their price vs the level when they sold):
// the 5×5 normal equations (a free constant plus the size, location, condition and apartment-vs-house terms) with the ridge
// pulls toward COMP0 (COMP_RIDGE).
function compDay() {
  const m = S.mkt, C = S.comps, R = COMP_RIDGE, N = 5;
  while (C.length && C[0].day < S.day - COMP_DAYS) C.shift();
  if (m.th.length < N) m.th.push(APT0);
  const A = [0, 1, 2, 3, 4].map(i => [0, 1, 2, 3, 4].map(j => i === j ? R[i] : 0)), b = [0, ...COMP0].map((v, i) => R[i] * v);
  for (const s of C) { const w = Math.exp(-(S.day - s.day) / COMP_TAU), x = [1, s.lu, s.lw, -s.x, s.a || 0]; for (let i = 0; i < N; i++) { b[i] += w * x[i] * s.z; for (let j = 0; j < N; j++) A[i][j] += w * x[i] * x[j]; } }
  for (let c = 0; c < N; c++) {                                          // Gaussian elimination (the ridge keeps A well conditioned)
    let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = c + 1; r < N; r++) { const k = A[r][c] / A[c][c]; for (let j = c; j < N; j++) A[r][j] -= k * A[c][j]; b[r] -= k * b[c]; }
  }
  const th = [0, 0, 0, 0, 0]; for (let r = N - 1; r >= 0; r--) { let v = b[r]; for (let j = r + 1; j < N; j++) v -= A[r][j] * th[j]; th[r] = v / A[r][r]; }
  if (th.every(Number.isFinite)) for (let i = 1; i < N; i++) m.th[i] = th[i];
  m.price = Math.exp(m.th[0]);
  // Price risk for builders: no change expected (no momentum: past prices say nothing about future ones): a builder expects a new home to
  // sell for what comparable homes sell for today.
  m.risk = 0;
  { let W2 = 0, q = 0; const B2 = S.bizComps; while (B2.length && B2[0].day < S.day - COMP_DAYS) B2.shift();   // business property: sale price ÷ replacement cost
    for (const s of B2) { const w = Math.exp(-(S.day - s.day) / COMP_TAU); W2 += w; q += w * s.q; } m.bq = (q + BIZ_Q_W) / (W2 + BIZ_Q_W); }
}
// Builders' sums for a new home of u units on lot i. Expected price: what the comparables say a new home like it there sells
// for. Full cost: the building at the builder's own crew cost (cu a unit, margCost: no builder builds below what its crew
// costs it), the lot if they bought it, interest on both while it's built and until it sells, a normal profit on them
// (its owners' premium for risk, ownPrem, a year over the builders' loan rate, compounded) and price risk (S.mkt.risk: how far prices have lately fallen over a
// building period). How long until it sells (Nathan, 2026-12-09: builders decide by how long a new home would take to
// sell): BUILD_T days to build, plus the wait for a buyer: the homes ahead of it in line (`ahead`, counting itself; homesAhead),
// less the buyers who found nothing to buy yesterday (S.wantedB), at the pace homes have been selling (newSaleRate): a glut
// means a long wait, and the wait's carrying cost at the builder's own rate (buildRate) plus, once the home stands finished
// and unsold, its wear (newWear: it loses value as it ages, like any home; its seller counts the same, see homeSeller). It's
// built when the price beats the full cost (buildMargin ≥ 0): no cutoff, the carrying cost of the wait sets where building stops. Town-wide sums (lot bids
// and values) use the lowest crew cost (S.bcu): the builder who can pay the most for a lot.
// The pace: a running record of every home sale in town (public), each fading with NEW_SALE_DAYS' memory (S.saleRec: n
// faded sales, t faded days; before day 1 the town counts as having seen no sales), as if one more had sold. (It was a
// count over a fixed NEW_SALE_DAYS window, which held a burst of sales at full weight for two years, then dropped it.)
const NEW_SALE_DAYS = 730;
const saleRec = () => S.saleRec || (S.saleRec = { n: 0, t: 1 / (1 - Math.exp(-1 / NEW_SALE_DAYS)) });
const saleRecDay = () => { const R = saleRec(), k = Math.exp(-1 / NEW_SALE_DAYS); R.n *= k; R.t = R.t * k + 1; };
const newSaleRate = () => { const R = saleRec(); return (R.n + 1) / R.t; };   // homes sold a day (any home: the buyers every home in line competes for)
// Homes ahead of a new one in line for a buyer (Nathan: "builders should take into account other homes being built"; 2026-12-09:
// "and empty homes for rent, since a renter who buys leaves a rental empty"): every home listed for sale, whoever owns it
// (builders' unsold new homes, owners' and banks' listings: public), every empty home to let, and the homes every other
// builder plans (its latest plan, f.specN: building sites are public); buildPlans adds a builder's own plan as it goes.
const homesAhead = (me = null) => { let n = 0; for (const h of S.houses) if (!h.gone && (h.sale || h.occ < 0)) n++;
  for (const f of openFirms(B)) if (f !== me) n += f.specN || 0; return n; };
const unsoldNew = () => { let n = 0; for (const h of S.houses) if (!h.gone && h.ownerF >= 0 && h.sale) n++; return n; };
const newHomePrice = (i, u, a = 0) => S.mkt.price * homeFactor(u, S.lots[i].w, 0, a);
const buildRate = (f = null) => (S.rate != null ? bizRate(B, "k") : params.mortRate) / 100 + (f ? ownPrem(f) : avgPrem());   // its owners' premium for risk (see ownReq)   // (what a builder pays to carry a home is its construction loan's rate)
const carryK = (r, days) => Math.pow(1 + r, days / 365) - 1;          // what carrying 1 for `days` costs at r a year, compounded
const newWear = () => Math.max(0, S.mkt.th[3]) * DECAY * 365 / 100;   // a year's wear on a new home's value (its comparables' condition effect), as it waits for a buyer
const waitK = (r, wait) => (1 + carryK(r, BUILD_T)) * (1 + carryK(r + newWear(), wait)) - 1;
const buildK = (ahead = homesAhead() + 1) => waitK(buildRate(), Math.max(0, ahead - (S.wantedB || 0)) / newSaleRate());
const buildMargin = (i, u, lotCost, cu = S.bcu, K = buildK()) => newHomePrice(i, u) * (1 - S.mkt.risk) - (cu * u + lotCost) * (1 + K);
// The lot price at which building just pays: for a house of u units, or (u null) for the most profitable building there.
const lotBid = (i, u = null, cu = S.bcu, K = buildK()) => u != null ? newHomePrice(i, u) * (1 - S.mkt.risk) / (1 + K) - cu * u : lotDiscount(i, bestDesign(i, cu)?.p ?? -Infinity);
// When the builders would get to a lot. A design's sums assume building starts now and takes BUILD_T;
// but the builders make what their crews make, the work
// already queued comes first, and there are 74+ free lots. Whoever holds or buys an empty lot for building counts when it
// would be built on: the queue, then the best design on every free lot that earns more than this one (they would be built
// first), then its own, at what the builders' crews can make (~30-day average). Its bid is discounted at the builders' rate for the days
// beyond BUILD_T. (S.lotWait: lotValues.)
const lotDiscount = (i, p) => { if (!(p > 0)) return p; const w = S.lotWait ? S.lotWait[i] : null; if (w == null) return p;
  return isFinite(w) ? p / Math.pow(1 + buildRate(), Math.max(0, w - BUILD_T) / 365) : 0; };
/* What to build (Nathan, 2026-12-03: builders maximize profit; no rule matching the town's bedroom shortage or incomes).
   On a lot, a builder weighs every design: a house of 1-4 bedrooms or a building of 2..APT_MAX apartments of 0-4 bedrooms
   (0: a studio), each in any of the four qualities. Its profit today: every home's expected price (what comparable sales
   say a new one like it on that lot sells for, apartments vs houses included, less price risk), each discounted for the
   wait until it sells (its place in line: the new homes ahead of it, then its siblings, at the rate new homes have sold:
   buildK), less the building at the builder's own crew cost (cu a unit of output) and what it paid for the lot. It builds
   the design that earns the most. designSums: the discount factors summed over a building's homes, A[n] = Σ 1/(1+K_j). */
const DESIGNS = []; for (let a = 0; a <= 1; a++) for (let bed = a ? 0 : 1; bed <= 4; bed++) for (let q = 0; q < 4; q++) DESIGNS.push({ apt: a, bed, q, s: BED_UNITS[bed] * QUAL_UNITS[q] });
function designSums(ahead, f = null) {
  const r = buildRate(f), sr = newSaleRate(), wb = S.wantedB || 0, A = [0];
  for (let j = 1; j <= APT_MAX; j++) A.push(A[j - 1] + 1 / (1 + waitK(r, Math.max(0, ahead + j - wb) / sr)));
  return A;
}
// The most profitable design on lot i: { apt, bed, q, n homes, U builder output, p profit (cents, today), V a home's price
// after risk }. null: no builder (cu infinite). maxU: built output it must fit in (a builder placing what it has built).
// who: the builder choosing (its feel for what each design would sell for: Randomness in choices); none, the plain sums.
function bestDesign(i, cu = S.bcu, ahead = homesAhead(), lotCost = 0, A = designSums(ahead), maxU = Infinity, who = null) {
  if (!(cu < Infinity)) return null;
  const m = S.mkt, wf = Math.pow(S.lots[i].w, m.th[2]) * (1 - m.risk); let bp = -Infinity, bf = -Infinity, bd = null, bn = 0, bV = 0;
  for (let di = 0; di < DESIGNS.length; di++) {
    const d = DESIGNS[di], V = m.price * Math.exp(m.th[1] * Math.log(d.s) + m.th[4] * d.apt) * wf, n1 = d.apt ? 2 : 1, n2 = d.apt ? APT_MAX : 1;
    for (let n = n1; n <= n2; n++) {
      const U = n * d.s * aptF(n); if (U > maxU) break;
      const p = V * A[n] - cu * U - lotCost, pf = who ? V * A[n] * feel(who, NZ.build, di * 16 + n) - cu * U - lotCost : p;
      if (pf > bf) { bf = pf; bp = p; bd = d; bn = n; bV = V; }
    }
  }
  return bd ? { apt: bd.apt, bed: bd.bed, q: bd.q, n: bn, U: bn * bd.s * aptF(bn), p: bp, V: bV } : null;
}
// Lots free to build on: no home, business, owner, rebuild order or apartment owners' claim; not in skip.
function freeLots(skip = null) { const used = new Set(liveHouses().map(h => h.lot)), a = []; S.lots.forEach((L, i) => { if (!used.has(i) && !L.biz && L.own < 0 && !L.ord && !L.held && !(skip && skip.has(i))) a.push(i); }); return a; }
// Where and what a builder (crew cost cu a unit) builds next, with `ahead` new homes before it in line: a lot builders paid
// for first, where building pays (so the money comes back), the most profitable of them; else the best of the rest. On lots
// builders never paid for every design's profit rises with the location weight (comparables: location^γ), so only the
// best-located one (the worst if γ < 0) needs weighing. null: nowhere pays.
function bestSite(cu, ahead, skip = null, free = freeLots(skip), maxU = Infinity, floor = 0, f = null) {
  const A = designSums(ahead, f), g = S.mkt.th[2]; let top = -1, topW = 0, best = null;
  for (const i of free) {
    if (skip && skip.has(i)) continue;
    const L = S.lots[i];
    // (f: the builder's own feel for each lot, Randomness in choices; a plain valuation (no f) has none)
    const fl = f ? feel(f, NZ.build, 1e5 + i) : 1;
    if (L.paid > 0) { const d = bestDesign(i, cu, ahead, L.paid, A, maxU, f); if (d && d.p >= floor && (!best || d.p * fl > best.pf)) { best = d; best.lot = i; best.pf = d.p * fl; } }
    else if (top < 0 || (g >= 0 ? L.w * fl > topW : L.w * fl < topW)) { top = i; topW = L.w * fl; }
  }
  if (!best && top >= 0) { const d = bestDesign(top, cu, ahead, 0, A, maxU, f); if (d && d.p >= floor) { best = d; best.lot = top; } }
  return best;
}
// Empty lots, daily (S.lotV, cents): recent empty-lot sales (their prices, adjusted for location like homes) set the
// going price, weighed with the builders' bid for the lot (none below zero) at LOT_BID_W sales' worth; no sales yet: the bid.
function lotValues() {
  const m = S.mkt, LC = S.lotComps, A = isFinite(S.bcu) ? designSums(homesAhead()) : null;
  while (LC.length && LC[0].day < S.day - COMP_DAYS) LC.shift();
  let W = 0, Y = 0; for (const s of LC) { const w = Math.exp(-(S.day - s.day) / COMP_TAU); W += w; Y += w * s.p / Math.pow(s.w, m.th[2]); }
  const bs = openFirms(B); let made = 0;                               // what the builders' crews can make a day (busy or not), ~30-day average
  for (const c of S.live) if (c.job >= 0 && S.firms[c.job].g === B) made += eff(c, B) * outPer(S.firms[c.job]);
  S.bRateE = S.bRateE == null ? made : S.bRateE + (made - S.bRateE) / 30;
  const D = S.lots.map((L, i) => A ? bestDesign(i, S.bcu, 0, 0, A) : null), q0 = bs.reduce((a, f) => a + backlog(f), 0) + S.hq.reduce((a, o) => a + o.u, 0);
  const free = freeLots().filter(i => D[i] && D[i].p > 0).sort((a, b) => D[b].p - D[a].p || a - b), cum = []; let u = q0;
  for (const i of free) { u += D[i].U; cum.push([D[i].p, u]); }
  S.lotWait = S.lots.map((L, i) => { const d = D[i]; if (!d || !(S.bRateE > 0)) return Infinity;
    let k = 0; while (k < cum.length && cum[k][0] > d.p) k++;                          // free lots that earn more go first
    return ((k ? cum[k - 1][1] : q0) + d.U) / S.bRateE; });
  // Businesses' bid (Location): what the trade that values nearness to homes most, among those open, would pay over the
  // most central lot still free (an equally good free lot leaves no reason to pay more: with central land to spare the
  // premium is competed away), a year's worth capitalised at the required yield; the lot is worth the more of that and
  // the builders' side.
  locDay(); const ry = Math.max(0.01, reqYield()); let fb = 0, mdRef = Infinity;
  for (const i of freeLots()) mdRef = Math.min(mdRef, S.md[i]); if (!isFinite(mdRef)) mdRef = S.mdMax;
  for (let g = 0; g < NG; g++) if (walkOf(g) && openFirms(g).length) fb = Math.max(fb, walkOf(g) * TRIP_K * rivalF(g) * (S.salesY[g] || 0) / ry);
  S.lotV = S.lots.map((L, i) => { const bid = Math.max(0, D[i] ? lotDiscount(i, D[i].p) : 0), hv = W > 0 ? (W * Math.pow(L.w, m.th[2]) * Y / W + LOT_BID_W * bid) / (W + LOT_BID_W) : bid;
    return Math.max(hv, fb * Math.max(0, mdRef - S.md[i])); });
}
const lotValue = i => S.lotV[i];
function lotSale(i, price) { S.lotComps.push({ day: S.day, p: Math.max(0, price), w: S.lots[i].w }); S.lotSales++; }
// Daily: the going construction price (S.mkt.bld: the lowest builder's quote, what a business or an owner rebuilding pays a
// unit) and the lowest crew cost (S.bcu); a builder without a quote yet starts just under the going price. Then the
// comparables are refitted and empty lots revalued.
function valueDay() {
  const m = S.mkt, bs = openFirms(B);
  for (const f of bs) if (f.bp == null) { const v = S.day > 0 ? entryView(B) : null; f.bpc = v ? v.entP(m.bld / 100) * 100 : m.bld; f.bp = Math.round(f.bpc); }   // a newcomer quotes its most-profit price (entryView)
  if (bs.length) { m.bld = Math.min(...bs.map(f => f.bp)); S.bcu = Math.min(...bs.map(f => margCost(f))); } else S.bcu = Infinity;
  compDay(); saleRecDay();
  lotValues();
}
// Bedrooms a household needs: one for the head, one for each other adult living with them, one per two children.
function bedsNeeded(c) {
  const ci = c.id - 1; let kids = 0, adults = 0;
  for (const x of S.live) if (x !== c && (x.with === ci || (x.par === ci && isMinor(x) && x.with < 0))) { if (isMinor(x)) kids++; else adults++; }
  return Math.min(4, 1 + adults + Math.ceil(kids / 2));
}
/* ---- Choosing a home by one's own taste (Nathan, 2026-12-03). Each person puts a money value a month
   on living in each home (homeTaste): a standard home (a new standard 2-bedroom on a lot of average location, no commute)
   is worth R to them, their own: the most their budget would put on housing, but no more than their next-best option
   (the cheapest empty home's ask per standard home; see tasteOf);
   bigger and better homes are worth more by the size, quality, location, condition and apartment
   weights below; bedrooms beyond what their household needs count only TASTE_EXTRA as much; each bedroom short of it costs
   TASTE_CROWD (log points); condition weighs more the richer they are (κ × (their plan ÷ the town's)^TASTE_COND); and the
   commute to their workplace costs what getting there and back each working day would cost them (commuteMonth: the cheapest
   of walking, the transit line and their own car, money and time; see Streets). Renters take the home
   whose value less its asking rent is highest, within their rent budget; buyers the one whose value less the monthly cost
   of owning it at its ask is highest and beats where they live now (see housingDay). Banks still lend on the comparables'
   value (houseValue). Assumed taste weights: size 0.55, location 0.45, condition 0.6, apartment −0.15 (the comparables'
   starting weights, COMP0: the town's tastes, which sales then reveal); TASTE_EXTRA 0.3, TASTE_CROWD 0.5, TASTE_COND 0.5. ---- */
// What a home is worth to someone comes from their own means, not from what the town's other tenants
// pay: the market rent is the average of the current leases, so with few of them a tenant's own rent set how much every home
// was worth to them, and they paid whatever their landlord asked at renewal.
const TASTE_EXTRA = 0.3, TASTE_CROWD = 0.5, TASTE_COND = 0.5;
// Today's town-wide inputs: the average spending plan per person (payers who planned today) and where each business works.
function tasteDay() {
  if (S.tasteD && S.tasteD.day === S.day) return S.tasteD;
  let n = 0, sum = 0; const wl = new Map();
  for (const p of S.live) if (p.planDay === S.day && p.planD > 0) { sum += p.planD / (1 + depsOf(p)); n++; }
  S.lots.forEach((L, i) => { if (L.biz && L.biz.occ >= 0 && !wl.has(L.biz.occ)) wl.set(L.biz.occ, i); });
  const vac = liveHouses().filter(h => h.occ < 0 && h.ownerC >= 0 && !h.fore && h.rentAsk > 0);   // the empty homes to let, as the day starts (each household's next-best options)
  return (S.tasteD = { day: S.day, avg: n ? sum / n : 0, wl, vac, R: new Map() });
}
// A person's tastes today: R (cents a month for a standard home), ω (their plan per person ÷ the town's), κ (condition
// weight), need (bedrooms), and their workplace (lot coordinates; banks have no lot: the town centre) and day's pay.
function tasteOf(c) {
  const T = tasteDay(), p = payerOf(c), pp = p.planDay === S.day ? p.planD / (1 + depsOf(p)) : null;
  const w = pp != null && T.avg > 0 ? Math.max(0.2, Math.min(5, pp / T.avg)) : 1;
  let wl = null; if (c.job >= 0) { const i = T.wl.get(c.job); wl = i != null ? i : Math.round(TOWN_CY) * MAP_W + Math.round(TOWN_CX); }
  const t = { R: 0, w, kap: COMP0[2] * Math.pow(w, TASTE_COND), need: (S.bedN && S.bedN[c.id - 1]) || bedsNeeded(c), wl, c, pay: c.job >= 0 ? c.inc / INC_DAYS : 0 };
  let R = T.R.get(c.id);
  if (R == null) {
    // R is the household's own: the most it would put on housing a month (its rent budget, as maxRent:
    // its means' month plus what it pays for housing now, less a month of groceries and power for the people it
    // pays for; the plan is what's left after housing, so a higher rent of its own lowers the plan about as much and doesn't
    // raise this), and no more than its next-best option costs: the cheapest empty home's asking rent per standard home, by
    // its own bedroom need and condition weight. With no empty home to let, the budget alone.
    // (Its means a day: its spending plan, or its pay less its loan payments when that is more: a household building its
    // rainy-day fund plans to spend nothing extra for a while but can still afford a home on its pay.)
    const fixed = (planHousing(p) + bizPayOf(p)) / 30, means = Math.max(p.planD != null ? p.planD : 0, p.inc / INC_DAYS - fixed);
    const budget = 30 * (fixed + means) - bizPayOf(p) - 30 * (cents(indPrice(0)) + cents(indPrice(1))) * (1 + depsOf(p));
    let alt = Infinity; for (const h of T.vac) { const a = h.rentAsk / homeShape(h, t); if (a < alt) alt = a; }
    R = Math.max(0, Math.min(budget, alt)); T.R.set(c.id, R);
  }
  t.R = R; return t;
}
// How much more (or less) home h is worth than a standard home, to someone with tastes t (size, quality, location, wear,
// apartment, crowding; not the commute).
function homeShape(h, t) {
  const uN = BED_UNITS[t.need], uH = BED_UNITS[h.bed], size = uH <= uN ? uH : uN + TASTE_EXTRA * (uH - uN), short = Math.max(0, t.need - fitB(h));
  return Math.exp(COMP0[0] * Math.log(size * QUAL_UNITS[h.q]) + COMP0[1] * Math.log(S.lots[h.lot].w) - t.kap * wearOf(h.cond) + APT0 * (h.apt ? 1 : 0) - TASTE_CROWD * short);
}
// What living in home h is worth to them a month (cents).
function homeTaste(c, h, t = tasteOf(c)) {
  const v = t.R * homeShape(h, t) * liking(t.c, NZ.home, h.id);   // (liking: each person likes some homes more than their looks say)
  const commute = t.wl == null ? 0 : commuteMonth(t.c, h.lot, t.wl);
  return v - commute;
}
// A renter's pick: the empty home whose value to them less its asking rent is highest, among those asking at most max.
function rentalFor(c, vac, max, t = tasteOf(c)) {
  let best = null, bv = -Infinity;
  for (const h of vac) { if (h.occ >= 0 || !(h.rentAsk <= max)) continue; const v = homeTaste(c, h, t) - h.rentAsk; if (v > bv) { bv = v; best = h; } }
  return best;
}
// Permits: homes put up for sale on any lot count (an owner rebuilding their own destroyed home doesn't).
const permitsUsed = () => { while (S.permitLog.length && S.permitLog[0] <= S.day - PERMIT_DAYS) S.permitLog.shift(); return S.permitLog.length; };
const permitOk = () => !(params.permits > 0) || permitsUsed() < params.permits;
// The empty lot a builder (crew cost cu a unit) builds a new home of u units on next: one where it pays (buildMargin ≥ 0,
// counting what they paid for the lot; K: carrying it until sold), lots they paid for first (so the money comes back), then
// where it pays most. skip: lots already in another plan. -1: nowhere pays.
function freeLot(u, cu = S.bcu, K = buildK(), skip = null) {
  const used = new Set(liveHouses().map(h => h.lot)); let best = -1, bk = -Infinity;
  S.lots.forEach((L, i) => { if (used.has(i) || L.biz || L.own >= 0 || L.ord || L.held || (skip && skip.has(i))) return; const mg = buildMargin(i, u, L.paid, cu, K); if (mg < 0) return; const k = (L.paid > 0 ? 1e15 : 0) + mg; if (k > bk) { bk = k; best = i; } });
  return best;
}
// A home is gone (worn out or burned): the lot stays with its owner. A citizen owner gets to decide (lotDecide);
// a builder's unsold home leaves the lot as builders' land.
function lotHandover(h) {
  const L = S.lots[h.lot]; L.ord = false;
  if (h.apt) {                                                         // an apartment: its owner keeps a share of the lot (one per apartment)
    (L.held || (L.held = [])).push(h.ownerC >= 0 && !S.cit[h.ownerC].dead ? h.ownerC : -1);
    if (!liveHouses().some(x => x.lot === h.lot)) { L.own = -1; aptLotSell(h.lot); }   // the last one gone: the lot is sold
    return;
  }
  if (h.ownerC >= 0 && !S.cit[h.ownerC].dead) { L.own = h.ownerC; L.bed = h.bed; L.q = h.q; L.since = S.day; } else L.own = -1;
}
// The lot of an apartment building whose apartments are all gone: sold to the builder with the most cash to spare at the
// builders' bid, the price split evenly over the apartments, each share to that apartment's owner when it went (a builder's
// unsold one, or an owner who died without heirs: the builders' land, unpaid). No builder bids above zero, or none can
// pay: the owners hold it and it's tried again daily.
function aptLotSell(lot) {
  const L = S.lots[lot], sh = L.held, bs = openFirms(B); if (!sh || !sh.length) { L.held = null; return; }
  const price = Math.round(lotBid(lot)), k = sh.length, part = Math.floor(Math.max(0, price) / k), pay = part * sh.filter(ci => ci >= 0).length;
  if (pay > 0) {
    if (!bs.length) return;
    const f = bs.slice().sort((a, b) => (fLiq(b) - b.pre) - (fLiq(a) - a.pre) || a.id - b.id)[0];
    if (fLiq(f) - f.pre < pay) return;
    fPay(f, pay); for (const ci of sh) if (ci >= 0) { const c = S.cit[ci]; c.cash += part; if (owes(c) > 0) collect(c, part); }
    L.paid += pay;
  } else if (!(price > 0)) return;
  lotSale(lot, price); L.held = null; L.own = -1;
}
// An owner holding an empty lot rebuilds if they can pay for the same home from cash and savings and still keep a month
// of costs (and owe nothing): they pay the builder up front and it's built for them, no permit needed. Otherwise they sell
// the lot to the builder with the most cash to spare at the builders' bid for it (lotBid); the money pays their debts first.
// No builder bids above zero, or none can pay: they hold it and try tomorrow.
function lotDecide(lot, essDay) {
  const L = S.lots[lot], c = S.cit[L.own], bs = openFirms(B);
  if (L.ord || L.own < 0 || !bs.length) return;
  const u = BED_UNITS[L.bed] * QUAL_UNITS[L.q], bf = buildingSeller(), cost = Math.round(bQuote(bf) * u);   // the cheapest builder's quote
  const spare = c.cash + Math.min(c.dep, S.firms[c.bk].res) - 30 * ownDay(c, essDay);
  if (owes(c) <= 0 && spare >= cost) {
    if (payOut(c, cost)) { bf.cash += cost; bf.totalSales += cost; bf.pre += cost; S.hq.push({ lot, ci: L.own, bed: L.bed, q: L.q, u, c: cost, c0: cost, f: bf.id, day: S.day }); L.ord = true; orderSeen(bf, u); return; }
  }
  else if (rebuildOnCredit(c, lot, u, cost, spare, bf)) return;
  const price = Math.round(lotBid(lot)), f = bs.slice().sort((a, b) => (fLiq(b) - b.pre) - (fLiq(a) - a.pre) || a.id - b.id)[0];
  if (!(price > 0) || fLiq(f) - f.pre < price) return;
  fPay(f, price); c.cash += price; L.paid += price; L.own = -1; lotSale(lot, price);
  if (owes(c) > 0) collect(c, price);
}
// Rebuilding on credit: what they can't pay of the cost (all of it while they owe debts), borrowed against the home being
// built and its lot, priced per borrower like a mortgage (mortQ, backed by the new home's value from comparable sales). Taken
// only when the rebuilt home is worth more than what they put in plus the loan's cost (repairCostAt: the amount plus the
// interest they expect to pay), over the term they pick (mortTerm); whether their income carries it is the bank's
// judgement (it prices the payment burden). The loan starts now (payments monthly) and becomes the home's mortgage when it's finished (S.hq order's .loan).
function rebuildOnCredit(c, lot, u, cost, spare, bf) {
  if (c.dead || isMinor(c)) return false;
  const own = owes(c) > 0 ? 0 : Math.max(0, Math.min(cost, Math.floor(spare))), amt = cost - own, V = newHomePrice(lot, u);
  if (!(amt > 0) || !(V > 0)) return false;
  const pays = o => own + repairCostAt(amt, o) <= V, q = mortTerm(c, amt, V, own, 0, pays).q;
  const o = bestOffer(q, bookMap(), c, own, pays);
  if (!o) return false;
  const b = o.b; b.res -= amt; c.cash += amt;
  if (!payOut(c, cost)) { c.cash -= amt; b.res += amt; return false; }
  const L = S.lots[lot], l = { id: S.loans.length, h: null, lot, ci: c.id - 1, bk: b.id, bal: amt, amt, rate: o.r, pay: mortgagePay(amt, o.r, o.n), n: o.n, pd: o.pd, lgd: o.lgd, m: o.m, x: lx(o), peak: !!o.peak, due: S.day + 30, missed: 0, closed: false, start: S.day, reb: true };
  S.loans.push(l); signLoan(b, o, amt, o.n); S.rebLoans = (S.rebLoans || 0) + 1;
  bf.cash += cost; bf.totalSales += cost; bf.pre += cost; S.hq.push({ lot, ci: L.own, bed: L.bed, q: L.q, u, c: cost, c0: cost, f: bf.id, day: S.day, loan: l.id }); L.ord = true; orderSeen(bf, u);
  return true;
}
const liveHouses = () => S.houses.filter(h => !h.gone);
const mortgagePay = (amt, ratePct, n = 360) => annuity(amt, ratePct, n);
/* ---- Banks (see DECISIONS, "Several banks") ----
   Every business in Banking is a bank. Each has its own vault (f.res), its savers (citizens with c.bk = its id, their
   savings c.dep), its loans (mortgages, founders' and company loans carry .bk; leftover personal debt c.debtBk), its own
   equity (f.eq: owners' money held in its vault, which absorbs its losses first) and its own rates: f.rate on new mortgages
   (business loans: that + the industry's premium) and f.sav on savings. Per bank, always:
     savings D + equity eq + what it owes other banks overnight = vault res + mortgages + debt principal + founders' loans
     + company loans + what it has lent other banks overnight.
   All money = pocket cash + business cash + every bank's vault. Interbank loans (S.ibl: {from: lender, to: borrower, amt})
   move vault money between banks. S.rate is the lowest mortgage rate on offer (what the tooltips and charts call "the rate"). */
const CAP_REQ = 0.08, CAP_DAY0 = 0.15, BANK_EQ0 = 0.02, LIQ_DAYS = 30,
  SAV_TICK = 0.05, SAV_SPREAD = 1.5, SWITCH_HOURS = 2, SAVER_HOURS_LO = 2, SAVER_HOURS_HI = 200;
// What moving one's savings to another bank costs: hours of the saver's time, at what an hour of it earns them (their
// income over a 40-hour week's month); a business's, SWITCH_HOURS at its own hourly rate. Worth it when a year's extra
// interest on the balance beats that. A person's hours come from their own base loyalty (c.loy, 0-LOY_MAX; not the
// years in their job, which bind them to their employer; Nathan, 2026-12-10): SAVER_HOURS_LO for the least loyal, who
// chase the best rate, up to SAVER_HOURS_HI for the most loyal, spread geometrically.
const saverHours = c => SAVER_HOURS_LO * Math.pow(SAVER_HOURS_HI / SAVER_HOURS_LO, (c.loy || 0) / LOY_MAX);
const saverCost = c => c.fund ? saverCost(S.cit[c.mgr]) : saverHours(c) * Math.max(0, incMonth(c)) / (40 * 52 / 12);   // (a fund: its market maker's time, at their loyalty)
const firmSwitchCost = f => SWITCH_HOURS * Math.max(0, f.hr || 0);
const bankList = () => S.firms.filter(f => !f.closed && f.g === BANK);
const bankOf = c => S.firms[c.bk];
const cashAvail = c => c.cash + Math.min(c.dep, S.firms[c.bk].res);   // what they can spend today: pocket cash and the savings their bank can pay out
const vaultTotal = () => S.firms.reduce((a, f) => a + (f.res || 0), 0);
const firmDeps = () => S.firms.reduce((a, f) => a + (f.g !== BANK && f.dep > 0 ? f.dep : 0), 0);   // businesses' savings
function newBankState(f, rate, sav) {
  Object.assign(f, { res: f.res || 0, eq: 0, rate, sav, rq: { mid: rate, k: 0, order: 1, w: [0, 0], days: 0, made: 0, val: 0, lent: 0, rat: 0 }, lam: 0, bx: { bal: 0, ended: 0, loss: 0 },
    ratM: 0, ratDay: 0, dry: 0, ibShort: 0, ibOwe: 0, wdFail: false });
  f.price = rate;
}
// One bank's book. c: optional cache of loans by bank, built once (bookAll).
function bookOf(b) {
  let D = 0, P = 0, M = 0, BL = 0, CL = 0, owe = 0, lent = 0, U = 0;   // U: construction loans promised, not yet drawn
  for (const c of S.cit) { if (c.bk === b.id) D += c.dep; if (c.debt > 0 && c.debtBk === b.id) P += c.debt - c.debtInt; }
  for (const f of S.firms) if (f.dep > 0 && f.bk === b.id && f.g !== BANK) D += f.dep;   // business savings
  for (const l of S.loans) if (!l.closed && l.bk === b.id) M += l.bal;
  for (const l of S.bl) if (!l.closed && l.bk === b.id) BL += l.bal;
  for (const l of S.cl) if (!l.closed && l.bk === b.id) { CL += l.bal; if (l.con && l.h == null && !l.seized) U += Math.max(0, l.lim - l.bal); }
  for (const x of S.ibl) { if (x.to === b.id) owe += x.amt; if (x.from === b.id) lent += x.amt; }
  return { D, P, M, BL, CL, L: M + P + BL + CL, owe, lent, U };
}
// Every open bank's book (bookOf for each), in one pass over the town: each bank's sums add the same items in the same order.
function bookMap() {
  const m = new Map(); for (const b of bankList()) m.set(b.id, { D: 0, P: 0, M: 0, BL: 0, CL: 0, owe: 0, lent: 0, U: 0 });
  for (const c of S.cit) { const k = m.get(c.bk); if (k) k.D += c.dep; if (c.debt > 0) { const j = m.get(c.debtBk); if (j) j.P += c.debt - c.debtInt; } }
  for (const f of S.firms) if (f.dep > 0 && f.g !== BANK) { const k = m.get(f.bk); if (k) k.D += f.dep; }
  for (const l of S.loans) if (!l.closed) { const k = m.get(l.bk); if (k) k.M += l.bal; }
  for (const l of S.bl) if (!l.closed) { const k = m.get(l.bk); if (k) k.BL += l.bal; }
  for (const l of S.cl) if (!l.closed) { const k = m.get(l.bk); if (k) { k.CL += l.bal; if (l.con && l.h == null && !l.seized) k.U += Math.max(0, l.lim - l.bal); } }
  for (const x of S.ibl) { const k = m.get(x.to); if (k) k.owe += x.amt; const j = m.get(x.from); if (j) j.lent += x.amt; }
  for (const [id, k] of m) m.set(id, { D: k.D, P: k.P, M: k.M, BL: k.BL, CL: k.CL, L: k.M + k.P + k.BL + k.CL, owe: k.owe, lent: k.lent, U: k.U });
  return m;
}
// Reserves other banks could lend b overnight: everything they hold above their own requirement.
const ibSpare = (b, books) => bankList().reduce((a, o) => a + (o === b ? 0 : Math.max(0, o.res - RESERVE * books.get(o.id).D)), 0);
// Can bank b lend amt more today? The legal minimums, kept so a bank stays solvent and can pay withdrawals (they are not
// what sets its rates: scarce money is priced, see b.lam): the money in its vault, equity of at least CAP_REQ of its loans
// afterwards, and its vault (plus what other banks could lend it overnight) still at RESERVE of its savings. out: money
// its own saver is about to take out first.
function canLend(b, amt, books, out = 0) {
  const k = books.get(b.id), res = b.res - out;                       // (construction loans promised and not yet drawn are paid from the vault as drawn, like any withdrawal)
  return res >= amt && b.eq >= CAP_REQ * (k.L + amt) && res - amt + ibSpare(b, books) >= RESERVE * (k.D - out);
}
// What bank b could lend today under its own limits (the most canLend allows): public, so borrowers ask only a bank whose
// figure covers the loan (Nathan, 2026-12-06: no business asks a bank for more than it has to lend).
function lendCap(b, books, out = 0) {
  const k = books.get(b.id), res = b.res - out;
  return Math.max(0, Math.floor(Math.min(res, b.eq / CAP_REQ - k.L, res + ibSpare(b, books) - RESERVE * (k.D - out))));
}
const maxLendCap = (books = bookMap()) => Math.max(0, ...bankList().map(b => lendCap(b, books)));
const cheapestBank = () => bankList().sort((x, y) => x.rate - y.rate || x.id - y.id)[0];
/* ---- Pricing each loan (see DECISIONS, "Banks price each loan") ----
   A bank prices every loan for the borrower in front of it. Borrower q: amt (cents), n (months), Y (monthly income that
   can carry debt: for a person their income less their dependants' basics; for a founder that plus what the business is
   expected to earn; for a company its monthly sales), O (loan payments already owed a month), buf (savings left after the
   down payment), hc (past record: HIST_BK if bankrupt in the last 7 years, HIST_DEF if ever bankrupt, defaulted on a
   business loan or owing debt now) and hist (what that record multiplies the odds by), lgd (share of a default the bank would lose: the part of the loan the home or the business's
   capital doesn't cover, times the share of defaulted personal debt it has ended up writing off) and
   base (the track record: defaults per loan-year of an average borrower, mortgages town-wide or businesses in that industry).
   Default hazard a year at rate r: base × e^(θ₀ × (debt payments ÷ Y − PD_DSR0)) × (1 + months of payments its savings
   cover ÷ PD_BUF)^(−θ₁) × hist; PD = 1 − e^(−hazard). θ (and hist's multipliers e^θ₂, e^θ₃) is what the loan record shows
   (pdFit). A higher rate means a bigger payment, so a likelier default.
   Expected return a year per 100 lent: s(r) = (1 − PD)·r − 100·PD·lgd. s rises with r up to a peak, then falls (the
   extra interest is outweighed by the extra defaults). The bank offers the lowest rate at which s reaches its own rate
   (b.rate: its rate for a loan that can't default, which includes what scarce money costs it, b.lam), business or
   person alike; if s never gets there, the peak rate; if even the peak doesn't beat what the money costs it
   (its savings or overnight rate + b.lam), it refuses. The base track record is calibrated on what each loan was
   expected to do: exposure counts each loan-year weighted by its multiplier (mNow), so the base is the default rate of
   an average borrower. */
const PD_DSR0 = 0.3, PD_BUF = 6, PD_PRIOR = [4, 1, Math.log(4), Math.log(2)], PD_PW = 5, FORE_REC = 0.9,
  MR_PRIOR = 0.01, MR_PW = 50, LAM_UP = 0.25, LAM_DOWN = 0.1, HIST_DEF = 1, HIST_BK = 2;
// The shape of the odds, [payment burden, savings cushion, bankrupt lately, past default], learned from the loan record (pdFit).
const pdTheta = () => S.pdm || (S.pdm = PD_PRIOR.slice());
const histMult = h => h === HIST_BK ? Math.exp(pdTheta()[2]) : h === HIST_DEF ? Math.exp(pdTheta()[3]) : 1;
// A loan's multiplier on its kind's base odds at today's learned shape, from what it looked like when signed (l.x).
const mNow = l => { if (!l.x) return l.m || 1; const t = pdTheta(); return Math.exp(t[0] * l.x.dz - t[1] * l.x.bz) * histMult(l.x.hc); };
const lx = o => ({ dz: o.dz || 0, bz: o.bz || 0, hc: o.hc || 0 });
const decayW = () => Math.pow(BL_KEEP, -S.day);   // (record weights: a loan-year today counts this, fading by BL_KEEP a day)
const incMonth = c => c.inc / INC_DAYS * 30;
const depBasics = c => depsOf(c) * 30 * (cents(indPrice(0)) + cents(indPrice(1)));   // a month of basics for the people they pay for
const fundCost = b => Math.max(b.sav, b.ibOwe > 0 && S.ib ? S.ib.rate : 0);   // what a lent dollar costs it: savings, or overnight money while it borrows
const mortBase = () => (S.mr.def + MR_PRIOR * MR_PW) / (S.mr.exp + MR_PW);
function riskAt(q, r) {
  const pay = annuity(q.amt, r, q.n), dsr = q.flat ? PD_DSR0 : q.Y > 0 ? Math.min(10, (pay + q.O) / q.Y) : 10;   // (flat: a construction loan, see conQ)
  // (ruin: a fund's loan, see fundQ: the yearly hazard is the chance its equity runs out within a year, paying this loan's
  // interest at r out of it, so a dearer loan is likelier to go bad)
  const base = q.ruin ? -Math.log(Math.max(1e-9, 1 - ruinP(q.ruin.E, q.ruin.d - q.amt * r / 1200, q.ruin.s, 12))) : q.base;
  const th = pdTheta(), dz = dsr - PD_DSR0, bz = Math.log(1 + q.buf / Math.max(1, pay + q.O) / PD_BUF);
  const m = Math.exp(th[0] * dz - th[1] * bz) * q.hist, pd = 1 - Math.exp(-base * m);
  return { pd, m, pay, dz, bz, s: (1 - pd) * r - 100 * pd * q.lgd };
}
// The rate that earns the most a year from this borrower (where s peaks): a coarse scan, then a ternary search.
// f(r): what the lender nets at rate r (riskPeak caches it on q).
function peakOf(q, f) {
  let best = 0, bs = -Infinity;
  // every rate up, until well past the best (the expected return only falls beyond it: defaults rise with the payments)
  for (let r = 0, i = 0; i < PRICE_LADDER && !(r > 2 * best + 10 && f(r) < bs); r += 2, i++) { const s = f(r); if (s > bs) { bs = s; best = r; } }
  let a = Math.max(0, best - 2), z = best + 2;
  for (let i = 0; i < 16; i++) { const m1 = a + (z - a) / 3, m2 = z - (z - a) / 3; if (f(m1) < f(m2)) a = m1; else z = m2; }
  return Math.round((a + z) / 2 * 100) / 100;
}
function riskPeak(q) {
  if (q.peak) return q.peak;
  const r = peakOf(q, r => riskAt(q, r).s);
  return (q.peak = { r, ...riskAt(q, r) });
}
/* Every bank pricing the same borrower q runs the same searches (offerFrom) over riskAt(q, r), which depends only on q's
   fields and r; only the owners' cost (stakeCost) and the bank's target differ. So riskMemo keeps, per borrower, the
   riskAt results already worked out: the scan's (rate 2i at step i: pd and s in arrays) and, for the ternary search and
   the bisection, a tree of the rates each one tries, branching on each comparison (the same comparisons from the same
   start try the same rates). It starts afresh if any field riskAt reads has changed. */
const RISK_MEMO = new WeakMap();
function riskMemo(q) {
  let M = RISK_MEMO.get(q);
  if (!M || M.amt !== q.amt || M.n !== q.n || M.flat !== q.flat || M.Y !== q.Y || M.O !== q.O || M.hist !== q.hist || M.buf !== q.buf || M.base !== q.base || M.lgd !== q.lgd || M.ruin !== q.ruin || M.th !== pdTheta())
    RISK_MEMO.set(q, M = { th: pdTheta(), amt: q.amt, n: q.n, flat: q.flat, Y: q.Y, O: q.O, hist: q.hist, buf: q.buf, base: q.base, lgd: q.lgd, ruin: q.ruin, pd: [], s: [], tern: new Map() });
  return M;
}
/* The owners' stake. A bank's equity is its owners' own money, and every loss comes out of it first. One
   borrower's default costs the bank X = amt × lgd (plus X0, what that borrower already owes it, which goes bad in the same
   default), all at once. The owners weigh that as they weigh any holding of their own (wantStock: their risk aversion on
   the variance of what they hold): a chance pd a year of losing X0 + X instead of X0 costs them riskAversion ÷ 2 ×
   pd(1 − pd) × ((X0 + X)² − X0²) ÷ their stake (b.eq) a year, in rate points per 100 lent (stakeCost). Many small loans
   add almost nothing; one loan near or above the whole stake costs a lot, so the bank charges for it, and a bank with a
   bigger stake (or holding little of that borrower) can offer less. Construction promises count at their full size. */
let EXPO = null;
function exposureOf(b, who) {                                           // what borrower who owes bank b now (construction promises at their full size)
  if (!EXPO || EXPO.S !== S || EXPO.day !== S.day || EXPO.n !== S.loans.length + S.bl.length + S.cl.length) {
    const m = new Map(), add = (bk, k, x) => { const key = bk + ":" + k; m.set(key, (m.get(key) || 0) + x); };
    for (const l of S.loans) if (!l.closed) add(l.bk, "c" + l.ci, l.bal);
    for (const l of S.bl) if (!l.closed) add(l.bk, "c" + l.ci, l.bal);
    for (const l of S.cl) if (!l.closed) add(l.bk, "f" + l.f, l.con && l.h == null && !l.seized ? Math.max(l.bal, l.lim) : l.bal);
    EXPO = { S, day: S.day, n: S.loans.length + S.bl.length + S.cl.length, m };
  }
  return who == null ? 0 : EXPO.m.get(b.id + ":" + who) || 0;
}
const ownersRA = b => { let a = 0, n = 0; for (const o of b.owners || []) { a += riskAversion(S.cit[o.ci]) * o.shares; n += o.shares; } return n > 0 ? a / n : 4; };
// stakeCost(b, q) gives the cost as a function of pd: the owners' risk aversion and the borrower's exposure don't change
// while one offer is worked out, so they're found once per offer, not at every rate tried (same arithmetic, same order).
function stakeCost(b, q, k = stakeK(b, q)) {
  if (!k) return () => 0;
  const { A, D, E } = k;
  return pd => A * pd * (1 - pd) * D / E / q.amt;
}
// Its factors: null when the loan can lose nothing.
function stakeK(b, q) {
  const X = q.amt * q.lgd, X0 = exposureOf(b, q.who) * q.lgd; if (!(X > 0)) return null;
  return { A: 100 * ownersRA(b) / 2, D: (X0 + X) ** 2 - X0 ** 2, E: Math.max(1, b.eq) };
}
// Bank b's offer to borrower q: { b, r, pd, m, pay, s, lgd } or null (refused: no rate earns more than the money costs it).
// s here is what the loan earns the bank after its owners' cost of carrying it (stakeCost). The peak is peakOf's search on
// that, and the rate a bisection down from it; both read riskAt's results from riskMemo, working out the ones not there yet.
function offerFrom(b, q) {
  const k = stakeK(b, q), sc = stakeCost(b, q, k), net = x => ({ ...x, s: x.s - sc(x.pd) }), M = riskMemo(q), Ls = M.s, Lpd = M.pd;
  const A = k ? k.A : 0, D = k ? k.D : 0, E = k ? k.E : 1, amt = q.amt;   // (sc, written out in the scan)
  let best = 0, bs = -Infinity;
  for (let r = 0, i = 0; i < PRICE_LADDER; r += 2, i++) {
    if (i === Ls.length) { const x = riskAt(q, r); Lpd.push(x.pd); Ls.push(x.s); }
    const pd = Lpd[i], s = Ls[i] - (k ? A * pd * (1 - pd) * D / E / amt : 0); if (r > 2 * best + 10 && s < bs) break; if (s > bs) { bs = s; best = r; }
  }
  let a = Math.max(0, best - 2), z = best + 2, t = M.tern.get(best); if (!t) M.tern.set(best, t = {});
  for (let i = 0; i < 16; i++) {
    if (!t.x1) { t.m1 = a + (z - a) / 3; t.m2 = z - (z - a) / 3; t.x1 = riskAt(q, t.m1); t.x2 = riskAt(q, t.m2); }
    if (t.x1.s - sc(t.x1.pd) < t.x2.s - sc(t.x2.pd)) { a = t.m1; t = t.lo || (t.lo = {}); } else { z = t.m2; t = t.hi || (t.hi = {}); }
  }
  const r0 = Math.round((a + z) / 2 * 100) / 100;
  if (!t.x0) t.x0 = riskAt(q, r0);
  const pk = { r: r0, ...net(t.x0) };
  const floor = fundCost(b) + (b.lam || 0), T = b.rate * feel(b, NZ.lend);   // (feel: the bank's own appetite for return, and today's)
  if (pk.s <= floor) return null;
  if (pk.s <= T) return { b, ...pk, lgd: q.lgd, n: q.n, hc: q.hc || 0, peak: true };
  a = 0; z = pk.r;
  if (Ls[0] - sc(Lpd[0]) >= T) { z = a; t = t.at0 || (t.at0 = {}); }   // (step 0 of the scan is rate 0)
  else {
    t = t.bis || (t.bis = {});
    for (let i = 0; i < 20; i++) {
      if (!t.x) { t.m = (a + z) / 2; t.x = riskAt(q, t.m); }
      if (t.x.s - sc(t.x.pd) >= T) { z = t.m; t = t.hi || (t.hi = {}); } else { a = t.m; t = t.lo || (t.lo = {}); }
    }
  }
  const r = Math.ceil(z * 100) / 100;
  if (!t.xr) t.xr = riskAt(q, r);
  return { b, r, ...net(t.xr), lgd: q.lgd, n: q.n, hc: q.hc || 0 };
}
// The borrower takes the lowest offer they'd accept (accept(offer): e.g. a home buyer's payment against their rent) from a
// bank that has the money (canLend). The bank whose acceptable offer was lowest but couldn't fund it counts it as turned
// away (b.ratDay), which raises what its scarce money costs (b.lam, bankRateDay). Returns the offer, or null with q.why =
// "risk" (no bank would lend at any rate), "price" (no offer they'd take) or "money" (no bank with the money).
// Whether some bank would make loan q today (an offer and the money to lend it), without the side effects of asking.
function wouldLend(q, books = null) { return bankList().some(b => { const o = offerFrom(b, q); return !!o && canLend(b, q.amt, books || (books = bookMap()), 0); }); }   // (books built only once some bank makes an offer)
function bestOffer(q, books, c = null, out = 0, accept = null, banks = bankList()) {   // banks: the ones the borrower asks (default all)
  let offers = banks.map(b => offerFrom(b, q)).filter(Boolean);
  if (!offers.length) { q.why = "risk"; return null; }
  if (accept) offers = offers.filter(accept);
  if (!offers.length) { q.why = "price"; return null; }
  offers.sort((x, y) => x.r - y.r || x.b.id - y.b.id);
  // Turned away for money counts toward a bank's scarcity price (b.ratDay -> b.lam) only if it could have made the loan with
  // more money in its vault: its equity allows a loan that size. A loan bigger than that is no sign its money is too cheap.
  const turnedAway = b => { if (q.amt <= Math.max(0, b.eq / CAP_REQ - books.get(b.id).L)) { b.ratDay += q.amt; if (S.ratSrc) S.ratSrc[q.kind] = (S.ratSrc[q.kind] || 0) + 1; } };
  for (const o of offers) if (canLend(o.b, q.amt, books, c && c.bk === o.b.id ? out : 0)) { if (o !== offers[0]) turnedAway(offers[0].b); return o; }
  turnedAway(offers[0].b); q.why = "money";
  return null;
}
// Borrowers as the bank sees them.
const otherPays = c => S.loans.reduce((a, l) => a + (!l.closed && l.ci === c.id - 1 ? l.pay : 0), 0) + bizPayOf(c) + Math.round(c.debt / 24);   // their loan payments a month
// rentIn: a home bought to let, the rent the bank expects it to bring a month (letWorth: public letting
// record), counted with their income, since that rent is what pays the loan.
function mortQ(c, amt, value, own, rentIn = 0, n = 360) {               // a mortgage of amt on a home worth value; own: their down payment; n months
  const O = otherPays(c);
  return { kind: "m", who: "c" + (c.id - 1), amt, n, Y: incMonth(c) - depBasics(c) + rentIn, O, buf: Math.max(0, cashAvail(c) - own), hist: histOf(c), hc: histCode(c), base: mortBase(),
    lgd: Math.max(0, (amt - FORE_REC * value) / amt * bizLGD()) };
}
// The term a home borrower picks (pickTerm, as a business does): the one whose payments are worth least to them at what
// their savings earn, plus what the payments' chance of sinking them costs (defaultCost). Their cushion is the money left
// after the down payment; each month they clear their income (with any rent the home brings) less their dependants' and
// their own basics and their other loan payments; their income swings as a job does in this town (lost in a month at the
// town's record of being out of work, S.uRate); a default costs them what they put in and the foreclosure bill.
// accept(o): the offer still suits them. Returns pickTerm's { n, q }.
function mortTerm(c, amt, value, own, rentIn, accept) {
  const q0 = mortQ(c, amt, value, own, rentIn), u = S.uRate || 0, inc = incMonth(c);
  const d = q0.Y - q0.O - 30 * (cents(indPrice(0)) + cents(indPrice(1))), sw = inc * Math.sqrt(u * (1 - u)), lose = own + FORE_COST * amt;
  return pickTerm(n => n === 360 ? q0 : mortQ(c, amt, value, own, rentIn, n), accept, S.firms[c.bk].sav / 100, (o, n) => defaultCost(q0.buf, d, sw, lose, o.pay, n));
}
// What one repair adds to a home's value (cents): REPAIR_PTS of condition, at the gap between good-repair and run-down
// comparable homes (the comparables' κ).
const repairValue = h => valueAt(h, h.cond + REPAIR_PTS) - houseValue(h);
// What one repair is worth to its owner: what it adds to the home's value, or, if more, the extra
// time it keeps the home standing. A home that wears down to 0 is torn down, and the comparables never show that (no sale
// is of a home at 0), so near the end their value gap says repairs don't pay.
// REPAIR_PTS of condition is REPAIR_PTS ÷ DECAY days more of the home: that much more of
// its rent (or the rent its owner-occupier saves), received when the home would otherwise have come down, discounted at
// the owners' required yield.
const repairWorth = h => Math.max(repairValue(h), rentRef(h) / 30 * REPAIR_PTS / DECAY * Math.pow(1 + homeReq(h), -h.cond / (DECAY * 365)));
// A repair loan (home equity): the repairs home h needs, up to a year of upkeep (REPAIR_YEAR repairs at price p), borrowed
// against it, priced per borrower like a mortgage (mortQ, backed by the home less what's already owed on it). A home with a
// mortgage adds it to that mortgage, from the same bank (payment recomputed over a fresh term at the blended rate); one
// without gets a new loan on it. Taken only if it pays and fits: each repair is worth (repairWorth) at least its price
// plus the interest they expect to pay on borrowing it (repairCostAt), over the term they pick (mortTerm). The money is set aside for the repairs (c.repFund) and spent on them as they're wanted; none
// of it tops up their everyday cash.
const REPAIR_YEAR = 12;
// Expected interest per dollar of an n-month loan at ratePct from bank b: the schedule's interest, month by month, on the
// share still owed and not yet repaid early (b's share of mortgages ending early a year, loanEnd), as the bank counts it.
function loanIntPer(ratePct, b, n = 360) {
  const i = ratePct / 1200, pay = i > 0 ? i / (1 - Math.pow(1 + i, -n)) : 1 / n, end = loanEnd(b); let bal = 1, live = 1, x = 0;
  for (let m = 0; m < n && bal > 1e-9; m++) { x += bal * i * live; bal = bal * (1 + i) - pay; live *= 1 - end / 12; }
  return x;
}
// What a borrowed repair at price p really costs at offer o: the price plus the interest expected on it.
const repairCostAt = (p, o) => p * (1 + loanIntPer(o.r, o.b, o.n || 360));
function repairLoan(c, h, p) {
  const n = Math.max(1, Math.min(REPAIR_YEAR, Math.ceil((100 - h.cond) / REPAIR_PTS)));
  const amt = Math.round(n * p), owed = h.loan != null && !S.loans[h.loan].closed ? S.loans[h.loan] : null;
  const value = houseValue(h) - (owed ? owed.bal : 0); if (value < amt) return false;
  const books = bookMap(), worth = repairWorth(h), pays = o => repairCostAt(p, o) <= worth, q = mortTerm(c, amt, value, 0, 0, pays).q;
  let o = null;
  if (owed) { const b = S.firms[owed.bk], x = b.closed ? null : offerFrom(b, q); if (x && !pays(x)) S.repDeclined = (S.repDeclined || 0) + 1; o = x && pays(x) && canLend(b, amt, books) ? x : null; if (x && pays(x) && !o) b.ratDay += amt; }
  else { o = bestOffer(q, books, c, 0, pays); if (!o && q.why === "price") S.repDeclined = (S.repDeclined || 0) + 1; }
  if (!o) return false;
  const b = o.b; b.res -= amt; c.cash += amt; c.repFund = (c.repFund || 0) + amt; signLoan(b, o, amt, o.n); S.repLoans = (S.repLoans || 0) + 1; S.repLent = (S.repLent || 0) + amt;
  if (owed) { const r = (owed.bal * owed.rate + amt * o.r) / (owed.bal + amt); owed.bal += amt; owed.amt += amt; owed.rate = r; owed.n = o.n; owed.pay = mortgagePay(owed.bal, r, o.n); }
  else { const l = { id: S.loans.length, h: h.id, ci: c.id - 1, bk: b.id, bal: amt, amt, rate: o.r, pay: mortgagePay(amt, o.r, o.n), n: o.n, pd: o.pd, lgd: o.lgd, m: o.m, x: lx(o), peak: !!o.peak, due: S.day + 30, missed: 0, closed: false, start: S.day, rep: true };
    S.loans.push(l); h.loan = l.id; }
  return true;
}
const histCode = c => c.bkUntil > S.day ? HIST_BK : (c.bks > 0 || c.bizDefAmt > 0 || c.debt > 0) ? HIST_DEF : 0;
const histOf = c => histMult(histCode(c));
const coHist = f => f.cls.some(id => S.cl[id].missed > 0) ? HIST_DEF : 0;
// A founder (or a buyer of a going business) borrowing amt of a business costing cost in industry g: their income there
// (earnMonth) plus what the business is expected to earn a month after paying them (profitMonth); its capital (resale
// coll: what its capital would fetch secondhand) backs the loan; it goes to the bank first if the business closes.
function bizQ(c, amt, coll, g, earnMonth, profitMonth, own, n) {
  const O = S.loans.reduce((a, l) => a + (!l.closed && l.ci === c.id - 1 ? l.pay : 0), 0) + bizPayOf(c) + Math.round(c.debt / 24);
  return { kind: "b", who: "c" + (c.id - 1), amt, n, Y: earnMonth + Math.max(0, profitMonth) - depBasics(c), O, buf: Math.max(0, cashAvail(c) - own), hist: histOf(c), hc: histCode(c),
    base: bizDefaultRate(g, "b"), biz: true, lgd: Math.max(0, (amt - coll) / amt * bizLGD()) };
}
// A business borrowing in its own name: its monthly sales carry the payments, its cash is the cushion, the capital it buys backs it.
function coQ(f, amt, n, coll, kind = "c") {
  return { kind, who: "f" + f.id, amt, n, Y: f.revY * 365 / 12, O: coPayOf(f), buf: Math.max(0, fLiq(f) - f.fund - f.pre - f.mBud), hist: histMult(coHist(f)), hc: coHist(f),
    base: bizDefaultRate(f.g), biz: true, lgd: Math.max(0, (amt - coll) / amt * bizLGD()) };
}
// What a startup in g is expected to earn a month after paying its founder: entryView's profit at its planned price
// (at most a cent under the cheapest), cached for the day.
let BP_CACHE = null;
function bizProfitMonth(g, raw) {   // raw: before the startup track record's scaling (what the record checks against)
  if (!BP_CACHE || BP_CACHE.S !== S || BP_CACHE.day !== S.day) BP_CACHE = { S, day: S.day, v: {}, r: {} };
  if (BP_CACHE.v[g] == null) { const v = entryView(g), k = v ? 30 / (v.EY * 365) : 0; BP_CACHE.v[g] = v ? v.profitH * k : 0; BP_CACHE.r[g] = v ? v.rawH * k : 0; }
  return raw ? BP_CACHE.r[g] : BP_CACHE.v[g];
}
// A loan signed: what it's expected to earn beyond what the money costs it (its savings or overnight rate, plus b.lam
// while money is scarce) goes into the bank's rate test (b.rq.val: per dollar-year, × its expected life). Counting b.lam
// as a cost keeps the test from charging for scarcity twice: b.lam already does.
function signLoan(b, o, amt, n) {
  const i = o.r / 1200, pay = i > 0 ? i / (1 - Math.pow(1 + i, -n)) : 1 / n, end = n === 360 ? loanEnd(b) : 0; let bal = 1, live = 1, yrs = 0;
  for (let m = 0; m < n && bal > 0; m++) { yrs += bal * live / 12; bal = bal * (1 + i) - pay; live *= 1 - end / 12; }
  b.rq.made += amt; b.rq.val += amt * yrs * (o.s - fundCost(b) - (b.lam || 0)) / 100; b.lastLoan = S.day;
}
// Pay x from bank a's vault to bank b's: what a's vault can't cover becomes an overnight loan from b to a.
function ibPay(a, b, x) {
  if (x <= 0 || a === b) return;
  const y = Math.min(x, Math.max(0, a.res)); a.res -= y; b.res += y;
  if (x > y) ibLend(b, a, x - y);
}
function ibLend(from, to, amt) { if (amt <= 0) return; const e = S.ibl.find(x => x.from === from.id && x.to === to.id); if (e) e.amt += amt; else S.ibl.push({ from: from.id, to: to.id, amt }); }
// Move a saver (and their savings) to bank nb.
function switchBank(c, nb) { if (c.bk === nb.id) return; ibPay(S.firms[c.bk], nb, c.dep); c.bk = nb.id; }
// Savings from one person to another (an estate, a test fixture): the money goes through the banks if theirs differ.
function moveDep(a, b, x) { if (x <= 0) return; a.dep -= x; b.dep += x; ibPay(S.firms[a.bk], S.firms[b.bk], x); }
// Days of living costs a person keeps in pocket at savings rate sav (%): the classic square-root rule (cash held falls
// with the square root of the interest it gives up), KEEP_DAYS at KEEP_SAV.
const KEEP_DAYS = 30, KEEP_SAV = 2, KEEP_SAV0 = 1e-4;   // (KEEP_SAV0: a numeric guard against a 0% rate)
const cashKeep = sav => KEEP_DAYS * Math.sqrt(KEEP_SAV / Math.max(KEEP_SAV0, sav || 0));
function deposit(c, x) { if (x <= 0) return; c.cash -= x; c.dep += x; S.firms[c.bk].res += x; }
/* ---- Business savings (see DECISIONS, "Businesses bank their spare cash") ----
   Every business but a bank keeps its spare cash in a savings account (f.dep) at a bank (f.bk), earning that bank's
   savings rate, and only a working-cash buffer in the till (f.cash): about one payroll plus a month of its loan
   payments (FIRM_TILL). Each evening it banks what's above that; it draws on its savings when a payment needs more than the
   till holds (fPay), as far as its bank's vault can pay. Its savings are counted wherever savings are: the bank's book
   (bookOf), the money check (the cash is in the bank's vault), its owners' book value (cashPS), and a failed bank's
   losses (cutDeposits). Monthly it moves to the best-paying bank when a year's extra interest beats its cost of switching
   (firmSwitchCost), like a saver. */
const FIRM_TILL = 1;
const fBank = f => S.firms[f.bk];
const fLiq = f => f.cash + (f.dep > 0 ? Math.min(f.dep, Math.max(0, fBank(f).res)) : 0);   // what it can spend today
function fDraw(f, amt) {                                               // bring the till up to amt from its savings, as far as its bank can pay
  if (!(f.dep > 0) || f.cash >= amt) return;
  const b = fBank(f), want = Math.min(Math.ceil(amt - f.cash), f.dep), x = Math.min(want, Math.max(0, b.res));
  if (x < want) { b.wdFail = true; b.wdShort = (b.wdShort || 0) + want - x; }
  f.dep -= x; b.res -= x; f.cash += x;
}
function fPay(f, amt) { if (amt > 0) { fDraw(f, amt); f.cash -= amt; } }
function fDrawAll(f) { if (f.dep > 0) fDraw(f, f.cash + f.dep); }
function closeDeposits(f) {                                            // a closing business's savings its bank couldn't pay out: to its owners' savings, by shares
  if (!(f.dep > 0)) return;
  const x = f.dep, os = f.owners.length ? f.owners : [{ ci: f.founder - 1, shares: f.shares }], n = os.reduce((a, o) => a + o.shares, 0); let left = x;
  os.forEach((o, i) => { const c = S.cit[o.ci], y = i === os.length - 1 ? left : Math.floor(x * o.shares / n); c.dep += y; ibPay(fBank(f), S.firms[c.bk], y); left -= y; });
  f.dep = 0;
}
const firmTill = f => Math.ceil((f.wagesPaid || 0) * FIRM_TILL + coPayOf(f));
function firmBankDay() {
  const best = bankList().sort((x, y) => y.sav - x.sav || x.id - y.id)[0]; if (!best) return;
  for (const f of S.firms) {
    if (f.closed || f.g === BANK) continue;
    if (f.bk == null || S.firms[f.bk].closed) { f.bk = best.id; f.dep = f.dep || 0; }
    else if (S.day % 30 === 0 && f.dep * (best.sav - S.firms[f.bk].sav) / 100 > firmSwitchCost(f)) { ibPay(S.firms[f.bk], best, f.dep); f.bk = best.id; }
    const x = Math.floor(f.cash - firmTill(f));
    if (x > 0) { f.cash -= x; f.dep += x; S.firms[f.bk].res += x; }
  }
}
// Savers of bank bk lose amt in proportion to their savings, exactly.
function cutDeposits(bk, amt) {
  const sv = [...S.cit, ...S.firms].filter(c => c.bk === bk && c.dep > 0 && c.g !== BANK), D = sv.reduce((a, c) => a + c.dep, 0);
  if (!(D > 0) || amt <= 0) return 0;
  const left = Math.min(amt, D); let cut = 0;
  for (const c of sv) { const x = Math.floor(c.dep * left / D); c.dep -= x; cut += x; }
  for (const c of sv.slice().sort((a, b) => b.dep - a.dep || a.id - b.id)) { if (cut >= left) break; if (c.dep > 0) { c.dep--; cut++; } }
  return left;
}
// A bank's own rate, b.rate (see DECISIONS, "The bank sets its mortgage rate" and "Banks price each loan"): what it charges
// a borrower who can't default; each borrower pays that plus their own risk (offerFrom). It has two parts.
//  - b.rq.mid, after the most profit: charge half a point above it for a quarter (RATE_WIN days) and half a point below
//    for a quarter (which goes first alternates), add up what the loans it actually signed in each are expected to earn
//    over their life (signLoan: expected return less what the money costs it, × expected dollar-years outstanding, with
//    mortgages ending early as often as its own have: b.bx, a ~2-year record), and move toward the better one. With
//    rivals, borrowers take the lowest offer, so a bank that charges more than its rivals signs little and comes back down.
//    The test pauses while b.lam > 0: then it can't lend all it's asked for anyway, so a higher rate always looks better
//    (the same loans at more interest) and it would charge for scarcity twice.
//  - b.lam, what its scarce money costs: on a day it turned away a borrower whose lowest acceptable offer was its own
//    (no money to lend above the legal reserve, or equity at its minimum), it rises LAM_UP; on a day with nobody turned
//    away it falls LAM_DOWN. It rises even while the bank can lend nobody anything: the money that comes back (repayments,
//    new savings) then goes to the borrowers who pay the most, not to whoever asks first, and its savers see the higher
//    rate (savRateFor). So when it has little left to lend, its rates climb until its money goes to
//    the borrowers who offer the most, instead of it turning people away at a rate that's too low; no rule looks at how
//    full the vault is.
const RATE_MIN = 1, RATE_STEP = 0.5, RATE_WIN = 91, BX_KEEP = 1 - 1 / 730, PRIOR_END = 0.1;
const loanEnd = b => b.bx.bal > 0 ? Math.min(1, b.bx.ended / b.bx.bal * 365) : PRIOR_END;   // share of its mortgages ending early a year
function bankRateDay(b, M) {
  const x = b.bx;
  if (x.bal === 0 && M > 0) { x.bal = M * 730; x.ended = M * 2 * PRIOR_END; }   // before any record: loans end at PRIOR_END a year
  x.bal = x.bal * BX_KEEP + M; x.ended *= BX_KEEP; x.loss *= BX_KEEP;
  const q = b.rq;
  const lam = b.lam || 0;
  b.lam = Math.round((b.ratDay <= 0 ? Math.max(0, lam - LAM_DOWN) : lam + LAM_UP) * 100) / 100;
  q.rat += b.ratDay / RATE_WIN; b.ratM += b.ratDay; b.ratDay = 0;
  if (b.lam <= 0 && ++q.days >= RATE_WIN) {                           // paused while money is scarce (b.lam prices that)
    q.w[q.k] = q.val; q.lent += q.made; q.made = 0; q.val = 0; q.days = 0;
    if (++q.k === 2) {
      const up = q.order > 0 ? q.w[0] : q.w[1], down = q.order > 0 ? q.w[1] : q.w[0];
      if (up !== down) q.mid += Math.sign(up - down) * RATE_STEP;
      q.mid = Math.round(Math.max(RATE_MIN + RATE_STEP, q.mid) * 100) / 100;
      q.k = 0; q.order = -q.order; q.lent = 0; q.rat = 0;
    }
  }
  b.rate = Math.round((q.mid + (q.k === 0 ? q.order : -q.order) * RATE_STEP + b.lam) * 100) / 100;
  b.price = b.rate;
}
// The bank's losses: from its own cash first, then its equity. Equity gone: it fails at the end of the day (bankFail)
// when another bank can take it over; the last bank left instead has its savers cover the gap (a bail-in).
function bankLoss(b, amt, biz = 0) {                                   // biz: the part that was a business loan (kept out of the mortgage record)
  if (amt <= 0) return;
  b.bx.loss += amt - biz; S.bkLossMo = (S.bkLossMo || 0) + amt;
  const fromCash = Math.min(amt, Math.max(0, b.cash));
  b.cash -= fromCash; b.res += fromCash;
  b.eq -= amt - fromCash;
  if (b.eq < 0) {
    if (bankList().length > 1) S.failQ.add(b.id);
    else { const x = cutDeposits(b.id, -b.eq); b.eq += x; S.bailIns = (S.bailIns || 0) + 1; }
  }
}
// Overnight interbank market, daily. Positions from earlier days earn the interbank rate; a borrower with reserves above
// its requirement repays; then banks short of RESERVE of their savings borrow from banks with reserves to spare. Price:
// each lender asks what the money is worth to it (its savings rate, plus what its own scarce money costs, b.lam); each short bank bids up to
// its mortgage rate (what it would give up by turning borrowers away). Short banks are filled from the cheapest lenders
// first; the interbank rate is the ask of the last lender needed. When short banks want more than all lenders have, the
// rest goes unfilled and the rate is the lowest unfilled bid. No trading: the lowest ask (what a loan would cost).
function interbankDay(books) {
  const bs = bankList(), F = id => S.firms[id], req = b => RESERVE * books.get(b.id).D;
  const r0 = S.ib ? S.ib.rate : params.saveRate;
  for (const x of S.ibl) {                                              // interest on yesterday's positions: borrower's cash, else its equity
    const a = F(x.to), l = F(x.from), int = Math.round(x.amt * r0 / 36500); if (int <= 0) continue;
    const c = Math.min(int, Math.max(0, a.cash)); a.cash -= c; l.cash += c;
    if (int > c) { const y = Math.min(int - c, Math.max(0, a.res)); a.res -= y; a.eq -= y; l.cash += y; if (a.eq < 0 && bs.length > 1) S.failQ.add(a.id); }
  }
  for (const x of S.ibl) {                                              // repay what it can spare
    const a = F(x.to), ex = Math.floor(a.res - req(a)); if (ex <= 0) continue;
    const y = Math.min(ex, x.amt); a.res -= y; F(x.from).res += y; x.amt -= y;
  }
  S.ibl = S.ibl.filter(x => x.amt > 0 && !F(x.to).closed && !F(x.from).closed);
  const shorts = bs.filter(b => b.res < req(b)).sort((x, y) => y.rate - x.rate || x.id - y.id);
  const lenders = bs.filter(b => b.res > req(b)).map(b => ({ b, ask: b.sav + (b.lam || 0), spare: Math.floor(b.res - req(b)) })).sort((x, y) => x.ask - y.ask || x.b.id - y.b.id);
  let rate = lenders.length ? lenders[0].ask : r0, vol = 0, unfilled = 0, li = 0, bid = Infinity;
  for (const b of shorts) {
    let need = Math.ceil(req(b) - b.res);
    while (need > 0 && li < lenders.length) {
      const L = lenders[li], y = Math.min(need, L.spare);
      if (y > 0) { L.b.res -= y; b.res += y; ibLend(L.b, b, y); L.spare -= y; need -= y; vol += y; rate = L.ask; }
      if (L.spare <= 0) li++;
    }
    b.ibShort = need > 0 ? need : 0;
    if (need > 0) { unfilled += need; bid = Math.min(bid, b.rate); }
  }
  if (unfilled > 0) rate = Math.max(rate, bid);
  for (const b of bs) { if (!shorts.includes(b)) b.ibShort = 0; b.ibOwe = S.ibl.reduce((a, x) => a + (x.to === b.id ? x.amt : 0), 0); }
  S.ib = { rate: Math.round(rate * 100) / 100, vol: S.ibl.reduce((a, x) => a + x.amt, 0), today: vol, unfilled };
}
// The end of each banking day (after loan payments and losses): the interbank market, failures, and once a month each
// bank's savings rate and savers moving to a better one.
//  - Savings rate (monthly), the one that pays it best (savRateFor): over every rate from 0 to its own lending rate, the
//    savings it would win from rivals or lose to them (savers move when a year's extra interest beats their cost of
//    switching, saverCost; it reads each rival's savers from that rival's books), times what a dollar of savings earns
//    it, less the interest on all its savings. A dollar of savings earns its own rate on what it may lend (1 − RESERVE),
//    times the share of its lendable money that is lent out (all of it while b.lam > 0 or it borrows overnight); only as
//    much as its rivals are short overnight earns the overnight rate instead, if that pays more. A rate left above its
//    lending rate (a rescue raise, then its loan rate fell) is reviewed the same way the day its vault pays savers again.
//  - Savers (monthly, when the month's interest is paid): each moves to the best-paying bank if a year's extra interest on
//    their savings beats their cost of switching.
//  - Liquidity: a bank that refused a withdrawal (empty vault) on LIQ_DAYS days in a row fails too.
function savRateFor(b, books, cands, used0) {
  const rivals = bankList().filter(o => o !== b), D = books.get(b.id).D;
  const k = books.get(b.id), spare = Math.max(0, b.res - RESERVE * k.D), used = used0 != null ? used0 : b.lam > 0 || b.ibOwe > 0 || b.ibShort > 0 ? 1 : k.L / Math.max(1, k.L + spare);
  // What its savings earn it at Dn: each lendable dollar (1 − RESERVE) earns its own rate × the share it lends out; the
  // first dollars of what its rivals are short overnight (borrowing now, or turned away) earn the overnight rate instead,
  // if that pays more. Only that much: the rest has no overnight borrower.
  const own = b.rate * used, ibR = S.ib ? S.ib.rate : 0, N = rivals.reduce((a, o) => a + (o.ibShort || 0) + (o.ibOwe || 0), 0);
  const earn = Dn => { const lend = (1 - RESERVE) * Math.max(0, Dn); return (lend * own + Math.max(0, ibR - own) * Math.min(N, lend)) / 100; };
  // Its own savers keep less in pocket when savings pay more (cashKeep): the pocket cash each would bank (or take out)
  // at rate t, about 1.5 of a keep (the middle of the band they hold), as far as their pocket or savings go.
  const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
  const mine = S.live.filter(c => c.bk === b.id && !c.trust).map(c => [c, ownDay(c, essDay)]);
  const pocket = t => mine.reduce((a, [c, dc]) => a + Math.max(-c.dep, Math.min(c.cash, 1.5 * (cashKeep(b.sav) - cashKeep(t)) * dc)), 0);
  // Who moves for a gap of g points: the savers whose year's gain on their balance beats their cost of switching. It
  // knows its own savers (people and businesses) and reads each rival's from that rival's books (so a bank with no
  // savers of its own still sees whom it could win).
  const share = saverShares(), top = rivals.length ? Math.max(...rivals.map(o => o.sav)) : -Infinity;
  if (!cands) { cands = [b.sav]; for (let t = 0; t <= b.rate + 1e-9; t += SAV_TICK) cands.push(t); }
  let best = b.sav, bestP = -Infinity;
  for (const t0 of cands) {
    const t = Math.round(Math.max(0, t0) * 100) / 100;
    const inflow = t > top ? rivals.reduce((a, o) => a + books.get(o.id).D * share(o.id, t - o.sav), 0) : 0;
    const outflow = top > t ? D * share(b.id, top - t) : 0, Dn = D + inflow - outflow + pocket(t);
    const P = earn(Dn) - t * Dn / 100;
    if (P > bestP + 1e-6) { bestP = P; best = t; }
  }
  return best;
}
// Each bank's savers (people and businesses) as the share of its savings that would move for a gap of g points: a saver
// moves when a year's extra interest on their balance beats their cost of switching (saverCost, firmSwitchCost). Sorted
// by the gap each needs, so share(bank id, g) is a binary search.
function saverShares() {
  const by = new Map();
  const add = (bk, d, cost) => { if (!(d > 0)) return; let x = by.get(bk); if (!x) by.set(bk, x = []); x.push([100 * cost / d, d]); };
  for (const c of S.cit) if (c.dep > 0 && (!c.dead || c.trust || c.fund)) add(c.bk, c.dep, saverCost(c));
  for (const f of S.firms) if (!f.closed && f.g !== BANK && f.dep > 0) add(f.bk, f.dep, firmSwitchCost(f));
  for (const [bk, x] of by) { x.sort((p, q) => p[0] - q[0]); let a = 0; const cum = x.map(p => (a += p[1])); by.set(bk, { g: x.map(p => p[0]), cum, tot: a }); }
  return (bk, g) => {
    const x = by.get(bk); if (!x || g <= 0) return 0;
    let lo = 0, hi = x.g.length; while (lo < hi) { const m = (lo + hi) >> 1; if (x.g[m] < g) lo = m + 1; else hi = m; }
    return lo ? x.cum[lo - 1] / x.tot : 0;
  };
}
// A new bank's savings rate: the same profit choice (savRateFor) over every rate from 0 up to its mortgage
// rate. It has no loans yet, so it counts on lending out the share of lendable money the town's other
// banks lend (each counted as savRateFor counts its own: all of it while it turns borrowers away or borrows overnight).
function newBankSav(b) {
  const books = bookMap(); let u = 0, w = 0;
  for (const o of bankList()) if (o !== b) {
    const k = books.get(o.id), spare = Math.max(0, o.res - RESERVE * k.D), m = k.L + spare;
    u += m * (o.lam > 0 || o.ibOwe > 0 || o.ibShort > 0 ? 1 : k.L / Math.max(1, m)); w += m;
  }
  const cands = []; for (let t = 0; t <= b.rate + 1e-9; t += SAV_TICK) cands.push(t);
  return savRateFor(b, books, cands.length ? cands : [0], w > 0 ? u / w : 1);
}
// A bank whose vault turned savers away today doesn't wait for the month's rate review: refusing
// withdrawals LIQ_DAYS days running closes it and its owners lose their whole stake (b.eq), so pocket cash brought back
// into its vault is worth that much to it. Its savers keep fewer days of costs in pocket the more savings pay (cashKeep),
// so it pays the lowest savings rate (up to its own mortgage rate) at which the pocket cash its own savers
// would bank covers what it is short (today's refusals plus the gap to its legal reserve), as long as the extra interest on
// its savings for a month costs less than its stake; if no rate covers it, the highest it can afford. The month's review
// (savRateFor) brings it back down when that pays.
function bankRescueSav(b, books) {
  const k = books.get(b.id); if (!k) return;
  const short = (b.wdShort || 0) + Math.max(0, Math.ceil(RESERVE * k.D - b.res)); if (!(short > 0)) return;
  const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
  const mine = S.live.filter(c => c.bk === b.id && !c.trust && c.cash > 0).map(c => [c, ownDay(c, essDay)]);
  const pocket = t => mine.reduce((a, [c, dc]) => a + Math.max(0, Math.min(c.cash, (cashKeep(b.sav) - cashKeep(t)) * dc)), 0);
  let best = b.sav;
  for (let t = b.sav + SAV_TICK; t <= b.rate + 1e-9; t += SAV_TICK) {
    if ((t - b.sav) / 100 * k.D * 30 / 365 >= Math.max(0, b.eq)) break;
    best = t; if (pocket(t) >= short) break;
  }
  if (best > b.sav) { b.sav = Math.round(best * 100) / 100; S.rescueSav = (S.rescueSav || 0) + 1; }
}
function banksDay() {
  let books = bookMap();
  interbankDay(books);
  for (const b of bankList()) { if (b.wdFail) b.dry++; else b.dry = 0; b.wdFail = false; if (b.dry >= LIQ_DAYS && bankList().length > 1) { S.failQ.add(b.id); b.why = "cash"; } }
  for (const b of bankList()) {
    if (b.dry > 0 && !S.failQ.has(b.id)) bankRescueSav(b, books);
    // A savings rate above its own lending rate (a rescue raise whose loan rate has since fallen as scarce money got
    // cheaper) loses on every lent dollar: once its vault pays savers again it reviews the rate now (savRateFor keeps it
    // only if that still pays most, e.g. lending overnight), not at the month's end.
    else if (b.sav > b.rate && !S.failQ.has(b.id)) b.sav = savRateFor(b, books);
    b.wdShort = 0;
  }
  for (const id of [...S.failQ]) bankFail(S.firms[id]);
  S.failQ.clear();
  if (S.day % 30 === 0) {
    books = bookMap();
    bankLossMonth(books);
    pdFit();
    const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
    for (const b of bankList()) bankRaise(b, books, essDay);
    books = bookMap();
    for (const b of bankList()) {
      b.sav = savRateFor(b, books); b.ratM = 0;
    }
    const bs = bankList(), best = bs.slice().sort((x, y) => y.sav - x.sav || x.id - y.id)[0];
    if (bs.length > 1) for (const c of S.cit) {
      if (c.dead && !c.trust && !(c.fund && c.open)) continue;
      if (S.firms[c.bk].closed || c.dep * (best.sav - S.firms[c.bk].sav) / 100 > saverCost(c)) switchBank(c, best);
    }
  }
  const bs = bankList();
  S.rate = Math.min(...bs.map(b => b.rate));
  S.savAvg = bs.reduce((a, b) => a + b.sav, 0) / bs.length;
}
// Raising equity (monthly): a bank whose equity is under the level it chooses (bankEqNeed) (or under half BANK_EQ0 of all money, so
// it could lend) while lending pays (its rate above what its money costs) sells new shares at book value (equity and cash
// per share, at least a cent) to the market makers' funds (what each fund's plan wants of it at that price, from its spare
// cash) and the retirement pool (up to half what it holds in savings beyond its cash target, as in trustTrade), the most
// wanted first, until it reaches that level. The money (the funds' cash, the pool's savings through the banks) becomes
// equity in its vault, so all money still adds up. Without it a bank whose losses took its equity to zero could never
// lend again (its income, and so its retained equity, come only from lending).
// The level also counts the loans it turned away this month for want of equity, as far as its vault could
// fund them (spare above the reserve), while equity earns more than its owners require (e.all).
function bankRaise(b, books, essDay) {
  const k = books.get(b.id), e = bankEqNeed(b, k), spare = Math.max(0, b.res - RESERVE * k.D);
  const more = e.all && b.ratM > 0 ? Math.min(b.ratM, spare) : 0;
  const target = Math.max(e.need * (k.L + more) / Math.max(1, k.L), CAP_REQ * (k.L + more), BANK_EQ0 * S.total / 2);
  if (b.eq >= target || b.rate <= fundCost(b)) return 0;
  const p = Math.max(1, Math.floor((b.eq + b.cash) / b.shares));
  let need = target - b.eq, raised = 0;
  const t = trustC(), tSpare = t ? Math.min(t.dep, t.cash + t.dep - Math.round(Math.max(TRUST_CASH * (t.cash + t.dep + stocksOf(t)), S.penOutM || 0))) : 0;
  // Buyers: the funds, each for what its plan wants of the bank at that price beyond what it holds, from its spare cash;
  // and the retirement pool.
  const fund = stockFund(), fs = openFirms().filter(f => fund[f.id] > 1), buyers = [];
  for (const F of fundRows()) {
    const P = fundPlan(F, fund, fundRf(F), f => f === b ? p : f.sp, fs.includes(b) ? fs : fs.concat([b])), hd = holdOf(F, b);
    buyers.push([F, Math.min(fundMoney(F) - outAsked(F) - nextLoanPay(F) - P.C, fundWant(F, b, fund, P.k, fundEq(F), p) - (hd ? hd.shares * p : 0))]);
  }
  if (t && tSpare > 0) buyers.push([t, tSpare / 2]);
  for (const c of buyers.filter(x => x[1] > 0).sort((x, y) => y[1] - x[1] || x[0].id - y[0].id)) {
    if (need <= 0) break;
    const c0 = c[0], n = Math.floor(Math.min(need, c[1], c0.fund ? fundMoney(c0) : c0.dep) / p); if (n <= 0) continue;
    const x = n * p;
    if (c0.fund) fundPayBank(c0, b, x); else { c0.dep -= x; ibPay(S.firms[c0.bk], b, x); }
    b.eq += x; moveShares(b, -1, c0.id - 1, n);
    need -= x; raised += x;
  }
  if (raised > 0) { b.sp = p; S.bankRaised = (S.bankRaised || 0) + raised; S.bankRaises = (S.bankRaises || 0) + 1; }   // (a sale: the share price)
  return raised;
}
/* Bank equity is the bank's own profit choice (Nathan, 2026-12-02). The law still requires equity of CAP_REQ of its
   loans: below that it can't lend. A cent of equity sits in its vault as lendable money, so it earns the bank's rate on the
   share of lendable money it lends out (all of it while it turns borrowers away or borrows overnight), less the town's
   loan-loss rate; in the owners' hands it is worth their required yield (ownReq).
   - If equity earns more than the owners' yield, the bank keeps all its profit (and pays out none).
   - Otherwise it keeps a buffer above the legal minimum: losses over the next year (the town's banks' monthly record of
     losses ÷ loans, S.bkLoss, as a yearly mean and spread) at the point where the chance of losses eating through the
     buffer × the cost of a cent below the minimum (the lending it blocks: 1 ÷ CAP_REQ cents, each earning the bank's
     margin over what its money costs) = what keeping the cent costs (owners' yield − what it earns). Above that level it
     pays the excess out (as far as its vault can spare); below it, it keeps what it earns until it gets there. */
function bankEqNeed(b, k) {
  const r = S.bkLoss || { m: 0.001, v: 0.002 ** 2 }, mA = 12 * r.m, sdA = Math.sqrt(12 * r.v);
  const spare = Math.max(0, b.res - RESERVE * k.D), used = b.lam > 0 || b.ibOwe > 0 || b.ibShort > 0 ? 1 : k.L / Math.max(1, k.L + spare);
  const earn = b.rate * used / 100 - mA, own = ownReq(b), hold = Math.max(1e-4, own - earn);
  const short = Math.max(hold, ((b.rate - fundCost(b)) / 100 - mA) / CAP_REQ);
  const buf = Math.max(0, mA + zUpper(Math.min(0.5, hold / short)) * sdA);
  return { need: (CAP_REQ + buf) * k.L, all: earn > own, earn, own };
}
/* The shape of the default odds, learned monthly from the town's loan record (banks' lending figures are public, like
   the base rates): each mortgage, founder's loan and company loan keeps what it looked like when signed (l.x: its payment
   burden, how many months its cushion covered, its borrower's record), the loan-years it has been out (l.fe) and whether
   it defaulted (l.fd), older years fading as the base records do. Default hazard = its kind's base × e^(θ·z) with
   z = [burden − PD_DSR0, −ln(1 + cushion months ÷ PD_BUF), bankrupt lately, past default]; θ is the most likely given that
   record (Poisson, Newton steps), starting from a prior belief PD_PRIOR worth PD_PW defaults spread as the record's own
   loans are. The base records count each loan-year at e^(θ·z) (mNow), so the base stays an average borrower's rate. */
const dot = (a, b) => a.reduce((x, v, i) => x + v * b[i], 0);
function solveLin(A, b) {                                              // Gaussian elimination with partial pivoting
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]]; if (!(Math.abs(M[i][i]) > 1e-15)) return b.map(() => 0);
    for (let r = i + 1; r < n; r++) { const f = M[r][i] / M[i][i]; for (let k = i; k <= n; k++) M[r][k] -= f * M[i][k]; }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let v = M[i][n]; for (let k = i + 1; k < n; k++) v -= M[i][k] * x[k]; x[i] = v / M[i][i]; }
  return x;
}
function pdFit() {
  const G = Math.pow(BL_KEEP, S.day), rows = [];
  const add = (l, base) => { if (l.x && l.fe > 0) rows.push([[l.x.dz, -l.x.bz, l.x.hc === HIST_BK ? 1 : 0, l.x.hc === HIST_DEF ? 1 : 0], l.fe * G * base, l.fd ? l.fd * G : 0]); };
  const mb = mortBase(); for (const l of S.loans) add(l, mb);
  for (const l of S.bl) if (!l.mm) add(l, bizDefaultRate(l.g, "b"));
  for (const l of S.cl) if (!l.con) add(l, bizDefaultRate(l.g));
  if (!rows.length) return;
  const t0 = PD_PRIOR, J = t0.length, lam = Array(J).fill(0); let th = pdTheta().slice(), w = 0;
  for (const [z, e] of rows) { const mu = e * Math.exp(dot(z, t0)); w += mu; for (let j = 0; j < J; j++) lam[j] += mu * z[j] * z[j]; }
  for (let j = 0; j < J; j++) lam[j] = PD_PW * lam[j] / Math.max(1e-12, w) + 1e-9;
  for (let it = 0; it < 8; it++) {
    const g = th.map((v, j) => -lam[j] * (v - t0[j])), H = th.map((v, j) => th.map((u, k) => j === k ? lam[j] : 0));
    for (const [z, e, d] of rows) { const mu = e * Math.exp(dot(z, th)); for (let j = 0; j < J; j++) { g[j] += z[j] * (d - mu); for (let k = 0; k < J; k++) H[j][k] += mu * z[j] * z[k]; } }
    const st = solveLin(H, g), big = Math.max(...st.map(Math.abs)), k = big > 1 ? 1 / big : 1;   // (a numeric guard: steps of at most 1)
    th = th.map((v, j) => v + k * st[j]); if (big < 1e-6) break;
  }
  if (th.every(Number.isFinite)) S.pdm = th;
}
// The town's banks' loan losses, monthly, as a share of their loans: a running mean and variance (S.bkLoss), per dollar
// lent. Each month's losses are divided by the loans on the books at its start (the loans that could go bad in it), and
// each month counts by those loans (dollar-months lent), older months fading by a 36th a month; the prior counts as one
// month at the first book.
function bankLossMonth(books) {
  let L = 0; for (const k of books.values()) L += k.L;
  const E = S.bkLossL0 > 0 ? S.bkLossL0 : L, X = S.bkLossMo || 0; S.bkLossMo = 0; S.bkLossL0 = L;
  if (!S.bkLoss) S.bkLoss = { m: 0.001, v: 0.002 ** 2, n: 0 };
  const r = S.bkLoss; if (!(E > 0)) return;                            // nothing lent: nothing learned
  if (!(r.wL > 0)) r.wL = E;
  r.wL *= 1 - 1 / 36; r.n++;
  const x = X / E, w = E / (r.wL + E); r.wL += E;
  r.m += w * (x - r.m); r.v += w * ((x - r.m) ** 2 - r.v);
}
// Payday for a bank, before wages: above the equity it chooses it releases the excess to its cash (paid out after wages);
// a bank with no staff keeps what it chooses from its cash here (one with staff does after wages, bankKeep).
function bankEquityPayday(b, staffed) {
  const k = bookOf(b), e = bankEqNeed(b, k);
  if (!e.all && b.eq > e.need) {
    const x = Math.floor(Math.min(b.eq - e.need, Math.max(0, b.res - RESERVE * k.D)));
    if (x > 0) { b.res -= x; b.eq -= x; b.cash += x; return x; }
  } else if (!staffed) bankKeep(b, Math.max(0, b.cash), k, e);
  return 0;
}
// Of the profit a bank could pay out (amt), what it keeps as equity: all of it while equity earns more than the owners'
// yield, else up to the level it chooses. Moves it from its cash to its vault; returns cents kept.
function bankKeep(b, amt, k, e) {
  if (!(amt > 0)) return 0;
  e = e || bankEqNeed(b, k || bookOf(b));
  const x = Math.floor(e.all ? amt : Math.min(amt, Math.max(0, e.need - b.eq)));
  if (x > 0) { b.cash -= x; b.res += x; b.eq += x; }
  return Math.max(0, x);
}
// What a buyer expects a failed bank's loans to bring in (bookWorth): each loan's balance less its expected loss over what's
// left of it (the yearly odds and loss share it was priced at, over the years its payments still take), and its borrowers'
// debts less the share of defaulted debt banks end up writing off.
function bookWorth(b, k) {
  let v = 0; const one = l => { if (l.closed || l.bk !== b.id || !(l.bal > 0)) return; const y = l.pay > 0 ? Math.min(30, l.bal / l.pay / 12) : 1; v += l.bal * (1 - (1 - Math.pow(1 - (l.pd || 0), y)) * (l.lgd || 0)); };
  for (const l of S.loans) one(l); for (const l of S.bl) one(l); for (const l of S.cl) one(l);
  return v + k.P * (1 - bizLGD());
}
// A failed bank: another bank (the one with the most equity) takes over its savers, loans and overnight positions. It buys
// the loans at what it expects them to bring in (bookWorth), so the failed bank's savers lose whatever its vault, those loans at that price and
// what other banks owe it don't cover (pro rata, no deposit insurance); the owners lose everything (its shares are gone).
// The buyer's equity gains the difference between what it took on at face value and what it paid. Logged like a disaster.
function bankFail(b) {
  if (b.closed) return;
  const acq = bankList().filter(x => x !== b).sort((x, y) => y.eq - x.eq || x.id - y.id)[0];
  if (!acq) return;
  penClose(b);   // first: an overfunded pension's surplus comes back as cash, which goes to the savers below (after it, nobody would own it)
  b.res += b.cash; b.eq += b.cash; b.cash = 0;
  const k = bookOf(b), A = b.res + bookWorth(b, k) + k.lent, owed = k.D + k.owe;
  // The shortfall is shared pro rata by its savers and the banks that lent to it overnight (a lender's loss comes off its equity).
  const H = Math.min(owed, Math.max(0, Math.ceil(owed - A)));
  let lostIB = 0;
  if (H > 0) for (const x of S.ibl) if (x.to === b.id) { const y = Math.floor(x.amt * H / owed); x.amt -= y; lostIB += y; const l = S.firms[x.from]; l.eq -= y; if (l.eq < 0 && l !== b) { S.failQ.add(l.id); l.why = "a failed bank's debts"; } }
  const lost = cutDeposits(b.id, H - lostIB);
  for (const c of S.cit) { if (c.bk === b.id) c.bk = acq.id; if (c.debtBk === b.id) c.debtBk = acq.id; }
  for (const f of S.firms) if (f.g !== BANK && f.bk === b.id) f.bk = acq.id;   // its business savers too
  for (const l of S.loans) if (l.bk === b.id) l.bk = acq.id;
  for (const l of S.bl) if (l.bk === b.id) l.bk = acq.id;
  for (const l of S.cl) if (l.bk === b.id) l.bk = acq.id;
  for (const h of S.houses) if (!h.gone && h.ownerF === b.id) h.ownerF = acq.id;   // homes it took for construction loans
  for (const x of S.ibl) { if (x.from === b.id) x.from = acq.id; if (x.to === b.id) x.to = acq.id; }
  S.ibl = S.ibl.filter(x => x.from !== x.to);
  const gain = b.res + k.L + k.lent - (k.D - lost) - (k.owe - lostIB);
  acq.res += b.res; acq.eq += gain; b.res = 0; b.eq = 0;
  acq.bx.bal += b.bx.bal; acq.bx.ended += b.bx.ended; acq.bx.loss += b.bx.loss;
  for (const c of S.cit) if (c.job === b.id) { c.job = -1; c.acc = 0; c.accH = 0; c.disc = 1; } accChanged();   // a failed bank's unpaid days are lost
  for (const o of b.owners) S.cit[o.ci].hold = S.cit[o.ci].hold.filter(h => h.f !== b.id);
  b.owners = []; b.closed = true; b.closedDay = S.day; b.failed = true; b.closePS = 0; S.closures++; S.bankFails = (S.bankFails || 0) + 1;
  const e = { day: S.day, kind: "bank", name: b.name, to: acq.name, lost, lostIB, D: k.D, loans: k.L, why: b.why || "losses" };
  S.bankLog.push(e);
}
const housingCost = c => {                                             // monthly rent or mortgage, cents
  if (c.home < 0) return 0;
  const h = S.houses[c.home];
  if (h.ownerC === c.id - 1) return h.loan != null ? S.loans[h.loan].pay : 0;
  return h.rent;
};
const loanOf = c => FRZ ? (frozenIx().loans.get(c.id - 1) || []).reduce((a, l) => a + l.bal, 0) : S.loans.filter(l => !l.closed && l.ci === c.id - 1).reduce((a, l) => a + l.bal, 0);
const homesOf = c => FRZ ? (frozenIx().homes.get(c.id - 1) || []).slice() : S.houses.filter(h => !h.gone && h.ownerC === c.id - 1);
function homeStatus(c) {
  if (c.home < 0) return c.with >= 0 && dwelling(c) >= 0 ? "With family" : "Homeless";
  return S.houses[c.home].ownerC === c.id - 1 ? "Owns" : "Rents";
}
// Move savings in and out of the bank. Withdrawals can only come out of reserves on hand.
function withdraw(c, amt) {
  const bank = S.firms[c.bk], want = Math.max(0, Math.min(amt, c.dep)), x = Math.min(want, Math.max(0, bank.res));
  if (x < want) { bank.wdFail = true; bank.wdShort = (bank.wdShort || 0) + want - x; }   // its vault couldn't pay them (see banksDay: liquidity)
  c.dep -= x; bank.res -= x; c.cash += x; return x;
}
function canPay(c, amt) { return c.cash + Math.min(c.dep, S.firms[c.bk].res) >= amt; }
function payOut(c, amt) {                                              // spend from pocket, then savings
  if (c.cash < amt) withdraw(c, amt - c.cash);
  if (c.cash < amt) return false;
  c.cash -= amt; return true;
}
function evict(h, counted) {
  if (h.occ >= 0 && h.owed > 0 && h.ownerC >= 0 && h.occ !== h.ownerC) addRentDebt(S.cit[h.occ], S.cit[h.ownerC], h.owed);   // unpaid rent goes with the tenant
  if (h.occ >= 0) { S.cit[h.occ].home = -1; if (counted) S.evictions++; } h.occ = -1; h.rent = 0; h.owed = 0; homeVacant(h); }
// Listing a home: the ask starts high and the seller picks how fast to cut it (saleStart, homeCut). why "cash": a landlord cashing out (they keep it listed).
// The seller's or landlord's own leaning on a home's opening ask, and the day's hunch (Randomness in choices).
const homeOwnerFeel = (h, k) => { const o = h.ownerC >= 0 ? S.cit[h.ownerC] : h.ownerF >= 0 ? S.firms[h.ownerF] : null; return o ? feel(o, k, h.id) : 1; };
function list(h, why = "") { if (!h.sale) { const a0 = Math.max(1, Math.round(saleStart(h) * homeOwnerFeel(h, NZ.ask))); h.sale = { ask: a0, ask0: a0, since: S.day, why, k: 0 }; const a = homeCut(h); h.sale.k = a.k; if (a.s.pressed) h.sale.pressed = true; } }
// A sale (or demolition) that doesn't cover the mortgage leaves the rest as the borrower's debt.
function closeLoan(l, paid) {                                          // paid = cents put toward it from a sale
  const bank = S.firms[l.bk], toBank = Math.min(paid, l.bal);
  bank.res += toBank; if (toBank < l.bal) addDebt(S.cit[l.ci], l.bal - toBank, l.bk);
  l.bal = 0; l.closed = true; if (l.h != null) S.houses[l.h].loan = null;
  return paid - toBank;
}
// Leftover debt. Its principal is still the bank's claim on depositors' money (savings =
// vault + mortgages + debt principal); interest added on top is income the bank hasn't
// collected yet (debtInt), which counts in the bank's shares value until paid or wiped.
function addDebt(c, amt, bk) {
  if (amt <= 0) return;
  // Owed to one bank at a time: new debt at another bank buys the old principal over to it (through the interbank market).
  if (c.debt > 0 && c.debtBk !== bk && S.firms[c.debtBk] && !S.firms[c.debtBk].closed) ibPay(S.firms[bk], S.firms[c.debtBk], c.debt - c.debtInt);
  c.debtBk = bk;
  if (owes(c) <= 0) { c.debtSince = S.day; c.debtLow = amt; c.debtLowDay = S.day; }   // new debt on top of old doesn't restart the no-progress clock
  c.debt += amt;
}
// Rent left unpaid at an eviction stays the tenant's debt to that landlord (rentTo, per landlord).
// It's a claim between two citizens, not money: it counts against the tenant's net worth and for
// the landlord's (rentClaim), so all net worth still adds up to all money. No interest. It's
// collected with the bank's debt, after it, and paid straight to the landlord; bankruptcy wipes it
// and the landlord just loses the claim. (Only citizens rent homes out, so landlords are citizens.)
const owes = c => c.debt + c.rentDebt;                                 // all debt: bank's plus unpaid rent
function addRentDebt(t, ll, amt) {
  if (amt <= 0) return;
  if (owes(t) <= 0) { t.debtSince = S.day; t.debtLow = amt; t.debtLowDay = S.day; }
  const e = t.rentTo.find(x => x.ci === ll.id - 1); if (e) e.amt += amt; else t.rentTo.push({ ci: ll.id - 1, amt });
  t.rentDebt += amt; ll.rentClaim += amt;
}
function payRentDebt(t, amt) {                                         // oldest landlord first
  let left = Math.min(Math.floor(amt), t.rentDebt, t.cash + Math.min(t.dep, S.firms[t.bk].res)), paid = 0;
  while (left > 0 && t.rentTo.length) {
    const e = t.rentTo[0], x = Math.min(left, e.amt);
    if (!payOut(t, x)) break;
    const ll = S.cit[e.ci]; ll.cash += x; addInc(ll, x); addOut(x); ll.rentIn += x; ll.rentClaim -= x; t.rentPaid += x; S.sp += x; S.gdpD.rent += x;
    e.amt -= x; t.rentDebt -= x; left -= x; paid += x;
    if (e.amt === 0) t.rentTo.shift();
  }
  return paid;
}
function wipeRentDebt(t) { for (const e of t.rentTo) S.cit[e.ci].rentClaim -= e.amt; t.rentTo = []; t.rentDebt = 0; }
function collect(c, amt, counts = false) {                                             // pay toward debt: bank interest, then bank principal, then rent
  amt = Math.floor(amt);
  const bank = S.firms[c.debtBk], x = Math.min(amt, c.debt, c.cash + Math.min(c.dep, S.firms[c.bk].res));
  let paid = 0;
  if (x > 0 && payOut(c, x)) {
    const toInt = Math.min(x, c.debtInt), prin0 = c.debt - c.debtInt;
    if (c.debtBiz > 0 && prin0 > 0) c.debtBiz -= Math.min(c.debtBiz, Math.round((x - toInt) * c.debtBiz / prin0));   // business-loan part shrinks in step
    bank.cash += toInt; bank.res += x - toInt; c.debt -= x; c.debtInt -= toInt; paid = x; c.debtPaid = (c.debtPaid || 0) + x; if (counts) addOut(toInt);   // (only the interest is spending: principal paid down is saving)
  }
  if (c.debt === 0) { c.debtBiz = 0; c.bizDefAmt = 0; }
  if (amt > paid && c.rentDebt > 0) paid += payRentDebt(c, amt - paid);
  if (owes(c) < c.debtLow) { c.debtLow = owes(c); c.debtLowDay = S.day; }
  return paid;
}
const debtIntTotal = (bk) => S.cit.reduce((a, c) => a + (bk == null || c.debtBk === bk ? c.debtInt : 0), 0);
const bizLoanTotal = () => S.bl.reduce((a, l) => a + (l.closed ? 0 : l.bal), 0);
// Bankruptcy: cash and savings above a small exemption and any business shares go to the bank
// first (shares are sold on the market, forceSell); the rest is
// wiped and the bank takes the loss. Homes stay theirs. No new mortgage for BK_DAYS.
// Per bank: savings + equity + what it owes other banks = vault + its loans + debt principal owed to it + what it lent other
// banks. In total: all savings + all equity = all vaults + all loans + all debt principal (interbank positions cancel).
// Closed banks hold nothing. (Tolerance: a couple of cents a person, as before.)
function depositsBacked(each = true) {
  const D = S.cit.reduce((a, c) => a + c.dep, 0) + firmDeps(), L = S.loans.reduce((a, l) => a + (l.closed ? 0 : l.bal), 0), P = S.cit.reduce((a, c) => a + c.debt - c.debtInt, 0);
  const E = S.firms.reduce((a, f) => a + (f.eq || 0), 0), tol = 2 * S.cit.length;
  if (Math.abs(D + E - (vaultTotal() + L + P + bizLoanTotal() + coLoanTotal())) > tol) return false;
  if (!each) return true;
  for (const f of S.firms) if (f.g === BANK) {
    if (f.closed) { if (f.res || f.eq || S.firms.some(x => x.g !== BANK && x.bk === f.id && x.dep > 0) || S.cit.some(c => c.bk === f.id && (c.dep || !c.dead)) || S.loans.some(l => !l.closed && l.bk === f.id)) return false; continue; }
    const k = bookOf(f); if (Math.abs(k.D + f.eq + k.owe - (f.res + k.L + k.lent)) > tol) return false;
  }
  return true;
}
function fileBankruptcy(c, essDay) {
  for (const l of blOf(c.id - 1).slice()) if (!l.closed && l.ci === c.id - 1) bizDefault(l);   // a business loan is personally guaranteed: it goes in too
  collect(c, c.cash + Math.min(c.dep, S.firms[c.bk].res) - BK_EXEMPT);
  if (owes(c) > 0 && stakesOf(c).length) collect(c, cashFromStakes(c, owes(c)));   // their stakes in funds, as far as the funds can pay today
  for (const st of c.hold.slice()) {                                   // shares are sold on the market (see forceSell)
    if (owes(c) <= 0) break;
    const raised = forceSell(c, S.firms[st.f]);
    if (raised > 0) collect(c, raised);
  }
  if (c.debt > 0) {                                                    // uncollected interest was never money, so it just goes
    const prin = c.debt - c.debtInt, biz = Math.min(c.debtBiz, prin);
    if (biz > 0) { S.bb.wo += Math.min(1, biz / Math.max(1, c.bizDefAmt)); S.bizWritten += biz; }   // share of the defaulted business loans written off
    bankLoss(S.firms[c.debtBk], prin, biz);
  }
  c.debtBiz = 0; c.bizDefAmt = 0;
  wipeRentDebt(c);                                                     // landlords lose unpaid rent; it was never money
  c.debt = 0; c.debtInt = 0; c.bkUntil = S.day + BK_DAYS; c.bks++; S.bankruptcies++;
}
// Every payday GARNISH of income above basic living costs and housing is taken, plus savings
// above two months of those costs (the bank's debt first, then unpaid rent to landlords);
// nothing while homeless. Bank debt grows at the mortgage rate monthly. Someone whose debt is
// over a year's income, or hasn't dropped below its lowest point in a year, files for
// bankruptcy once any extra homes they own have sold.
function debtDay(essDay) {
  const P = params;
  for (const c of S.live) {
    if (owes(c) <= 0) continue;
    if (S.day % 30 === 0 && c.debt > 0) { const i = Math.round(c.debt * (S.firms[c.debtBk].rate - (S.firms[c.debtBk].lam || 0)) / 100 / 12); c.debt += i; c.debtInt += i; }   // the bank's own rate, without the price of scarce new money
    if (S.day % P.payday === 0 && dwelling(c) >= 0) {                 // nothing is taken while homeless, so they can rent again
      const e = (essDay - Math.round(S.mkt.rent / 30)) * (1 + depsOf(c));   // basic costs of the household they pay for (its own housing below)
      const garnish = GARNISH * Math.max(0, c.inc / INC_DAYS - e - housingCost(c) / 30) * P.payday;
      const spare = c.cash + c.dep - 60 * e - 2 * housingCost(c);
      collect(c, garnish + Math.max(0, spare - garnish), true);
    }
    if (owes(c) <= 0) continue;
    const yearInc = c.inc / INC_DAYS * 365;
    if (S.day - c.debtSince >= 30 && (owes(c) > yearInc || S.day - c.debtLowDay >= 365) && !homesOf(c).some(h => h.id !== c.home)) fileBankruptcy(c, essDay);
  }
}
/* ---- Business loans ----
   A founder borrows what they can't pay of the startup cost (see "7. Startups"). The loan is theirs, not the business's
   (personally guaranteed, like most small-business loans): monthly payments over the term they picked (l.n, see BL_TERMS) from their own cash and savings.
   Three missed payments, or the business closing with money still owed, and the rest becomes their debt (c.debt), collected
   and wiped in bankruptcy like any other; that's a default. Savings = vault + mortgages + debt principal + business loans. */
const annuity = (amt, ratePct, n) => { const r = ratePct / 1200; return r === 0 ? Math.ceil(amt / n) : Math.ceil(amt * r / (1 - Math.pow(1 + r, -n))); };
// Business loans by borrower (index into S.cit), in S.bl's order: new loans are added as they appear; a loan changing
// borrower (blMoved) rebuilds it. Closed loans stay listed and are skipped where read. (Speed only: the same sums.)
const blMoved = () => { S.blIxV = (S.blIxV || 0) + 1; };
function blOf(ci) {
  let X = S.blIx;
  if (!X || X.arr !== S.bl || X.v !== (S.blIxV || 0)) X = S.blIx = { arr: S.bl, v: S.blIxV || 0, n: 0, m: new Map() };
  for (; X.n < S.bl.length; X.n++) { const l = S.bl[X.n], L = X.m.get(l.ci); if (L) L.push(l); else X.m.set(l.ci, [l]); }
  return X.m.get(ci) || [];
}
const bizLoanOf = c => FRZ ? (frozenIx().bl.get(c.id - 1) || []).reduce((a, l) => a + l.bal, 0) : blOf(c.id - 1).reduce((a, l) => a + (!l.closed && l.ci === c.id - 1 ? l.bal : 0), 0);
const bizPayOf = c => blOf(c.id - 1).reduce((a, l) => a + (!l.closed && l.ci === c.id - 1 ? l.pay : 0), 0);
// Expected defaults per loan-year (of an average borrower, see riskAt) in industry g, from the banks' own record of that
// kind of loan: kind "b" = loans to founders and buyers of a business (S.bl, personally guaranteed), anything else =
// loans to businesses in their own name (S.cl). The two are kept apart because they behave nothing alike (seeds 1-3,
// 5 years: founder loans defaulted 0.76-0.80 a loan-year while priced as if 0.11, pooled with company loans in the same
// industry). Each industry's record is shrunk toward its kind's town-wide record (as if BL_IW loan-years had done as
// well), and that toward a prior: BL_PRIOR_DR defaults per plain loan-year for company loans; for founder loans the town's
// closures per business-year (entryYears' record, US ~13% to start: a founder's loan goes bad when the business closes
// owing it). The exposure is weighted by each loan's multiplier at the learned odds (mNow, see riskAt), so
// a prior "worth" BL_PW loan-years is counted at the kind's own typical multiplier (exposure ÷ plain loan-years, S.bb.y /
// fy): founders' multipliers run 0.1-0.4, so a prior counted at 1 would swamp the real founder record.
// Construction loans keep a record of their own, per dollar paid out (conBase).
function bizDefaultRate(g, kind) {
  const x = S.bb, f = kind === "b", mk = n => x[n] || (x[n] = IND.map(() => 0));
  const exp = mk(f ? "fexp" : "exp"), def = mk(f ? "fdef" : "def"), yr = mk(f ? "fy" : "y");
  const sum = a => a.reduce((s, v) => s + v, 0), E = sum(exp), D = sum(def), Y = sum(yr);
  const mb = (E + BL_PW) / (Y + BL_PW), mg = (exp[g] + BL_IW * mb) / (yr[g] + BL_IW);   // typical multiplier: the kind's, then the industry's (shrunk toward 1 and the kind's)
  const pooled = (D + (f ? closeRate() : BL_PRIOR_DR) * BL_PW) / (E + BL_PW * mb);
  return (def[g] + pooled * BL_IW * mg) / (exp[g] + BL_IW * mg);
}
const bizLGD = () => Math.min(1, (S.bb.wo + BL_PRIOR_LGD * BL_LW) / (S.bb.n + BL_LW));   // share of a default it ends up writing off
// A typical borrower's business-loan rate in industry g (for plans, entryView and the chart; actual loans are priced per
// borrower): the lowest bank rate + the industry's expected yearly loss.
const bizPremium = (g, kind) => 100 * (1 - Math.exp(-(kind === "k" ? conBase() : bizDefaultRate(g, kind)))) * (kind === "k" ? conLGD() : bizLGD());   // (the chance of a default within a year, as riskAt counts it)
const bizRate = (g, kind) => Math.round((S.rate + bizPremium(g, kind)) * 100) / 100;   // kind "b": a founder's loan
const STARTABLE = IND.map((g, k) => k).filter(k => k !== BANK);
const bizRateAvg = () => STARTABLE.reduce((a, g) => a + bizRate(g), 0) / STARTABLE.length;
function bizDefault(l) {
  if (S.cit[l.ci].fund) { l.ci = S.cit[l.ci].mgr; blMoved(); }        // a fund's loan: its market maker's debt
  const c = S.cit[l.ci];
  if (l.bal > 0) { addDebt(c, l.bal, l.bk); c.debtBiz += l.bal; c.bizDefAmt += l.bal; if (!l.mm) { bizDefaultRate(l.g, "b"); S.bb.fdef[l.g]++; l.fd = decayW(); S.bizDefaults++; } S.bb.n++; l.defBal = l.bal; }   // (a market maker's loan: no industry record)
  endBizLoan(l);
}
function endBizLoan(l) { l.bal = 0; l.closed = true; l.end = S.day; const f = l.f != null ? S.firms[l.f] : null; if (f && f.loan === l.id) f.loan = null; }
function callBizLoan(l, essDay) {                                      // the bank wants it all now: savings above a month of costs, then debt
  const c = S.cit[l.ci], bank = S.firms[l.bk];
  const x = Math.max(0, Math.min(l.bal, c.cash + Math.min(c.dep, S.firms[c.bk].res) - 30 * essDay - housingCost(c)));
  if (x > 0 && payOut(c, x)) { bank.res += x; l.bal -= x; }
  if (l.bal > 0) bizDefault(l); else endBizLoan(l);
}
function bizLoanDay() {
  const x = S.bb;
  bizDefaultRate(0, "b"); bizDefaultRate(0);   // (makes the records on an older save)
  for (let g = 0; g < NG; g++) for (const k of ["exp", "def", "y", "fexp", "fdef", "fy"]) x[k][g] *= BL_KEEP;
  x.n *= BL_KEEP; x.wo *= BL_KEEP;
  const kr = conRec(); for (const k in kr) kr[k] *= BL_KEEP;
  const W = decayW();
  for (const l of S.cl) {
    if (l.closed) continue;
    if (!l.con) { x.exp[l.g] += mNow(l) / 365; x.y[l.g] += 1 / 365; if (l.x) l.fe = (l.fe || 0) + W / 365; }   // company loans share the industry's default record
    else if (l.bal > 0 && !l.seized) { kr.e += (l.m || 1) * l.bal / 365; kr.y += l.bal / 365; kr.ly += 1 / 365; }   // construction loans: their own, per dollar paid out
  }
  for (const l of S.bl) {
    if (l.closed) continue;
    if (!l.mm) { x.fexp[l.g] += mNow(l) / 365; x.fy[l.g] += 1 / 365; if (l.x) l.fe = (l.fe || 0) + W / 365; }                    // weighted by the risk it was expected to carry (see riskAt)
    if (l.due !== S.day) continue;
    l.due += 30;
    const int = Math.round(l.bal * l.rate / 1200), pay = Math.min(l.pay, l.bal + int);
    if (l.mm && S.cit[l.ci].fund && fundLiq(S.cit[l.ci]) < pay) fundRaise(S.cit[l.ci], pay, fundToday(), true);   // a fund short of a payment sells shares to make it
    if (payOut(S.cit[l.ci], pay)) {
      if (l.mm) S.cit[l.ci].payDay = (S.cit[l.ci].payDay || 0) + pay;
      if (l.mm) S.fi -= Math.min(pay, int); else addOut(Math.min(pay, int));   // interest only (principal is saving); a fund's interest comes out of its clients' income
      const bank = S.firms[l.bk];
      bank.cash += Math.min(pay, int); bank.res += pay - Math.min(pay, int); l.bal -= pay - Math.min(pay, int); l.missed = 0;
      if (l.bal <= 0) endBizLoan(l);
    } else if (++l.missed >= 3) bizDefault(l);
  }
}
/* ---- Business capital: buildings and machines ----
   Every business but the bank owns buildings (f.kb, bought from the builders, measured in homes' worth of construction,
   priced at the market home price) and machines (f.km, bought from manufacturing, measured in units of its goods, priced
   at what manufacturers charge). Both wear out (DEP_B, DEP_M a year): the stock itself shrinks.
   Output per worker is multiplied by (kb per output unit of labor ÷ kref.b)^aB × (km per unit ÷ kref.m)^aM (Cobb-Douglas,
   diminishing returns), where kref is what a day-0 business in that industry has, so day 0 produces what it did before.
   Investing (each payday, before the payout): one more unit earns its share of sales (aB or aM × a year's sales ÷ the
   stock: the marginal product × price) every year it lasts; it pays when that beats its yearly cost, interest plus wear:
   (r + DEP) × its price. So the stock worth having is a × sales ÷ ((r + DEP) × price). r is the yield its owners want
   (ownReq) when it's paid from cash, the business-loan rate when it's borrowed. Sales are a half-year average
   (f.revY) and machines are priced at a half-year average (S.pmY): capital lasts years, so one good or dear month doesn't
   swing plans. Each payday a business orders the share of the gap its evidence supports (kPace: the profit lost by
   waiting against what buying too much would lose when sold), paid from the profit of that
   payday (retained earnings); the part that would still pay at the loan rate and the cash didn't cover, it borrows as a
   company loan (S.cl, see coLoan) if the bank lends (from its first year too: the machines and
   buildings back the loan, and with no record of its own the bank prices it on its industry's).
   Buying: buildings are built to order: the builder is paid now (f.pre, earned as it builds), builds orders before
   homes and hires a bigger crew for them (housingDay); the longer their order book (buildWait), the less new buildings
   are worth to a buyer (waitPrice). Machines are bought like any good: the money is set aside
   (f.mBud) and spent a little each day from manufacturers' stock, cheapest first, at most ORDER_SHARE of a seller's stock
   (shoppers keep the rest); what can't be bought counts as turned away, so manufacturers raise prices and hire. */
const REV_Y_DAYS = 180, DEP_B = 0.03, DEP_M = 0.10, K_FLOOR = 0.05, K_CAP = 50, ORDER_SHARE = 0.5, CO_MIN = 0.01, MFG = 6;
const bQuote = f => f.bp ?? S.mkt.bld;                                 // a builder's quote a unit (cents)
function buildingSeller() {                                             // the cheapest quote (ties: the most staff)
  const n = f => S.cit.filter(c => c.job === f.id).length;
  return openFirms(B).map(f => [f, n(f)]).sort((a, b) => bQuote(a[0]) - bQuote(b[0]) || b[1] - a[1] || a[0].id - b[0].id)[0]?.[0] || null;
}
// Prices of a unit of buildings (what a standard home's building costs to build) and of machines (manufacturing's average price), in cents; cached for the day.
function kPrices() {
  if (S.kp && S.kp.day === S.day) return S.kp;
  return (S.kp = { day: S.day, b: S.mkt.bld, m: cents(indPrice(MFG)) });
}
const capValB = f => ownedU(f) * kPrices().b, capValM = f => f.km * kPrices().m;   // buildings: the ones it owns (not ones it leases)
const capVal = f => f.closed ? 0 : ownedProp(f) + capValM(f);         // the property it owns (propVal) and its machines (depreciated replacement cost), cents
const capShare = g => { const a = IND[g]; return a.aB + a.aM > 0 ? a.aB / (a.aB + a.aM) : 0.5; };   // buildings' share of a startup's spending
// Output multiplier from capital per output unit of labor (units = sum of the workers' eff), 1 for a day-0 business.
// Minimum-output rule: capital per unit of labour counts as at least K_FLOOR and at most K_CAP of a day-0 business's
// (without it, businesses waiting for kit make nothing and towns collapse; see RULES.md Open problems).
// floor false: the capital it really has, for deciding whether one more worker pays (see hiring).
function capMult(f, units, floor = true) {
  const a = IND[f.g], r = S.kref[f.g];
  if (!(units > 0) || !(a.aB + a.aM > 0)) return 1;
  const x = (k, ref) => ref > 0 ? Math.min(K_CAP, Math.max(floor ? K_FLOOR : 0, k / (units * ref))) : 1;
  return Math.pow(x(f.kb, r.b), a.aB) * Math.pow(x(f.km, r.m), a.aM);
}
// Buildings: the buyer has already paid amt cents; the builder books the sale (prepaid, f.pre) and owes the units.
function orderBuildings(buyer, amt, seller) {
  if (!(amt > 0)) return;
  const s = seller || buildingSeller(), u = amt / bQuote(s);
  s.cash += amt; s.totalSales += amt; s.pre += amt; s.bo.push({ f: buyer.id, u, c: amt, day: S.day }); orderSeen(s, u);
  buyer.onB += u; S.invDay += amt; buyer.invTot += amt;
}
// Machines: amt cents of the buyer's cash are set aside and spent over the next payday period (buyMachines).
function budgetMachines(f, amt) {
  if (!(amt > 0)) return;
  f.mBud += amt; f.mDaily = Math.ceil(f.mBud / params.payday);
  // The town's machine orders: money and units at the cheapest maker's price that day (see machDemand).
  const ms = openFirms(MFG), p = ms.length ? Math.min(...ms.map(m => cents(m.price))) : kPrices().m;
  S.mOrdC = (S.mOrdC || 0) + amt; S.mOrdN = (S.mOrdN || 0) + amt / Math.max(1, p);
}
// What the town's businesses order in machines, as their makers see it. Machine orders are part of
// manufacturing's demand, but they are not households' purchases: the household survey's curve (demandTable) counts none of them,
// and counting each day's unfilled instalment of the same budget again as a lost sale would read one order
// many times over.
// Orders are counted once, when they are placed: S.mOrd, the town's orders a day (cents, ~30-day average) and S.mOrdU
// (units at the cheapest maker's price then). Each buyer spends on machines its exponent's share (aM) of its long-run cost
// (capWant), so at a machine price p instead of p0 its cost of a unit of output is (p/p0)^aM as high, its own price that
// much higher and its sales lower at its own elasticity η, and it wants (p/p0)^-((1 - aM) + aM·η) as many machines (the
// derived demand of a Cobb-Douglas buyer, its machine spending weighed). A maker sees its share of that (its share of the
// machines sold over ~30 days; with no record, the cheapest one all of it), and the orders still waiting (Σ mBud) as
// output owed, like stock short of its norm.
function machDemandDay() {
  const n = S.mOrdK = (S.mOrdK || 0) + 1, a = n < 30 ? 1 / n : 1 / 30;
  S.mOrd = (S.mOrd || 0) + ((S.mOrdC || 0) - (S.mOrd || 0)) * a; S.mOrdU = (S.mOrdU || 0) + ((S.mOrdN || 0) - (S.mOrdU || 0)) * a;
  // The same orders over the half-year (REV_Y_DAYS) buyers' capital gaps take to close (see kPace): the
  // flow a maker plans its crew on (see priceWeek).
  const aL = n < REV_Y_DAYS ? 1 / n : 1 / REV_Y_DAYS;
  S.mOrdL = (S.mOrdL || 0) + ((S.mOrdC || 0) - (S.mOrdL || 0)) * aL; S.mOrdUL = (S.mOrdUL || 0) + ((S.mOrdN || 0) - (S.mOrdUL || 0)) * aL; S.mOrdC = 0; S.mOrdN = 0;
  // How much of the machine money budgeted ends up spent rather than withdrawn (wages took it, or the
  // business closed), over about a quarter: the share of today's waiting budgets a maker can count on selling (machDemand).
  { const b = 1 / Math.min(n, 90); S.mSpE = (S.mSpE || 0) + ((S.mSpD || 0) - (S.mSpE || 0)) * b; S.mCanE = (S.mCanE || 0) + ((S.mCanD || 0) - (S.mCanE || 0)) * b; S.mSpD = 0; S.mCanD = 0; }
  for (const f of openFirms(MFG)) { const k = f.mqn = (f.mqn || 0) + 1; f.mq = (f.mq || 0) + ((f.mSold || 0) - (f.mq || 0)) / Math.min(30, k); f.mSold = 0; }
}
// An order withdrawn (wages took it, or the business closed): no longer wanted.
function mCancel(f, x) { x = Math.min(f.mBud, Math.max(0, x)); if (!(x > 0)) return; const ms = openFirms(MFG), p = ms.length ? Math.min(...ms.map(m => cents(m.price))) : kPrices().m; S.mOrdC = (S.mOrdC || 0) - x; S.mOrdN = (S.mOrdN || 0) - x / Math.max(1, p); f.mBud -= x; S.mCanD = (S.mCanD || 0) + x; }
// lr: the long run, for plans that last years (a newcomer's, a maker's capital): orders come and go with businesses'
// investing (a burst of orders fades once the businesses have the machines they wanted). What lasts is the wear on the machines
// the businesses hold and have on order (DEP_M a year), plus the gap to the machines they plan to hold (capWant) spread
// over a newcomer's horizon (entryYears), at the half-year price they plan on (S.pmY).
function machDemand(f = null, lr = false) {
  let U0 = S.mOrdU, M0 = S.mOrd;
  if (lr) {
    const pm = S.pmY || kPrices().m, Hd = entryYears() * 365, bw = buildWait(); let u = 0;
    for (const b of S.firms) { if (b.closed || b.g === BANK || !(IND[b.g].aM > 0)) continue; u += (b.km + b.mBud / pm) * DEP_M / 365 + capWant(b, ownReq(b), (b.revY || 0) * 365, bw)[1] / pm / Hd; }
    U0 = u; M0 = u * pm;
  }
  if (!(U0 > 0) || !(M0 > 0)) return null;
  let w = 0, el = 0;
  for (const b of S.firms) { if (b.closed || b.g === BANK) continue; const aM = IND[b.g].aM, x = aM * Math.max(0, b.revY || 0); if (!(x > 0)) continue; const eta = Math.max(0, -evE(b)); w += x; el += x * ((1 - aM) + aM * eta); }
  const eps = w > 0 ? el / w : 1, p0 = M0 / U0 / 100;
  let share = 1;
  if (f) { const ms = openFirms(MFG), tot = ms.reduce((a, m) => a + (m.mq || 0), 0);
    share = tot > 0 ? (f.mq || 0) / tot : (ms.slice().sort((a, b) => a.price - b.price || a.id - b.id)[0] === f ? 1 : 0); }
  const back = S.firms.reduce((a, b) => a + (b.closed ? 0 : b.mBud), 0) / 100 / Math.max(0.01, f ? f.price : p0);
  const UL = S.mOrdUL > 0 && S.mOrdL > 0 ? S.mOrdUL : U0, pL = S.mOrdUL > 0 && S.mOrdL > 0 ? S.mOrdL / S.mOrdUL / 100 : p0;   // (the half-year flow)
  // Only the part of the waiting budgets its buyers' record says they spend (S.mSpE against S.mCanE) counts as machines owed
  // (budgets get withdrawn when wages take the money).
  const kept = (S.mSpE || 0) + (S.mCanE || 0) > 0 ? S.mSpE / (S.mSpE + S.mCanE) : 1;
  return { eps, p0, U0, share, back: share * back * kept, D: p => U0 * Math.pow(Math.max(1e-9, p) / p0, -eps), DL: p => UL * Math.pow(Math.max(1e-9, p) / pL, -eps) };
}
// A builder builds what it owes from today's output, oldest order first; while it builds homes for sale too, only the
// orders' share of its planned work (f.ordFrac, see buildPlans) goes to orders. Orders from a
// business that has since closed are dropped (the builder keeps the money).
// Its prepaid work, businesses' orders and owners' rebuilds (S.hq) alike, in the order that pays it
// best: the most paid a unit of its output first, then the oldest. A rebuild is a whole home, built once its stock covers
// it (see housingDay), so a rebuild ranked ahead of a business order keeps that much stock back from it.
const payU = o => o.u > 0 ? o.c / o.u : 0, workBefore = (a, b) => payU(b) - payU(a) || (a.day ?? 0) - (b.day ?? 0);
function deliverOrders(f) {
  let avail = Math.min(f.stock, f.made * (f.ordFrac ?? 1));             // from today's output only: a part-built home stays a home
  for (let k = f.bo.length - 1; k >= 0; k--) { const o = f.bo[k]; if (S.firms[o.f].closed) { f.pre -= o.c; f.bo.splice(k, 1); } }
  f.bo.sort(workBefore);
  const rb = S.hq.filter(o => o.f === f.id).sort(workBefore); let kept = 0, ri = 0;
  for (let k = 0; k < f.bo.length;) {
    const o = f.bo[k], b = S.firms[o.f];
    while (ri < rb.length && workBefore(rb[ri], o) < 0) kept += rb[ri++].u;   // rebuilds that pay more go first
    avail = Math.min(avail, f.stock - kept);
    if (avail <= 1e-9) break;
    const lot = placeLot(b); if (lot < 0) { k++; continue; }            // the buyer has nowhere to put it yet: it waits
    const x = Math.min(o.u, avail), c = x >= o.u ? o.c : Math.round(o.c * x / o.u);
    o.u -= x; o.c -= c; f.pre -= c; avail -= x; f.stock -= x; S.lots[lot].biz.u += x; syncKb(b); S.bDel += x; b.onB = Math.max(0, b.onB - x); S.gdpD.bizB += c;
    if (o.u <= 1e-9) f.bo.splice(k, 1);
  }
}
const backlog = f => f.bo.reduce((a, o) => a + (S.firms[o.f].closed ? 0 : o.u), 0);
// Walking away from a mortgage (plan item 14): on a due date an owner who owes more than the home is worth compares a year
// ahead. Keeping it: their stake (value − what's owed) and a year of payments. Walking away: the bank sells it (FORE_COST
// billed), the shortfall becomes their debt, and they'd pay of it only what collection would get before bankruptcy wipes
// the rest (all of it if their debts would stay under a year's income; else their cash above BK_EXEMPT and shares); and a
// year of rent for a home like it (its market rent). They walk when that costs them less.
function walkAway(c, h, l) {
  const v = houseValue(h); if (!(l.bal > v)) return false;
  const short = l.bal - (1 - FORE_COST) * v, incY = c.inc / INC_DAYS * 365;
  const paid = (c.debt || 0) + short <= incY ? short : Math.min(short, Math.max(0, cashAvail(c) - BK_EXEMPT) + stocksOf(c) + stakeOf(c));
  return -paid - 12 * rentTarget(h) > v - l.bal - 12 * l.pay;
}
// Holding a let home pays its landlord o when a year of its rent, less a year of keeping it (keepMonth: repairs or running it down),
// earns at least their bank's savings rate on what it would sell for.
function holdPays(o, h) {
  const v = houseValue(h); if (!(v > 0)) return true;
  const y = (S.firms[o.bk]?.sav || 0) / 100;
  return 12 * (h.rent - keepMonth(h, v, y)) >= v * y;
}
/* How much of its capital gap a business orders this payday (kPace): it weighs the profit lost by waiting against the
   risk of buying on thin evidence. Its target (capWant) rests on its sales; how far that could be off is the spread of
   its own payday sales around their average (f.sxV, over the paydays of its record)
   together with, for a business opened after day 0, how far founders' forecasts have turned out off
   (forecastSpread), each counting by how precise it is; the longer its record, the surer it is. A unit short for a payday
   costs what it would have made in that payday, for the average unit of the gap (Cobb-Douglas: the marginal product,
   (yield + wear) × price × target ÷ stock at the gap's middle);
   a unit too many costs what it loses when sold: its price less what it would fetch (business property: S.mkt.bq of its
   cost; a machine: secondhand today, machFetch). So it orders up to the point where the chance its target is really
   that high equals (cost short) ÷ (cost short + cost over) (the newsvendor's rule), never beyond its best estimate. */
function kSalesSeen(f) {                                                // each payday: its sales since the last, against its average
  const sold = f.totalSales - (f.tsPay ?? f.totalSales), exp = (f.revY || 0) * params.payday; f.tsPay = f.totalSales;
  if (!(exp > 0) || !(sold >= 0)) return;
  f.sxN = (f.sxN || 0) + 1; const x = sold / exp - 1, w = Math.max(FLOW_W, 1 / (f.sxN + 1));
  f.sxM = (f.sxM || 0) + w * (x - (f.sxM || 0)); f.sxV = (f.sxV ?? x * x) + w * ((x - f.sxM) ** 2 - (f.sxV ?? x * x));
}
function kPace(f, ry, wc) {
  const a = IND[f.g], h = params.payday / 365, pm = S.pmY || kPrices().m, pb = S.mkt.bld;
  const n = f.sxN || 0, own = n > 0 && f.sxV > 0 ? n / f.sxV : n > 0 ? 1e9 : 0;
  const prior = f.ev0 != null || !(own > 0) ? 1 / Math.max(1e-6, forecastSpread()) : 0;
  const sd = Math.sqrt(1 / Math.max(1e-9, own + prior));
  const one = (gap, have, dep, rho) => {
    if (!(gap > 0)) return 0;
    const T = have + gap, cu = (ry + dep) * h * T / Math.max(1e-9, have + gap / 2), co = Math.max(0, 1 - rho);
    const q = cu + co > 0 ? cu / (cu + co) : 1, z = Math.min(0, -zUpper(Math.min(1 - 1e-9, Math.max(1e-9, q))));
    return Math.max(0, Math.min(1, (T * (1 + z * sd) - have) / gap));
  };
  const um = wc[1] / pm;
  return [a.aB > 0 ? one(wc[0], (f.kb + f.onB) * pb, DEP_B, Math.min(1, S.mkt.bq || 1)) : 0,
          a.aM > 0 ? one(wc[1], f.km * pm + f.mBud, DEP_M, um > 0 ? machFetch(f, um + f.km) / Math.max(1, (um + f.km) * pm) : 0) : 0];
}
// Days until an order of u more units of buildings would be finished: everything queued ahead of it plus itself, at what the
// builders put toward orders a day (their output, ~30-day average, times the orders' share of their work). Replaces a
// 60-day cap on the builders' order book (BUILD_QUEUE): a buyer now takes any wait and weighs it (see waitPrice).
function buildWait(u = 0) {
  const bs = openFirms(B); if (!bs.length) return Infinity;
  const queued = bs.reduce((a, f) => a + backlog(f), 0), rate = bs.reduce((a, f) => a + f.made * (f.ordFrac ?? 1), 0);
  return rate > 0 ? (queued + u) / rate : Infinity;
}
// Machines per unit of labour against the trade's day-0 kit (1 = as a day-0 business; 0 = none): the order buyers are
// served in (buyMachines). u: its labour units (at least 1).
const mPer = (f, u) => { const r = S.kref[f.g]; return r && r.m > 0 ? f.km / (Math.max(1, u) * r.m) : Infinity; };
// Days until amt cents of machines could be bought by a business with none (a newcomer): manufacturers sell buyers up to
// ORDER_SHARE of their stock a day, and the budgets of other businesses with none are served first (buyMachines).
function machWait(amt) {
  if (!(amt > 0)) return 0;
  const ms = openFirms(MFG); if (!ms.length) return Infinity;
  const supply = ms.reduce((a, f) => a + Math.max(f.made, f.stock * ORDER_SHARE) * cents(f.price), 0), ahead = S.firms.reduce((a, f) => a + (f.closed || f.km > 0 ? 0 : f.mBud), 0);
  return supply > 0 ? (ahead + amt) / supply : Infinity;
}
// What a unit of capital costs a buyer who pays now and gets it `wait` days later: its price plus what the money would
// have earned meanwhile at rate r (a fraction a year).
const waitPrice = (p, r, wait) => p * (1 + r * Math.min(wait, 1e6) / 365);
// Each day, after production: businesses with a machine budget buy from manufacturers' stock, cheapest first.
function buyMachines() {
  const sellers = openFirms(MFG).filter(f => !(f.darkUntil > S.day)).sort((a, b) => a.price - b.price || a.id - b.id);
  const room = new Map(sellers.map(f => [f, f.stock * ORDER_SHARE]));
  // A buyer pays a dearer maker only what waiting for the cheapest one's machines would cost it: the
  // cheapest price plus a machine's keep (interest at the owners' required yield and wear, a day) for the days the budgets
  // ahead of it take the cheapest maker's output.
  const c0 = sellers[0], pMin = c0 ? cents(c0.price) : 0, outC = c0 ? Math.max(c0.made, c0.stock * ORDER_SHARE) * pMin : 0;
  const waitC = outC > 0 ? S.firms.reduce((a, f) => a + (f.closed ? 0 : f.mBud), 0) / outC : Infinity;
  const pTop = f => pMin * (1 + (ownReq(f) + DEP_M) * Math.min(waitC, 1e6) / 365);
  // Who is served first when the makers can't fill every budget today: the buyer to whom a machine is
  // worth most, the one with the fewest machines per unit of labour against its trade's day-0 kit (its marginal product,
  // Cobb-Douglas, falls as that rises): a startup with none before a business adding to what it has. That is who would
  // outbid the others for today's machines.
  const lab = new Array(S.firms.length).fill(0); for (const c of S.cit) if (c.job >= 0) lab[c.job] += eff(c, S.firms[c.job].g);
  const buyers = S.firms.filter(f => !f.closed && f.mBud > 0).map(f => [f, mPer(f, lab[f.id])]).sort((a, b) => a[1] - b[1] || a[0].id - b[0].id).map(x => x[0]);
  for (const f of buyers) {
    let want = Math.min(f.mBud, f.mDaily, Math.max(0, fLiq(f)));
    // It tries the makers it likes best for the price first (feel: Randomness in choices); none dearer than pTop.
    const ord = sellers.length > 1 ? sellers.map(s => [s, s.price * feel(f, NZ.mach, s.id)]).sort((x, y) => x[1] - y[1] || x[0].id - y[0].id).map(x => x[0]) : sellers;
    for (const s of ord) {
      if (want < 1) break;
      const p = cents(s.price); if (p > pTop(f)) continue;
      const u = Math.min(room.get(s), want / p); if (u <= 0) continue;
      const amt = Math.min(want, Math.round(u * p)); if (amt <= 0) continue;
      room.set(s, room.get(s) - u); s.stock -= u; s.mSold = (s.mSold || 0) + u;   // (machines: the maker plans on the orders placed, machDemand, not on each day's deliveries)
      if (s !== f) { fPay(f, amt); s.cash += amt; } s.totalSales += amt;
      f.mBud -= amt; f.km += u; want -= amt; S.mSpD = (S.mSpD || 0) + amt; S.invDay += amt; f.invTot += amt; S.gdpD.mach += amt;
    }
    if (want >= 1 && sellers.length) sellers[0].short += want / cents(sellers[0].price);   // couldn't get them today (the order itself was counted when placed: machDemand)
  }
}
// Day-0 capital: what pays at the owners' yield on the business's sales (the steady state of the investing rule), and
// that sets kref, so every day-0 business's multiplier is exactly 1.
function seedCapital() {
  const kp = kPrices(), r = reqYield(); S.pmY = kp.m;
  for (const f of S.firms) {
    const a = IND[f.g]; if (f.g === BANK || !(a.aB + a.aM > 0)) continue;
    const units = S.cit.reduce((s, c) => s + (c.job === f.id ? eff(c, f.g) : 0), 0) || 1, rev = f.revEma * 365;
    f.kb = a.aB * rev / ((r + DEP_B) * kp.b); f.km = a.aM * rev / ((r + DEP_M) * kp.m);
    S.kref[f.g] = { b: f.kb / units, m: f.km / units }; f.yEma = f.revEma; f.revY = f.revEma;
  }
}
// Its cost of a unit of output (cents) with every input at the mix that makes it cheapest: output
// is Cobb-Douglas in labour units U, buildings and machines (capMult), Y = A·U^aL·kb^aB·km^aM; a labour unit costs its
// rate a day, a unit of buildings or machines its interest r (a fraction a year) plus wear a day, at today's price (new
// buildings: what the builders' order book makes them cost, waitPrice). At the cheapest mix each input's share of the
// cost is its exponent, and a unit costs (1/A)·Π(input's cost a day ÷ its exponent)^exponent. Infinity: can't be costed.
function unitCostLR(f, r, wait = 0) {
  const a = IND[f.g], R = S.kref[f.g], aL = 1 - a.aB - a.aM, wL = (f.hr || avgHr(f.g) || 0) * HOURS_DAY * seasoned(f.g);
  const A = a.per * f.tech * (1 - f.rs) / ((a.aB > 0 ? Math.pow(R.b, a.aB) : 1) * (a.aM > 0 ? Math.pow(R.m, a.aM) : 1));
  if (!(A > 0) || !(wL > 0) || !(aL > 0)) return Infinity;
  const cb = (r + DEP_B) * waitPrice(S.mkt.bld, r, wait) / 365, cm = (r + DEP_M) * (S.pmY || kPrices().m) / 365;
  return Math.pow(wL / aL, aL) * (a.aB > 0 ? Math.pow(cb / a.aB, a.aB) : 1) * (a.aM > 0 ? Math.pow(cm / a.aM, a.aM) : 1) / A + inpCost(f.g);
}
// Cents it would take to bring each stock (buildings, machines) up to what pays at interest rate r (a fraction a year).
// A business sizes its capital for the output it plans to sell (f.yK, units a day, see priceWeek: what its own demand
// estimate says it would sell at the price it would charge with its capital right) at the mix of inputs that makes that
// output cheapest: then one more machine or unit of building saves exactly what it costs in wages, interest and wear (the
// marginal return equals the cost), and each input's spending is its exponent's share of the total cost.
// Builders: the work they plan over the next BUILD_T days (buildPlans), a day.
function capWant(f, r, rev, wait = 0) {   // wait: days before new buildings would arrive (they're paid now)
  const a = IND[f.g], pb = S.mkt.bld, pm = S.pmY, pw = waitPrice(pb, r, wait);
  const base = f.yK != null ? 365 * f.yK * unitCostLR(f, r, wait) : rev;   // a year's spending it plans its inputs on (cents)
  if (!(base > 0) || !isFinite(base)) return [0, 0];
  return [a.aB > 0 ? Math.max(0, a.aB * base / ((r + DEP_B) * pw) - f.kb - f.onB) * pb : 0,
          a.aM > 0 ? Math.max(0, (a.aM * base / ((r + DEP_M) * pm) - f.km) * pm - f.mBud) : 0];
}
// Payday investing (see above). cashMax: the most it may take from its cash (the profit left after wages). Returns cents taken from cash.
function invest(f, cashMax) {
  const a = IND[f.g]; kSalesSeen(f);
  if (f.g === BANK || !(a.aB + a.aM > 0) || !buildingSeller() || !openFirms(MFG).length) return 0;
  // Sales a year it plans its capital on: its half-year average, or what the units wanted of it (sold and turned away)
  // would bring at its price, if more: a business that can't make what's wanted (no machines or building) plans on that.
  const rev = f.revY * 365;
  if (!(rev > 0) && !(f.yK > 0)) return 0;
  const bw = buildWait();                                               // builders' order book: the longer the wait, the less building pays
  const ry = ownReq(f), wc = capWant(f, ry, rev, bw);
  let land = 0;                                                        // somewhere to build (see bizRoom)
  if (wc[0] > 0) { const r = bizRoom(f, wc[0] / S.mkt.bld, rev, cashMax); land = r.land; if (!r.ok) wc[0] = 0; }
  const pc = f.kpc = kPace(f, ry, wc), tc = (wc[0] * pc[0] + wc[1] * pc[1]) * feel(f, NZ.mach);   // (feel: how keen its owners are to invest, and this payday's mood)
  const fromCash = Math.floor(Math.max(0, Math.min(tc, cashMax - land, fLiq(f) - f.pre - f.mBud)));
  if (fromCash > 0) { const kb = Math.floor(fromCash * wc[0] / (wc[0] + wc[1])); fPay(f, kb); orderBuildings(f, kb); budgetMachines(f, fromCash - kb); }
  // Borrow only what would still pay at the loan rate and the cash didn't cover.
  const rate = bizRate(f.g), wl = capWant(f, rate / 100, rev, bw); if (!(wc[0] > 0)) wl[0] = 0;
  const want = Math.round(Math.min(wl[0] * pc[0] + wl[1] * pc[1], tc - fromCash));
  if (want >= CO_MIN * rev && want > 0) coLoan(f, want, wl, rate, rev);
  return fromCash + land;
}
/* ---- Company loans ----
   A business borrows for capital in its own name (S.cl), whoever owns it: no founder guarantees it, unlike the startup
   loan (S.bl), which stays the founder's. Priced per loan like any other (coQ, offerFrom: its monthly sales carry the
   payments, its spare cash is its cushion, a missed payment on another of its loans is a bad record, and the capital it
   buys backs it), over the term its owners' money makes cheapest (BL_TERMS), amortizing; a business with no record of its own (under three
   paydays) is judged on its industry's swings. Payments come out of its cash on the first payday on or
   after each due date, before wages and dividends. Three missed payments, or closing while it owes, is a default: the bank
   takes its cash and its capital sold secondhand (see sellCapital), and writes off the rest (the owners lose their
   shares' value, not their own money). Defaults go into the same per-industry record as startup loans, so they raise
   that industry's premium. */
const coLoanOf = f => f.cls.reduce((a, id) => a + S.cl[id].bal, 0);
const coPayOf = f => f.cls.reduce((a, id) => a + S.cl[id].pay, 0);
const coLoanTotal = () => S.cl.reduce((a, l) => a + (l.closed ? 0 : l.bal), 0);   // (a construction loan whose home the bank took is no longer its builder's, but still the bank's)
// The term a business borrowing amt in its own name picks (see pickTerm): the one its owners' money makes cheapest,
// counting the chance it can't keep paying (see ruinP): its spare cash is the cushion; it clears its own record's monthly
// flow (after its other loans) plus what the capital earns at the loan's rate; its own swings (no record yet: its
// industry's, see swingSd); a default costs the owners the business (its shares at their price). accept(o): it still
// wants that much capital at the offer's rate.
function coTerm(f, amt, accept) {
  const rec = (f.flowN || 0) >= 3, sw = rec ? ownSwing(f) : swingSd(f.g), flow = rec ? (f.flowM || 0) * 30 / params.payday : 0;
  const buf = Math.max(0, fLiq(f) - f.fund - f.pre - f.mBud), lose = (f.sp || 0) * f.shares;
  return pickTerm(n => coQ(f, amt, n, newKitFetch(f.g, amt)), accept, ownReq(f), (o, n) => defaultCost(buf, flow + amt * o.r / 1200, sw, lose, o.pay, n));
}
function coLoan(f, amt, split, rate, rev) {
  const wantAt = r => { const w = capWant(f, r / 100, rev, buildWait()), pc = f.kpc || [0, 0]; return w[0] * pc[0] + w[1] * pc[1]; };
  const tm = coTerm(f, amt, o => wantAt(o.r) >= amt);   // the term it picks (see coTerm)
  const o = bestOffer(tm.q, bookMap(), null, 0, o => wantAt(o.r) >= amt); if (!o) return null;   // the lowest offer from a bank with the money, at a rate at which it still wants that much capital
  const bank = o.b; rate = o.r; const pay = o.pay;
  const l = { id: S.cl.length, f: f.id, g: f.g, bk: bank.id, bal: amt, amt, rate, pay, n: tm.n, pd: o.pd, lgd: o.lgd, m: o.m, x: lx(o), peak: !!o.peak, due: S.day + 30, missed: 0, closed: false, start: S.day };
  S.cl.push(l); f.cls.push(l.id); bank.res -= amt; S.coLent += amt; signLoan(bank, o, amt, tm.n);
  const kb = Math.floor(amt * split[0] / (split[0] + split[1]));
  orderBuildings(f, kb); f.cash += amt - kb; budgetMachines(f, amt - kb);   // buildings: straight to the builder; machines: set aside to buy
  return l;
}
// A company loan for wages (the pay premium): priced like coLoan (a year old), but unsecured and over a shorter term. One wage loan per business per bank, topped up. Returns the cents lent (0 if refused).
function wageLoan(f, amt) {
  if (amt <= 0 || f.g === BANK || S.day - f.founded < 365) return 0;
  const rev = f.revY * 365; if (!(rev > 0)) return 0;
  // Its owners borrow only what the business can pay back from what it earns: the payment it adds must fit in what its free
  // cash has been growing a month (flowM, after wages and the loans it already pays). A business losing money would only
  // be paying interest to postpone the layoffs (and the bank's loss when it defaults); it pays what it can and shrinks.
  const flowMo = (f.flowM || 0) * 30 / params.payday; if (!(flowMo > 0)) return 0;
  const olds = f.cls.map(id => S.cl[id]).filter(l => l.wage);
  const fits = o => { const old = olds.find(l => l.bk === o.b.id); return (old ? annuity(amt + old.bal, o.r, WAGE_LOAN_MONTHS) - old.pay : o.pay) <= flowMo; };
  const o = bestOffer(coQ(f, amt, WAGE_LOAN_MONTHS, 0, "w"), bookMap(), null, 0, fits); if (!o) return 0;   // nothing to sell if it fails: priced unsecured
  const bank = o.b, rate = o.r, old = olds.find(l => l.bk === bank.id);
  const pay = old ? annuity(amt + old.bal, rate, WAGE_LOAN_MONTHS) : o.pay;
  if (old) { old.bal += amt; old.amt += amt; old.rate = rate; old.pay = pay; old.pd = o.pd; old.lgd = o.lgd; old.m = o.m; old.x = lx(o); }
  else { const l = { id: S.cl.length, f: f.id, g: f.g, bk: bank.id, bal: amt, amt, rate, pay, pd: o.pd, lgd: o.lgd, m: o.m, x: lx(o), due: S.day + 30, missed: 0, closed: false, start: S.day, wage: true }; S.cl.push(l); f.cls.push(l.id); }
  bank.res -= amt; S.coLent += amt; S.wageLent += amt; f.cash += amt; signLoan(bank, o, amt, WAGE_LOAN_MONTHS);
  return amt;
}
/* ---- Construction loans (Nathan, 2026-12-02) ----
   A builder short of money to pay a crew for its next home for sale borrows the crew cost it can't cover, secured on that
   home and its lot. Each bank prices it per borrower like any loan (conQ, offerFrom): the home's expected sale value
   (comparable sales, less price risk) is what repays it, spread over CON_MONTHS (so the loan's share of that value drives
   the default odds); the builder's other loan payments and construction loans still out count against it; its spare cash
   is its cushion; the builders' default record is the base; a missed payment on another of its loans, or a record shorter
   than a year (up to twice the odds for a brand-new builder), raises the odds; what the home would fetch in a forced sale
   (FORE_REC of its value) covers most of a default, so the loss is small. No age rule: a young builder gets a loan when
   its expected loss is low enough to earn the bank more than the money costs it. The builder takes the lowest offer at
   which the home still pays (its expected price, carried at the offered rate plus its owners' premium for risk until it sells, less the
   lot, beats its crew cost). It borrows only what its own money (and what it has built so far) leaves short of the crew
   cost of its plan, and never more than one home's crew cost not yet secured on a finished home; a home finished takes on
   those loans. A builder that defaults or closes first puts up any home it has built. Interest accrues (l.acc, off the bank's books until
   paid); the sale pays the loan off first (principal to the vault, interest to the bank's income). Not sold within
   CON_DAYS, or the builder defaults on any loan or closes: the bank takes the home and lot (conSeize) and sells it like
   a foreclosure; the sale repays the balance and anything short is the bank's loss. A home not yet built is backed only
   by the builder's cash. The borrowed money isn't paid out to the builder's owners while the loan is out. */
const CON_MONTHS = 12, CON_DAYS = 730;
const conLoans = f => f.cls.map(id => S.cl[id]).filter(l => l.con);
const conOwed = f => f.cls.reduce((a, id) => a + (S.cl[id].con ? S.cl[id].bal : 0), 0);
// Still to be drawn on its construction loans: what the banks have promised for the home being built and not yet paid out.
const conUndrawn = f => f.cls.reduce((a, id) => { const l = S.cl[id]; return a + (l.con && l.h == null && !l.seized ? Math.max(0, l.lim - l.bal) : 0); }, 0);
/* What a bank knows about construction loans: how they have actually fared, per dollar paid out.
   The money goes out as the crew works, so a builder that fails mid-build leaves at most what it has finished (homes it can
   put up from built stock) and its cash: the finished home's value never backs the loan until the home stands. So a bank
   prices a builder's loan from (1) the record of defaults per dollar-year paid out (S.kr: cents paid out on loans that went
   bad ÷ the cents-years drawn, each weighted by the odds multiplier it was priced at, as the other records are), started
   from builders' public closure record (builderCloseRate: before any construction loan has gone bad, a builder's loan goes
   bad when the builder closes; shrunk toward the town's closure rate a business-year, what founders use) as if BL_PW
   loan-years of a typical construction loan had done as well; and (2) the share of a bad loan's payout it lost (written off ÷ paid out, settled loans only), started from the
   town's write-off share of business defaults (bizLGD) as if BL_LW typical defaults had.
   Records fade like the others (BL_KEEP). */
const conRec = () => S.kr || (S.kr = { e: 0, y: 0, ly: 0, d: 0, nd: 0, dr: 0, ns: 0, lost: 0 });
// Builders' closures a builder-year (who closed is public), shrunk toward the town's closure rate as if EY_PRIOR_Y builder-years
// had closed at it. Cached for the day.
let BC_CACHE = null;
function builderCloseRate() {
  if (BC_CACHE && BC_CACHE.S === S && BC_CACHE.day === S.day) return BC_CACHE.v;
  let n = 0, y = 0;
  for (const f of S.firms) if (f.g === B) { if (f.closed) n++; y += Math.max(0, (f.closed ? f.closedDay ?? S.day : S.day) - Math.max(0, f.founded)) / 365; }
  const v = (n + closeRate() * EY_PRIOR_Y) / (y + EY_PRIOR_Y);
  BC_CACHE = { S, day: S.day, v }; return v;
}
function conBase() {                                                   // defaults a year per dollar paid out (an average builder)
  const k = conRec(), p = builderCloseRate(); if (!(k.ly > 1e-9)) return p;
  const W = BL_PW * k.y / k.ly, mb = (k.e + W) / (k.y + W);            // the prior's weight: BL_PW years of the typical loan, at the typical multiplier
  return (k.d + p * W * mb) / (k.e + W * mb);
}
function conLGD() {                                                    // the share of a bad loan's payout lost
  const k = conRec(), p = bizLGD(); if (!(k.ns > 1e-9) || !(k.dr > 0)) return p;
  const W = BL_LW * k.dr / k.ns;
  return Math.min(1, (k.lost + p * W) / (k.dr + W));
}
function conQ(f, amt, V) {
  const age = S.day - f.founded, rec = histMult(coHist(f));
  return { kind: "k", flat: true, who: "f" + f.id, amt, n: CON_MONTHS, Y: V / CON_MONTHS, O: coPayOf(f) + (conOwed(f) + conUndrawn(f)) / CON_MONTHS, buf: Math.max(0, fLiq(f) - f.pre - f.mBud - (f.fund || 0)),
    hist: rec * (1 + Math.max(0, 1 - age / 365)), base: conBase(), biz: true, lgd: conLGD() };
}
function conLoan(f, amt, V, accept) {
  if (!(amt > 0) || !(V > 0) || f.g === BANK) return null;
  const o = bestOffer(conQ(f, amt, V), bookMap(), null, 0, accept); if (!o) return null;
  const b = o.b, old = conLoans(f).find(l => l.h == null && l.bk === b.id);   // a loan from the same bank on the home not yet finished is topped up (rate blended)
  let l = old;
  if (old) { old.rate = Math.round((old.lim * old.rate + amt * o.r) / (old.lim + amt) * 100) / 100; old.lim += amt; old.pd = o.pd; old.lgd = o.lgd; old.m = o.m; old.x = lx(o); }
  else { l = { id: S.cl.length, f: f.id, g: f.g, bk: b.id, bal: 0, amt: 0, lim: amt, rate: o.r, pay: 0, acc: 0, pd: o.pd, lgd: o.lgd, m: o.m, x: lx(o), peak: !!o.peak, due: Infinity, missed: 0, closed: false, start: S.day, con: true, h: null }; S.cl.push(l); f.cls.push(l.id); }
  S.conCommit = (S.conCommit || 0) + amt; if (!old) S.conN = (S.conN || 0) + 1; signLoan(b, o, amt, CON_MONTHS);
  return l;
}
// A draw on its construction loans as the work is done: on payday, the share of the crew's pay that goes to its homes for
// sale and its own money doesn't cover (want), from what the banks promised for the home being built, as far as their
// vaults can pay. Returns the cents drawn.
function conDraw(f, want) {
  let got = 0;
  for (const id of f.cls) {
    const l = S.cl[id]; if (got >= want) break; if (!l.con || l.closed || l.seized || l.h != null) continue;
    const b = S.firms[l.bk], x = Math.max(0, Math.min(want - got, l.lim - l.bal, b.res)); if (!(x > 0)) continue;
    b.res -= x; f.cash += x; l.bal += x; l.amt += x; S.coLent += x; S.conLent = (S.conLent || 0) + x; got += x;
  }
  return got;
}
// The builder pays loan l off from its cash and savings (not customers' prepayments): principal to the bank's vault, then
// interest to its income. write: what it can't pay is written off (a default). Returns what's still owed.
function conRepay(l, f, write) {
  const bank = S.firms[l.bk], acc = Math.round(l.acc), want = l.bal + acc;
  fDraw(f, want + f.pre); const x = Math.max(0, Math.min(want, Math.floor(f.cash - f.pre)));
  const prin = Math.min(x, l.bal); f.cash -= x; bank.res += prin; bank.cash += x - prin; l.bal -= prin; l.acc = Math.max(0, l.acc - (x - prin));
  if (l.bal > 0 && !write) return l.bal;
  if (l.bal > 0) { const lost = l.bal; coDefRec(l); conSettled(l, lost); S.bb.n++; S.bb.wo += lost / l.amt; S.coDefaults++; S.coWritten += lost; l.lost = lost; l.bal = 0; bankLoss(bank, lost, lost); }
  coEnd(l); return 0;
}
// The bank takes the builder's unsold home (and its lot) and sells it like a foreclosure; the loan stays on its books until then.
// The builder's unsold homes a construction loan is secured on (an apartment building's: every apartment of it).
const conHomes = l => { const f = S.firms[l.f]; return (l.hs || (l.h != null ? [l.h] : [])).map(id => S.houses[id]).filter(h => !h.gone && h.ownerF === f.id); };
function conSeize(l) {
  const bank = S.firms[l.bk];
  l.seized = true; l.seizedDay = S.day;                                // still the builder's debt until the home sells (so every claim nets out)
  for (const h of conHomes(l)) { h.ownerF = bank.id; h.conL = l.id; h.fore = true; h.sale = null; list(h); }
  coDefRec(l); S.bb.n++; S.coDefaults++; S.conSeized = (S.conSeized || 0) + 1;
}
// A seized home sold (or lost) for price: the balance first, the rest is the bank's income; short: the bank's loss.
// (An apartment building's: each apartment's sale pays down the balance; what's short is lost once none is left to sell.)
function conSold(l, price) {
  if (l.closed) { S.firms[l.bk].cash += price; return; }             // already written off (the builder closed): the sale is the bank's income
  const bank = S.firms[l.bk], prin = Math.min(price, l.bal);
  bank.res += prin; bank.cash += price - prin; l.bal -= prin;
  if (l.bal > 0 && (l.hs || []).some(id => S.houses[id].conL === l.id && !S.houses[id].gone)) return;
  const lost = l.bal; conSettled(l, Math.max(0, lost));
  if (lost > 0) { S.bb.wo += lost / l.amt; S.coWritten += lost; l.lost = lost; bankLoss(bank, lost, lost); }
  coEnd(l);
}
// Daily: interest accrues; a loan out CON_DAYS is due: paid from the builder's money, else the bank takes the home, else
// (nothing built) what the builder has is taken and the rest written off.
function conDay() {
  for (const l of S.cl) {
    if (l.closed || !l.con || l.seized) continue;
    if (S.firms[l.f].closed && !(l.bal > 0)) { coEnd(l); continue; }   // a closed builder's promise never drawn: ends
    l.acc += l.bal * l.rate / 36500;
    if (S.day - l.start < CON_DAYS) continue;
    const f = S.firms[l.f];
    if (f.closed) continue;
    if (fLiq(f) - f.pre >= l.bal + Math.round(l.acc)) conRepay(l, f, true);
    else if (conHomes(l).length) conSeize(l);
    else { l.why = "due"; conRepay(l, f, true); }
  }
}
function coPayDay(f) {                                                 // payday: pay what's due
  for (const id of f.cls.slice()) {
    const l = S.cl[id], bank = S.firms[l.bk]; if (l.con || l.due > S.day) continue;
    l.due += 30;
    const int = Math.round(l.bal * l.rate / 1200), pay = Math.min(l.pay, l.bal + int);
    if (fLiq(f) - f.fund - f.pre - f.mBud >= pay) { fPay(f, pay); bank.cash += Math.min(pay, int); bank.res += pay - Math.min(pay, int); l.bal -= pay - Math.min(pay, int); l.missed = 0; if (l.bal <= 0) coEnd(l); }
    else if (++l.missed >= 3) coDefault(f);
  }
}
function coEnd(l) { l.bal = 0; l.closed = true; l.end = S.day; const f = S.firms[l.f]; f.cls = f.cls.filter(id => id !== l.id); }
// The bank collects what a business owes: its cash, then its capital sold secondhand, then writes off the rest.
function coDefault(f, closing) {
  if (coLoanOf(f) <= 0) return;
  if (conLoans(f).some(l => l.h == null)) for (let g = 0; g < 5 && specBuild(f); g++);   // a home on credit built but not yet put up: it is now, so the bank can take it
  for (const l of conLoans(f)) if (!l.seized && conHomes(l).length) conSeize(l);   // its homes on credit go to the bank
  let owed = coLoanOf(f);
  if (owed <= 0) return;
  mCancel(f, f.mBud); fDrawAll(f);
  if (!closing && owed > f.cash) { const v = machFetch(f); if (v > 0) f.cash += sellCapital(f, Math.min(1, (owed - f.cash) / v)); }
  for (const id of f.cls.slice()) {
    const l = S.cl[id], bank = S.firms[l.bk], x = Math.max(0, Math.min(l.bal, f.cash - f.pre));
    f.cash -= x; bank.res += x; l.bal -= x;
    if (l.bal > 0) { const lost = l.bal; coDefRec(l); if (l.con) conSettled(l, lost); S.bb.n++; S.bb.wo += lost / l.amt; S.coDefaults++; S.coWritten += lost; l.lost = lost; l.bal = 0; bankLoss(bank, lost, lost); }
    else if (l.con && l.kDef) conSettled(l, 0);
    coEnd(l);
  }
}
function coDefRec(l) {                                                // a default goes on its kind's record
  if (!l.con) { S.bb.def[l.g]++; l.fd = decayW(); return; }
  if (l.kDef) return; l.kDef = true; const k = conRec(); k.d += l.amt; k.nd++;   // (once a loan: a seized loan can be written off later too)
}
// A construction loan that went bad is settled: what was paid out on it (l.amt) and what was lost go on the loss record.
function conSettled(l, lost) { if (l.kSet) return; l.kSet = true; const k = conRec(); k.dr += l.amt; k.ns++; k.lost += lost; }
/* ---- Secondhand machines ----
   A machine is a machine: a used one does the same work as a new one (wear is counted in the stock, DEP_M). Who buys one is
   a business that wants more machines than it has (capWant at its owners' required yield, counting what it has budgeted
   at the makers: that budget would go on the used ones instead). Each bids what a machine is worth to it (usedBid): no
   more than a new one would cost it, the cheapest maker's price plus its keep (interest at its owners' required yield and
   wear) over the days the makers' queue would make it wait (as buyMachines counts it); with no maker open, what one more
   machine earns it at the middle of its gap (Cobb-Douglas: the marginal product ÷ (yield + wear)). It takes at most its
   gap, and only what its free cash pays for.
   A seller (a business closing, or one whose bank is collecting a defaulted loan) sells to the highest bidders first, all
   at one price: the bid of the last buyer it needs (the most that buyer would pay; any higher and that buyer walks).
   What no business wants is scrapped. The same walk, without trading, says what a business's machines would fetch today
   (machFetch), which is what closing is worth to its owners and what a bank counts as security. */
function usedBids(seller) {
  const ms = openFirms(MFG).filter(m => !(m.darkUntil > S.day)), c0 = ms.length ? ms.reduce((a, m) => cents(m.price) < cents(a.price) ? m : a) : null;
  const pMin = c0 ? cents(c0.price) : 0, outC = c0 ? Math.max(c0.made, c0.stock * ORDER_SHARE) * pMin : 0;
  const waitC = outC > 0 ? S.firms.reduce((a, f) => a + (f.closed ? 0 : f.mBud), 0) / outC : Infinity;
  const pm = S.pmY || kPrices().m, bw = buildWait(), out = [];
  for (const b of S.firms) {
    if (b.closed || b === seller || b.g === BANK || !(IND[b.g].aM > 0) || b.darkUntil > S.day) continue;
    const rev = (b.revY || 0) * 365; if (!(rev > 0) && !(b.yK > 0)) continue;
    const ry = ownReq(b), gap = (capWant(b, ry, rev, bw)[1] + b.mBud) / pm; if (!(gap > 1e-6)) continue;
    const tgt = b.km + gap, mid = pm * tgt / Math.max(1e-9, b.km + gap / 2);   // a machine's worth to it in mid-gap, in today's price of one
    const v = Math.min(pMin > 0 ? pMin * (1 + (ry + DEP_M) * Math.min(waitC, 1e6) / 365) : Infinity, mid);
    const q = Math.min(gap, Math.max(0, fLiq(b) - b.pre - (b.fund || 0)) / v);
    if (v > 0 && isFinite(v) && q > 1e-6) out.push({ b, v, q });
  }
  return out.sort((x, y) => y.v - x.v || x.b.id - y.b.id);
}
// The walk: `units` sold down the bids; the price is the last buyer's bid. Returns { p (cents a machine), fills [{b, u}] }.
function usedClear(bids, units) {
  const fills = []; let left = units, p = 0;
  for (const x of bids) { if (left <= 1e-9) break; const u = Math.min(left, x.q); fills.push({ b: x.b, u }); left -= u; p = x.v; }
  return { p, fills };
}
// What f's machines (or `units` of them) would fetch today (cents). Worked out once a day per business.
function machFetch(f, units = f.km) {
  if (!(units > 0)) return 0;
  if (units === f.km && f.mfD === S.day) return f.mf;
  if (!S.ubD || S.ubD.day !== S.day) S.ubD = { day: S.day, all: usedBids(null) };
  const { p, fills } = usedClear(S.ubD.all.filter(x => x.b !== f), units), v = p * fills.reduce((a, x) => a + x.u, 0);
  if (units === f.km) { f.mfD = S.day; f.mf = v; }
  return v;
}
// What closing would fetch its owners besides its cash: the property it owns at what business property sells for (propVal)
// and its machines sold secondhand.
const closeFetch = f => f.closed ? 0 : ownedProp(f) + machFetch(f);
// What `amt` cents of new kit for trade g would fetch if it had to be sold: its buildings' share at what business property
// sells for against its cost (S.mkt.bq), its machines' share secondhand today.
const newKitFetch = (g, amt) => { const sb = IND[g].aB + IND[g].aM > 0 ? capShare(g) : 0, pm = S.pmY || kPrices().m;
  return amt > 0 ? amt * sb * Math.min(1, S.mkt.bq || 1) + machFetch({ km: 0, id: -1 }, amt * (1 - sb) / pm) : 0; };
// Sells `share` of f's machines secondhand (see above). Returns the cents raised; what nobody buys stays with f.
function sellCapital(f, share) {                                       // machines only: buildings stay on their lots (see closeProps)
  const units = f.km * share; if (!(units > 0)) return 0;
  const { p, fills } = usedClear(usedBids(f), units); if (!(p > 0)) return 0;
  let raised = 0;
  for (const { b, u } of fills) {
    const pay = Math.min(Math.floor(u * p), Math.max(0, Math.floor(fLiq(b) - b.pre - (b.fund || 0)))); if (!(pay > 0)) continue;
    const got = pay / p, fromBud = Math.min(b.mBud, pay);
    if (fromBud > 0) { b.mBud -= fromBud; S.mSpD = (S.mSpD || 0) + fromBud; }   // its machine budget went on these instead
    fPay(b, pay); raised += pay; S.kSold += pay; S.kSoldU = (S.kSoldU || 0) + got; S.kSoldN = (S.kSoldN || 0) + got * kPrices().m;
    b.km += got; f.km -= got; b.mfD = -1;
  }
  f.mfD = -1; S.ubD = null;
  return raised;
}
// Closing: its machines are sold secondhand to businesses that want them, the rest scrapped (its buildings and land: closeProps); the proceeds repay company loans
// first (anything still owed is written off) and the rest goes to the owners with its cash.
const bizHeir = f => { const o = f.owners.find(o => !S.cit[o.ci].dead || (S.cit[o.ci].fund && S.cit[o.ci].open)); return o ? o.ci : S.live.filter(c => !isMinor(c)).sort((a, b) => b.cash + b.dep - a.cash - a.dep || a.id - b.id)[0].id - 1; };   // its biggest living owner (not the retirement funds' pool)
function closeCapital(f, heir = bizHeir(f)) {
  for (const o of f.bo) S.firms[o.f].onB = Math.max(0, S.firms[o.f].onB - o.u);
  f.bo = []; f.pre = 0; mCancel(f, f.mBud);                                    // a builder that closes never builds what it was paid for
  f.cash += sellCapital(f, 1);
  S.kScrap += capValM(f); f.km = 0; f.onB = 0;
  closeProps(f, heir);                                                 // its buildings and land: see closeProps
  coDefault(f, true);
}
/* ---- Business property (see DECISIONS "Business real estate") ----
   Every business but a bank stands on one or more lots of the town map, the same lots homes use (a lot holds a home or a
   business building, never both). S.lots[i].biz = { u: building units on it (a standard home's building = 1; it wears
   DEP_B a year), of: the business that owns it (-1: none), oc: the citizen who owns it (-1: none), occ: the business using
   it (-1: empty), rent, due, owed (its lease, monthly, paid a month ahead like a home's; a tenant two months behind is evicted), rentAsk and vac (asking rent and
   the day it emptied), sale: { ask, since } }. A business's buildings in use (f.kb, what production counts) = the units on
   the lots it occupies, owned or leased; its books count the property it owns at propVal. A lot holds about LOT_U units:
   an owner that fills its lot buys another (the cheapest free lot: nothing in the sim makes shoppers favour the town
   centre, so a business gains nothing by paying for central land).
   Values (Nathan, 2026-12-02): a business property with a building is valued from comparable
   business-property sales: its replacement cost (the building at today's building cost, on an empty lot at the going
   empty-lot price, lotValue) × the recent sales' average of price ÷ replacement cost (S.mkt.bq; no sales: 1, i.e. the
   replacement cost, since business buildings are capital). A bare business lot is valued like any empty lot. */
const LOT_U = 4, BIZ_GRACE = 30, BIZ_LIST = 60, BIZ_CONVERT = 365, BIZ_ADD = 0.5, BIZ_EMPTY_U = 0.05, BIZ_RENT_MAX = 0.25;
const bizLotIdx = () => { const a = []; for (let i = 0; i < S.lots.length; i++) if (S.lots[i].biz) a.push(i); return a; };
const propRepl = lot => S.lots[lot].biz.u * S.mkt.bld + lotValue(lot);   // replacement cost: build it again on an empty lot bought at the going price
const propVal = lot => S.lots[lot].biz.u < BIZ_EMPTY_U ? propRepl(lot) : propRepl(lot) * S.mkt.bq;   // cents
// Market rent: what an owner needs to earn the investors' required yield on its value and cover the building's wear.
const bizRentMkt = lot => Math.max(1, Math.round(propVal(lot) * (reqYield() + DEP_B * Math.min(1, S.lots[lot].biz.u * S.mkt.bld / Math.max(1, propVal(lot)))) / 12));
const propOwner = P => P.of >= 0 ? S.firms[P.of] : P.oc >= 0 ? S.cit[P.oc] : null;
const propOwnerName = P => P.of >= 0 ? S.firms[P.of].name : P.oc >= 0 ? S.cit[P.oc].name : null;
const freeCash = f => Math.max(0, fLiq(f) - f.pre - f.mBud - (f.fund || 0));   // till, then savings (as far as its bank can pay)
function tenure(f) { let o = 0, l = 0; for (const L of S.lots) if (L.biz && L.biz.occ === f.id) { if (L.biz.of === f.id) o++; else l++; } return o && l ? "Both" : o ? "Owned" : l ? "Leased" : null; }
const hasSpace = f => S.lots.some(L => L.biz && L.biz.occ === f.id);
const ownedU = f => S.lots.reduce((a, L) => a + (L.biz && L.biz.of === f.id ? L.biz.u : 0), 0);
const ownedProp = f => S.lots.reduce((a, L, i) => a + (L.biz && L.biz.of === f.id ? propVal(i) : 0), 0);
const bizRentOf = f => S.lots.reduce((a, L) => a + (L.biz && L.biz.occ === f.id && L.biz.of !== f.id ? L.biz.rent : 0), 0);   // monthly rent it pays
const propsOfC = c => FRZ ? (frozenIx().props.get(c.id - 1) || []).reduce((a, i) => a + propVal(i), 0) : S.lots.reduce((a, L, i) => a + (L.biz && L.biz.oc === c.id - 1 ? propVal(i) : 0), 0);   // business property a citizen owns
function syncKb(f) { let k = 0; for (const L of S.lots) if (L.biz && L.biz.occ === f.id) k += L.biz.u; f.kb = k; }
function syncAllKb() { for (const f of S.firms) if (!f.closed) f.kb = 0; for (const L of S.lots) if (L.biz && L.biz.occ >= 0) S.firms[L.biz.occ].kb += L.biz.u; }
const newProp = (u, of, oc, occ) => ({ u, of, oc, occ, rent: 0, due: 0, owed: 0, rentAsk: 0, vac: occ >= 0 ? -1 : S.day, sale: null });
// The cheapest lot nobody uses (no home, no business, not held by a citizen after a fire, no rebuild on order).
function cheapLot() {
  const used = new Set(liveHouses().map(h => h.lot)); let best = -1;
  S.lots.forEach((L, i) => { if (!L.biz && !used.has(i) && L.own < 0 && !L.ord && !L.held && (best < 0 || lotValue(i) < lotValue(best))) best = i; });
  return best;
}
/* ---- Location (Nathan, 2026-12-11: businesses value land by how close it is to occupied homes; edge lots are worth less;
   how much depends on the trade: restaurants get more in-person traffic than utilities) ----
   Shoppers weigh the trip: they buy from the seller whose price plus trip is lowest. The trip is the distance from their
   home to the business's lot by the streets (lotGap: the off-peak drive, in lots at side-street speed; see Streets) × TRIP_K of
   the price a lot × how much the trade relies on customers coming in person (walkOf: restaurants, entertainment 1,
   groceries 0.8, doctors and classes 0.6, household goods 0.5, rides 0.3; utilities, repairs, builders and banks 0: they come
   to you or don't sell in shops). The trip is time, not money: they pay the price. Whether they buy at all is unchanged.
   So a business nearer the homes wins the customers it would otherwise lose to a slightly cheaper rival farther away.
   What a lot is worth to a business (locValY, cents a year): the trips it saves its customers against the farthest lot from
   the town's occupied homes, at its trade's yearly sales per business: walk × TRIP_K × sales × (S.mdMax − S.md[lot]), where
   S.md is a lot's mean trip to every occupied home (locDay, once a day). It picks land, a building to lease or one to
   buy on its cost less that a month (siteLot, spaceOptions, tenantAlt); an empty lot is worth at least what the trade
   that values it most would pay for it, that value capitalised at the required yield (lotValues). */
const TRIP_K = 0.01, WALK = { farm: 0.8, health: 0.6, transit: 0.3, rest: 1, mfg: 0.5, edu: 0.6, ent: 1 };
const walkOf = g => WALK[IND[g].id] || 0;
// Trips go by the streets (Nathan, 2026-12-11: "fold it into traffic"): a trip's length is its time off-peak, by car at
// the speed limits (worn roads slower), counted in lots at side-street speed (so a lot of side street is 1, as before).
const lotGap = (a, b) => { if (a === b) return 0; const T = stTables(), A = lotNode(a), Bn = lotNode(b); return A.d + Bn.d + V_SIDE * T.free[A.n * T.N + Bn.n]; };
function locDay() {
  if (S.locD === S.day && S.md) return;
  S.locD = S.day;
  const hl = liveHouses().filter(h => h.occ >= 0).map(h => h.lot);
  // (each lot's mean trip to the homes, by the streets: its own way to its corner plus its corner's mean, worked out per corner)
  const T = stTables(), M = new Float64Array(T.N); for (const j of hl) { const B = lotNode(j); for (let n = 0; n < T.N; n++) M[n] += B.d + V_SIDE * T.free[n * T.N + B.n]; }
  S.md = S.lots.map((L, i) => { if (!hl.length) return 0; const A = lotNode(i); return A.d + M[A.n] / hl.length; });
  S.mdMax = Math.max(0, ...S.md);
  const sy = IND.map(() => [0, 0]); for (const f of openFirms()) { sy[f.g][0] += (f.revY || 0) * 365; sy[f.g][1]++; }
  S.salesY = sy.map(([a, n]) => n ? a / n : 0);                        // yearly sales per open business, by trade (cents)
  S.nSell = sy.map(([, n]) => n);
  S.flot = new Map();
}
// The lot a business works from (its biggest; -1: none, e.g. a bank).
function firmLot(f) {
  locDay(); const k = S.flot.get(f.id); if (k != null && (k < 0 || (S.lots[k].biz && S.lots[k].biz.occ === f.id))) return k;
  let best = -1; S.lots.forEach((L, i) => { if (L.biz && L.biz.occ === f.id && (best < 0 || L.biz.u > S.lots[best].biz.u)) best = i; });
  S.flot.set(f.id, best); return best;
}
const homeLotOf = c => { const h = dwelling(c); return h >= 0 && S.houses[h] && !S.houses[h].gone ? S.houses[h].lot : -1; };
// Only against rivals: a business alone in its trade keeps its customers wherever it is. With n sellers (counting itself)
// the share of sales a location can win or lose is taken as 1 − 1/n.
const rivalF = g => { const n = Math.max(1, (S.nSell && S.nSell[g]) || 0); return 1 - 1 / (n + 1); };
const locValY = (g, i) => { const w = walkOf(g); if (!w || i < 0) return 0; locDay(); return w * TRIP_K * rivalF(g) * (S.salesY[g] || 0) * Math.max(0, S.mdMax - S.md[i]); };
// The free lot where its location is worth most to trade g over the lot's price (no in-person trade: the cheapest).
function siteLot(g, who = null) {
  if (!walkOf(g)) return cheapLot();
  const used = new Set(liveHouses().map(h => h.lot)), ry = Math.max(0.01, reqYield()); let best = -1, bv = -Infinity;
  locDay(); const K = walkOf(g) * TRIP_K * rivalF(g) * (S.salesY[g] || 0), md = S.md, mx = S.mdMax, lv = S.lotV, lots = S.lots;   // (locValY, written out)
  // (the founder's or business's feel for each lot: Randomness in choices; who: the one choosing, if known)
  for (let i = 0; i < lots.length; i++) { const L = lots[i]; if (L.biz || L.own >= 0 || L.ord || L.held || used.has(i)) continue; const v = K * Math.max(0, mx - md[i]) / ry * (who ? feel(who, NZ.site, i) : 1) - lv[i] * (who ? feel(who, NZ.site, 1e5 + i) : 1); if (v > bv) { bv = v; best = i; } }
  return best;
}
/* ---- Streets, traffic and getting to work (Nathan, 2026-12-11: "add cars, streets, intersections, traffic, actual
   driving, and a single transit line ... the roads are privately owned and every road is a toll road. People have to
   drive to work, working hours vary slightly but are common enough to still cause traffic") ----
   The streets: a grid of intersections every BLK lots each way (the map's blocks), joined by street segments. A few
   lines are main roads (faster, more cars a minute); the rest side streets. A lot reaches the street at its block's
   nearest corner (its own driveway and kerb: no toll). A lot is LOT_M metres across.
   Each segment belongs to a citizen (at the start, spread among the adults) and charges a toll a car (cents), which its
   owner sets (streetWeek). Drivers pay it, from cash then savings, as they turn onto it.
   Getting to work, each weekday: every working adult with a home goes from their home's lot to their workplace's lot
   (a bank, which has no lot, works from the town centre) and back. Each business starts its shift at its own time
   (shiftOf: 7:00 to 9:30 in 15-minute steps) and works WORK_MIN minutes. Each commuter walks, rides the transit line
   or drives (a car of their own), whichever costs them least that day: money, plus their time at VOT of their own
   hourly pay (time spent travelling is time not paid or rested). A driver leaves home as late as yesterday's drive
   lets them arrive on time, plus a few minutes' margin of their own, and takes the route that costs them least at
   yesterday's times and today's tolls.
   Traffic, minute by minute: each segment passes at most cap cars a minute each way (its intersection's turns and
   lights); a car takes at least its length at the speed limit (slower on a worn road), and queues behind the cars ahead
   when more arrive than it can pass. Cars move through the network in time order (a queue at every segment), so the
   morning and evening peaks, where shifts start and end together, are slower than the rest of the day. */
const BLK = 5, LOT_M = 200, V_SIDE = 2.5, V_MAIN = 4, V_WALK = 0.4, CAP_SIDE = 4, CAP_MAIN = 10;   // lots a minute: 30 km/h, 50 km/h, walking 5 km/h; cars a minute each way (stop signs, lights)
const ST_MAIN_X = [10, 25, 40], ST_MAIN_Y = [10, 25];   // main roads (lot lines)
const WORK_MIN = 510, SHIFT0 = 420, SHIFT_STEP = 15, SHIFT_N = 11, VOT = 0.5, TT_KEEP = 0.8, TOLL0 = 25;
const stNode = (i, j) => j * S.st.NX + i;
function streetsInit() {
  const NX = Math.floor(MAP_W / BLK) + 1, NY = Math.ceil(MAP_H / BLK) + 1, seg = [], adj = Array.from({ length: NX * NY }, () => []);
  S.st = { NX, NY, seg, adj };
  const add = (a, b, len, main) => {
    const s = { id: seg.length, a, b, len, main, v: main ? V_MAIN : V_SIDE, cap: main ? CAP_MAIN : CAP_SIDE, oc: -1, toll: TOLL0,
      cond: 100, tt: [0, 0], q: [0, 0], n: [0, 0], ns: [0, 0], cars: 0, wk: { cars: 0, rev: 0 }, last: null, dir: 1 };
    s.tt = [s.len / s.v, s.len / s.v]; seg.push(s); adj[a].push([s.id, b, 0]); adj[b].push([s.id, a, 1]);
  };
  for (let j = 0; j < NY; j++) for (let i = 0; i + 1 < NX; i++) add(stNode(i, j), stNode(i + 1, j), BLK, ST_MAIN_Y.includes(j * BLK));
  for (let i = 0; i < NX; i++) for (let j = 0; j + 1 < NY; j++) add(stNode(i, j), stNode(i, j + 1), BLK * 1.5, ST_MAIN_X.includes(i * BLK));
}
// Day 0: each segment to an adult, in turn from a shuffled list (as homes and stakes are spread).
function streetsOwners(rng) {
  const ad = S.cit.filter(c => !isMinor(c)).map(c => c.id - 1), ord = shuffledOrder(ad.length, rng);
  S.st.seg.forEach((s, k) => { s.oc = ad[ord[k % ord.length]]; });
}
// The corner of its block a lot reaches the streets at, and how far it is (lots, the y-scale of the map).
function lotNode(lot) {
  const x = lot % MAP_W + 0.5, y = Math.floor(lot / MAP_W) + 0.5, i = Math.min(S.st.NX - 1, Math.round(x / BLK)), j = Math.min(S.st.NY - 1, Math.round(y / BLK));
  return { n: stNode(i, j), d: Math.abs(x - i * BLK) + Math.abs(y - j * BLK) * 1.5 };
}
const nodeXY = n => [n % S.st.NX * BLK, Math.floor(n / S.st.NX) * BLK];
const roadCondF = s => 0.5 + 0.5 * s.cond / 100;                            // a worn road is slower: half speed at condition 0
const segFree = s => s.len / (s.v * roadCondF(s));
// Cheapest route from node o for someone whose minute costs vm cents: Dijkstra on yesterday's minutes (s.tt) plus
// tolls. Returns { cost, prev } (prev[n]: [seg, dir, from]).
function stRoutes(o, vm, useTt = true, tollW = 1) {
  const N = S.st.adj.length, cost = new Array(N).fill(Infinity), prev = new Array(N).fill(null), done = new Uint8Array(N);
  cost[o] = 0; const H = [[0, o]];
  while (H.length) {
    const [bu, u] = heapPop(H); if (done[u]) continue; done[u] = 1;
    for (const [sid, w, d] of S.st.adj[u]) { const s = S.st.seg[sid], c = bu + (useTt ? s.tt[d] : segFree(s)) * vm + tollW * s.toll; if (c < cost[w]) { cost[w] = c; prev[w] = [sid, d, u]; heapPush(H, [c, w]); } }
  }
  return { cost, prev };
}
function stPath(R, t) { const p = []; for (let n = t; R.prev[n]; n = R.prev[n][2]) p.push(R.prev[n]); return p.reverse(); }   // [[seg, dir, from], ...]
const pathMin = p => p.reduce((a, [sid, d]) => a + S.st.seg[sid].tt[d], 0);
const pathToll = p => p.reduce((a, [sid]) => a + S.st.seg[sid].toll, 0);
// A business's shift start (minutes after midnight), fixed for it: 7:00 to 9:30, most around 8:00-8:45.
function shiftOf(f) {
  if (f.shift == null) { let x = Math.imul(f.id + 1, 0x9e3779b1); x = Math.imul(x ^ (x >>> 15), 0x85ebca6b); x ^= x >>> 13; const u = (x >>> 0) / 4294967296, v = ((Math.imul(x, 0xc2b2ae35) >>> 0) / 4294967296);
    f.shift = SHIFT0 + SHIFT_STEP * Math.min(SHIFT_N - 1, Math.floor((u + v) / 2 * SHIFT_N)); }   // (the mean of two draws: the middle times commonest)
  return f.shift;
}
const workLot = c => { const f = S.firms[c.job], l = firmLot(f); return l >= 0 ? l : Math.round(TOWN_CY) * MAP_W + Math.round(TOWN_CX); };
const votMin = c => (c.job >= 0 ? hourly(c, S.firms[c.job]) : 0) * VOT / 60;   // what a minute of their time is worth to them (cents)
// A small binary heap of [time, key] events, earliest first (ties by key: the same order every run).
function heapPush(H, e) { H.push(e); let i = H.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (H[p][0] < e[0] || (H[p][0] === e[0] && H[p][1] <= e[1])) break; H[i] = H[p]; i = p; } H[i] = e; }
function heapPop(H) { const top = H[0], e = H.pop(); if (H.length) { let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i;
  const lt = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]); let best = e;
  if (l < H.length && lt(H[l], best)) { m = l; best = H[l]; } if (r < H.length && lt(H[r], best)) { m = r; best = H[r]; }
  if (m === i) break; H[i] = H[m]; i = m; } H[i] = e; } return top; }
// One peak's driving: trips [{c, t0, path}] (t0: minutes after midnight leaving the first node). Each car goes segment by
// segment in time order; returns each trip's arrival at its last node (trip.t1). Tolls are paid on entering a segment.
function stDrive(trips) {
  const H = [], seg = S.st.seg;
  for (const s of seg) { s.q[0] = s.q[1] = -Infinity; }
  trips.forEach((tr, k) => { tr.k = 0; tr.t = tr.t0; tr.ts = []; if (tr.path.length) heapPush(H, [tr.t0, k]); else tr.t1 = tr.t0; });
  while (H.length) {
    const [t, k] = heapPop(H), tr = trips[k], [sid, d] = tr.path[tr.k], s = seg[sid];
    if (s.toll > 0) { const o = S.cit[s.oc]; if (o && payOut(tr.c, s.toll)) { o.cash += s.toll; addInc(o, s.toll); s.wk.rev += s.toll; tr.c.spent += s.toll; addOut(s.toll); } }
    const out = Math.max(t + segFree(s), s.q[d] + 1 / s.cap); s.q[d] = out; tr.ts.push(t);
    s.n[d]++; s.ns[d] += out - t; s.cars++; s.wk.cars++; s.cond = Math.max(0, s.cond - ROAD_CAR);
    tr.k++; if (tr.k < tr.path.length) heapPush(H, [out, k]); else tr.t1 = out;
  }
}
/* The transit line (Nathan, 2026-12-11: "a single transit line around the city that is privately owned"; it replaces
   the Transit trade): buses round a loop of main roads, both ways, stopping at every intersection on it, every TR_H
   minutes, in the same traffic as the cars (yesterday's minutes on each segment, plus TR_DWELL at each stop). Its
   owner is the one Transit business; a ride is one unit of its output, at its price (it prices like any business). A
   rider walks to the nearest stop, waits half a headway, rides, and walks on. When the day's rides are sold out, the
   rest walk (each counts as a ride it turned away). Nobody can open a second line. */
const TR_LOOP = [[10, 10], [40, 10], [40, 25], [10, 25]], TR_H = 10, TR_DWELL = 0.5, TRN = 4;
function trLoop() {
  if (S.st.loop) return S.st.loop;
  const L = [];   // [node, seg to next, dir]
  for (let k = 0; k < TR_LOOP.length; k++) {
    const [x0, y0] = TR_LOOP[k], [x1, y1] = TR_LOOP[(k + 1) % TR_LOOP.length], dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
    for (let x = x0, y = y0; x !== x1 || y !== y1; x += dx * BLK, y += dy * BLK) {
      const a = stNode(x / BLK, y / BLK), b = stNode((x + dx * BLK) / BLK, (y + dy * BLK) / BLK), e = S.st.adj[a].find(([, w]) => w === b);
      L.push([a, e[0], e[2]]);
    }
  }
  return S.st.loop = L;
}
// Minutes by bus between loop positions i and j, the quicker way round (yesterday's traffic, both directions).
function trRide(i, j) {
  const L = trLoop(), n = L.length; if (i === j) return 0;
  let f = 0; for (let k = i; k !== j; k = (k + 1) % n) f += S.st.seg[L[k][1]].tt[L[k][2]] + TR_DWELL;
  let b = 0; for (let k = i; k !== j; k = (k - 1 + n) % n) { const p = L[(k - 1 + n) % n]; b += S.st.seg[p[1]].tt[1 - p[2]] + TR_DWELL; }
  return Math.min(f, b);
}
// The nearest stop to a lot, on foot: [loop position, walking lots].
function trStop(lot) {
  const L = trLoop(), x = lot % MAP_W + 0.5, y = Math.floor(lot / MAP_W) + 0.5; let best = 0, bd = Infinity;
  L.forEach(([n], k) => { const [nx, ny] = nodeXY(n), d = Math.abs(x - nx) + Math.abs(y - ny) * 1.5; if (d < bd) { bd = d; best = k; } });
  return [best, bd];
}
const lotWalk = (a, b) => Math.abs(a % MAP_W - b % MAP_W) + Math.abs(Math.floor(a / MAP_W) - Math.floor(b / MAP_W)) * 1.5;   // lots on foot, along the streets
const trLine = () => openFirms(TRN).filter(f => !(f.darkUntil > S.day)).sort((a, b) => a.price - b.price || a.id - b.id)[0] || null;
// A ride, bought from the line: false if sold out (it counts a ride turned away) or they can't pay.
function trRideBuy(c, f) {
  if (!(f.stock >= 1)) { f.short++; f.lost += 1; return false; }
  const p = cents(f.price); if (!payOut(c, p)) return false;
  f.cash += p; f.totalSales += p; f.stock -= 1; f.sold++; c.spent += p; addOut(p); S.sp += p; S.gdpD.cons += p;
  return true;
}
/* Cars. A car is bought from a car maker (Car making) and lasts CAR_LIFE years. Driving uses its charge and wears it:
   each km adds CHG_KM to its owner's want for Charging (a unit is 10 kWh, about 55 km) and AREP_KM to their want for
   Car repair, both bought like any other good (Charging an essential). A car whose charge has run out (want at
   CHG_FLAT) or that has broken down (repairs wanted at AREP_DOWN) stays home until it is charged or repaired.
   What a km costs a driver when they choose how to get to work: those two at today's prices. At the start
   CAR_SHARE0 of working adults have a car, of any age.
   Buying one: on their look days (as for investing), someone without a car who would drive to work if they had one
   weighs what it saves them a month (the cheapest other way, less driving, over 21.7 working days) against what owning
   it costs a month (its price × (what their savings earn + 1 ÷ its life) ÷ 12), and buys if it saves more, from the
   cheapest car maker with a car in stock, paying from cash and savings while keeping two months of their costs. No car
   in stock: each car maker they could have paid counts them as a sale it turned away. */
const CAR_LIFE = 15, CAR_SHARE0 = 0.6, CHG_KM = 0.9, AREP_KM = 0.04, CHG_FLAT = 120, AREP_DOWN = 150;
const carKm = lots => lots * LOT_M / 1000;
const carOk = c => c.car && c.want[CHG] < CHG_FLAT && c.want[AREP] < AREP_DOWN;
const kmCost = () => (cents(indPrice(CHG)) * CHG_KM + cents(indPrice(AREP)) * AREP_KM) / RELIEF;   // cents a km: charge and wear
function carBuy(c, essDay) {
  const fs = openFirms(CARS).filter(f => !(f.darkUntil > S.day)), keep = 60 * essDay + 2 * housingCost(c);
  const could = fs.filter(f => cashAvail(c) - cents(f.price) >= keep);
  const f = could.filter(x => x.stock >= 1).sort((a, b) => a.price - b.price || a.id - b.id)[0];
  if (!f) { for (const x of could) { x.short++; x.lost += 1 / could.length; } c.want[CARS] = 100; return false; }
  const p = cents(f.price); if (!payOut(c, p)) return false;
  f.cash += p; f.totalSales += p; f.stock -= 1; f.sold++; c.spent += p; addOut(p); S.sp += p; S.gdpD.cons += p;
  c.car = { age: 0, km: 0, bought: S.day, p }; c.want[CARS] = 0; S.carsSold = (S.carsSold || 0) + 1;
  return true;
}
// A charging station draws the power it sells (IND inp) from Utilities as it charges a car: the cheapest with that
// much power left today, paid out of the sale. With no power to be had it can't sell.
function powerFor(g) { const x = IND[g].inp; if (!x) return null; let u = null; for (const v of openFirms(x.g)) if (!(v.darkUntil > S.day) && v.stock >= x.q && (!u || v.price < u.price || (v.price === u.price && v.id < u.id))) u = v; return u; }
function powerPay(f, u) { const q = IND[f.g].inp.q, pay = Math.min(f.cash, Math.round(q * cents(u.price))); f.cash -= pay; u.cash += pay; u.totalSales += pay; u.stock -= q; u.sold += q; }
// Every weekday: who goes to work how, the morning and evening drives, the riders, and what it cost them.
function commuteDay(essDay) {
  if (!S.st) return;
  for (const c of S.live) if (c.car) { c.car.age++; if (c.car.age > CAR_LIFE * 365) c.car = null; }   // scrapped
  for (const s of S.st.seg) s.cond = Math.max(0, s.cond - ROAD_DAY);
  if (S.day % 7 >= 5) { if (S.cm) S.cm.weekend = true; return; }      // the weekend: nobody commutes (the map keeps Friday's drives)
  const line = trLine(), am = [], pm = [], st = { walk: 0, bus: 0, car: 0, busNo: 0, min: 0, n: 0, late: 0 };
  const routes = new Map();   // (origin node, minute value) -> routes, shared by commuters alike
  // (Drivers whose time is worth within ~10% of each other pick routes alike: routes are worked out per 10% band.)
  const routeFrom = (n, vm) => { const b = Math.round(Math.log(Math.max(1, vm)) / Math.log(1.1)), k = n + ":" + b; let R = routes.get(k); if (!R) { R = stRoutes(n, Math.pow(1.1, b)); routes.set(k, R); } return R; };
  for (const c of S.live) {
    if (!inWorkforce(c) || c.job < 0) continue;
    const hl = homeLotOf(c); if (hl < 0) continue;
    const wl = workLot(c); if (wl === hl) continue;
    const f = S.firms[c.job], vm = votMin(c), sh = shiftOf(f);
    const walkMin = lotWalk(hl, wl) / V_WALK, opts = [["walk", walkMin * vm, walkMin]];
    let sa = null, sb = null;
    if (line) { sa = trStop(hl); sb = trStop(wl);
      if (sa[0] !== sb[0]) { const m = (sa[1] + sb[1]) / V_WALK + TR_H / 2 + trRide(sa[0], sb[0]); opts.push(["bus", m * vm + cents(line.price), m]); } }
    let ha = null, wa = null, P = null;
    const carOpt = () => { ha = lotNode(hl); wa = lotNode(wl); P = stPath(routeFrom(ha.n, vm), wa.n);
      const m = (ha.d + wa.d) / V_SIDE + pathMin(P), km = carKm(ha.d + wa.d + P.reduce((a, [sid]) => a + S.st.seg[sid].len, 0));
      return ["car", m * vm + pathToll(P) + km * kmCost(), m, km]; };
    if (carOk(c)) opts.push(carOpt());
    else if (!c.car && mmDraw(c, 6) < lookChance(c)) {   // no car: would one pay?
      const best = opts.reduce((a, b) => b[1] < a[1] ? b : a), co = carOpt(), rho = Math.max(0, (S.firms[c.bk]?.sav || 0) / 100);
      const p = Math.min(...openFirms(CARS).map(x => cents(x.price)));
      if (isFinite(p) && 2 * (best[1] - co[1]) * 21.7 * feel(c, NZ.car) > p * (rho + 1 / CAR_LIFE) / 12 && carBuy(c, essDay)) opts.push(co);
    }
    const MI = { walk: 1, bus: 2, car: 3 }, fc = x => x[1] * feel(c, NZ.commute, MI[x[0]]);   // (Randomness in choices: some like driving, some days the bus)
    const o = opts.reduce((a, b) => fc(b) < fc(a) ? b : a);
    c.mode = o[0]; st.n++;
    if (o[0] === "walk") { st.walk++; st.min += 2 * o[2]; c.cmin = 2 * o[2]; continue; }
    if (o[0] === "bus") {   // a ride each way; sold out: they walk
      const ok1 = trRideBuy(c, line), ok2 = ok1 && trRideBuy(c, line);
      if (ok1 && ok2) { st.bus++; st.min += 2 * o[2]; c.cmin = 2 * o[2]; } else { c.mode = "walk"; st.walk++; st.busNo++; st.min += 2 * walkMin; c.cmin = 2 * walkMin; }
      continue;
    }
    st.car++;
    const exp = c.drMin ?? o[2] / 2, margin = 3 + 7 * mmDraw(c, 5), lv = sh - exp - margin;
    const tAm = { c, t0: lv + ha.d / V_SIDE, path: P, km: o[3], acc: (ha.d + wa.d) / V_SIDE, wacc: wa.d / V_SIDE, sh };
    const tPm = { c, t0: sh + WORK_MIN + wa.d / V_SIDE, path: stPath(routeFrom(wa.n, vm), ha.n), acc: (ha.d + wa.d) / V_SIDE };
    am.push(tAm); pm.push(tPm);
  }
  stDrive(am); stDrive(pm);
  for (const t of am) { const km = 2 * t.km; t.c.car.km += km; t.c.want[CHG] = Math.min(200, t.c.want[CHG] + km * CHG_KM); t.c.want[AREP] = Math.min(200, t.c.want[AREP] + km * AREP_KM);
    const m = t.t1 - t.t0 + t.acc; t.c.drMin = t.c.drMin == null ? m : 0.7 * t.c.drMin + 0.3 * m;
    if (t.t1 + t.wacc > t.sh) st.late++; st.min += m; }
  for (const t of pm) { st.min += t.t1 - t.t0 + t.acc; t.c.cmin = (t.c.drMin || 0) + t.t1 - t.t0 + t.acc; }
  for (const s of S.st.seg) for (const d of [0, 1]) { const v = s.n[d] ? s.ns[d] / s.n[d] : segFree(s); s.tt[d] = TT_KEEP * s.tt[d] + (1 - TT_KEEP) * v; s.n[d] = 0; s.ns[d] = 0; }
  S.cm = { ...st, am: am.map(t => ({ ci: t.c.id - 1, t0: t.t0, t1: t.t1, ts: t.ts.concat([t.t1]), path: t.path.map(([sid, d]) => sid * 2 + d) })) };   // (the morning's drives, for the map)
}
/* Once a week for each segment (on its own weekday), its owner:
   - sets its toll: a step in the direction that raised the week's takings last time, and back when they fell (as a
     business tests its price);
   - keeps it up: a road wears with time (ROAD_DAY a day) and with every car (ROAD_CAR), and a worn road is slower
     (half speed at condition 0), so fewer drivers choose it. Below ROAD_FIX its owner buys road work from Home repair
     (a unit restores ROAD_PTS a block of road), up to as good as new, spending at most the week's takings and keeping
     a month of their own costs;
   - sells it, if someone values it more: what a segment is worth is its takings less its upkeep a year (a ~half-year
     average), at the required yield; each person reads that through their own view of it (segView: spread as views of
     shares are, but fixed for each person and street). The
     looking investor (on their look day, with the money free to invest) who values it most buys it, at the midpoint of
     the two values, when theirs is above its owner's. */
const ROAD_DAY = 0.01, ROAD_CAR = 0.0005, ROAD_FIX = 85, ROAD_PTS = 2, ST_NET_KEEP = 0.96;
// (A view of a street is a person's own and doesn't drift, unlike views of shares: a street changes hands when it meets
// someone who values it more, not every month.)
const segView = (c, s) => { let x = Math.imul(c.id, 0x2c1b3c6d) ^ Math.imul(s.id + 1, 0x297a2d39); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x ^= x >>> 16; return Math.exp(((x >>> 0) / 4294967296 - 0.5) * 2 * OPINION_SD * Math.sqrt(3)); };
const segValue = s => Math.max(0, (s.netY || 0) / Math.max(0.01, reqYield()));
function roadWork(s, o, budget, essDay) {
  let spent = 0; const pts = ROAD_PTS * BLK / s.len;
  while (s.cond < 100 - 1e-9) {
    let f = null; for (const x of openFirms(REP)) if (!(x.darkUntil > S.day) && x.stock >= 1 && (!f || x.price < f.price || (x.price === f.price && x.id < f.id))) f = x;
    if (!f) break;
    const p = cents(f.price); if (spent + p > budget || cashAvail(o) - p < 30 * essDay || !payOut(o, p)) break;
    f.cash += p; f.totalSales += p; f.stock -= 1; f.sold++; o.spent += p; addOut(p); S.sp += p; S.gdpD.rep += p;
    s.cond = Math.min(100, s.cond + pts); spent += p;
  }
  return spent;
}
function streetWeek(essDay) {
  if (!S.st) return;
  for (const s of S.st.seg) {
    if ((S.day + s.id) % 7) continue;
    { const o = S.cit[s.oc]; if (!o || o.dead) s.oc = heirOf(s.oc); }
    const o = S.cit[s.oc], rev = s.wk.rev;
    // Revenue fell: the last step was the wrong way. Nothing earned: no cars at all, cut the toll; cars that paid nothing
    // (a free street), try charging. (Unearned, a toll never rises by itself: same $0 either way.)
    if (rev === 0) s.dir = s.wk.cars > 0 && s.toll === 0 ? 1 : -1; else if (s.last && rev < s.last.rev) s.dir = -s.dir;
    s.last = { rev, cars: s.wk.cars, toll: s.toll }; s.wk = { cars: 0, rev: 0 };
    s.toll = Math.max(0, s.toll + s.dir * Math.max(5, Math.round(s.toll * 0.1)));
    const up = s.cond < ROAD_FIX ? roadWork(s, o, rev, essDay) : 0;
    s.netY = (s.netY == null ? 52 * (rev - up) : ST_NET_KEEP * s.netY + (1 - ST_NET_KEEP) * 52 * (rev - up));
    const V = segValue(s); if (!(V > 0)) continue;
    const vo = V * segView(o, s); let best = null, bv = vo;
    for (const c of S.live) { if (c === o || isMinor(c) || mmDraw(c, 7) >= lookChance(c)) continue; const v = V * segView(c, s); if (v > bv && investable(c, essDay) >= (v + vo) / 2) { bv = v; best = c; } }
    if (best) { const price = Math.round((bv + vo) / 2); if (payOut(best, price)) { o.cash += price; s.oc = best.id - 1; s.sold = (s.sold || 0) + 1; s.lastSale = { day: S.day, price }; S.stSales = (S.stSales || 0) + 1; } }
  }
}
// The day's trip tables (between street corners, N × N): free, off-peak minutes by car at the speed limits; and, for
// commuting, the cheapest route at yesterday's peak minutes and today's tolls for a driver whose minute is worth the
// town's typical worker's (VOT of the average hourly pay): its minutes (pk) and tolls (toll).
function stTables() {
  if (S.stT && S.stT.day === S.day && S.stT.S === S) return S.stT;
  const N = S.st.adj.length, free = new Float64Array(N * N), pk = new Float64Array(N * N), toll = new Float64Array(N * N), len = new Float64Array(N * N);
  const vm0 = Math.max(1, (avgHr() || 0) * VOT / 60);
  for (let o = 0; o < N; o++) {
    const F = stRoutes(o, 1, false, 0); for (let n = 0; n < N; n++) free[o * N + n] = F.cost[n];
    const R = stRoutes(o, vm0);
    for (let n = 0; n < N; n++) { let m = 0, tl = 0, ln = 0; for (let x = n; R.prev[x]; x = R.prev[x][2]) { const s = S.st.seg[R.prev[x][0]]; m += s.tt[R.prev[x][1]]; tl += s.toll; ln += s.len; } pk[o * N + n] = m; toll[o * N + n] = tl; len[o * N + n] = ln; }
  }
  return S.stT = { S, day: S.day, N, free, pk, toll, len };
}
// What getting to work from home lot hl to work lot wl costs c a month (cents): the cheapest of walking, the line and
// (with a car of their own) driving, both ways, 21.7 working days, their time at VOT of their pay (as they choose each day).
function commuteMonth(c, hl, wl) {
  if (hl === wl) return 0;
  const vm = votMin(c), walk = lotWalk(hl, wl) / V_WALK * vm; let best = walk;
  const line = trLine(); if (line) { const a = trStop(hl), b = trStop(wl); if (a[0] !== b[0]) best = Math.min(best, ((a[1] + b[1]) / V_WALK + TR_H / 2 + trRide(a[0], b[0])) * vm + cents(line.price)); }
  if (c.car) { const T = stTables(), A = lotNode(hl), Bn = lotNode(wl), k = A.n * T.N + Bn.n;
    best = Math.min(best, ((A.d + Bn.d) / V_SIDE + T.pk[k]) * vm + T.toll[k] + carKm(A.d + Bn.d + T.len[k]) * kmCost()); }
  return 2 * 21.7 * best;
}
// Who takes over a dead owner's street: the oldest adult they lived with, else the oldest living adult in town.
function heirOf(ci) {
  const d = S.cit[ci], hh = S.live.filter(x => !isMinor(x) && (x.with === ci || (d && d.with >= 0 && (x.id - 1 === d.with || x.with === d.with)))).sort((a, b) => a.born - b.born || a.id - b.id);
  return (hh[0] || S.live.filter(x => !isMinor(x)).sort((a, b) => a.born - b.born || a.id - b.id)[0] || { id: ci + 1 }).id - 1;
}

// A freed business lot's price goes to its owner (L.sell: a living citizen, or a business still open); true if paid.
function landToSeller(L, x) {
  const w = L.sell; if (!w) return false; L.sell = null;
  if (w.of >= 0 && !S.firms[w.of].closed) { S.firms[w.of].cash += x; return true; }
  if (w.oc >= 0 && !S.cit[w.oc].dead) { const c = S.cit[w.oc]; c.cash += x; addInc(c, x); if (owes(c) > 0) collect(c, x); return true; }
  return false;
}
// Pays a free lot's price to whoever holds it: the builder that bought it, else the builders' owners (the town's
// undeveloped land, as when a builder sells a home on it).
function payForLand(lot, price) {
  const L = S.lots[lot], b = buildingSeller();
  if (L.paid > 0) b.cash += price; else if (!landToSeller(L, price)) { payOwners(b, price); S.landDivs = (S.landDivs || 0) + price; }
  L.paid = 0;
}
// f buys a free lot at the going empty-lot price (lotValue; out of at most `max` cents of its free cash). Returns true if bought.
function buyLot(f, lot, max = Infinity) {
  if (lot < 0 || !buildingSeller()) return false;
  const price = Math.round(lotValue(lot));
  if (price > Math.min(max, freeCash(f))) return false;
  fPay(f, price); payForLand(lot, price); lotSale(lot, price);
  S.lots[lot].biz = newProp(0, f.id, -1, f.id); S.lots[lot].had = true; S.lotsToBiz++; f.bLot = lot;
  return true;
}
function payRent(f, P, amt) {
  if (amt <= 0) return;
  fPay(f, amt); const o = propOwner(P); o.cash += amt; S.bizRentPaid += amt;   // from the till, then savings
  if (P.oc >= 0) { o.rentIn += amt; if (!o.dead) addInc(o, amt); }
}
// The rent the owner of an empty business building asks: the same choice as a landlord's (askFor), from how fast business
// buildings let at each ask against bizRentMkt and how long business tenancies last (prior three years).
const bizRentTarget = lot => { const P = S.lots[lot].biz, o = P.of >= 0 ? S.firms[P.of] : P.oc >= 0 ? S.cit[P.oc] : null;
  return Math.max(1, Math.round(askFor(S.hz.B, bizRentMkt(lot), ownLet(P), null, tenLen(S.ten.B, 3 * 365)) * (o ? feel(o, NZ.rent, NZ_FIRM + lot) : 1))); };
function leaseLot(f, lot, rent) {                                       // f moves into an empty building, paying a month ahead
  const P = S.lots[lot].biz; hzHit(S.hz.B, Math.log(Math.max(1, rent) / bizRentMkt(lot))); if (!P.lk) P.lk = { d: 0, L: 0 }; P.lk.d++;   // a letting at this ask
  P.occ = f.id; P.rent = rent; P.owed = 0; P.due = S.day + LEASE_DAYS; P.vac = -1; P.sale = null;
  payRent(f, P, rent); syncKb(f); S.bizLeases++;
}
function vacate(lot) {                                                  // the business using it leaves (or closes)
  const P = S.lots[lot].biz, f = P.occ >= 0 ? S.firms[P.occ] : null;
  P.occ = -1; P.rent = 0; P.owed = 0; P.due = 0; P.vac = S.day; P.rentAsk = bizRentTarget(lot);
  if (f) syncKb(f);
}
// A sale of a business property between owners. Market sales (not forced ones) are comparables: price ÷ replacement cost.
// The asking price for business property: the same choice as a home seller's (sellerAsk), from how fast business property
// sells at each ask against its value (S.hz.P). Holding it costs the building's wear less any rent coming in; waiting costs
// the owner's savings rate (a business: its loan rate); an owner in debt needs the money within the days their cash lasts.
// Never below what a builder pays for the lot (convertLot: the owner's other way out).
function propAsk(lot) {
  const P = S.lots[lot].biz, o = propOwner(P), V = Math.max(1, propVal(lot)), essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);
  const c = DEP_B * P.u * S.mkt.bld / 365 - (P.occ >= 0 && P.of !== P.occ ? P.rent / 30 : 0);
  const rho = (P.of >= 0 ? bizRate(o.g) : S.firms[o.bk].sav) / 36500, D = P.oc >= 0 && owes(o) > 0 ? Math.max(7, (o.cash + o.dep) / essDay) : 0;
  const a = sellerAsk(S.hz.P, V, Math.max(1e-6, rho), c, D);
  return Math.max(Math.round(lotValue(lot)), Math.round(V * Math.exp(a.z)), 1);
}
const listProp = lot => { const P = S.lots[lot].biz; if (!P.sale) { P.sale = { ask: 0, since: S.day }; P.sale.ask = propAsk(lot); } };
function sellProp(lot, price, buyer, forced = false) {
  const P = S.lots[lot].biz, seller = propOwner(P);
  if (P.sale && P.sale.ask > 0) hzHit(S.hz.P, Math.log(P.sale.ask / Math.max(1, propVal(lot))));   // a sale at this ask (sellers' record)
  if (buyer.g != null) fPay(buyer, price); else if (!payOut(buyer, price)) throw new Error("property buyer short");
  seller.cash += price;
  if (P.oc >= 0 && owes(seller) > 0) collect(seller, price);
  if (!forced) { if (P.u < BIZ_EMPTY_U) lotSale(lot, price); else if (propRepl(lot) > 0) S.bizComps.push({ day: S.day, q: price / propRepl(lot) }); }
  if (buyer.g != null) { P.of = buyer.id; P.oc = -1; } else { P.of = -1; P.oc = buyer.id - 1; }
  P.sale = null; S.propSales++; if (P.occ < 0) P.vac = S.day;           // an empty one: the new owner's clock starts
}
// Empty buildings f could lease: the cheapest asking rent per unit of building, among those whose rent fits in
// a month of which it can pay now.
function leaseFor(f, rev, cashMax = freeCash(f)) {
  let best = -1;
  for (const i of bizLotIdx()) {
    const P = S.lots[i].biz; if (P.occ >= 0 || P.u < BIZ_EMPTY_U || P.of === f.id || P.rentAsk > cashMax) continue;
    if (best < 0 || (P.rentAsk - locValY(f.g, i) / 12) / P.u < (S.lots[best].biz.rentAsk - locValY(f.g, best) / 12) / S.lots[best].biz.u) best = i;
  }
  return best;
}
// Paying a business's building investment needs somewhere to build: its own lot (another is bought when it fills; see
// placeLot). A business that only leases first takes an empty building if there is one (then it needn't build), else buys
// the cheapest free lot (out of at most cashMax). It adds space only for BIZ_ADD units or more. Returns the cents spent on
// land and whether it may order buildings.
function bizRoom(f, gap, rev, cashMax) {
  if (S.lots.some(L => L.biz && L.biz.of === f.id && L.biz.occ === f.id)) return { ok: true, land: 0 };
  if (gap < BIZ_ADD) return { ok: false, land: 0 };
  const v = leaseFor(f, rev, Math.min(cashMax, freeCash(f)));
  if (v >= 0) { leaseLot(f, v, S.lots[v].biz.rentAsk); return { ok: false, land: S.lots[v].biz.rent }; }
  const lot = siteLot(f.g, f), price = lot >= 0 ? Math.round(lotValue(lot)) : 0;
  return lot >= 0 && buyLot(f, lot, cashMax) ? { ok: true, land: price } : { ok: false, land: 0 };
}
// Where newly built units go: the lot it's building on, else its own lot with the most room; when they're all full, it
// buys another lot if it can, else builds higher. -1: nowhere yet (it holds no lot of its own and can't buy one).
function placeLot(f) {
  let best = -1, room = -Infinity;
  if (f.bLot != null) { const P = S.lots[f.bLot].biz; if (P && P.of === f.id && P.occ === f.id && P.u < LOT_U) return f.bLot; }
  S.lots.forEach((L, i) => { if (L.biz && L.biz.of === f.id && L.biz.occ === f.id && LOT_U - L.biz.u > room) { room = LOT_U - L.biz.u; best = i; } });
  if (best >= 0 && room > 0) return best;
  const lot = siteLot(f.g, f); if (buyLot(f, lot)) return lot;
  return best;
}
// A business with no space at all (a new owner closed its building, it was evicted, or a fire took the one it leased):
// it leases an empty building if it can, else buys a lot to build on.
function findSpace(f) {
  const rev = f.revY * 365, v = leaseFor(f, rev);
  if (v >= 0) { leaseLot(f, v, S.lots[v].biz.rentAsk); return true; }
  return buyLot(f, siteLot(f.g, f));
}
// A new business in industry g: where it would go. Options (each with its upfront cost beyond its machines, and its
// monthly cost): lease the cheapest empty building (the rent: it needn't build); buy the cheapest one for sale; or buy the
// cheapest free lot and build. Owning costs the loan rate on the price plus the building's wear. Cheapest a month first.
// Each option also says how long before it could make anything (o.wait, days: no machines or no building, no output):
// machines come from the manufacturers' stock as fast as they sell (machWait); a building bought or leased is there now,
// one on its own lot waits for the builders' order book (buildWait). The founder plans its cash for that (o.wc, cents): a
// worker's pay for the wait plus one payday, kept in its till for payroll, and counts the profit it can't earn
// meanwhile (pm a month, if given) when ranking: by what it costs a month over the horizon, wait included.
function spaceOptions(g, cost, pm = 0, cb = Math.round(cost * capShare(g))) {   // cb: what of cost is buildings (a founder's kit: entryView)
  const r = bizRate(g, "b") / 100, opts = [];   // (a founder borrows it)
  let lease = -1, buy = -1;
  for (const i of bizLotIdx()) {
    const P = S.lots[i].biz; if (P.occ >= 0 || P.u < BIZ_EMPTY_U) continue;
    const lv = locValY(g, i) / 12;   // (its location's worth a month: Location)
    if (lease < 0 || P.rentAsk - lv < S.lots[lease].biz.rentAsk - locValY(g, lease) / 12) lease = i;
    if (P.sale && (buy < 0 || P.sale.ask * r / 12 - lv < S.lots[buy].biz.sale.ask * r / 12 - locValY(g, buy) / 12)) buy = i;
  }
  if (lease >= 0) opts.push({ kind: "lease", lot: lease, up: S.lots[lease].biz.rentAsk, cb: 0, month: S.lots[lease].biz.rentAsk });
  if (buy >= 0) { const P = S.lots[buy].biz; opts.push({ kind: "buy", lot: buy, up: P.sale.ask, cb: 0, month: P.sale.ask * r / 12 + P.u * S.mkt.bld * DEP_B / 12 }); }
  const lot = siteLot(g);
  if (lot >= 0) { const land = Math.round(lotValue(lot)); opts.push({ kind: "land", lot, up: land, cb, month: (land + cb) * r / 12 + cb * DEP_B / 12 }); }
  for (const o of opts) o.month -= locValY(g, o.lot) / 12;
  const H = entryYears() * 365, mw = machWait(cost - cb), payDay = (avgHr(g) || avgHr() || 0) * HOURS_DAY;
  const bs = buildingSeller(), bw = !(cb > 0) ? 0 : bs ? buildWait(cb / bQuote(bs)) : Infinity;   // (a kit with no buildings waits for no builder)
  return opts.map(o => { const wait = Math.max(mw, o.kind === "land" ? bw : 0), w = Math.min(wait, H), wc = Math.round(payDay * (w + params.payday));
      return { ...o, wait, wc, rank: o.month + (pm / 30 + payDay) * w / (H / 30), cost: cost - cb + o.up + o.cb + wc }; })
    .filter(o => o.wait < H).sort((a, b) => a.rank - b.rank || a.up - b.up);
}
// A business closes: its leases end; what it owns goes to its biggest living owner, or, while it still owes company
// loans or its founder's loan that its cash and savings don't cover, is sold to the richest citizen who can pay FORCED_DISC of its value (the money pays the loans).
function closeProps(f, heir) {
  for (const i of bizLotIdx()) {
    const P = S.lots[i].biz; if (P.of !== f.id && P.occ !== f.id) continue;
    if (P.occ === f.id) vacate(i);
    if (P.of !== f.id) continue;
    const owed = coLoanOf(f) + (f.loan != null ? S.bl[f.loan].bal : 0) - fLiq(f), price = Math.round(propVal(i) * FORCED_DISC);   // its loans (company loans, and the founder's: its capital is the collateral) beyond its cash and savings
    const buyer = owed > 0 ? S.live.filter(c => !isMinor(c) && owes(c) <= 0 && cashAvail(c) >= price * 1.2).sort((a, b) => cashAvail(b) - cashAvail(a) || a.id - b.id)[0] : null;
    if (buyer) sellProp(i, price, buyer, true); else { P.of = -1; P.oc = heir; P.sale = null; }
  }
  f.kb = 0; f.bLot = null;
}
// A business building is gone (burned): the land stays its owner's. A leased one: the lease ends and the tenant looks
// for space elsewhere; the owner sells the bare lot (see bizPropDay). Its occupant loses the machines inside too.
function bizRaze(i) {
  const P = S.lots[i].biz, f = P.occ >= 0 ? S.firms[P.occ] : null, D = disState();
  let v = P.u * S.mkt.bld;
  if (f) { const sh = f.kb > 0 ? Math.min(1, P.u / f.kb) : 0; v += f.km * sh * kPrices().m; f.km *= 1 - sh; }
  P.u = 0; S.kLostDis += v; D.capLost = (D.capLost || 0) + v; D.rubble[i] = S.day; D.bizRazed = (D.bizRazed || 0) + 1;
  if (f) { f.stock = 0; f.darkUntil = Math.max(f.darkUntil || 0, S.day + 14); if (P.of !== f.id) { vacate(i); findSpace(f); } else syncKb(f); }
}
// A tenant's choice on rent day, before paying the month at its renewed rent (P.rent): stay, or move
// to whatever space costs it least a month, counting what each does for its output. A building's units are worth to it
// the sales they make (output ∝ buildings^aB, capMult): a smaller or no building loses rev × (1 − its multiplier with
// it ÷ now's). Its options are any empty building whose first month it can pay, at its asking rent, and a free lot bought
// outright (no building: its price at the business's loan rate a month). A trade that uses no buildings (aB 0) loses
// nothing by having less.
function tenantMoves(f, i) {
  if (f.g === BANK || f.closed) return false;
  const best = tenantAlt(f, i, S.lots[i].biz.rent).best; if (!best) return false;
  f.moveTo = { from: i, ...best }; return true;                        // it doesn't renew; it moves first thing tomorrow (tenantMoveDay)
}
// The tenant's best alternative to staying at rent `cost` a month: { cost: what it would pay a month instead, counting the
// sales a smaller building loses it, best: where (null: staying is cheapest) }.
function tenantAlt(f, i, cost) {
  const P = S.lots[i].biz, a = IND[f.g], rev = (f.revEma || 0) * 30, cash = freeCash(f);
  const units = Math.max(1, S.cit.reduce((s, c) => s + (c.job === f.id ? prodRel(c, f.g) : 0), 0)), kb = f.kb;
  const mult = k => { const o = f.kb; f.kb = k; const m = capMult(f, units); f.kb = o; return m; }, m0 = mult(kb);
  const loss = k => a.aB > 0 && m0 > 0 ? rev * Math.max(0, 1 - mult(k) / m0) : 0;
  let best = null;
  const here = locValY(f.g, i) / 12; cost -= here;                   // (each place net of its location's worth a month: Location)
  for (const j of bizLotIdx()) {
    const Q = S.lots[j].biz; if (j === i || Q.occ >= 0 || Q.u < BIZ_EMPTY_U || Q.of === f.id || !(Q.rentAsk > 0) || Q.rentAsk > cash) continue;
    const c = Q.rentAsk * feel(f, NZ.move, j) + loss(kb - P.u + Q.u) - locValY(f.g, j) / 12; if (c < cost) { cost = c; best = { j }; }   // (feel: how it sees each place, Randomness in choices)
  }
  const lot = siteLot(f.g, f);
  if (lot >= 0) { const land = Math.round(lotValue(lot)); if (land <= cash) { const c = land * bizRate(f.g) / 1200 + loss(kb - P.u) - locValY(f.g, lot) / 12; if (c < cost) { cost = c; best = { lot }; } } }
  return { cost: cost + here, best };
}
// The rent a landlord renews a sitting tenant at. Asking a sitting tenant
// more than its next-best space costs it only empties the building; asking less than the space would earn empty gives
// money away. So the landlord asks the tenant's next-best cost (tenantAlt: any empty building it could take, or a bare lot
// bought outright, counting the sales a smaller building loses it), never above what it would ask a newcomer and never
// below what the space earns it empty (that ask × the share of the time it would be let, λ ÷ (λ + μ), as askFor weighs).
function renewRent(f, i) {
  const P = S.lots[i].biz, ask = bizRentTarget(i);
  if (f.g === BANK || f.closed) return ask;
  const z = Math.log(ask / bizRentMkt(i)), l = ownLet(P) * hzRate(S.hz.B, z), m = 1 / tenLen(S.ten.B, 3 * 365);
  const empty = Math.round(ask * l / (l + m)), alt = tenantAlt(f, i, ask).cost;
  return Math.max(1, empty, Math.min(ask, Math.round(alt)));
}
// The moves tenants chose on rent day, at the start of the next day (before anything is made, so a day's output is made
// with the space it had all day). The space it chose is taken if still free and affordable; else whatever it can find.
function tenantMoveDay() {
  for (const f of S.firms) {
    const m = f.moveTo; if (!m) continue; f.moveTo = null; if (f.closed) continue;
    const P = S.lots[m.from].biz; if (P && P.occ === f.id) vacate(m.from);
    S.bizMoves = (S.bizMoves || 0) + 1;
    const Q = m.j != null ? S.lots[m.j].biz : null;
    if (Q && Q.occ < 0 && Q.u >= BIZ_EMPTY_U && Q.rentAsk <= freeCash(f)) leaseLot(f, m.j, Q.rentAsk);
    else { const lot = m.lot != null ? siteLot(f.g, f) : -1; if (!(lot >= 0 && buyLot(f, lot)) && !hasSpace(f)) findSpace(f); }
    syncKb(f);
  }
}
// Daily: rent day for leased business buildings, empty ones looking for tenants and buyers, conversions to housing land,
// investors buying, and businesses with no space looking for some.
function bizPropDay(essDay) {
  const idx = bizLotIdx(), pw = params.priceWeek / 100;
  hzFit(S.hz.B); hzFit(S.hz.P); tenFade(S.ten.B);                                        // owners' letting record (see hzFit)
  for (const i of idx) {
    const P = S.lots[i].biz, isLet = P.occ >= 0 && P.of !== P.occ;
    if (P.wasLet && !isLet) S.ten.B.n++;
    if (isLet) S.ten.B.x++;
    P.wasLet = isLet;
    if (P.occ < 0 && P.u >= BIZ_EMPTY_U) {
      if (!(P.rentAsk > 0)) P.rentAsk = bizRentTarget(i);
      const z = Math.log(P.rentAsk / bizRentMkt(i)); hzSee(S.hz.B, z);
      if (!P.lk) P.lk = { d: 0, L: 0 }; P.lk.L += hzRate(S.hz.B, z);
    }
  }
  for (const i of idx) {                                                 // rent day: a month ahead; a tenant two months behind is evicted
    const P = S.lots[i].biz; if (P.occ < 0 || P.of === P.occ || P.due !== S.day) continue;
    // Rent comes before machines it has budgeted for (that purchase is put off), not out of money customers prepaid.
    const f = S.firms[P.occ], behind = P.owed > 0;
    if (!behind && tenantMoves(f, i)) continue;                         // the renewed rent is more than this space is worth to it: it moves
    const bill = P.owed + P.rent, pay = Math.min(bill, Math.max(0, fLiq(f) - f.pre - (f.fund || 0)));
    if (pay > freeCash(f)) mCancel(f, pay - freeCash(f));
    payRent(f, P, pay); P.owed = bill - pay;
    if (behind && P.owed >= 2 * P.rent) { vacate(i); S.bizEvictions++; continue; }
    P.rent = renewRent(f, i); P.due = S.day + LEASE_DAYS;   // renews at what the owner chooses for a sitting tenant (renewRent)
  }
  for (const i of idx) {
    const P = S.lots[i].biz;
    if (P.occ >= 0) {                                                    // an owner in debt sells (with the tenant in it)
      if (P.oc >= 0 && !P.sale && owes(S.cit[P.oc]) > 0) listProp(i);
    } else {
      const age = S.day - P.vac;
      if (age > 0 && age % 7 === 0) P.rentAsk = bizRentTarget(i);   // weekly: what it would choose now
      if (!P.sale && age >= BIZ_LIST) listProp(i);
      // Empty long enough (a bare lot: a month), the owner sells it to a builder at the builders' bid: homes pay more than nobody.
      if (age >= (P.u < BIZ_EMPTY_U ? 30 : BIZ_CONVERT) && convertLot(i)) continue;
      // A bare lot no builder bids for goes back into the town's free land after a month, still its owner's to be paid
      // for (L.sell): whoever later buys it or builds on it and sells the home pays them, not the builders' owners.
      // (Kept as a business lot it was land nobody could use: the business lots ate the town's free land.)
      if (P.u < BIZ_EMPTY_U && age >= 30) { S.lots[i].sell = { of: P.of, oc: P.oc }; S.lots[i].biz = null; S.bareFreed = (S.bareFreed || 0) + 1; continue; }
    }
    if (P.sale) hzSee(S.hz.P, Math.log(P.sale.ask / Math.max(1, propVal(i))));   // a day listed at this ask
    if (P.sale && S.day > P.sale.since && (S.day - P.sale.since) % 7 === 0) P.sale.ask = Math.max(Math.round(lotValue(i)), propAsk(i));   // weekly: what it would choose now
  }
  // Investors: a citizen with the price plus two months of costs to spare (richest first), else a business with three times
  // the price in free cash, buys a listed building when a year of its market rent is at least its own required yield (reqYieldOf, ownReq) on the price.
  for (const i of bizLotIdx().filter(i => S.lots[i].biz.sale).sort((a, b) => S.lots[a].biz.sale.ask - S.lots[b].biz.sale.ask || a - b)) {
    const P = S.lots[i].biz, ask = P.sale.ask; const rentY = bizRentMkt(i) * 12;
    const c = S.live.filter(c => !isMinor(c) && c.id - 1 !== P.oc && owes(c) <= 0 && cashAvail(c) - 60 * ownDay(c, essDay) >= ask && rentY >= reqYieldOf(c) * ask).sort((a, b) => cashAvail(b) - cashAvail(a) || a.id - b.id)[0];
    const f = c ? null : S.firms.filter(f => !f.closed && f.g !== BANK && f.id !== P.of && freeCash(f) >= 3 * ask && rentY >= ownReq(f) * ask).sort((a, b) => freeCash(b) - freeCash(a) || a.id - b.id)[0];
    if (c || f) sellProp(i, ask, c || f);
  }
  for (const f of S.firms) if (!f.closed && f.g !== BANK) { if (hasSpace(f) || findSpace(f)) f.noSp = 0; else { f.noSp = (f.noSp || 0) + 1; S.noSpaceDays++; } }   // a month without: it closes (see 8. Closing)
}
// An empty business lot becomes builders' land: the builder with the most cash to spare pays the builders' bid for it (no bid
// above zero, or none can pay: try tomorrow); the building is scrapped. The builders then put homes there, or a business buys it.
function convertLot(i) {
  const P = S.lots[i].biz, price = Math.round(lotBid(i)), f = openFirms(B).slice().sort((a, b) => (fLiq(b) - b.pre) - (fLiq(a) - a.pre) || a.id - b.id)[0];
  if (!f || !(price > 0) || fLiq(f) - f.pre < price) return false;
  const o = propOwner(P); fPay(f, price); o.cash += price;
  if (P.oc >= 0 && owes(o) > 0) collect(o, price);
  S.kScrap += P.u * S.mkt.bld; S.lots[i].biz = null; S.lots[i].paid += price; S.bizConv++; lotSale(i, price);
  if (P.of >= 0 && o.bLot === i) o.bLot = null;
  return true;
}
// Day 0: each business (not the banks) gets the lots nearest the town centre it needs for its buildings (LOT_U units a lot).
function placeBizDay0() {
  const order = S.lots.map((_, i) => i).sort((a, b) => lotDist(a) - lotDist(b) || a - b); let k = 0;
  for (const f of S.firms) {
    if (f.g === BANK) continue;
    const n = Math.max(1, Math.ceil(f.kb / LOT_U - 1e-9));
    for (let j = 0; j < n; j++) { const lot = order[k++]; S.lots[lot].biz = newProp(j < n - 1 ? LOT_U : f.kb - LOT_U * (n - 1), -1, -1, f.id); S.lots[lot].had = true; }
  }
}
// Day 0, once home and lot values are set: about half the businesses lease from a random household head at the market
// rent (due on a random day of the first month); the rest own their lots.
function tenureDay0(seed, heads) {
  const r = mulberry32((seed * 2246822519) ^ 0xb12e57a7);
  for (const f of S.firms) {
    if (f.g === BANK) continue;
    const lease = r() < 0.5, ll = heads[Math.floor(r() * heads.length)], due = 1 + Math.floor(r() * LEASE_DAYS);
    for (const i of bizLotIdx()) { const P = S.lots[i].biz; if (P.occ !== f.id) continue;
      if (lease) { P.oc = ll; P.rent = bizRentMkt(i); P.due = due; } else P.of = f.id; }
  }
}
function transfer(h, buyerCi, price, loanAmt, moveIn, o) {   // o: the bank's offer for the new mortgage (if loanAmt > 0; see bestOffer)
  const buyer = S.cit[buyerCi], lender = o && o.b;
  if (h.sale && h.sale.ask > 0) { hzHit(S.hz.S, Math.log(h.sale.ask / saleRef(h)));   // a sale at this ask (sellers' record)
    const L = S.sold || (S.sold = { n: 0, days: 0, drop: 0, pdrop: 0 }); L.n++; L.days += S.day - h.sale.since; if (h.sale.ask0 > 0) { L.drop += Math.log(h.sale.ask / h.sale.ask0); L.pdrop += Math.log(price / h.sale.ask0); } }   // (time to sell, how far the ask fell)
  if (loanAmt > 0) { lender.res -= loanAmt; buyer.cash += loanAmt; }
  if (!payOut(buyer, price)) throw new Error("buyer short");
  // Seller: a builder books it as a sale; otherwise any mortgage is paid off first.
  let proceeds = price;
  // A builder's new home on a lot it never paid for (the town's undeveloped land its owners hold): the lot's part, what the
  // builder would have bid for the lot at this price (lotBid's sum at its own crew cost), goes to its owners; the building,
  // interest, profit and risk stay with it. GDP counts a new home when it sells: what the buyer paid less the lot's part.
  if (h.ownerF >= 0 && h.conL != null) {                              // a home a bank took for a construction loan: the sale repays it
    if (h.fresh) { S.gdpD.home += price; h.fresh = false; }
    (S.newSales || (S.newSales = [])).push(S.day);
    const cl = S.cl[h.conL]; h.conL = null; conSold(cl, price); if (!h.apt) S.lots[h.lot].paid = 0; proceeds = 0;
  }
  else if (h.ownerF >= 0) {
    // (An apartment: its share of what the builder paid for the lot, h.lpA, recorded when it was built.)
    const f = S.firms[h.ownerF], L = S.lots[h.lot], paid = h.apt ? h.lpA || 0 : L.paid, lotPart = paid > 0 ? paid : Math.max(0, Math.min(price, Math.round(price * (1 - S.mkt.risk) / (1 + buildK(0)) - margCost(f) * buildU(h))));
    let land = paid > 0 ? 0 : lotPart;
    if (h.fresh) { S.gdpD.home += Math.max(0, price - lotPart); h.fresh = false; }
    (S.newSales || (S.newSales = [])).push(S.day);
    f.cash += price - land; f.totalSales += price - land; f.sold++; proceeds = 0; if (h.apt) h.lpA = 0; else L.paid = 0;
    const cls = conLoans(f).filter(l => l.hs ? l.hs.includes(h.id) : l.h === h.id);
    if (cls.length) { f.cash += land; for (const l of cls) conRepay(l, f, !conHomes(l).some(x => x !== h)); land = Math.max(0, Math.min(land, Math.floor(f.cash - f.pre))); f.cash -= land; }   // its construction loan is paid first, the lot's part to its owners after
    // (A building's loan: what it can pay now; written off only with none of its apartments left to sell.)
    if (land > 0 && !landToSeller(L, land)) { payOwners(f, land); S.landDivs = (S.landDivs || 0) + land; }
  }
  else {
    if (h.loan != null) {
      const bank = S.firms[S.loans[h.loan].bk]; bank.bx.ended += S.loans[h.loan].bal;
      // A foreclosure also bills the borrower the bank's costs (legal fees, upkeep, agents), out of
      // whatever the sale left over; what that doesn't cover is added to their debt.
      const l = S.loans[h.loan], fee = h.fore ? Math.round(FORE_COST * l.bal) : 0;
      proceeds = closeLoan(l, proceeds);
      const paid = Math.min(fee, proceeds); bank.cash += paid; proceeds -= paid;
      if (fee > paid) { const b = S.cit[l.ci]; addDebt(b, fee - paid, l.bk); b.debtInt += fee - paid; }
    }
    if (h.ownerC >= 0) S.cit[h.ownerC].cash += proceeds;
  }
  if (h.ownerC >= 0 && h.occ === h.ownerC) evict(h);                   // seller moves out
  if (!h.fore && !h.distress) compSale(h, price);                       // a comparable (distressed sales don't count)
  h.distress = false;
  h.ownerC = buyerCi; h.ownerF = -1; h.sale = null; h.lastSale = price; h.lastSaleDay = S.day; h.fore = false; S.sales++; saleRec().n++;
  if (loanAmt > 0) {
    const l = { id: S.loans.length, h: h.id, ci: buyerCi, bk: lender.id, bal: loanAmt, amt: loanAmt, rate: o.r, pay: mortgagePay(loanAmt, o.r, o.n), n: o.n, pd: o.pd, lgd: o.lgd, m: o.m, x: lx(o), peak: !!o.peak, due: S.day + 30, missed: 0, closed: false, start: S.day };
    S.loans.push(l); h.loan = l.id; signLoan(lender, o, loanAmt, o.n);
  }
  if (moveIn) {
    if (h.occ >= 0 && h.occ !== buyerCi) evict(h);
    if (buyer.home >= 0) { const old = S.houses[buyer.home]; if (old.occ === buyerCi) { if (old.ownerC === buyerCi) { old.occ = -1; homeVacant(old); } else evict(old); } }
    h.occ = buyerCi; buyer.home = h.id; h.rent = 0; buyer.with = -1;   // a grown child buying moves out
  } else if (h.occ < 0) homeVacant(h);                                     // a landlord's new home: its asking rent starts high
}

/* ---- Construction prices and crews (Nathan, 2026-12-02: every business chooses for its own profit; no building-cost formula) ----
   Each builder quotes a price a unit of building (f.bp, posted; f.bpc, the price it chose), paid by businesses ordering
   buildings and by owners rebuilding a lost home; orders go to the cheapest quote. Once a week (buildWeek) it re-prices the
   way a shop does (see priceWeek), but learns over months, since orders are few and lumpy and homes take months: its posted
   price sits PX_TEST above its choice for BP_PHASE weeks, then below for BP_PHASE; each phase's units ordered (and turned
   away while builders were booked up) against its price give a reading of how orders respond, pooled with weight PX_KEEP
   and shrunk toward PX_E0. It prices at the markup e/(e − 1) over its marginal cost (raising a step when orders don't
   respond): its crew cost a unit (margCost), or, when its plan includes homes for sale that earn more a unit than that, what
   the last of them earns a unit (comparable sales and how long its homes take to sell): a unit sold to an order is a unit
   not put into that home. Like any business it weighs the threat of a newcomer builder (limit pricing, see "Pricing").
   A phase without orders after one without orders: it cuts a step a week. Never below its crew
   cost, and at most "Price change per week" a week. Its homes for sale are sold at what buyers pay (comparable sales,
   see transfer), so for them the floor is the same crew cost (buildMargin). */
const BP_PHASE = 8, BP_EPS = 0.25, BP_E_SD = 2;   // weeks a probe phase lasts; share of its usual orders added to each phase's; how far its prior belief about orders' response may be off
function orderSeen(f, u, lost) { const h = f.bpx || (f.bpx = bpxNew()); h.q += u; h.wk += u; if (!lost) h.none = false; }   // lost: turned away while builders were booked up (still demand at its quote)
const bpxNew = () => ({ e: PX_E0, sxy: 0, sxx: 0, sqq: 0, n: 0, lp: null, lq: null, k: 0, w: 0, q: 0, wk: 0, none: false });
function buildWeek(f) {
  const h = f.bpx || (f.bpx = bpxNew()), step = 1 + params.priceWeek / 100, cu = margCost(f);
  if (!(cu > 0 && cu < Infinity)) return;                              // no cost to price from yet
  f.ordRate = (f.ordRate || 0) + (h.wk / 7 - (f.ordRate || 0)) * 7 / BUILD_T; h.wk = 0;   // orders a day, over about BUILD_T days
  if (++h.w >= BP_PHASE) {                                             // a phase ends: learn from it
    const p = Math.log(f.bp / f.bpc), Q = h.q;                        // the probe: posted vs chosen (its chosen price moves with costs over a phase; only the probe is a test)
    const eps = BP_EPS * Math.max(1e-6, h.qa ?? Q);                     // a phase's orders against its usual (so an empty phase reads as "few", not −∞)
    h.qa = h.qa == null ? Q : PX_KEEP * h.qa + (1 - PX_KEEP) * Q;
    if (h.lp != null && (Q > 0 || h.lq > 0)) { const dp = p - h.lp, dq = Math.log((Q + eps) / (h.lq + eps)); h.sxy = PX_KEEP * h.sxy + dp * dq; h.sxx = PX_KEEP * h.sxx + dp * dp; h.sqq = PX_KEEP * (h.sqq || 0) + dq * dq; h.n = PX_KEEP * (h.n || 0) + 1; }
    // Its belief: the readings' slope weighed by how much they can tell it (orders swing a lot from phase to phase for
    // reasons other than price: the swings' size, h.sqq ÷ h.n, sets how noisy a reading is), against what it expected
    // before (PX_E0, give or take BP_E_SD).
    const vq = h.n > 0 ? Math.max(1e-4, h.sqq / h.n) : 1;
    h.e = Math.min(0, (h.sxy / vq + PX_E0 / BP_E_SD ** 2) / (h.sxx / vq + 1 / BP_E_SD ** 2));
    h.none = !(Q > 0) && h.lq != null && !(h.lq > 0); h.lp = p; h.lq = Q; h.q = 0; h.w = 0; h.k++;
  }
  const mc = Math.max(cu, f.specV || 0), el = -h.e;
  let want = h.none ? f.bpc / step : el > PX_ELASTIC ? mc * el / (el - 1) : f.bpc * step, lim = null;
  // The threat of entry, as for any business (see "Pricing" and entryView): when its own quote decides whether a newcomer
  // builder comes, it compares limit pricing (just under the entry price) with the full price and the chance of a rival.
  const ev = !h.none && entryView(B);
  if (ev && isFinite(ev.pLim)) {
    lim = PX_LIMIT * ev.pLim * 100 / (1 + PX_TEST);
    if (want > lim && openFirms(B).every(x => x === f || x.vacant || !(x.made > 0) || evP(x) > ev.pLim)) {
      const threat = entryThreat(ev), Hd = ev.EY * 365, T = entryLag(Hd);
      const pi = p => (f.ordRate || 0) * Math.pow(p / f.bpc, h.e) * (p - mc);
      if (pi(lim) * Hd >= pi(want) * ((1 - threat) * Hd + threat * T) + threat * pi(lim) * ev.n / (ev.n + 1) * (Hd - T)) want = lim;
    }
  }
  f.bpc = Math.max(cu, Math.min(f.bpc * step, Math.max(f.bpc / step, want)));
  f.bp = Math.max(Math.round(cu), Math.round(f.bpc * (1 + PX_TEST * (h.k % 2 ? -1 : 1))));
  f.bpLast = { day: S.day, pc: f.bpc, posted: f.bp, cu, mc, e: h.e, want, lim, none: h.none };
}
/* The builders' plans, daily (Nathan: hire while one more worker's homes are worth more than their pay). Over the next
   BUILD_T days a builder has work of three kinds, each worth something a unit: the orders it owes (business buildings,
   rebuilds: what they paid), the orders it expects at its quote (its recent rate, f.ordRate), and homes for sale: the next,
   then the one after, each worth its expected price less the lot and the cost of carrying it until it sells (buildMargin;
   the new homes the town's builders have unsold or planned count as ahead of it in line), while it earns more than its crew
   cost a unit, on a free lot no other builder's plan has taken, with a building permit for it (those left, plus the year's
   allowance over BUILD_T), and while its own spare money plus the wage loan it can still get covers their crew cost (a home for sale is paid for
   until it sells). What it has built already (f.stock) does the first of that work. Workers are added one at a time
   while the work the next one would do over BUILD_T is worth more than their crew cost (their pay ÷ labour's share); the
   orders' share of the planned work is the share of output that goes to orders (f.ordFrac). A builder with more workers
   than that lets the rest go at its weekly decision (builderLayoffs). */
// The rates (for a 1.0× worker, cents an hour) at which business f could draw each of the town's
// workers it doesn't employ within its plan's span T, cheapest first: someone out of work at their asking share of the
// going rate; someone employed at the pay that gives them even odds of switching within half the span (their pay × (1 +
// loyalty) × (1 + that raise), jobHop), per unit of what they would make there (prodRel). A founder of their own business
// is not counted. A business planning more hands than it holds sizes its crew on this, not on an unlimited supply at its
// own rate.
function drawRates(f, T) {
  const pd = 1 - Math.pow(0.5, 2 / Math.max(2, T));                  // the daily chance that gives even odds over T/2
  let lo = 0, hi = 5; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (jobHop(m) < pd) lo = m; else hi = m; }
  const town = avgHr() || f.hr, out = [];
  for (const c of S.live) {
    if (c.job === f.id || !inWorkforce(c)) continue;
    const pr = prodRel(c, f.g); if (!(pr > 0)) continue;
    if (c.job < 0) { out.push(askShare(c) * town); continue; }
    const e = S.firms[c.job]; if (e.founder === c.id) continue;
    out.push(hourly(c, e) * (1 + loyaltyOf(c)) * (1 + hi) / pr);
  }
  return out.sort((a, b) => a - b);
}
// A builder's weekly crew decision (Nathan: "each business should decide in a profit maximizing way"): its plan
// (buildPlans) keeps the workers whose work over the next BUILD_T days is worth more than their pay; each worker beyond
// that crew (f.crew) costs more than their work brings in by its own forecast, so it lets them go, least productive first,
// never the founder, keeping at least one. No waiting period.
function builderLayoffs(f) {
  if (f.crew == null) return;
  const staff = S.cit.filter(c => c.job === f.id).sort((a, b) => (a.id === f.founder) - (b.id === f.founder) || eff(a, f.g) - eff(b, f.g) || b.id - a.id);
  let extra = staff.length - Math.max(1, f.crew);
  for (const c of staff) { if (!(extra > 0)) break; if (c.id === f.founder) break; layOff(c, f); extra--; }
}
function buildPlans() {
  const bs = openFirms(B), taken = new Set(), free = freeLots();
  let permLeft = params.permits > 0 ? Math.max(0, params.permits - permitsUsed()) + params.permits * BUILD_T / PERMIT_DAYS : Infinity;
  for (const f of bs) {
    const staff = S.cit.filter(c => c.job === f.id), cu = margCost(f);
    const x = outPer(f) * (staff.length ? staff.reduce((a, c) => a + eff(c, B), 0) / staff.length : SEASONED_EFF) * BUILD_T;   // a worker's units over BUILD_T
    const work = [];                                                   // [units, cents a unit]
    for (const o of f.bo) if (!S.firms[o.f].closed && o.u > 1e-9) work.push([o.u, o.c / o.u, o.c / o.u]);
    for (const o of S.hq) if (o.f === f.id) { const v = o.c > 0 ? o.c / o.u : f.bpc; work.push([o.u, v, v]); }
    const owedU = work.reduce((a, w) => a + w[0], 0), expU = (f.ordRate || 0) * BUILD_T;
    // Orders it expects at its quote are worth what one more of them adds to its sales, its marginal revenue
    // f.bpc × (1 + 1/e) on its learned response of orders to its quote (e), not the quote itself: to take more of them it
    // must quote less on all of them. (Valued at the quote, bidding pay up raised its quote and so the worth of a hire again: a
    // runaway.) Its books still count those orders at the quote (the third entry).
    const eQ = f.bpx ? f.bpx.e : PX_E0, mrQ = eQ < -1 ? f.bpc * (1 + 1 / eQ) : 0;
    if (expU > 0) work.push([expU, mrQ, f.bpc]);
    // Homes for sale are paid for until they sell: it plans only those whose crew cost its own spare money covers (cash
    // and savings not owed to customers or set aside for machines; what it has built already counts as paid).
    // (The wage loan counts only if a bank would make it today: planning crews on a loan banks refuse left builders
    // missing payrolls.)
    // (The most a bank would lend: from a year's sales down by halves until one would.)
    let wRoom = 0;
    if (f.g !== BANK && S.day - f.founded >= 365 && f.revY > 0) for (let x = f.revY * 365, i = 0; i < 20 && x >= 100; x /= 2, i++) if (wouldLend(coQ(f, Math.round(x), WAGE_LOAN_MONTHS, 0, "w"))) { wRoom = x; break; }
    const ahead = homesAhead(f);                                       // (the builders before it today count with today's plans)
    let fund = Math.max(0, fLiq(f) - f.pre - f.mBud - (f.fund || 0)) + wRoom + cu * Math.max(0, f.stock - owedU) + conUndrawn(f), k = 0, specV = 0, specU = 0, specN = 0;   // (+ what its banks promised and it hasn't drawn)
    f.plan = null;
    const lendMax = maxLendCap();
    for (; k < permLeft; k++) {                                        // its next building, then the one after: the most profitable design on the best lot (bestSite)
      const fits = d => {                                              // it earns more than its crew cost, and its own money or a construction loan covers the crew
        const L = S.lots[d.lot]; if (!((d.p + cu * d.U) / d.U >= cu)) return false;
        if (cu * (specU + d.U) <= fund) return true;                    // its own money covers this building's crew; if not, a construction loan on it, if a bank prices one it can take
        const open = conLoans(f).reduce((a, l) => a + (l.h == null && !l.seized ? Math.max(l.bal, l.lim) : 0), 0), need = Math.ceil(cu * (specU + d.U) - fund);
        const val = d.n * d.V, yrs = Math.log(Math.max(1, d.n * d.V / Math.max(1, d.p + cu * d.U + L.paid))) / Math.log(1 + buildRate(f));   // (its value, and the years it carries it on average)
        if (open + need > cu * d.U) return false;                      // on credit: the building, up to its crew cost
        if (need > lendMax) return false;                              // more than any bank has to lend (public): not asked
        if (!conLoan(f, need, val, o => (val / Math.pow(1 + o.r / 100 + ownPrem(f), yrs) - L.paid) / d.U >= cu)) return false;
        fund += need; return true;
      };
      // The best design it can't finance: the best one its own money covers instead, not none.
      let d = bestSite(cu, ahead + specN, taken, free, Infinity, 0, f); if (!d) break;
      // A builder short of money switches to a smaller project (Nathan, 2026-12-06).
      // First the best design its own money plus the most any bank has to lend covers, then its own money's.
      if (!fits(d)) {
        const m2 = (fund + lendMax) / cu - specU, d2 = m2 > 0 && lendMax > 0 ? bestSite(cu, ahead + specN, taken, free, m2, 0, f) : null;
        if (d2 && fits(d2)) d = d2;
        else { const m = fund / cu - specU; d = m > 0 ? bestSite(cu, ahead + specN, taken, free, m, 0, f) : null; if (!d || !fits(d)) break; }
      }
      const lot = d.lot, v = (d.p + cu * d.U) / d.U;                   // what a unit of its work earns in this building
      if (!f.plan) f.plan = d;
      taken.add(lot); work.push([d.U, v, v]); specV = v; specU += d.U; specN += d.n;
    }
    f.specN = specN; permLeft -= k;
    // Promised more than this plan needs (its own money grew, or the plan shrank): the rest of the promise is let go.
    if (cu < Infinity) { let x = Math.floor(fund - cu * specU); for (const l of conLoans(f)) { if (!(x > 0)) break; if (l.h != null || l.seized) continue; const y = Math.min(x, l.lim - l.bal); if (y > 0) { l.lim -= y; x -= y; } } }
    work.sort((a, b) => b[1] - a[1]);
    let st = Math.max(0, f.stock);                                     // already built: does the first of the work
    for (const w of work) { const y = Math.min(st, w[0]); w[0] -= y; st -= y; }
    let n = 0, mv = null;
    const valOf = m => { let lo = m * x, hi = lo + x, val = 0, pos = 0; for (const [q, v] of work) { const a = Math.max(lo, pos), b = Math.min(hi, pos + q); if (b > a) val += (b - a) * v; pos += q; if (pos >= hi) break; } return val; };
    // Workers beyond its staff must be drawn from the town (drawRates): the (n+1)th costs the rate that
    // draws them, paid to the whole crew, so it is added while its work is worth more than what the crew's pay rises by.
    const totW = work.reduce((a, w) => a + w[0], 0);
    let sup = null; const ns = staff.length, rateAt = m => m <= ns ? f.hr : Math.max(f.hr, (sup || (sup = drawRates(f, BUILD_T)))[m - ns - 1] ?? Infinity);
    if (x > 0 && cu < Infinity) for (;;) {                             // the (n+1)th worker does units [n·x, (n+1)·x) of what's left
      // A hire for the last of the work is paid only while that work lasts (un of its x units), not the whole span (else a
      // builder a little short of finishing a small rebuild would count a full span's pay against a sliver of work and hire nobody).
      const val = valOf(n), un = Math.min(x, Math.max(0, totW - n * x)); if (!(un > 0) || !(val > cu * un * ((n + 1) * rateAt(n + 1) - n * rateAt(n)) / f.hr)) break;
      mv = val / x; n++;
    }
    const tot = work.reduce((a, w) => a + w[0], 0), totV = work.reduce((a, w) => a + w[0] * w[2], 0);
    const ordU = owedU + expU;
    // What its work is worth a unit: on average (its sales, for its books and payouts) and for its last worker (what one
    // more worker's output is worth: how far its pay may go, see "Hourly rates"). No work planned: its crew cost.
    f.crewEdge = x > 0 && cu < Infinity ? [n ? valOf(n - 1) / (cu * x) : null, valOf(n) / (cu * x)] : null;   // the last worker's work ÷ its crew cost (> 1), the next one's (≤ 1)
    f.specNeed = cu < Infinity ? Math.ceil(cu * Math.max(0, specU - Math.max(0, f.stock - owedU))) : 0;   // crew money for its homes for sale not yet built (kept back from payouts, see keepCash)
    // The rate its plan priced that crew at: what draws its last planned hire (rateAt). Raising past it
    // to fill the crew pays for workers the plan never counted on (see rateChoice).
    f.crewHr = n > ns ? rateAt(n) : null;                              // (none: it draws nobody new, and may still raise to keep its own)
    f.crew = n; f.specK = k; f.specV = specV; f.planU = tot; f.yK = tot / BUILD_T; f.av = tot > 0 ? totV / tot : cu; f.mv = mv ?? cu;
    f.ordFrac = specU > 0 && ordU > 0 ? ordU / (ordU + specU) : 1;
    f.workPays = n > 0; f.short = n > staff.length ? 1 : 0;
    f.price = S.mkt.price / 100;                                       // (shown as its price: a new home's value)
  }
}
// A builder puts up its next building for sale from what it has built (f.stock), if a permit is left (one per building:
// a house, or an apartment building of any size): the one it planned (buildPlans), on its lot if still free, else where
// that design pays best. With no plan (nothing pays at its crew cost), what it has built is sunk: it builds the design
// that loses least at its crew cost once it has built enough for it, where the homes at least cover the lot and the wait. Each apartment is its own home for sale. Its construction loans not yet secured on a home now
// are (on every apartment of a building). GDP counts each home when it sells, at what the buyer paid for the building
// (see transfer). Returns whether it built one.
function specBuild(f) {
  if (!(f.stock > 0)) return false;
  let d = f.plan;
  if (d && f.stock < d.U) return false;
  if (!permitOk()) { S.permitWaits++; return false; }
  const free = freeLots();
  if (d && !free.includes(d.lot)) { const a = designSums(homesAhead(f), f); let best = -1, bp = -Infinity; const g = S.mkt.th[2];
    for (const i of free) { const L = S.lots[i], p = (d.V * Math.pow(L.w, g) / Math.pow(S.lots[d.lot].w, g)) * a[d.n] - L.paid; if (p >= 0 && p > bp) { bp = p; best = i; } }
    if (best < 0) return false; d = Object.assign({}, d, { lot: best }); }
  if (!d) { const cu = margCost(f); d = cu < Infinity ? bestSite(cu, homesAhead(f), null, free, Infinity, -Infinity, f) : null;
    if (!d || f.stock < d.U || d.p + cu * d.U < 0) return false; }
  const lot = d.lot, L = S.lots[lot], bid = d.apt ? (S.nBldg = (S.nBldg || 0) + 1) : null, ids = [];
  f.stock -= d.U; f.plan = null; f.specN = Math.max(0, (f.specN || 0) - d.n);   // (its homes are now listed: no longer in its plan)
  for (let j = 0; j < d.n; j++) {
    const h = newHouse(lot, 100, S.day, d.bed, d.q);
    if (d.apt) { h.apt = true; h.bldg = bid; h.nU = d.n; h.un = j + 1; h.lpA = Math.floor(L.paid / d.n) + (j === 0 ? L.paid % d.n : 0); }
    h.ownerF = f.id; h.fresh = true; h.spec = true; S.houses.push(h); list(h); S.built++; ids.push(h.id);
  }
  if (d.apt) L.paid = 0;
  S.permitLog.push(S.day); S.bldgsUp = (S.bldgsUp || 0) + 1;
  for (const l of conLoans(f)) if (l.h == null && !l.seized) { if (!(l.bal > 0)) { coEnd(l); continue; } l.h = ids[0]; if (d.apt) l.hs = ids.slice(); l.lim = l.bal; }   // (the building is up: nothing more to draw; a promise never drawn ends)
  return true;
}
/* ---- How fast things let or sell at an asking price (Nathan, 2026-12-02: every landlord and seller chooses for itself) ----
   One record per market (S.hz): homes to let (R: ask vs what renters earn, letRef), business buildings to let (B: ask vs
   bizRentMkt), homes for sale (S: ask vs the home's value), business property for sale (P: ask vs propVal). Every day each
   empty or listed one adds a day at z = log(ask ÷ reference) and each letting or sale an event at its z; both fade with a
   year's memory. A daily fit gives the chance a day of letting or selling at z: λ(z) = e^(a − e·z) (the usual
   exponential-hazard model by maximum likelihood, pulled toward a prior: the market's typical wait at the reference
   (w0) and e = HZ_E0 give or take HZ_ESD). So every owner knows how much a higher ask slows letting or selling, from how
   fast comparable ones let or sold at their asks; each home also keeps its own record (lets vs expected), which scales λ
   for it (h.lk, as if one let had met expectations). */
const HZ_N = 41, HZ_LO = -3, HZ_STEP = 0.1, HZ_MEM = 365, HZ_E0 = 8, HZ_ESD = 1, HZ_ASD = 1.5;
const hzNew = (w0, e0 = HZ_E0, eLo = 0.5, eHi = 40, ctr = null) => ({ t: Array(HZ_N).fill(0), d: Array(HZ_N).fill(0), a0: Math.log(1 / w0), a: Math.log(1 / w0), e0, e: e0, eLo, eHi, m: 0, ctr });
const hzM = H => 0;   // asks are measured against the reference itself (a moving anchor that followed lettings ran away)
const hzBin = z => Math.max(0, Math.min(HZ_N - 1, Math.round((z - HZ_LO) / HZ_STEP)));
const hzClampZ = z => Math.max(HZ_LO, Math.min(HZ_LO + (HZ_N - 1) * HZ_STEP, z));
const hzRate = (H, z) => Math.exp(H.a - H.e * (z - hzM(H)));
// The asks the record has seen (a month or more of days at them), one step either side: owners choose within what the market
// has tried, and widen it a step at a time, instead of trusting the fitted line far beyond its data. Nothing yet: −0.5..0.5.
function hzSeen(H) {
  let lo = -1, hi = -1; for (let b = 0; b < HZ_N; b++) if (H.t[b] >= 30) { if (lo < 0) lo = b; hi = b; }
  const m = hzM(H); return lo < 0 ? [m - 0.5, m + 0.5] : [m + hzClampZ(HZ_LO + (lo - 1) * HZ_STEP), m + hzClampZ(HZ_LO + (hi + 1) * HZ_STEP)];
}
const hzSee = (H, z) => { if (Number.isFinite(z)) H.t[hzBin(z - hzM(H))] += 1; };
const hzHit = (H, z) => { if (Number.isFinite(z)) H.d[hzBin(z - hzM(H))] += 1; };
function hzFit(H) {                                                     // daily: fade, then Newton steps on the penalized log-likelihood
  const k = Math.exp(-1 / HZ_MEM); for (let b = 0; b < HZ_N; b++) { H.t[b] *= k; H.d[b] *= k; }
  let a = H.a, e = H.e; const pa = 1 / (HZ_ASD * HZ_ASD), pe = 1 / (HZ_ESD * HZ_ESD);
  for (let it = 0; it < 6; it++) {
    let ga = -(a - H.a0) * pa, ge = -(e - H.e0) * pe, haa = -pa, hee = -pe, hae = 0;
    for (let b = 0; b < HZ_N; b++) {
      if (!(H.t[b] > 0) && !(H.d[b] > 0)) continue;
      const z = HZ_LO + b * HZ_STEP, m = H.t[b] * Math.exp(a - e * z);
      ga += H.d[b] - m; ge += z * (m - H.d[b]); haa -= m; hee -= z * z * m; hae += z * m;
    }
    const det = haa * hee - hae * hae; if (!(det > 0)) break;
    const da = -(hee * ga - hae * ge) / det, de = -(haa * ge - hae * ga) / det;
    a += Math.max(-1, Math.min(1, da)); e += Math.max(-2, Math.min(2, de));
  }
  if (Number.isFinite(a) && Number.isFinite(e)) { H.a = a; H.e = Math.max(H.eLo, Math.min(H.eHi, e)); }
}
// How long a tenancy lasts (days), from tenancies ending against tenant-days, a year's memory, as if TEN_PRIOR tenancies of
// T0 days had been seen.
const TEN_PRIOR = 2;
const tenLen = (T, T0) => (T.x + TEN_PRIOR * T0) / (T.n + TEN_PRIOR);
const tenFade = T => { const k = Math.exp(-1 / HZ_MEM); T.x *= k; T.n *= k; };
// The rent a landlord asks (cents a month). A home is empty until it lets (λ(r) a day, its market's record and its own) and
// let until the tenancy ends (μ(r) a day: tenants leave, move somewhere cheaper or fall behind and are evicted more often
// at a higher rent: the record of tenancies ending at each rent, S.hz.RE; business buildings: a fixed chance from how long
// their tenancies last). The share of the time it is let is λ ÷ (λ + μ), so the rent earned a day is r·λ(r) ÷ (λ(r) + μ(r));
// the landlord asks the r that makes that largest, within the asks its market has tried (hzSeen). ref: what the record
// measures against; f: its own record's factor; E: the tenancy-end record, or T: a tenancy's expected length.
function askFor(H, ref, f = 1, E = null, T = 365) {
  const [lo, hi] = hzSeen(H); let best = -Infinity, bz = lo;
  for (let z = lo; z <= hi + 1e-9; z += 0.02) {
    const l = f * hzRate(H, z), m = E ? hzRate(E, z) : 1 / T, v = z + Math.log(l / (l + m));
    if (v > best) { best = v; bz = z; }
  }
  return ref * Math.exp(bz);
}
const rentRef = h => S.mkt.rent * rentF(h);                             // a home's market rent (cents a month)
// Landlords and sellers measure asks against what renters earn (letRef), not against the market rent: the market rent is
// the average of the rents they set, so asks measured against it fed on themselves (asking a bit over the average lifted
// the average), while how fast a home lets depends on what people can pay. A month of the average weekly wage (S.wRefM,
// set daily), scaled so day 1's market rent is the yardstick (S.rw0), times the home's size, location and wear (rentF).
const rentYard = () => S.rw0 && S.wRefM > 0 ? S.rw0 * S.wRefM : S.mkt.rent;   // a standard home's rent by what renters earn
const letRef = h => S.rw0 ? S.rw0 * S.wRefM * rentF(h) : rentRef(h);
function wageRefDay() { const w = avgWageNow() * 30 / 7; if (w > 0) { S.wRefM = w; if (!S.rw0) S.rw0 = S.mkt.rent / w; } }
const ownLet = h => h.lk ? (h.lk.d + 1) / (h.lk.L + 1) : 1;
const rentTarget = h => Math.max(rentFloor(), Math.round(askFor(S.hz.R, letRef(h), ownLet(h), S.hz.RE)));
const stepTo = (x, target, k) => Math.round(Math.max(x * (1 - k), Math.min(x * (1 + k), target)));   // at most k of the way a step
/* ---- Asks start high and come down (Nathan, 2026-12-03). Every home put up for sale or to let (new homes from builders,
   resales, banks' foreclosures, apartments, re-lets) starts where its owner chooses (startZ), and
   its owner cuts it every day by the share it chooses (k, log points a day) until someone buys or rents it. Faster cuts
   sell sooner at a lower price, with less holding cost and waiting; slower ones get more but wait longer. Each owner picks
   the k that makes the listing worth most to them (cutPlan), from the market's record of how fast homes sell or let at
   each ask (hzFit, over the whole range of asks the falling asks pass through), their own holding cost a
   day (c) and what waiting costs them (ρ a day). Re-chosen weekly from where the ask stands. A seller who needs the money
   weighs it the same way: its money runs out in D days, and then the bank takes the home and sells it (forcedWorth: what
   such a sale brings, less foreclosure costs), so it cuts faster; in debt, waiting costs it the debt's rate; a bank holding
   a foreclosure waits at its mortgage rate plus how short of money it is. Asks are measured against the home's
   comparables' value (saleRef) and the landlords' yardstick (letRef: what renters earn). Renewing a sitting tenant's rent
   (rentTarget) and business property's rents and asks are not part of it. ---- */
const CUT_KS = [   // a starting grid; the best speed is then narrowed to any value between its neighbours (see cutPlan)
  0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.004, 0.007, 0.01, 0.015, 0.02, 0.03, 0.05, 0.08, 0.12, 0.2, 0.35, 0.6, 1], CUT_DZ = 0.02;
// What a listing falling at k a day from z0 (log ask ÷ ref) is worth today: deals come at f·λ(z) a day (H's record); pay(z):
// what a deal at z brings (a sale's price; a letting's rent until the tenancy ends); payJ(z): how much of the value of the
// home falling empty again (J) a deal at z brings back (a letting: the discounted chance the tenancy has ended); c a day to
// hold it until then; ρ a day on the money; at zMin the ask stops falling (a floor) and it waits there. D > 0: after D days it
// goes for dv. Returns [w, wJ]: its worth is w + wJ·J.
function cutWorth(H, z0, k, f, rho, c, pay, payJ, zMin, D, dv) {
  let z = Math.max(z0, zMin), Sv = 1, disc = 1, t = 0, w = 0, wJ = 0;
  for (let it = 0; it < 2000; it++) {
    if (D > 0 && t >= D - 1e-9) { w += disc * Sv * dv; break; }
    if (z <= zMin + 1e-9) { const l = f * hzRate(H, zMin); w += disc * Sv * (l * pay(zMin) - c) / (l + rho); if (payJ) wJ += disc * Sv * l * payJ(zMin) / (l + rho); break; }
    if (Sv * disc < 1e-6) break;
    const dz = Math.min(CUT_DZ, z - zMin, D > 0 ? k * (D - t) : Infinity), dt = dz / k, zm = z - dz / 2;
    const l = f * hzRate(H, zm), q = Math.exp(-l * dt), dh = Math.exp(-rho * dt / 2);
    w += disc * Sv * ((1 - q) * pay(zm) * dh - c * dt * (1 + q) / 2 * dh); if (payJ) wJ += disc * Sv * (1 - q) * payJ(zm) * dh;
    Sv *= q; disc *= dh * dh; t += dt; z -= dz;
  }
  return [w, wJ];
}
// The cut speed that makes the listing worth most. A sale: its worth from where the ask stands. A letting (payJ given): the
// home falls empty again when the tenancy ends and its ask starts high again (zF); with this speed every time, that fresh
// vacancy is worth J = w ÷ (1 − wJ) (from zF), and the listing w + wJ·J (from z0). Returns { k, w }.
function cutPlan(H, z0, f, rho, c, pay, zMin, D = 0, dv = 0, payJ = null, zF = z0) {
  let best = { k: CUT_KS[0], w: -Infinity };
  for (const k of CUT_KS) {
    const [w, wJ] = cutWorth(H, z0, k, f, rho, c, pay, payJ, zMin, D, dv);
    let v = w;
    if (payJ) { const [wf, wfJ] = Math.abs(zF - z0) < 1e-9 ? [w, wJ] : cutWorth(H, zF, k, f, rho, c, pay, payJ, zMin, D, dv); v = w + wJ * wf / Math.max(1e-9, 1 - wfJ); }
    if (v > best.w) best = { k, w: v };
  }
  // Any speed (not only the grid's): narrowed between the grid speeds either side of the best (golden section on log k).
  const at = k => { const [w, wJ] = cutWorth(H, z0, k, f, rho, c, pay, payJ, zMin, D, dv); if (!payJ) return w; const [wf, wfJ] = Math.abs(zF - z0) < 1e-9 ? [w, wJ] : cutWorth(H, zF, k, f, rho, c, pay, payJ, zMin, D, dv); return w + wJ * wf / Math.max(1e-9, 1 - wfJ); };
  const i = CUT_KS.indexOf(best.k), gr = (Math.sqrt(5) - 1) / 2;
  let a = Math.log(i > 0 ? CUT_KS[i - 1] : best.k / 3), b = Math.log(i < CUT_KS.length - 1 ? CUT_KS[i + 1] : best.k * 3);
  let x1 = b - gr * (b - a), x2 = a + gr * (b - a), v1 = at(Math.exp(x1)), v2 = at(Math.exp(x2));
  for (let it = 0; it < 10; it++) { if (v1 >= v2) { b = x2; x2 = x1; v2 = v1; x1 = b - gr * (b - a); v1 = at(Math.exp(x1)); } else { a = x1; x1 = x2; v1 = v2; x2 = a + gr * (b - a); v2 = at(Math.exp(x2)); } }
  if (v1 > best.w) best = { k: Math.exp(x1), w: v1 }; if (v2 > best.w) best = { k: Math.exp(x2), w: v2 };
  return best;
}
// Business property's asking price (not part of the falling-ask scheme above). Listed at price
// p, a sale comes at λ(p) a day (its market's record), holding costs c a day and waiting costs ρ a day: W(p) = (λ(p)·p − c) ÷
// (λ(p) + ρ); the seller asks the p that makes it largest, within the asks the record has tried; one who needs the money
// within D days asks no more than sells within D on average. Returns { z: log(ask ÷ ref), w: W }.
function sellerAsk(H, ref, rho, c, D = 0) {
  const [lo, hi] = hzSeen(H), zD = D > 0 ? hzM(H) + (H.a + Math.log(D)) / H.e : Infinity;
  let best = -Infinity, bz = lo;
  for (let z = lo; z <= hi + 1e-9; z += 0.02) {
    if (z > zD && z > lo) break;
    const l = hzRate(H, z), w = (l * ref * Math.exp(z) - c) / (l + rho);
    if (w > best) { best = w; bz = z; }
  }
  return { z: bz, w: best };
}
// The value of a letting at rent r (cents: its rent for the expected tenancy, discounted at ρ a day; tenancies end at μ(r),
// the record of tenancies ending at each rent) and the discounted chance the tenancy has ended.
const letPay = (h, rho) => z => { const r = letRef(h) * Math.exp(z), m = hzRate(S.hz.RE, z); return r / 30 / (m + rho); };
const letJ = rho => z => { const m = hzRate(S.hz.RE, z); return m / (m + rho); };
// A landlord's waiting cost: their mortgage rate on it, else their bank's savings rate (a day).
const llRho = h => { const o = S.cit[h.ownerC], l = h.loan != null ? S.loans[h.loan] : null; return Math.max(1e-6, (l && !l.closed ? l.rate : S.firms[o.bk].sav) / 36500); };
// The starting ask is the owner's own choice too: among the
// asks the market's record has tried (hzSeen), the start that, with its best cut speed, makes the listing worth most
// (startZ). Cached on the home for the day (rentCut asks it weekly).
function startZ(H, plan) {
  const [lo, hi] = hzSeen(H); let bz = hi, bw = -Infinity;
  for (let z = lo; z <= hi + 1e-9; z += 0.1) { const w = plan(z); if (w > bw) { bw = w; bz = z; } }
  return bz;
}
const RS0 = new WeakMap();
function rentStart(h) {
  { const x = RS0.get(h); if (x && x.day === S.day && x.S === S) return x.v; }
  const ref = letRef(h), rho = llRho(h), zMin = Math.log(rentFloor() / ref);
  const z = startZ(S.hz.R, z0 => cutPlan(S.hz.R, z0, ownLet(h), rho, 0, letPay(h, rho), zMin, 0, 0, letJ(rho), z0).w);
  const v = Math.max(rentFloor(), Math.round(Math.exp(z) * ref)); RS0.set(h, { S, day: S.day, v }); return v;
}
function rentCut(h) {                                                  // the landlord's cut speed for an empty home's asking rent
  const ref = letRef(h), rho = llRho(h);
  return cutPlan(S.hz.R, Math.log(h.rentAsk / ref), ownLet(h), rho, 0, letPay(h, rho), Math.log(rentFloor() / ref), 0, 0, letJ(rho), Math.log(rentStart(h) / ref)).k * homeOwnerFeel(h, NZ.cut);   // (feel: some landlords cut faster, Randomness in choices)
}
// A home falls empty: its owner starts the asking rent high and picks how fast to cut it.
function homeVacant(h) { h.vacantSince = S.day; h.rentAsk = h.ownerC >= 0 ? Math.max(1, Math.round(rentStart(h) * homeOwnerFeel(h, NZ.rent))) : 0; h.rent0 = h.rentAsk; h.rk = h.ownerC >= 0 ? rentCut(h) : 0; }
// Buyers don't count on the town's past home-price trend: a rising price tells a buyer nothing about where it goes next
// (as with shares, "No momentum"). A home's wear is already in its keeping cost.
const homeWear = h => houseValue(h) - valueAt(h, h.cond - DECAY);       // value a day of wear takes off it (cents)
// The share of its worth a day of wear takes (κ × a day's wear): what it would sell for and the rent it brings both fall at it.
const wearRate = h => S.mkt.th[3] * Math.min(DECAY, Math.max(0, h.cond)) / 100;
// Keeping a home is its owner's choice: repair it as it wears (a month of repairs, upkeepMonth), or let it run down and come
// down at condition 0 in lifeYears. Owners repair only when a repair pays (repairWorth), so buyers, landlords and sellers
// count the cheaper of the two, not repairs in every case.
const upkeepMonth = () => cents(indPrice(REP)) * DECAY * 30 / REPAIR_PTS;
const lifeYears = h => Math.max(0, h.cond) / (DECAY * 365);
// Running it down costs, a year per dollar of its worth, what must be set aside at y to have that dollar back when it's gone.
const sinkF = (h, y) => { const T = lifeYears(h); return T <= 0 ? Infinity : y > 1e-6 ? y / (Math.pow(1 + y, T) - 1) : 1 / T; };
const keepMonth = (h, v, y) => Math.min(upkeepMonth(), v * sinkF(h, y) / 12);   // the cheaper of the two, a month
// What r a month of rent from h is worth to someone whose money earns y a year elsewhere: kept up for good (rent less
// repairs), or run down (the rent until it comes down), whichever is worth more.
const incomeValue = (h, r, y) => { y = Math.max(1e-4, y); return Math.max(0, 12 * (r - upkeepMonth()) / y, 12 * r * (1 - Math.pow(1 + y, -lifeYears(h))) / y); };
// The rent a landlord would really get from h, a month on average: a sitting tenant's rent; empty, the rent it would ask
// (rentTarget) times the share of the time the letting record says a home at that ask is let.
const letShareAt = (h, r) => { const z = Math.log(r / letRef(h)), l = ownLet(h) * hzRate(S.hz.R, z); return l / (l + hzRate(S.hz.RE, z)); };
const letWorth = h => h.occ >= 0 && h.occ !== h.ownerC && h.rent > 0 ? h.rent : rentTarget(h) * letShareAt(h, rentTarget(h));
// Who is selling home h and what waiting costs them. pressed: they need the money (the sale won't be a comparable).
// Wear is a share of what the home will fetch, added to the waiting cost ρ, not a fixed cost a day at the comparables' value
// (that would make a deeply cut ask look worse than any price).
function homeSeller(h) {
  const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30), o = h.ownerC >= 0 ? S.cit[h.ownerC] : null;
  const rentIn = o && h.occ >= 0 && h.occ !== h.ownerC ? h.rent / 30 : 0, c = -rentIn, w = wearRate(h);
  if (h.fore && h.loan != null) { const b = S.firms[S.loans[h.loan].bk]; return { rho: (S.rate + (b.lam || 0)) / 36500 + w, c, D: 0, pressed: true, forced: true }; }
  if (h.ownerF >= 0) { const f = S.firms[h.ownerF]; return { rho: (f.g === BANK ? S.rate + (f.lam || 0) : buildRate(f) * 100) / 36500 + w, c, D: 0, pressed: !!h.fore, forced: true }; }
  const l = h.loan != null ? S.loans[h.loan] : null, rho = (l && !l.closed ? l.rate : S.firms[o.bk].sav) / 36500 + w;
  const od = Math.max(1, ownDay(o, essDay)), pressed = owes(o) > 0 || o.cash + o.dep < 14 * od, dr = o.debt > 0 && S.firms[o.debtBk] ? S.firms[o.debtBk].rate / 36500 : 0;   // in debt: what the debt costs them
  return { rho: Math.max(1e-6, rho, dr > 0 ? dr + w : 0), c, D: pressed ? Math.max(7, (o.cash + o.dep) / od) : 0, pressed, forced: false, o };
}
// Sellers measure asks against the home's comparables' value (saleRef) and its rent value: the rent it would really bring
// (letWorth: a sitting tenant's rent, else the rent its owner would ask times the share of the time it would be let), kept
// up or run down (incomeValue), is worth that to a buyer whose money earns the town's required yield elsewhere (reqYield).
// A trickle of cash sales can drag the comparables far below what homes earn, but no buyer who could let it out values it
// below that, so a seller doesn't measure its ask against less. (Banks still appraise from the comparables.)
const rentValue = h => incomeValue(h, letWorth(h), reqYield());
const saleRef = h => Math.max(1, houseValue(h), rentValue(h));
function saleStart(h) {                                                // (see rentStart)
  const s = homeSeller(h), R = saleRef(h), dv = s.D > 0 ? forcedWorth(h, s.c) : 0;
  return Math.max(1, Math.round(R * Math.exp(startZ(S.hz.S, z0 => cutPlan(S.hz.S, z0, 1, s.rho, s.c, z => R * Math.exp(z), HZ_LO, s.D, dv).w))));
}
// What a forced sale brings (cents): what the listing is worth to a bank selling it after a foreclosure (the best ask held
// from the record, at the bank's waiting cost: its mortgage rate plus how short of money it is), less the foreclosure costs.
function forcedWorth(h, c) {
  const R = saleRef(h), Hz = S.hz.S, b = h.loan != null ? S.firms[S.loans[h.loan].bk] : null, rho = (S.rate + (b && b.lam || 0)) / 36500 + wearRate(h);
  let best = 0; for (let z = HZ_LO; z <= 1 + 1e-9; z += 0.05) { const l = hzRate(Hz, z); best = Math.max(best, (l * R * Math.exp(z) - c) / (l + rho)); }
  return best * (1 - FORE_COST);
}
// The seller's cut speed from where the ask stands (cutPlan): { k, w: the listing's worth, s: homeSeller }. A pressed seller's
// money runs out in s.D days; then the bank takes it and sells it (forcedWorth).
function homeCut(h, ask = h.sale.ask) {
  const s = homeSeller(h), R = saleRef(h);
  const a = cutPlan(S.hz.S, Math.log(Math.max(1, ask) / R), 1, s.rho, s.c, z => R * Math.exp(z), HZ_LO, s.D, s.D > 0 ? forcedWorth(h, s.c) : 0);
  return { k: a.k * homeOwnerFeel(h, NZ.cut), w: a.w, s };   // (feel: some sellers cut faster, Randomness in choices)
}
// What keeping it is worth to an owner who isn't pressed: the rent it brings (or would: the rent they'd choose and the share
// of the time it would be let at it; their own home, its market rent) less wear, for as long as they'd hold it, at their ρ.
function keepWorth(h, s) {
  const r = h.occ === h.ownerC ? rentRef(h) : letWorth(h);
  return r / 30 / s.rho;                                                  // (s.rho counts wear: the rent falls with it)
}
function housingDay(essDay) {
  const P = params, live = liveHouses(), rng = S.rng;
  const monthlyInc = c => c.inc / INC_DAYS * 30;
  S.bedN = S.cit.map(c => c.dead || isMinor(c) ? 1 : bedsNeeded(c));
  valueDay();
  const need = c => S.bedN[c.id - 1];
  // 1. Wear and tear. A house that reaches 0 is torn down and its occupant has to move; the owner keeps the lot.
  for (const h of live) {
    h.cond -= DECAY;
    if (h.cond <= 0) clearHouse(h);
  }
  // Landlords' and sellers' records (see hzFit): yesterday's days empty or listed at each ask, tenancies ending, the fits.
  wageRefDay(); hzFit(S.hz.R); hzFit(S.hz.RE); hzFit(S.hz.S);
  for (const h of liveHouses()) {
    const isLet = h.occ >= 0 && h.ownerC >= 0 && h.occ !== h.ownerC && h.rent > 0;
    if (h.wasLet && !isLet) hzHit(S.hz.RE, h.letZ);                     // a tenancy ended at this rent
    if (isLet) { h.letZ = Math.log(h.rent / letRef(h)); hzSee(S.hz.RE, h.letZ); }
    h.wasLet = isLet;
    if (h.occ < 0 && h.ownerC >= 0 && !h.fore) {
      if (!(h.rentAsk > 0)) homeVacant(h);
      const z = Math.log(h.rentAsk / letRef(h)); hzSee(S.hz.R, z);
      if (!h.lk) h.lk = { d: 0, L: 0 }; h.lk.L += hzRate(S.hz.R, z);
    }
  }
  // 2. Empty lots: their owners rebuild or sell them to a builder (lotDecide). Builders build rebuild orders first (paid
  //    up front, no permit needed), then the building for sale it planned (specBuild: a house or an apartment building,
  //    whichever design earns it the most, see bestDesign), if a building permit is left. Lots of apartment buildings
  //    whose apartments are all gone are sold (aptLotSell). The lot's part of a sale on a lot the builders never paid for goes to the
  //    builder's owners (the town's undeveloped land they held); see transfer.
  S.lots.forEach((L, i) => { if (L.own >= 0 && !L.ord) lotDecide(i, essDay); });
  if (S.lots.some(L => L.held)) { const used = new Set(liveHouses().map(h => h.lot)); S.lots.forEach((L, i) => { if (L.held && !used.has(i)) aptLotSell(i); }); }
  for (const f of openFirms(B)) for (let guard = 0; guard < 20; guard++) {
    const oi = S.hq.findIndex(o => o.f === f.id || S.firms[o.f].closed);
    if (oi >= 0) {
      const o = S.hq[oi];
      if (o.f !== f.id) { o.f = f.id; o.c = 0; }                         // its builder closed: another takes it over (the money went with the first)
      if (f.stock < o.u) break;
      f.stock -= o.u; f.pre -= o.c; S.hq.splice(oi, 1);
      const h = newHouse(o.lot, 100, S.day, o.bed, o.q), c = S.cit[o.ci]; S.houses.push(h); S.built++; S.rebuilds++; S.gdpD.home += o.c0 ?? o.c;   // GDP: what the owner paid
      if (c.dead) { h.ownerF = f.id; list(h); } else { h.ownerC = o.ci; homeVacant(h); }
      if (o.loan != null && !S.loans[o.loan].closed) { const l = S.loans[o.loan]; if (c.dead) { closeLoan(l, 0); } else { l.h = h.id; h.loan = l.id; } }   // a rebuild on credit: the loan is now a mortgage on it
      continue;
    }
    if (!specBuild(f)) break;
  }
  // 3. Rent day. Tenants pay a month ahead. One who can't pay in full falls behind: the lease still
  //    rolls on, and the unpaid part is owed to the landlord. Next rent day they owe this month plus
  //    the arrears, paying arrears first; if they're still a full month or more behind, they're evicted
  //    and the arrears become their debt to the landlord (see addRentDebt). While behind they can't move to a cheaper home. At renewal the
  //    landlord sets the rent it would ask if the home were empty (rentTarget: a higher rent against the chance and cost of
  //    it sitting empty), with no limit on how far it moves from the old rent. The tenant moves (their own choice) when an
  //    empty home is worth more to them (homeTaste) less its asking rent than this one less its rent, by more, over a
  //    year, than the cost of moving (MOVE_DAYS of their household income: time off, hauling), within their own rent budget
  //    (maxRent: what their spending plan leaves after the household's essentials) and their cash.
  const vacant = () => liveHouses().filter(h => h.occ < 0 && h.ownerC >= 0 && !h.fore);   // empty homes a citizen owns (listed ones too)
  // The most rent a household would pay (cents a month): what they pay now
  // (cur) plus their spending plan's month less a month of their household's basics.
  const maxRent = (c, cur) => cur + 30 * spendPlan(c, essDay) - 30 * (cents(indPrice(0)) + cents(indPrice(1))) * (1 + depsOf(c));
  const essGoods = cents(indPrice(0)) + cents(indPrice(1)), depCost = c => depsOf(c) * 30 * essGoods;   // a month of basics for the people they pay for
  for (const h of liveHouses()) {
    if (h.occ < 0 || h.ownerC < 0 || h.occ === h.ownerC || h.due !== S.day) continue;
    const t = S.cit[h.occ];
    { const was = h.rent; h.rent = rentTarget(h); if (h.rent > was) h.rentUpDay = S.day; }   // renews at what the landlord would ask now
    const moveCost = MOVE_DAYS * monthlyInc(t) / 30;
    let cheaper = null;
    if (h.owed <= 0) {                                                 // a better home for them: worth more to them, less its rent, by more than moving costs
      const tt = tasteOf(t), top = Math.min(maxRent(t, h.rent), t.cash + t.dep), here = homeTaste(t, h, tt) - h.rent;
      const v = rentalFor(t, vacant(), top, tt); if (v && 12 * (homeTaste(t, v, tt) - v.rentAsk - here) > moveCost) { cheaper = v; t.moveTop = top; t.moveDay = S.day; }
    }
    if (cheaper) { h.occ = -1; t.home = -1; h.rent = 0; h.owed = 0; homeVacant(h); continue; }
    const wasBehind = h.owed > 0, bill = h.owed + h.rent, pay = Math.min(bill, t.cash + Math.min(t.dep, S.firms[t.bk].res));
    if (pay > 0) { payOut(t, pay); const ll = S.cit[h.ownerC]; ll.cash += pay; addInc(ll, pay); addOut(pay); ll.rentIn += pay; t.rentPaid += pay; S.sp += pay; S.gdpD.rent += pay; }
    h.owed = bill - pay;
    if (wasBehind && h.owed >= h.rent) { evict(h, true); continue; }
    h.due = S.day + LEASE_DAYS;
  }
  // 4. Mortgage payments: interest is the bank's income, principal goes back to its reserves.
  //    Three missed payments and the bank forecloses and sells the house. An owner who owes more than the home is
  //    worth weighs walking away on each due date (walkAway).
  S.mr.exp *= BL_KEEP; S.mr.def *= BL_KEEP;                          // the town's mortgage record (see mortBase): ~5-year memory
  const W = decayW();
  for (const l of S.loans) {
    if (l.closed) continue;
    S.mr.exp += mNow(l) / 365; if (l.x) l.fe = (l.fe || 0) + W / 365;   // (l.fe, l.fd: its own record, for pdFit)
    const c = S.cit[l.ci], h = l.h != null ? S.houses[l.h] : null;   // h null: a rebuild on credit not finished yet
    if (l.due !== S.day) continue;
    if (h && !l.walk && !h.fore && walkAway(c, h, l)) { l.walk = true; S.walkaways++; }
    l.due += 30;
    if (!l.walk && payOut(c, l.pay)) {
      const int = Math.round(l.bal * l.rate / 100 / 12), prin = Math.min(l.bal, l.pay - int), bank = S.firms[l.bk];
      addOut(l.pay - prin);   // (the interest is spending; principal paid down is saving)
      bank.cash += l.pay - prin; bank.res += prin; l.bal -= prin; l.missed = 0;
      if (l.bal <= 0) { l.closed = true; if (h) h.loan = null; }   // (h null: a rebuild on credit paid off before it was finished)
    } else if (++l.missed >= 3 && !h) { closeLoan(l, 0); S.mr.def++; l.fd = W; }   // nothing built to take yet: what's owed becomes their debt
    else if (l.missed >= 3 && !h.fore) {
      h.fore = true; S.foreclosures++; S.mr.def++; l.fd = W; if (h.occ === l.ci) evict(h, true);
      h.sale = null; list(h);
    }
  }
  // 5. Savings interest, monthly, at each saver's bank's rate, out of what that bank has earned.
  if (S.day % 30 === 0) for (const c of S.cit) {
    const bank = S.firms[c.bk], int = Math.min(Math.max(0, bank.cash), Math.floor(c.dep * bank.sav / 100 / 12));
    if (int > 0) { bank.cash -= int; bank.res += int; c.dep += int; if (c.fund) S.fi += int; else if (!c.trust) addInc(c, int); }   // (a fund's: its clients' income, as its dividends)
  }
  if (S.day % 30 === 0) for (const f of S.firms) {                    // businesses' savings earn the same
    if (f.closed || f.g === BANK || !(f.dep > 0)) continue;
    const bank = fBank(f), int = Math.min(Math.max(0, bank.cash), Math.floor(f.dep * bank.sav / 100 / 12));
    if (int > 0) { bank.cash -= int; bank.res += int; f.dep += int; f.depInt = (f.depInt || 0) + int; }
  }
  // 6. Listings: long-empty rentals, owners short of cash, and landlords cashing out:
  //    on each rent day a landlord sells a let home when a year of its rent, less keeping it, earns less on its value
  //    than their savings would (holdPays).
  for (const h of liveHouses()) {
    if (h.sale || h.ownerC < 0) continue;
    const o = S.cit[h.ownerC];
    if (owes(o) > 0 && h.id !== o.home) list(h);                      // in debt: homes they don't live in are sold to pay it
    else if (h.occ < 0 && S.day - h.vacantSince >= LIST_VACANT_DAYS) list(h);
    else if (o.cash + o.dep < 14 * essDay && h.occ !== h.ownerC) list(h);
    else if (h.occ >= 0 && h.occ !== h.ownerC && h.due === S.day + LEASE_DAYS && !holdPays(o, h)) list(h, "cash");
  }
  for (const c of S.cit) if (c.home >= 0 && c.cash + c.dep < 7 * essDay) {   // broke owner-occupier sells and rents
    const h = S.houses[c.home]; if (h.ownerC === c.id - 1 && !h.sale && homesOf(c).length === 1) list(h);
  }
  // Every day each listed home's ask is cut by its seller's chosen speed (h.sale.k), and each empty rental's asking rent by
  // its landlord's (h.rk), never below the rent floor. Weekly each re-chooses its speed from where the ask stands
  // (homeCut, rentCut); a seller who isn't pressed takes the home off the market when keeping it is worth more than the
  // listing (keepWorth).
  for (const h of liveHouses()) {
    if (h.sale && h.cond > 10) hzSee(S.hz.S, Math.log(h.sale.ask / saleRef(h)));   // a day listed at this ask (sellers' record; homes too run down for any buyer aren't on offer)
    if (h.sale && S.day > h.sale.since) {
      if ((S.day - h.sale.since) % 7 === 0) {
        const a = homeCut(h);
        if (a.s.pressed) h.sale.pressed = true;                          // an owner selling under pressure: the sale won't be a comparable
        if (!a.s.forced && !a.s.pressed && keepWorth(h, a.s) > a.w) h.sale = null;   // better to keep it (a landlord cashing out too: the comparables may value the home above what its rent earns)
        else h.sale.k = a.k;
      }
      // (Its plan, cutPlan, stops the ask at the lowest the record has seen, HZ_LO below the reference, and waits there; the ask
      // is floored there too, so it can't fall to a cent.)
      if (h.sale) h.sale.ask = Math.max(1, Math.round(Math.max(Math.min(h.sale.ask, saleRef(h) * Math.exp(HZ_LO)), h.sale.ask * Math.exp(-h.sale.k))));
    }
    if (h.occ < 0 && h.ownerC >= 0 && !h.fore && S.day > h.vacantSince) {
      if ((S.day - h.vacantSince) % 7 === 0 || h.rk == null) h.rk = rentCut(h);
      h.rentAsk = Math.max(S.rentFl = rentFloor(), Math.round(h.rentAsk * Math.exp(-h.rk)));   // (S.rentFl: the floor today, for the self-test)
    }
  }
  // 7. Buyers. Renters and the homeless buy to live in when owning pays them (Nathan, 2026-12-02; by their own
  //    taste). The full monthly cost of owning: interest on the loan (at the offer's rate), the interest the down
  //    payment no longer earns (their bank's savings rate), keeping it (the cheaper of a month of repairs and running it down,
  //    keepMonth); no bet on the price
  //    trend; principal repaid is saving, not a cost. (Buying counts no moving costs.) Each listed home is
  //    worth something to them a month (homeTaste); they pick the one whose worth less the cost of owning it at its ask is
  //    highest, and buy it when that beats where they live now (its worth to them less their rent; living with family: a
  //    standard home at the market rent; homeless: anything beats it) and a bank will lend (the bank judges whether their
  //    income carries the payment, and lends against the comparables' value).
  //    Anyone not buying a home to live in may buy one to let: the listing whose rent they'd really get
  //    (letWorth), kept up or run down, is worth most over its price, with what their money earns elsewhere on their own
  //    part and a mortgage's rate on the rest; their shares count when the home earns more than the shares pay them.
  //    Each buyer has a most they'd pay (bidMax): a buyer moving in, the price at which owning it (at the lowest rate in town)
  //    is just as good as where they live now, within their down payment; a landlord, the highest price at which it still
  //    pays them, within their down payment. Two or more buyers for one home bid against each other: the top bidder
  //    pays what the runner-up would (at least the ask, at most their own most); if they can't close (no bank offer at
  //    that price), the next tries the same way.
  let wanted = 0, rationed = 0;
  const upkeep = upkeepMonth();   // a month of repairs
  const bids = new Map();
  const lwDay = new Map(), lw = h => { let v = lwDay.get(h.id); if (v == null) lwDay.set(h.id, v = letWorth(h)); return v; };   // (letWorth, once a day a home)
  const books = bookMap();
  for (const i of shuffledOrder(S.cit.length, rng)) {
    const c = S.cit[i];
    if (c.dead || isMinor(c)) continue;
    const avail = c.cash + Math.min(c.dep, S.firms[c.bk].res), cushion = 30 * ownDay(c, essDay);
    if (owes(c) > 0) continue;                                         // debt gets paid before anything new is bought
    const act = homeAct(c); if (!homeLooks(c, act)) continue;          // not checking the listings today
    const myBanks = homeBanks(c, act); c.homeBanks = myBanks;
    const listings = liveHouses().filter(h => h.sale && h.ownerC !== i && h.cond > 10).sort((a, b) => a.sale.ask - b.sale.ask || a.id - b.id);
    const ownsHome = c.home >= 0 && S.houses[c.home].ownerC === i;
    let bidIn = false;
    if (!ownsHome) {
      const curRent = c.home >= 0 ? S.houses[c.home].rent : c.with >= 0 && dwelling(c) >= 0 ? S.mkt.rent : Infinity;   // living with family: compare with the market rent
      const tt = tasteOf(c), here = c.home >= 0 ? homeTaste(c, S.houses[c.home], tt) : tt.R;
      const slack = curRent === Infinity ? Infinity : curRent - here;  // what where they live now costs them beyond its worth to them, a month
      // A home they could buy: the down payment, and if they borrow, the lowest offer from a bank with the money at which
      // owning it is at least as good as where they live now. Cheap tests first: no bank offers less than
      // the lowest rate in town. why: set to "money" when the only thing missing was a bank with the money.
      const minRate = S.rate, sav = S.firms[c.bk].sav;
      const ownCost = (h, price, loan, r) => loan * r / 1200 + (price - loan) * sav / 1200 + keepMonth(h, price, sav / 100);   // a month
      const fits = (h, V) => (price, loan, pay, r) => ownCost(h, price, loan, r) <= V + slack;   // whether they can carry the payment is the bank's judgement (mortQ prices it)
      const loanAt = price => price - Math.max(0, Math.min(price, avail - cushion));
      const ok = (h, price, value, V, why) => {
        const own = Math.min(price, avail - cushion), fit = fits(h, V);
        if (own < price * P.downPct / 100) return null;
        const loan = price - Math.max(0, own);
        if (loan > 0) {
          if (!fit(price, loan, mortgagePay(loan, minRate), minRate)) return null;
          const acc = o => fit(price, loan, o.pay, o.r), q = mortTerm(c, loan, value, own, 0, acc).q, o = bestOffer(q, books, c, Math.max(0, own - c.cash), acc, myBanks);
          if (!o) { if (why && q.why === "money") why.money = loan; return null; }
        } else if (!fit(price, 0, 0, 0)) return null;
        return loan;
      };
      const byTaste = listings.map(h => { const V = homeTaste(c, h, tt); return { h, V, s: V - ownCost(h, h.sale.ask, loanAt(h.sale.ask), minRate) }; }).sort((x, y) => y.s - x.s || x.h.id - y.h.id);
      const why = {}, pick = byTaste.find(x => ok(x.h, x.h.sale.ask, houseValue(x.h), x.V) != null), h = pick ? pick.h : null;
      const own = Math.max(0, avail - cushion);
      // bidMax: owning it is as good as where they live now at p·r/12 − own(r − s)/12 + keeping = its worth + slack; keeping is
      // the cheaper of repairs (a month's upkeep) and running it down (p·k/12, k = sinkF at their savings rate).
      const rg = minRate / 100, kS = h ? sinkF(h, sav / 100) : 0, base = h ? 12 * (pick.V + slack) + own * (minRate - sav) / 100 : 0;
      const byCost = !h || slack === Infinity || rg <= 0 ? Infinity : Math.max((base - 12 * upkeep) / rg, base / (rg + kS));
      bidIn = !!h;
      if (h) { if (!bids.has(h.id)) bids.set(h.id, []); bids.get(h.id).push({ i, moveIn: true, V: pick.V, slack, max: Math.max(h.sale.ask, Math.floor(Math.min(own / (P.downPct / 100 || 1e-9), byCost))) }); }
      else if (ok({ cond: 100 }, S.mkt.price, S.mkt.price, here, why) != null) wanted++;   // (would buy a home worth what theirs is to them, at its value, rather than keep paying their rent: nothing listed fits)
      else if (why.money) rationed += why.money;                        // turned down only because no bank had the money
    }
    if (!bidIn) {
      // A home to let (anyone not buying one to live in). Their shares
      // count too (at what a quick sale fetches, HOME_DISC) for a home whose rent earns more than the shares pay them (last
      // year's dividends on what they're worth): they'd sell some to pay for it (see below).
      const sv = stocksOf(c), divs = c.hold.reduce((a, x) => a + divYear(S.firms[x.f]) * x.shares, 0), shareYield = sv > 0 ? divs / sv : 0;
      // What their own money earns elsewhere: their shares, or their savings plus the risk premium.
      const yI = Math.max(shareYield, reqYieldOf(c));
      // The rent they'd really get (letWorth: a sitting tenant's, or the ask they'd set times the share of the
      // time the letting record says it would be let), kept up or run
      // down, whichever pays (incomeValue), and they may borrow the rest past a down payment like any buyer: at price p, the
      // money in it costs them yI on their own part and the loan's rate (the lowest in town until a bank quotes) on the rest.
      const liquidFor = h => avail + (lw(h) * 12 / Math.max(1, h.sale.ask) > shareYield ? Math.floor(sv * HOME_DISC) : 0);
      const ownFor = h => Math.max(0, liquidFor(h) - 60 * essDay), dp = params.downPct / 100;
      const gain = (h, p, r = S.rate) => { const own = Math.min(p, ownFor(h)), loan = p - own; if (own < p * dp) return -Infinity;
        return incomeValue(h, lw(h), (own * yI + loan * r / 100) / p) - p; };
      let h = null, hb = 0; for (const x of listings) { const g = gain(x, x.sale.ask); if (g >= 0 && (!h || g / x.sale.ask > hb)) { h = x; hb = g / x.sale.ask; } }   // the best-earning one
      if (h) {
        // Their most: the highest price that still pays (bisection; the down payment caps it).
        let lo = h.sale.ask, hi = Math.max(lo, ownFor(h) / Math.max(dp, 1e-9));
        if (gain(h, hi) >= 0) lo = hi; else for (let n = 0; n < 30 && hi - lo > 100; n++) { const m = (lo + hi) / 2; if (gain(h, m) >= 0) lo = m; else hi = m; }
        if (!bids.has(h.id)) bids.set(h.id, []); bids.get(h.id).push({ i, moveIn: false, max: Math.floor(lo), yI });
      }
    }
  }
  for (const [hid, bs] of bids) {
    const h = S.houses[hid]; if (!h.sale) continue;
    bs.sort((x, y) => y.max - x.max || x.i - y.i);
    for (let k = 0; k < bs.length; k++) {
      const b = bs[k], price = Math.min(b.max, Math.max(h.sale.ask, k + 1 < bs.length ? bs[k + 1].max : 0));
      let c = S.cit[b.i], avail = c.cash + Math.min(c.dep, S.firms[c.bk].res);
      if (!b.moveIn && avail - 60 * essDay < price * P.downPct / 100 && (c.hold.length || stakesOf(c).length)) {   // short of the down payment: take money out of their funds and sell shares, at most one try a month
        if (S.day < c.raiseBlock) continue;
        c.raiseBlock = S.day + 30; raiseCash(c, price * P.downPct / 100 + 60 * essDay - avail); avail = c.cash + Math.min(c.dep, S.firms[c.bk].res);
      }
      const own = Math.min(price, avail - (b.moveIn ? 30 * (1 + depsOf(c)) : 60) * essDay);
      const loan = price - Math.max(0, own);
      if (own < price * P.downPct / 100) continue;
      // A landlord takes a loan only at a rate at which the home still pays (see gain above).
      // A buyer moving in, only at a rate at which owning it still beats where they live now (see ownCost above).
      const sv = S.firms[c.bk].sav, lets = !(loan > 0) ? null : b.moveIn ? x => loan * x.r / 1200 + (price - loan) * sv / 1200 + keepMonth(h, price, sv / 100) <= b.V + b.slack
        : x => incomeValue(h, lw(h), ((price - loan) * b.yI + loan * x.r / 100) / price) >= price;
      const o = loan > 0 ? bestOffer(mortTerm(c, loan, houseValue(h), price - loan, b.moveIn ? 0 : lw(h), lets).q, books, c, Math.max(0, price - loan - c.cash), lets, c.homeBanks || undefined) : null;   // the lowest offer from a bank with the money
      if (loan > 0 && !o) continue;
      const mine = S.firms[c.bk];
      if (c.cash + loan + Math.min(c.dep, mine.res - (o && o.b === mine ? loan : 0)) < price) continue;
      const so = h.ownerC >= 0 ? S.cit[h.ownerC] : null; h.distress = !!so && owes(so) > 0;   // a seller with debts in collection (public record): not a comparable. (how much cash a seller holds isn't public, so it isn't tested)
      h.lastBid = { day: S.day, n: bs.length - k, runner: k + 1 < bs.length ? bs[k + 1].max : null };   // (how many bid when it sold, and the runner-up's most: a price over the ask comes only from a second bidder)
      transfer(h, b.i, price, loan, b.moveIn, o); if (o) books.get(o.b.id).L += loan; break;
    }
  }
  // 8. Anyone without a home: move into a home they own, else rent the empty home worth most to them less its asking rent
  //    (homeTaste, rentalFor). The homeless treat a roof as an essential (like groceries, bought whatever their spending plan
  //    says): any rent their cash covers. A grown child living with their parent moves out only with a job, within their
  //    rent budget (maxRent: what their spending plan leaves after their household's basics, so they keep saving), and still
  //    keeps a month of costs; until then they stay (never homeless for turning 18).
  let vac = null;
  for (const c of S.live) {
    if (c.home >= 0 || isMinor(c)) continue;
    const atHome = c.with >= 0 && dwelling(c) >= 0;
    const mine = homesOf(c).find(h => h.occ < 0 && !h.fore);
    if (mine) { if (mine.sale && mine.ownerC === c.id - 1 && !mine.fore) mine.sale = null; mine.occ = c.id - 1; c.home = mine.id; c.with = -1; continue; }
    if (atHome && c.job < 0) continue;
    const can = c.cash + Math.min(c.dep, S.firms[c.bk].res), max = atHome ? Math.min(can - 30 * essDay * (1 + depsOf(c)), maxRent(c, 0)) : c.moveDay === S.day ? Math.min(can, c.moveTop) : can;   // a renter moving: their budget; the homeless: a roof is an essential, like groceries
    if (!vac) vac = vacant();
    const h = rentalFor(c, vac, max);
    if (!h) continue;
    c.moveCap = max;                                                   // (the most they'd pay: for the self-test)
    const L = S.lets || (S.lets = { n: 0, days: 0, drop: 0 }); L.n++; L.days += S.day - h.vacantSince; if (h.rent0 > 0) L.drop += Math.log(h.rentAsk / h.rent0);   // (time to let, how far the ask fell)
    c.with = -1;
    payOut(c, h.rentAsk); const ll = S.cit[h.ownerC]; ll.cash += h.rentAsk; addInc(ll, h.rentAsk); addOut(h.rentAsk); ll.rentIn += h.rentAsk; c.rentPaid += h.rentAsk; S.sp += h.rentAsk; S.gdpD.rent += h.rentAsk;
    hzHit(S.hz.R, Math.log(h.rentAsk / letRef(h))); if (!h.lk) h.lk = { d: 0, L: 0 }; h.lk.d++;   // a letting at this ask
    h.occ = c.id - 1; h.rent = h.rentAsk; h.owed = 0; h.due = S.day + LEASE_DAYS; c.home = h.id;
  }
  // 9. Market rent = average current rent (at full condition). Builders plan their work and crews (buildPlans).
  const leases = liveHouses().filter(h => h.occ >= 0 && h.occ !== h.ownerC && h.rent > 0);
  if (leases.length) S.mkt.rent = Math.round(leases.reduce((a, h) => a + h.rent / rentF(h), 0) / leases.length);
  // Home values no longer follow this figure: the price level moves only on sales (compSale).
  S.wantedB = wanted;                                                  // buyers who found nothing to buy (builders' wait to sell, see buildK)
  buildPlans();
  // Banks: each needs one worker per 20 of its open loans (mortgages and business loans), plus one; each sets its mortgage rate.
  const bks = bookMap();
  for (const bank of bankList()) {
    const nLoans = S.loans.filter(l => !l.closed && l.bk === bank.id).length + S.bl.filter(l => !l.closed && l.bk === bank.id).length + S.cl.filter(l => !l.closed && l.bk === bank.id).length, bw = S.cit.filter(c => c.job === bank.id).length;
    bank.short = Math.max(0, 1 + Math.floor(nLoans / 20) - bw); bank.stock = 0;
    bankRateDay(bank, S.loans.reduce((a, l) => a + (!l.closed && l.bk === bank.id ? l.bal : 0), 0), bks);
  }
  S.ratEma = (S.ratEma || 0) + ((rationed > 0 ? 1 : 0) - (S.ratEma || 0)) / 90;
}

const cents = d => Math.max(1, Math.round(d * 100));
// Productivity in industry g, relative to a beginner there (typical talent, no classes, no
// experience = 1×). Experience and classes climb toward the industry's ceiling (top) on a
// diminishing-returns curve: ~95% of the experience gain after `master` years. High-skill
// industries also reward classes and talent more. Skill gaps (setting) scales every gap.
const prodRel = (c, g) => prodOf(c.talent, c.classes, c.exp[g], g) * ageOut(c);   // (output falls with age: ageOut)
function prodOf(talent, classes, days, g) {
  const k = params.skillGap, L = Math.log(IND[g].top), lg = L / Math.LN2;
  const wC = 0.1 + 0.1 * lg, a = 0.25 + 0.2 * lg;   // class share of the ceiling, talent weight
  const x = (1 - wC) * (1 - Math.exp(-3 * days / (IND[g].master * 365))) + wC * (1 - Math.exp(-classes / CLASS_K));
  return Math.pow(talent, a * k) * Math.exp(L * k * x);
}
// Output and pay weight ("output units"; output = units × per). A seasoned typical worker
// (typical talent, 10 years in, fully schooled) makes SEASONED_EFF units in every industry,
// so `per` keeps its scale and
// housing still gets built.
const seasoned = g => prodOf(1, Infinity, 3650, g) / SEASONED_EFF;
const eff = (c, g) => prodRel(c, g) / seasoned(g);
// Units a typical starting worker makes (typical talent, START_YEARS in, no classes yet).
// Starting job counts divide by this, so each industry starts staffed for its demand.
const startEff = g => prodOf(1, 0, START_YEARS * 365, g) / seasoned(g);
// What a citizen brings: their current industry, or for the unemployed the one they last worked in.
const prodShown = c => prodRel(c, c.job >= 0 ? indOf(c) : c.lastG);
const indOf = c => c.job < 0 ? -1 : S.firms[c.job].g;
const openFirms = g => S.firms.filter(f => !f.closed && (g == null || f.g === g));
// An industry's price: today's output-weighted average over its open businesses.
function indPrice(g) {
  const fs = openFirms(g), m = fs.reduce((a, f) => a + f.made, 0);
  if (!fs.length) return (S.lastP && S.lastP[g]) || IND[g].price;     // a trade with nobody in it: its last price
  return (S.lastP || (S.lastP = []))[g] = m > 0 ? fs.reduce((a, f) => a + f.price * f.made, 0) / m : fs.reduce((a, f) => a + f.price, 0) / fs.length;
}

function shuffledOrder(n, rng) {
  const a = []; for (let i = 0; i < n; i++) a.push(i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function addInc(c, amt) { c.incRing[S.day % INC_DAYS] += amt; c.inc += amt; S.fi += amt; }
function addOut(amt) { S.fo += amt; }                                  // citizens' spending today, for the saving rate
/* ---- Payouts: what a business keeps (Nathan 2026-12-02: keep cash when it is worth more inside the business) ----
   A cent kept in the business earns its bank's savings rate; in the owners' hands it is worth their required yield
   (ownReq: what their money earns elsewhere plus their premium for risk), so keeping it costs the difference. It is worth keeping when:
   - Payroll safety. The business learns from its own paydays how much its free cash moves between paydays (flowSeen: a
     running mean and variance of what came in less wages and everything else paid). A cent short on payday costs the
     wage loan's interest over savings for about a year (its loans amortize over WAGE_LOAN_MONTHS) if a bank would lend,
     else a missed payroll (workers unpaid and let go, a bad record): a cent's worth (MISS_COST). It keeps the cushion B
     at which the chance of falling short on the next payday × that cost = what a cent kept costs for a payday period.
   - A builder's homes for sale. The crew money for the homes its plan puts up for sale (f.specNeed, see buildPlans):
     those homes pay at its required return (buildRate) or it wouldn't plan them, and money kept avoids a construction
     loan at a bank's rate.
   Capital that pays at the owners' yield is bought from the rest (invest), and loans dearer than that yield are paid off. */
const MISS_COST = 1, FLOW_W = 0.1;
// Upper-tail quantile of the standard normal: z with P(Z > z) = q (Abramowitz & Stegun 26.2.23, error < 0.00045).
function zUpper(q) {
  if (!(q > 0)) return 4; if (q >= 1) return -4;
  if (q > 0.5) return -zUpper(1 - q);
  const t = Math.sqrt(-2 * Math.log(q));
  return t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t * t * t);
}
// Payday: what its free cash did since the last payout (free now, after wages and loan payments, less free then).
// What a business earns its owners a year, as they judge it when choosing whether to carry on: their own
// record of what it earns a payday (the change in its free cash, flowSeen); for a business opened after day 0, weighed
// with the profit its founder opened it on (scaled by how the town's startups have done against their forecasts, suTrack)
// as if that were a year of record.
// The forecast weighs as much as its owners can trust it against their own record, not as a year of
// record: each payday's change in free cash is one reading with its own swing (f.flowV, its variance), and the forecast one
// whose error is as wide as founders' forecasts have turned out (forecastSpread: the variance of earnings a month run ÷
// forecast over the town's finished startups, as if SU_PRIOR of them had been off by their whole forecast either way). The
// forecast then counts as flowV ÷ (forecast² × spread) paydays (the usual weighting of two noisy estimates by their
// precision), not as a full year of record.
function forecastSpread() {
  const t = S.su || {}, n = t.mN || 0, v = n > 1 ? (t.m2 - t.m1 * t.m1 / n) / (n - 1) : 0;
  return (n * v + SU_PRIOR * 1) / (n + SU_PRIOR);
}
function ownersEarnY(f) {
  const nR = f.flowN || 0, kP = 365 / params.payday, ev = f.ev0 != null ? f.ev0 * suTrack(f.g) * params.payday / 30 : null;
  if (ev == null) return (f.flowM || 0) * kP;
  const tau2 = (f.ev0 * params.payday / 30) ** 2 * forecastSpread(), k = tau2 > 0 ? Math.max(0, f.flowV || 0) / tau2 : kP;
  return (nR + k > 0 ? (nR * (f.flowM || 0) + k * ev) / (nR + k) : ev) * kP;
}
// What its owners expect it to earn them a year when choosing whether to carry on: ownersEarnY once it has a record of its
// own or a founder's forecast; a day-0 business with neither yet, the dividends it is expected to pay (divYear).
const earnView = f => f.flowN > 0 || f.ev0 != null ? ownersEarnY(f) : divYear(f) * f.shares;
/* A payday it can't cover: its owners' choice. The wages are owed for work already done; what the
   coming months hold is what its weekly plan expects to sell (its crew is sized to that each week, see priceWeek), so a
   short payday whose sales carry the crew says its cash ran low, not that the crew is wrong. Its owners put in what it
   lacks, up to the payroll those sales carry (the rest is too many workers for its sales: they go), from their own money (each
   their share, then any of them with more to spare; at the share price, for new shares) when carrying on is worth more to
   them than closing: what it earns them a year as they judge it (ownersEarnY: their record, and a young one's forecast as
   the town's startups have done) at their required yield, against what closing would fetch (closeFetch). Otherwise it comes short and
   cuts its crew to what it can pay. Each owner puts in only what they could invest (investable: above their
   rainy-day money and a down payment they're saving for). The owners don't bridge the whole payroll whenever carrying on
   is worth it: that would pay crews their sales can't carry. */
function ownersBridge(f, gap, essDay) {
  if (!(gap > 0) || !f.owners.length || !(earnView(f) / ownReq(f) > closeFetch(f))) return 0;
  const p = Math.max(1, Math.round(f.sp)), sh0 = f.shares, os = f.owners.slice(), spare = new Map();
  for (const o of os) { const c = S.cit[o.ci]; spare.set(o, c.trust || c.dead ? 0 : Math.max(0, Math.floor(investable(c, essDay)))); }
  let got = 0;
  for (let pass = 0; pass < 2 && got < gap; pass++) for (const o of os) {
    if (got >= gap) break;
    const c = S.cit[o.ci], x = Math.min(pass === 0 ? Math.ceil(gap * o.shares / sh0) : gap - got, gap - got, spare.get(o));
    if (!(x > 0) || !payOut(c, x)) continue;
    spare.set(o, spare.get(o) - x); f.cash += x; got += x;
    moveShares(f, -1, o.ci, Math.max(1, Math.round(x / p)));
  }
  if (got > 0) { S.bridges = (S.bridges || 0) + 1; S.bridged = (S.bridged || 0) + got; }
  return got;
}
// owedShort: wages it owed this payday and didn't pay (a crew paid short; not an owner-operator's draw).
// Carrying on means paying its crew in full (nobody keeps working for a third of their pay), so that pay counts against what
// it earned. Otherwise the part never paid would leave free cash untouched and the record would read about even.
function flowSeen(f, free, wages, owedShort = 0) {
  if (f.freeAfter == null) { f.flowN = 0; f.flowM = 0; f.flowV = (wages / 2) ** 2; f.freeAfter = free; return; }   // before any record: a guess of half a payroll either way
  const x = free - f.freeAfter - owedShort, w = Math.max(FLOW_W, 1 / (++f.flowN + 1));
  f.flowM += w * (x - f.flowM); f.flowV += w * ((x - f.flowM) ** 2 - f.flowV);
}
// Cents it keeps on payday: the payroll cushion plus a builder's crew money for its homes for sale.
function keepCash(f, wages) {
  const own = ownReq(f), sav = f.g === BANK ? 0 : (fBank(f)?.sav || 0) / 100;
  const hold = Math.max(1e-4, own - sav) * params.payday / 365;        // what a cent kept costs for one payday period
  const canBorrow = f.g !== BANK && S.day - f.founded >= 365 && f.revY > 0 && (f.flowM || 0) > 0 && wouldLend(coQ(f, Math.max(100, Math.round(f.revY * params.payday)), WAGE_LOAN_MONTHS, 0, "w"));   // a bank would lend it a payday's sales
  const short = canBorrow ? Math.max(1e-4, bizRate(f.g) / 100 - sav) : MISS_COST;   // what a cent short on payday costs
  const sd = Math.sqrt(Math.max(0, f.flowV || 0));
  const cushion = Math.max(0, -(f.flowM || 0) + zUpper(Math.min(0.5, hold / short)) * sd);
  f.cushion = cushion;
  return cushion + (f.g === B ? f.specNeed || 0 : 0);
}
// Pays off company loans (not construction loans) whose rate beats the owners' required yield, dearest first, from amt.
// The principal goes back to the bank's vault; the payment stays the same, so the loan ends sooner. Returns cents paid.
function prepayLoans(f, amt) {
  if (!(amt > 0) || !f.cls.length) return 0;
  const own = ownReq(f) * 100; let paid = 0;
  for (const l of f.cls.map(id => S.cl[id]).filter(l => !l.con && !l.closed && l.bal > 0 && l.rate > own).sort((a, b) => b.rate - a.rate || a.id - b.id)) {
    const x = Math.min(l.bal, amt - paid); if (!(x > 0)) break;
    fPay(f, x); S.firms[l.bk].res += x; l.bal -= x; paid += x; S.coPrepaid = (S.coPrepaid || 0) + x;
    if (l.bal <= 0) coEnd(l);
  }
  return paid;
}
// capital: the part of it that hands back the owners' own money (a bank's released equity): theirs like any payout (and in
// the index's total return), but kept out of divLog, the record buyers judge future dividends by. A bank's equity already
// counts in what a share is worth (cashPS); logged too, a first payday handing back day 0's spare equity would read as a
// huge yearly dividend and send the price far up.
function payOwners(f, amount, capital = 0) {
  let dpaid = 0;
  for (const o of f.owners) { const c = S.cit[o.ci], amt = Math.floor(amount * o.shares / f.shares); c.cash += amt; c.divs += amt; if (c.fund) S.fi += amt; else if (!c.trust) addInc(c, amt); c.lastDiv = (c.lastDivDay === S.day ? c.lastDiv : 0) + amt; c.lastDivDay = S.day; dpaid += amt; }
  for (let r = 0; dpaid < amount; r++, dpaid++) { const c = S.cit[f.owners[r % f.owners.length].ci]; c.cash++; c.divs++; c.lastDiv++; }
  f.divTotal += amount; f.dps = (f.dps || 0) + amount / f.shares;   // per share since the index last counted it
  if (amount - capital > 0) f.divLog.push({ day: S.day, ps: (amount - capital) / f.shares });   // per share, for buyers' trailing yield
  while (f.divLog.length && f.divLog[0].day <= S.day - 365) f.divLog.shift();
}

/* ---- Stock market ----
   Every business has f.shares shares (SHARES at opening; more if it issues new ones), held in
   f.owners [{ci, shares}] and mirrored in each owner's c.hold [{f, shares}]. Each day citizens
   with spare savings bid and owners who need cash, think a price too high, or hold too much
   in shares ask; each business trades through a standing order book (below). Trades move cash between citizens; new shares move cash from the buyer to the
   business. f.sp = share price in cents (the last trade's price). */
/* What each owner wants their money to earn in a business (their required yield): what the same money earns them
   elsewhere at no risk, plus what they ask for bearing a business's ups and downs.
   - Elsewhere (oppRate): the higher of their own bank's savings rate and the dearest loan they are paying (a cent put in a
     business is a cent not used to pay that loan down).
   - For the risk: their own taste (riskPremium), the same risk aversion that sizes how much of their money they put in
     shares (riskAversion, 2-6), at PREMIUM_PER_RA a year for each unit of it.
   - A fund holds its shares for its clients, so what its money must earn is what its unit holders ask of theirs, each
     weighed by their units, its market maker's own stake included (fundReq). Not the rate on its own margin loans: those
     are its market maker's bet on closing price gaps, and counting them made one fund's small loan at 200%+ the required
     yield of every business it held (their values, capital and closing tests followed it).
   A business's owners decide together, each counting as much as the shares they hold (ownReq). Where nobody in particular
   is choosing (a newcomer not yet known, what a building lets for in general) the town's average of what its adults ask
   is used (reqYield). */
const PREMIUM_PER_RA = 0.0125;
const riskPremium = c => riskAversion(c) * PREMIUM_PER_RA;
function oppRate(c) {
  if (S.ryDebt == null || S.ryDebt.day !== S.day || S.ryDebt.n !== S.loans.length + S.bl.length) {                    // each person's dearest open loan today (percent a year)
    const m = new Map(), put = (ci, r) => { if (r > (m.get(ci) || 0)) m.set(ci, r); };
    for (const l of S.loans) if (!l.closed && l.bal > 0) put(l.ci, l.rate);
    for (const l of S.bl) if (!l.closed && l.bal > 0) put(l.ci, l.rate);
    S.ryDebt = { day: S.day, n: S.loans.length + S.bl.length, m };
  }
  const b = S.firms[c.bk], sav = (b && b.sav != null ? b.sav : S.savAvg != null ? S.savAvg : params.saveRate) / 100;
  return Math.max(sav, (S.ryDebt.m.get(c.id - 1) || 0) / 100);
}
const reqYieldOf = c => c.fund ? fundReq(c) : oppRate(c) + riskPremium(c);
function fundReq(F) {   // (every fund's, worked out once a day: one pass over everyone's stakes)
  if (!S.frq || S.frq.day !== S.day) {
    const m = new Map();
    for (const p of S.cit) if (!p.fund) for (const s of stakesOf(p)) if (s.u > 0) { const a = m.get(s.m) || [0, 0]; a[0] += s.u * (oppRate(p) + riskPremium(p)); a[1] += s.u; m.set(s.m, a); }
    S.frq = { day: S.day, m };
  }
  const a = S.frq.m.get(F.id - 1), m = mgrOf(F);
  return a && a[1] > 0 ? a[0] / a[1] : oppRate(m) + riskPremium(m);
}
function ownersBy(f, fn, dflt) {                                       // the owners' figure, each weighed by their shares
  let a = 0, n = 0; for (const o of f.owners || []) { a += fn(S.cit[o.ci]) * o.shares; n += o.shares; }
  return n > 0 ? a / n : dflt();
}
function ownReq(f) { if (f.ryDay !== S.day) { f.ryDay = S.day; f.ryOwn = ownersBy(f, reqYieldOf, reqYield); } return f.ryOwn; }
const ownPrem = f => ownersBy(f, riskPremium, avgPrem);
// A home's owner's required yield: its owner's, a builder's or bank's owners', or the town's if nobody holds it.
const homeReq = h => h.ownerF >= 0 ? ownReq(S.firms[h.ownerF]) : h.ownerC >= 0 && S.cit[h.ownerC] ? reqYieldOf(S.cit[h.ownerC]) : reqYield();
function avgPrem() {
  if (!S || !S.live || !S.live.length) return 4 * PREMIUM_PER_RA;
  if (S.prAvg && S.prAvg.day === S.day) return S.prAvg.v;
  let a = 0, n = 0; for (const c of S.live) if (!isMinor(c)) { a += riskPremium(c); n++; }
  return (S.prAvg = { day: S.day, v: n > 0 ? a / n : 4 * PREMIUM_PER_RA }).v;
}
function reqYield() {
  const base = () => (S && S.savAvg != null ? S.savAvg : params.saveRate) / 100 + 4 * PREMIUM_PER_RA;   // (before there are people: the starting savings rate and the middle taste)
  if (!S || !S.live || !S.live.length || !S.loans || !S.bl) return base();
  if (S.ryAvg && S.ryAvg.day === S.day) return S.ryAvg.v;
  let a = 0, n = 0; for (const c of S.live) if (!isMinor(c)) { a += reqYieldOf(c); n++; }
  return (S.ryAvg = { day: S.day, v: n > 0 ? a / n : base() }).v;
}
// Dividends per share over the last year, in cents. Young businesses annualize what they've
// paid; before a business has paid anything, a guess from its sales (the owners' cut of them).
function divYear(f) {
  let s = 0; for (const d of f.divLog) if (d.day > S.day - 365) s += d.ps;
  const age = S.day - f.founded;
  // A year's payouts count only as far as it can keep paying them (Nathan, 2026-12-10: funds valued a dying business on
  // last year's dividends): at most what it earns its owners a year now, its recent paydays' change in free cash (flowM,
  // weighted to the last ~10 paydays), once it has a few paydays of record. (A bank's earnings aren't tracked this way.)
  if (age >= 365) return f.g !== BANK && (f.flowN || 0) >= 3 ? Math.min(s, Math.max(0, f.flowM || 0) * 365 / params.payday / f.shares) : s;
  // A business started after day 0, under a year old: what it is expected to earn its owners a year (ownersEarnY: its
  // founder's forecast, with its own record taking over as it builds one), not its payouts or sales so far scaled to a year.
// (Nathan 2026-12-06.) Its first sales are lumpy, so scaling them to a year would value its shares far too high.
  if (f.ev0 != null) return Math.max(0, ownersEarnY(f)) / f.shares;
  if (age >= 2 * params.payday && s > 0) return s * 365 / age;
  return f.revEma * 365 * OWNER_SHARE / f.shares;
}
// Cash book per share (cents): its cash less what it owes on company loans (the bank's also counts interest it's owed but
// hasn't collected). These add up to all business cash less company loans, so finWorth adds up to all money (the money check).
// While FRZ is set (recordHistory's net-worth sums, which change nothing), cashPS, navOf, navBookOf, navBook and navMkt keep
// each result they work out (frozen) instead of working it out again for every person, and loanOf, bizLoanOf, homesOf,
// lotsVal and propsOfC read each person's loans, homes and lots from one index (frozenIx: the same items in the same order).
let FRZ = null;
function frozenIx() {
  if (FRZ.ix) return FRZ.ix;
  const ix = { loans: new Map(), bl: new Map(), homes: new Map(), lots: new Map(), props: new Map() }, put = (m, k, x) => { const a = m.get(k); if (a) a.push(x); else m.set(k, [x]); };
  for (const l of S.loans) if (!l.closed) put(ix.loans, l.ci, l);
  for (const l of S.bl) if (!l.closed) put(ix.bl, l.ci, l);
  for (const h of S.houses) if (!h.gone) put(ix.homes, h.ownerC, h);
  S.lots.forEach((L, i) => { put(ix.lots, L.own, i); if (L.biz) put(ix.props, L.biz.oc, i); });
  return (FRZ.ix = ix);
}
const frozen = (m, k, fn) => { let v = m.get(k); if (v === undefined) m.set(k, v = fn()); return v; };
function withFrozen(fn) { FRZ = { cps: new Map(), nav: new Map(), navB: new Map(), g: new Map() }; try { return fn(); } finally { FRZ = null; } }
const cashPS = f => FRZ ? frozen(FRZ.cps, f, () => cashPS0(f)) : cashPS0(f);
// Wages its workers have earned since the last payday and not yet been paid (cents): a debt that grows each day and is
// cleared on payday, so paying it doesn't change what the business is worth (Nathan, 2026-12-11). Worked out from
// everyone's running pay (c.acc) once each time any of it changes (S.accV counts the changes).
function wagesOwed(f) {
  if (S.accW !== S.accV || !S.wOwed) { const w = new Array(S.firms.length).fill(0); for (const c of S.cit) if (c.job >= 0 && c.acc > 0) w[c.job] += c.acc; S.wOwed = w; S.accW = S.accV; }
  return S.wOwed[f.id] || 0;
}
const accChanged = () => { S.accV = (S.accV || 0) + 1; };
const cashPS0 = f => (f.cash + (f.g !== BANK && f.dep > 0 ? f.dep : 0) - coLoanOf(f) - (f.closed ? 0 : wagesOwed(f)) + (f.g === BANK && !f.closed ? (f.eq || 0) + debtIntTotal(f.id) : 0)) / f.shares;   // a bank: also its equity (owners' money in its vault) and interest it is owed
// Book value per share: also its buildings and machines at replacement cost, capital it has paid for but not yet received,
// less what it has been paid for but not yet delivered.
const bookPS = f => cashPS(f) + (capVal(f) + (f.closed ? 0 : f.onB * kPrices().b) - f.pre) / f.shares;
// What a share is worth (Nathan 2026-12-06): what its owner will actually get. Carrying on, that is its cash plus the
// dividends it is expected to pay, at its owners' required yield (ownReq). If closing is its owners' better choice, by the
// same test they use when its payroll comes short or it stands empty (ownersEarnY at their required yield against what
// closing would fetch, closeFetch; a bank never closes by choice), it is what they'd get on closing: its cash, plus its
// property and its machines sold secondhand, less its company loans and the founder's loan the bank takes first
// (closeValPS). Buildings and machines count only as the way out, at what they'd fetch, not as a floor at replacement
// cost: that floor wore down every day and dragged share prices with it.
// A business with no record of its own yet (the day-0 ones) is judged on the dividends it is expected to pay.
const closeValPS = f => Math.max(0, cashPS(f) + (closeFetch(f) - (f.loan != null ? S.bl[f.loan].bal : 0)) / f.shares);
function fundPS(f) {
  const ry = ownReq(f), carry = cashPS(f) + divYear(f) / ry;
  if (f.closed || f.g === BANK) return carry;
  // A business with no workers (looking for staff, f.vacant) earns nothing until it hires: valued as heading for closure
  // (Nathan, 2026-12-10), at what closing would pay its owners.
  if (f.vacant > 0) return closeValPS(f);
  return earnView(f) / ry <= closeFetch(f) ? closeValPS(f) : carry;
}
// No momentum (Nathan 2026-12-06): a rising share price tells a buyer nothing about what the business will pay them (growing
// earnings would). Counting it would let one wild trade feed straight into the next buyers' values.
// Each citizen's own view of a business, a deterministic ±OPINION_SD that changes monthly (no rng draws).
function opinion(c, f) {
  let x = (c.id * 73856093) ^ (f.id * 19349663) ^ (Math.floor((S.day + c.id * 7) / 30) * 83492791);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x ^= x >>> 16;
  return ((x >>> 0) / 4294967296 - 0.5) * 2 * OPINION_SD * Math.sqrt(3);
}
// How active an investor each citizen is (Nathan, 2026-12-06): a fixed 0..1 drawn once per person (deterministic, no rng
// draws). The most active (1) check the market every day and look at every business; the most passive (0) check once every
// LOOK_MAX_DAYS and look at LOOK_FEW businesses. In between, the gap between checks and the number of businesses scale
// smoothly (the gap on a log scale).
const LOOK_MAX_DAYS = 90, LOOK_FEW = 3;
function investAct(c) {
  let x = Math.imul(c.id ^ 0x5bd1e995, 0x27d4eb2d); x = Math.imul(x ^ (x >>> 15), 0x165667b1); x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
}
const lookChance = c => Math.pow(LOOK_MAX_DAYS, -(1 - investAct(c)));          // chance of checking today: 1 (active) .. 1/90 (passive)
const lookCount = (c, n) => Math.min(n, Math.round(LOOK_FEW + investAct(c) * Math.max(0, n - LOOK_FEW)));   // businesses looked at
// Home shopping uses the same number (Nathan, 2026-12-07),
// the household head's, for buying to live in or to let. The most active check the listings daily and ask every bank for a
// mortgage quote; the most passive check once every HOME_LOOK_MAX_DAYS and ask only their own bank. Pressure gives a partial
// boost (HOME_PRESS_BOOST): the homeless,
// and renters whose rent rose at their last renewal or who are behind on rent. The day's draw is a hash of person and day,
// its own stream (no rng draws).
const HOME_LOOK_MAX_DAYS = 180, HOME_PRESS_BOOST = 0.5;
function homeAct(c) {
  let a = investAct(headOf(c));
  const hm = c.home >= 0 ? S.houses[c.home] : null, renting = hm && hm.ownerC !== c.id - 1;
  if (dwelling(c) < 0 || (renting && (hm.owed > 0 || S.day - (hm.rentUpDay ?? -1e9) < LEASE_DAYS))) a = Math.min(1, a + HOME_PRESS_BOOST);
  return a;
}
function homeDraw(c) {
  let x = Math.imul((c.id * 2654435761) ^ (S.day * 40503), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
const homeLooks = (c, a) => homeDraw(c) < Math.pow(HOME_LOOK_MAX_DAYS, -(1 - a));
// The banks they ask: their own bank first, then others in turn from theirs, 1 (passive) .. all (active).
function homeBanks(c, a) {
  const bs = bankList().slice().sort((x, y) => x.id - y.id); if (!bs.length) return bs;
  const k = Math.max(1, Math.round(1 + a * (bs.length - 1))), i0 = Math.max(0, bs.findIndex(b => b.id === c.bk));
  const out = []; for (let j = 0; j < bs.length && out.length < k; j++) out.push(bs[(i0 + j) % bs.length]); return out;
}
// What a citizen thinks a share is worth: fundamentals × market mood × their own view.
const valueOf = (c, f, fund) => fund[f.id] * Math.exp(S.mood + opinion(c, f));
const holdOf = (c, f) => c.hold.find(h => h.f === f.id);
const stocksOf = c => c.hold.reduce((a, h) => a + S.firms[h.f].sp * h.shares, 0);   // market value (cents)
/* How much each investor holds in a business's shares (Nathan 2026-12-02). Each investor weighs expected return against
   risk and cash needs:
   - the money they can put at risk is what they hold in shares plus their savings free to invest (investable: beyond
     their rainy-day fund or two months of costs and a down payment if they rent) — their cash needs come first;
   - a share's expected return over a year: its dividend yield plus closing the gap to what they think it is worth
     (valueOf), less their bank's savings rate; its risk: the variance of its daily price changes (a ~90-day record, RV_DAYS)
     over a year;
   - they want to hold (excess return ÷ (risk aversion × variance)) of that money in it (mean-variance), between none and
     all of it; risk aversion is each person's own, 2-6 (spread by id, like loyalty). */
const RV0 = 0.0004, RV_DAYS = 90, FV_SPAN = 90;
const riskAversion = c => c.fund ? riskAversion(S.cit[c.mgr]) : 2 + 4 * ((c.id * 0.7548776662466927) % 1);   // (a fund: its market maker's)
// Risk (Nathan, 2026-12-06): an owner who keeps the share bears the business's own ups and downs (the
// variance of what a share is worth on its earnings, fundPS: f.fv); one who may have to sell soon bears the share
// price's (f.rv), since they may sell on a bad day. Each weighs the two by their own chance of needing to sell within a
// year: the part of a year's bills their income won't cover against what they have in cash and savings (needSellP).
// The chance of needing to sell (Nathan 2026-12-06: jumpy prices should deter buyers only a little): the part of a year's
// bills their income won't cover, against what they have in cash and savings to cover it.
// Their income is the past 28 days' at a year's rate, discounted by the town's chance of being out of work today. Someone
// whose pay covers their bills seldom has to sell, so a jumpy price hardly matters to them; a retiree living on savings
// still weighs it.
function needSellP(c) {
  const bills = 365 * (cents(indPrice(0)) + cents(indPrice(1))) * (1 + depsOf(c)) + 12 * housingCost(c), liquid = Math.max(0, c.cash + c.dep);
  if (S.uDay !== S.day) { S.uDay = S.day; S.uRate = S.hist.unemp.length ? S.hist.unemp[S.hist.unemp.length - 1] / Math.max(1, S.cit.filter(x => inWorkforce(x)).length) : 0; }
  const u = S.uRate;
  const gap = Math.max(0, bills - Math.max(0, c.inc) * 365 / INC_DAYS * (1 - u));
  return gap > 0 ? gap / (gap + liquid) : 0;
}
// A seller trimming a holding they don't think overpriced: the ask between today's
// price and their own value that brings the most expected money: ask × the chance a buyer values the share at least that
// much. They know others' views of a share spread around theirs as their own does (opinion, ±OPINION_SD), centred on
// what it's worth without their own view.
// What they gain by selling at a is a less what keeping the share is worth to them (keep), so the ask maximizes (a - keep) ×
// the chance a buyer pays it (as the opening ask), not a × the chance: an unsold share isn't worth nothing to them. An order
// that doesn't fill waits and is re-decided on their next look.
function bestAsk(c, f, v, keep = 0) {
  const m = v / (1 + opinion(c, f)), wd = OPINION_SD * Math.sqrt(3), U = m * (1 + wd), L = m * (1 - wd), lo = Math.max(keep, Math.min(f.sp, L)), hi = Math.max(f.sp, v, lo);   // (with the order book the last sale's price is no floor)
  const pBuy = a => Math.max(0, Math.min(1, (U - a) / Math.max(1e-9, U - L)));
  let best = lo, bv = (lo - keep) * pBuy(lo);
  for (let k = 1; k <= 20; k++) { const a = lo + (hi - lo) * k / 20, e = (a - keep) * pBuy(a); if (e > bv) { bv = e; best = a; } }
  return best;
}
// What one more share of f is worth to someone holding `shares` of it (wantStock): the price at which they'd want to hold
// exactly what they hold. Above it they'd rather sell; below it, keep.
function keepPrice(c, f, v, room, shares, sc = 1) {
  let lo = 1, hi = Math.max(f.sp, v, 2);
  if (wantStock(c, f, v, room, hi) * sc >= shares * hi) return hi;
  for (let k = 0; k < 24; k++) { const px = (lo + hi) / 2; if (wantStock(c, f, v, room, px) * sc >= shares * px) lo = px; else hi = px; }
  return lo;
}
function wantStock(c, f, v, room, px = f.sp) {   // px: what a share would cost them (a buyer: the best offer if under the last price)
  const p = needSellP(c), rf = (S.firms[c.bk]?.sav || 0) / 100, er = (divYear(f) + v * feel(c, NZ.stock, f.id) - px) / Math.max(1, px) - rf,   // (feel: their own view of the business, and today's)
    var1 = 365 * ((1 - p) * (f.fv ?? f.rv ?? RV0) + p * (f.rv ?? RV0));
  return Math.max(0, Math.min(1, er / (riskAversion(c) * Math.max(1e-6, var1)))) * Math.max(0, room);
}
// Savings free to invest: beyond a cash cushion (their rainy-day fund, at least two months
// of costs) and, for anyone who doesn't own their home, a down payment on a typical one.
function investable(c, essDay) {
  if (owes(c) > 0 || c.dead || isMinor(c)) return 0;
  const keep = Math.max(rainyFund(c, essDay), (60 * essDay + 2 * housingCost(c)) * (1 + depsOf(c)));
  const plan = homeStatus(c) === "Owns" || c.bkUntil > S.day ? 0 : Math.round(S.mkt.price * params.downPct / 100) + 30 * essDay;
  return c.cash + Math.min(c.dep, S.firms[c.bk].res) - keep - plan;
}
// Move n shares of f from citizen index `from` (-1 = newly issued by the business) to citizen index `to`.
function moveShares(f, from, to, n) {
  if (n <= 0) return;
  if (from < 0) f.shares += n;
  else {
    const o = f.owners.find(o => o.ci === from), h = holdOf(S.cit[from], f);
    o.shares -= n; h.shares -= n;
    if (o.shares === 0) { f.owners = f.owners.filter(x => x !== o); S.cit[from].hold = S.cit[from].hold.filter(x => x !== h); }
  }
  const o2 = f.owners.find(o => o.ci === to);
  if (o2) { o2.shares += n; holdOf(S.cit[to], f).shares += n; } else { f.owners.push({ ci: to, shares: n }); S.cit[to].hold.push({ f: f.id, shares: n }); }
  f.owners.sort((a, b) => b.shares - a.shares || a.ci - b.ci);
}
// One call auction. bids/asks: [{ci, lim, qty}] (ask ci -1 = the business issuing shares).
// Picks the price that trades the most shares (then the smallest imbalance, then nearest the
// last price), fills highest bids and lowest asks first, and returns the shares traded.
function auction(f, bids, asks) {
  if (!bids.length || !asks.length) return 0;
  let best = null;
  for (const p of new Set(bids.map(b => b.lim).concat(asks.map(a => a.lim)))) {
    let d = 0, s = 0; for (const b of bids) if (b.lim >= p) d += b.qty; for (const a of asks) if (a.lim <= p) s += a.qty;
    const v = Math.min(d, s), k = [v, -Math.abs(d - s), -Math.abs(p - f.sp)];
    if (!best || k[0] > best.k[0] || (k[0] === best.k[0] && (k[1] > best.k[1] || (k[1] === best.k[1] && k[2] > best.k[2])))) best = { p, k };
  }
  const vol = best.k[0], p = Math.max(1, Math.round(best.p));
  if (vol <= 0) return 0;
  const got = [];
  let left = vol;
  for (const b of bids.filter(b => b.lim >= best.p).sort((x, y) => y.lim - x.lim || x.ci - y.ci)) {
    if (left <= 0) break;
    const c = S.cit[b.ci], q = Math.min(b.qty, left, Math.floor((c.cash + Math.min(c.dep, S.firms[c.bk].res)) / p));
    if (q <= 0 || !payOut(c, q * p)) continue;
    got.push({ ci: b.ci, q }); left -= q;
  }
  let sold = 0, gi = 0;
  for (const a of asks.filter(a => a.lim <= best.p).sort((x, y) => x.lim - y.lim || x.ci - y.ci)) {
    let q = Math.min(a.qty, vol - left - sold);
    if (q <= 0) break;
    sold += q; S.soldBy[a.k] = (S.soldBy[a.k] || 0) + q * p;
    if (a.ci < 0) { f.cash += q * p; f.fund += q * p; f.issued += q; S.issued += q * p; } else S.cit[a.ci].cash += q * p;
    while (q > 0) { const g = got[gi], n = Math.min(q, g.q); moveShares(f, a.ci, g.ci, n); g.q -= n; q -= n; if (g.q === 0) gi++; }
  }
  const n = got.length;   // trades = buy orders filled
  f.sp = p; f.volDay += sold * p; f.tradesDay += n; S.trades += n; S.sharesTraded += sold; S.volume += sold * p; S.tradesDay += n; S.volDay += sold * p;
  return sold;
}
/* ---- Standing order book (Nathan, 2026-12-06: the share price moves only on an actual sale).
   - Each open business has resting bids and asks (S.book[id]: {b, a}); an order stays until filled or its owner cancels it.
   - A new order trades at once against resting orders on the other side, best price first (then oldest), at the resting
     order's price; what's left rests.
   - The share price (f.sp) is the last trade's price. Orders that don't fill never move it.
   - Whenever someone looks at the market they cancel and re-place their orders (stockDay); every day, someone short of cash
     re-prices their sales and drops their bids, and anyone whose bids now cost more than their spare savings trims them
     (the money for open bids is not spent twice). The dead's orders, and a closed business's book, are dropped.
   - A buyer who can't pay, or a seller who no longer holds the shares, when their order is reached: that order is cancelled. */
function obook(fid) { const B = S.book || (S.book = {}); return B[fid] || (B[fid] = { b: [], a: [] }); }
// One trade: q shares of f from seller (citizen index, -1 = new shares from the business) to buyer at p. Returns shares moved.
function shareTrade(f, buyer, seller, q, p, kind) {
  if (seller >= 0) { const h = holdOf(S.cit[seller], f); q = Math.min(q, h ? h.shares : 0); }
  const c = S.cit[buyer]; q = Math.min(q, Math.floor((c.cash + Math.min(c.dep, S.firms[c.bk].res)) / p));
  if (q <= 0 || !payOut(c, q * p)) return 0;
  if (seller < 0) { f.cash += q * p; f.fund += q * p; f.issued += q; S.issued += q * p; } else S.cit[seller].cash += q * p;
  moveShares(f, seller, buyer, q);
  S.soldBy[kind] = (S.soldBy[kind] || 0) + q * p;
  if (f.fundPrev > 0) S.gapToday = (S.gapToday || 0) + Math.abs(f.fundPrev - p) * q;   // money left on the table vs what it's worth (mmJoin)
  // What the trade earned a fund against what the share is worth (its spread earnings).
  const sv = f.fundPrev > 0 ? f.fundPrev : p;
  if (S.cit[buyer].fund) S.cit[buyer].sprDay += (sv - p) * q;
  if (seller >= 0 && S.cit[seller].fund) S.cit[seller].sprDay += (p - sv) * q;
  f.sp = p; f.volDay += q * p; f.tradesDay++; S.trades++; S.sharesTraded += q; S.volume += q * p; S.tradesDay++; S.volDay += q * p;
  return q;
}
// Place an order: side "b" (bid: ci buys) or "a" (ask: ci sells; ci -1 = the business issuing). Trades against the book
// first; the rest rests unless noRest. Returns shares traded.
function placeOrder(f, side, o, noRest) {
  const B = obook(f.id), other = side === "b" ? B.a : B.b;
  other.sort(side === "b" ? (x, y) => x.lim - y.lim || x.t - y.t : (x, y) => y.lim - x.lim || x.t - y.t);
  let done = 0;
  for (let k = 0; k < other.length && o.qty > 0;) {
    const r = other[k];
    if (side === "b" ? r.lim > o.lim : r.lim < o.lim) break;
    if (r.ci === o.ci) { k++; continue; }
    const want = Math.min(o.qty, r.qty), got = side === "b" ? shareTrade(f, o.ci, r.ci, want, r.lim, r.k) : shareTrade(f, r.ci, o.ci, want, r.lim, o.k);
    if (got <= 0) {   // someone can't follow through: a seller holding none, or a buyer short of money
      const sellerCi = side === "b" ? r.ci : o.ci, sellerOut = sellerCi >= 0 && !(holdOf(S.cit[sellerCi], f)?.shares > 0);
      if (side === "b" ? !sellerOut : sellerOut) return done;   // the new order's own side failed: it neither trades nor rests
      other.splice(k, 1); continue;                              // the resting order failed: cancelled
    }
    done += got; o.qty -= got; r.qty -= got;
    if (r.qty <= 0) other.splice(k, 1);
  }
  if (o.qty > 0 && !noRest) { o.t = S.ordSeq = (S.ordSeq || 0) + 1; (side === "b" ? B.b : B.a).push(o); }
  return done;
}
// Sell c's shares of f into the waiting buy orders, best price first, until `amt` cents are raised or the bids run out.
function sellIntoBids(c, f, amt, kind) {
  const B = obook(f.id), ci = c.id - 1; let got = 0;
  B.b.sort((x, y) => y.lim - x.lim || x.t - y.t);
  for (let k = 0; k < B.b.length && got < amt;) {
    const h = holdOf(c, f); if (!h) break;
    const r = B.b[k]; if (r.ci === ci) { k++; continue; }
    const q = shareTrade(f, r.ci, ci, Math.min(r.qty, h.shares, Math.ceil((amt - got) / r.lim)), r.lim, kind);
    if (q <= 0) { B.b.splice(k, 1); continue; }   // that buyer can't pay: cancelled
    got += q * r.lim; r.qty -= q; if (r.qty <= 0) B.b.splice(k, 1);
  }
  return got;
}
// Cancel ci's orders on f (or on every business when f is null), on one side ("b"/"a") or both.
function cancelOrders(ci, f, side) {
  for (const id of f ? [f.id] : Object.keys(S.book || {})) {
    const B = (S.book || {})[id]; if (!B) continue;
    if (side !== "a") B.b = B.b.filter(o => o.ci !== ci);
    if (side !== "b") B.a = B.a.filter(o => o.ci !== ci);
  }
}
// Trim ci's resting bids, oldest kept first, to at most `budget` cents.
function trimBids(ci, budget) {
  const mine = [];
  for (const id of Object.keys(S.book || {})) for (const o of S.book[id].b) if (o.ci === ci) mine.push(o);
  mine.sort((x, y) => x.t - y.t);
  for (const o of mine) { const q = Math.max(0, Math.min(o.qty, Math.floor(budget / o.lim))); budget -= q * o.lim; o.qty = q; }
  for (const id of Object.keys(S.book || {})) S.book[id].b = S.book[id].b.filter(o => o.qty > 0);
}
// Best resting bid and ask on f (cents; null if none).
function bestQuotes(f) {
  const B = (S.book || {})[f.id]; if (!B) return { bid: null, ask: null };
  return { bid: B.b.length ? Math.max(...B.b.map(o => o.lim)) : null, ask: B.a.length ? Math.min(...B.a.map(o => o.lim)) : null };
}
// Selling right now (not leaving an order to rest): qty shares of f into the waiting bids (the funds', the retirement
// pool's), down to `disc` of the price. Returns the cash raised.
function sellNow(c, f, qty, disc, kind) {
  // The floor is set from yesterday's closing price, so several sales in one day can't keep knocking it down.
  const cash0 = c.cash, floor = Math.max(1, Math.round((f.spPrev || f.sp) * disc));
  placeOrder(f, "a", { ci: c.id - 1, k: kind, lim: floor, qty }, true);
  return c.cash - cash0;
}
// Selling shares (biggest holdings first) to raise `amt` cents now, e.g. to buy a rental home.
function raiseCash(c, amt) {
  let got = cashFromStakes(c, amt);                                     // their funds first
  for (const h of c.hold.slice().sort((a, b) => S.firms[b.f].sp * b.shares - S.firms[a.f].sp * a.shares)) {
    if (got >= amt) break;
    const f = S.firms[h.f]; got += sellNow(c, f, Math.min(h.shares, Math.ceil((amt - got) / Math.max(1, f.sp * HOME_DISC))), HOME_DISC, "home");
  }
  return got;
}
// A forced sale (bankruptcy): all their shares of f, at the waiting bids down to FORCED_DISC of the price; whatever's left
// goes at that discount to the fund with the most cash that can pay for it.
function forceSell(c, f) {
  const h = holdOf(c, f); if (!h) return 0;
  const cash0 = c.cash;
  sellNow(c, f, h.shares, FORCED_DISC, "forced");
  const floor = Math.max(1, Math.round((f.spPrev || f.sp) * FORCED_DISC)), rest = holdOf(c, f);
  if (rest) {
    const val = rest.shares * floor;
    let buyer = null;
    for (const b of fundRows()) if (b !== c && b.cash >= val && floor <= valueOf(mgrOf(b), f, { [f.id]: fundPS(f) }) && (!buyer || b.cash > buyer.cash)) buyer = b;   // a fund that thinks it worth the price
    if (buyer && payOut(buyer, val)) { c.cash += val; moveShares(f, c.id - 1, buyer.id - 1, rest.shares); f.sp = floor; }
  }
  S.forcedSales++;
  return c.cash - cash0;
}
/* ---- Market makers and their funds (Nathan, 2026-12-06: townspeople whose whole job is trading shares for a profit;
   2026-12-07: people invest in shares only through them; they run other people's money and may borrow).
   - A fund: each market maker runs one (a non-person record in S.cit, F.fund, like the retirement pool; F.mgr = its
     market maker's index). It holds money (its clients') and shares. Its money is in a savings account (F.dep at bank
     F.bk, earning that bank's savings rate, monthly like anyone's): what comes in during a day (F.cash: clients' money,
     share sales, dividends, loans) is banked that evening (fundBankDay), and what goes out (shares bought, clients paid
     back, loan payments) is drawn from it, as far as its bank's vault can pay (fundLiq). It is a saver like any other:
     counted in its bank's books and the money check, cut pro rata if its bank fails, and moved monthly to the best-paying
     bank when a year's extra interest beats its cost of switching (its market maker's time, saverCost). It may owe banks (S.bl loans in its own name, l.ci = its index). Clients own units (p.fu: [{m: fund index, u:
     units, out: cents asked back}]); a unit is worth (money + shares at their last price − loans) ÷ units (navOf), so gains
     and losses are shared pro rata. Money put in buys units at that value; money asked back is paid from the fund's money,
     selling shares into waiting bids when it's short; what can't be paid today waits (s.out) and is paid as cash comes in.
   - The fee: a yearly share of the clients' money (not the market maker's own stake), taken daily as new units for the
     market maker. Learned for its own profit like the spread: each MM_FEE_WIN days it's posted MM_FEE_STEP higher, then
     lower, and it keeps whichever brought in more fees.
   - What it holds (mean-variance, as people weighed their own shares): for each business, the market maker's own value
     (valueOf), the dividends, the business's earnings risk (f.fv; never its share price's swings) and its own risk aversion give the
     share of the fund's money it wants there at a price (er ÷ (risk aversion × variance), er = a year's dividends plus
     closing the gap to its value, over the price, less what money costs: its savings rate, or a loan's rate); the whole
     book is then scaled down if the common swing of all businesses' earnings values (S.vfv, on every dollar held) make the
     total riskier than that (fundPlan). Its reservation price for a business is where it wants exactly what it holds; it
     bids under it and offers over it by its spread (learned for profit as before), sized toward the target at those
     prices: bids within its spare cash (beyond money asked back, the next loan payment and the cash it keeps), best
     expected return first. Its own money, less the cash it keeps, is all for shares (its clients put it in to hold them).
   - The cash it keeps (fundCashWant): up to where one more dollar saves as much in expected forced-sale losses (a day's
     payouts beyond its cash sold into the waiting bids below its own values) as it would earn a year in shares.
   - Borrowing (on its market maker's look days): when what the plan's return and risk alone want at a loan's rate is
     more than its shares and the cash beyond what it keeps, it asks
     the banks for a quarter, half or all of the gap, priced like any loan (fundQ, offerFrom): default is the fund's
     equity running out within a year (ruinP) on its record's drift and swings (before a month of record, its holdings'
     risk), the loss what the shares fetch sold in a hurry. Taken only if the plan at the offered rate still wants it;
     repaid from cash beyond what it keeps once the plan at the loan's rate no longer wants the money. A default (three missed payments, or
     the fund closing broke) becomes its market maker's own debt (bizDefault).
   - Clients (any adult, for funds other than their own) look at the funds at their own investing pace (lookChance): each
     fund's expected return over their savings rate, net of its posted fee, and its variance, from its public record (daily
     return per unit before fees, ~MM_REC days) blended with what it holds (fundOutlook, at their own values) while the
     record is short. They pick the fund with the best return for its risk and hold E ÷ (risk aversion × variance) of the
     money they could put at risk (investable savings plus their stakes) there, asking back what's in any other fund; nothing
     if no fund beats savings. Anyone short of a month's costs, or in debt, asks back what they need.
   - Joining: someone in the workforce, on their look days, when an equal share of the fees the funds' clients pay (public:
     funds' sizes and fees) plus their own money's share of the gaps between share prices and values (S.gapEma) beats
     their pay (out of work: what they'd take, askShare). They quit their job, open a fund and put their spare savings in.
     Quitting: after MM_TRY days, when the last month's take (fees plus their own stake's part of the fund's spread
     earnings) falls short of the town's average pay; also on retiring or dying.
   - Closing a fund (closeFund): its clients, holdings, loans and property move to the largest other fund at both funds'
     unit values (nobody gains or loses). With no other fund, each loan's balance becomes its market maker's own loan and
     everything is shared out in kind (cash and shares) by claim, the market maker taking the loans' share. A fund worth
     less than its loans pays the banks what its cash and waiting bids raise; the rest is its market maker's debt, and
     anything left over is theirs.
   - Market makers are out of the workforce (not unemployed, not job hunting). */
const MM_H0 = 0.02, MM_STEP = 0.005, MM_WIN = 30, MM_TRY = 60, MM_FEE0 = 0.01, MM_FEE_STEP = 0.0025, MM_FEE_WIN = 90, MM_REC = 180, MM_START = 2;
const fundRows = () => (S.funds || []).map(i => S.cit[i]).filter(F => F.open);
const fundLoans = F => blOf(F.id - 1).filter(l => !l.closed && l.ci === F.id - 1);
const fundMoney = F => F.cash + (F.dep || 0);                         // its money: savings (F.dep) and what came in today, not yet banked (F.cash)
const fundLiq = F => F.cash + Math.min(F.dep || 0, Math.max(0, S.firms[F.bk].res));   // what it can pay out today (as far as its bank's vault can pay)
function fundDraw(F, amt) { if (F.cash < amt) withdraw(F, Math.ceil(amt - F.cash)); }   // bring its cash up to amt from its savings
// Pay x cents into bank's vault (a loan repaid, the bank's new shares): cash first, then savings, bank to bank (ibPay).
function fundPayBank(F, bank, x) { const c = Math.min(x, Math.max(0, F.cash)); F.cash -= c; bank.res += c; if (x > c) { F.dep -= x - c; ibPay(S.firms[F.bk], bank, x - c); } }
// Evening (fundBankDay): what came in today goes into its savings. A saver keeps cashKeep days of its own living costs in
// pocket; a fund has none, so it keeps nothing.
function fundBankDay() { for (const F of fundRows()) if (F.cash > 0) deposit(F, F.cash); }
const fundAssets = F => fundMoney(F) + stocksOf(F) - bizLoanOf(F);   // what it's worth to its unit holders (cents)
const navOf = F => FRZ ? frozen(FRZ.nav, F, () => navOf0(F)) : navOf0(F);
const navOf0 = F => F.U > 1e-9 ? fundAssets(F) / F.U : 1;              // a unit, at market prices
const navBookOf = F => FRZ ? frozen(FRZ.navB, F, () => navBookOf0(F)) : navBookOf0(F);
const navBookOf0 = F => F.U > 1e-9 ? (fundMoney(F) + shareBook(F) - bizLoanOf(F)) / F.U : 0;   // a unit, shares at book value (finWorth)
const stakesOf = p => p.fu || [];
const stakeIn = (p, F) => stakesOf(p).find(s => s.m === F.id - 1) || null;
const stakeOf = p => stakesOf(p).reduce((a, s) => a + s.u * navOf(S.cit[s.m]), 0);       // their money in funds (cents)
const stakeBook = p => stakesOf(p).reduce((a, s) => a + s.u * navBookOf(S.cit[s.m]), 0);
const mgrOf = F => S.cit[F.mgr];
const ownUnits = F => { const s = stakeIn(mgrOf(F), F); return s ? s.u : 0; };
const clientMoney = F => Math.max(0, F.U - ownUnits(F)) * navOf(F);   // other people's money in it (cents)
const feeNow = m => Math.max(0, (m.mmFee ?? MM_FEE0) + (!m.mmFT || m.mmFT.k === 0 ? MM_FEE_STEP : -MM_FEE_STEP));   // posted yearly fee (its test step)
const sprNow = m => Math.max(MM_STEP / 2, (m.mmH ?? MM_H0) + (!m.mmT || m.mmT.k === 0 ? MM_STEP : -MM_STEP));
// What its clients have asked back and not yet been paid (cents), counted once after the day's asks (countAsked).
const outAsked = F => F.asked || 0;
function countAsked() {
  const fs = fundRows(), nav = new Map(fs.map(F => [F.id - 1, navOf(F)])); for (const F of fs) F.asked = 0;
  for (const p of S.cit) for (const s of stakesOf(p)) if (s.out > 0 && nav.has(s.m)) S.cit[s.m].asked += Math.min(s.out, s.u * nav.get(s.m));
}
// A person's draw for the day (salt: what for), a hash: its own stream, no rng draws.
/* ---- Randomness in choices (Nathan, 2026-12-11: "every single decision from every single person should have an element
   of randomness, sometimes smaller sometimes bigger"; people and businesses; lasting quirks and day-to-day noise; mostly
   small, rare big; always on). Each choice weighs its options by what they're worth to the chooser times feel(): a
   lasting quirk of that chooser for that kind of choice (most people within ~8% of the plain sum, one in ten off by
   ~25%), times the day's noise for that option (most days within ~4%, one choice in twenty off by ~30%). Drawn from a
   hash of the town's seed, the chooser, the kind of choice, the day and the option, so the same town makes the same
   choices and no other random stream moves. Chooser ids: people their id, businesses NZ_FIRM + id. */
const NZ_DAY = 0.04, NZ_BIG = 0.30, NZ_BIG_P = 0.05, NZ_QUIRK = 0.08, NZ_QUIRK_BIG = 0.25, NZ_QUIRK_BIG_P = 0.10, NZ_FIRM = 1e6;
const NZ = { shop: 1, job: 2, home: 3, spend: 4, price: 5, hire: 6, commute: 7, bid: 8, ask: 9, rent: 10, stock: 11,
  found: 12, retire: 13, car: 14, lend: 15, build: 16, move: 17, save: 18, quit: 19, mach: 20, site: 21, cut: 22 };
function nzHash(a, b, c, d) {
  let x = Math.imul((a * 2654435761) ^ (b * 40503) ^ (c * 0x9e3779b1) ^ (d * 0x85ebca6b) ^ ((S.seed || 1) * 0xc2b2ae35), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 13), 0x27d4eb2d); x ^= x >>> 16;
  return ((x >>> 0) + 0.5) / 4294967296;
}
function nzNorm(a, b, c, d) { return Math.sqrt(-2 * Math.log(nzHash(a, b, c, d))) * Math.cos(2 * Math.PI * nzHash(a + 7919, b, c, d)); }
// The lasting quirk of chooser id for kind k (a multiplier near 1, fixed for life).
function quirk(id, k) { const big = nzHash(id, 0x51, k, 1) < NZ_QUIRK_BIG_P, sd = big ? NZ_QUIRK_BIG : NZ_QUIRK; return Math.exp(sd * nzNorm(id, 0x52, k, 2) - sd * sd / 2); }   // (− sd²/2: it averages 1, no lean up or down)
// The day's noise for chooser id, kind k, option x (another multiplier near 1, fresh each day).
function noise(id, k, x = 0) { const big = nzHash(id, S.day, k * 131 + 3, x) < NZ_BIG_P, sd = big ? NZ_BIG : NZ_DAY; return Math.exp(sd * nzNorm(id, S.day, k * 131 + 5, x) - sd * sd / 2); }
// A lasting liking of chooser id for one option x (a particular home, street...): fixed, so it doesn't churn choices that
// are costly to undo (a move) the way a day's mood would.
function liking(who, k, x) { const id = whoId(who), big = nzHash(id, 0x61, k, x) < NZ_QUIRK_BIG_P, sd = big ? NZ_QUIRK_BIG : NZ_QUIRK; return Math.exp(sd * nzNorm(id, 0x62, k, x) - sd * sd / 2); }
const whoId = who => who.shares !== undefined && who.g !== undefined ? NZ_FIRM + who.id : who.id;   // (a business has g and shares; a market maker's fund record is a citizen row)
// How a chooser feels about an option's worth or cost today: quirk × noise. who: a citizen or a business.
function feel(who, k, x = 0) { const id = whoId(who); return quirk(id, k) * noise(id, k, x); }
function mmDraw(c, salt) {
  let x = Math.imul((c.id * 2654435761) ^ (S.day * 40503) ^ (salt * 0x9e3779b1), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
function makeFund(m) {
  const F = newCitizen(S.cit.length, `${m.name}'s fund`, -1, 0);
  F.dead = true; F.fund = true; F.open = true; F.retired = true; F.born = -1e7; F.incRing.fill(0); F.inc = 0; F.cashHist = [0];
  F.bk = F.debtBk = m.bk; F.mgr = m.id - 1; F.U = 0; F.nav = 1; F.rn = 0; F.rR = 0; F.rV = 0; F.spr = 0; F.sprDay = 0; F.since = S.day;
  S.cit.push(F); (S.funds || (S.funds = [])).push(F.id - 1);
  Object.assign(m, { mm: true, mmF: F.id - 1, mmSince: S.day, mmH: m.mmH ?? MM_H0, mmT: null, mmFee: m.mmFee ?? MM_FEE0, mmFT: null, mmPnl: null });
  return F;
}
// Units for p worth x cents of F's book (the book has already grown by x: its unit value doesn't move).
function addUnits(p, F, u) {
  if (!(u > 0)) return;
  let s = stakeIn(p, F); if (!s) (p.fu || (p.fu = [])).push(s = { m: F.id - 1, u: 0, out: 0 });
  s.u += u; F.U += u;
}
function dropStake(p, s) { p.fu = stakesOf(p).filter(x => x !== s); }
// p puts x cents into F.
function fundIn(p, F, x) {
  x = Math.floor(x); const nav = navOf(F); if (!(x > 0) || !(nav > 0) || !payOut(p, x)) return false;
  F.cash += x; addUnits(p, F, x / nav); S.mmPutIn = (S.mmPutIn || 0) + x;
  return true;
}
// What shares are worth today (stockFund), worked out once a day for the funds' own sales.
let FUND_CACHE = null;
const fundToday = () => (FUND_CACHE && FUND_CACHE.S === S && FUND_CACHE.day === S.day ? FUND_CACHE : (FUND_CACHE = { S, day: S.day, v: stockFund() })).v;
// Sell F's shares into waiting bids until its cash reaches amt: only bids at or above its reservation price for that business
// with the money it has left once what's asked back is paid (it doesn't sell for less than holding the share is worth to
// it); the business it holds most of beyond what it wants first. What can't be raised today waits. any: a loan payment
// due (bizLoanDay): every waiting bid, best first, since missing payments makes the whole loan its market maker's own debt.
function fundRaise(F, amt, fund = fundToday(), any = false) {
  if (F.rpDay !== S.day) {   // (its reservation prices, worked out once a day)
    const fs = F.hold.map(h => S.firms[h.f]).filter(f => !f.closed && fund[f.id] > 1);
    const P = fundPlan(F, fund, fundRf(F), f => f.sp, fs), E = fundEq(F, fund);
    F.rpDay = S.day; F.rp = fs.map(f => { const h = holdOf(F, f); return [f.id, fundResPx(F, f, fund, P.k, E, h.shares), h.shares * f.sp - fundWant(F, f, fund, P.k, E, f.sp)]; }).sort((a, b) => b[2] - a[2] || a[0] - b[0]);
  }
  for (const [fid, rp] of F.rp) {
    const f = S.firms[fid]; if (f.closed) continue;
    if (fundLiq(F) >= amt) break;
    const B = obook(f.id); B.b.sort((x, y) => y.lim - x.lim || x.t - y.t);
    for (let k = 0; k < B.b.length && fundLiq(F) < amt;) {
      const h = holdOf(F, f), r = B.b[k]; if (!h || (!any && r.lim < rp)) break;
      if (r.ci === F.id - 1) { k++; continue; }
      const q = shareTrade(f, r.ci, F.id - 1, Math.min(r.qty, h.shares, Math.ceil((amt - fundLiq(F)) / r.lim)), r.lim, "fund");
      if (q <= 0) { B.b.splice(k, 1); continue; }
      r.qty -= q; if (r.qty <= 0) B.b.splice(k, 1);
    }
  }
}
// Pay p up to amt cents of stake s from its fund's cash (selling shares into waiting bids when short). Returns cents paid.
function fundOut(p, s, amt) {
  const F = S.cit[s.m];
  if (!(amt > 0) || !(s.u > 0)) return 0;
  if (fundLiq(F) < amt) fundRaise(F, Math.min(amt, Math.floor(s.u * Math.max(0, navOf(F)))));
  const nav = navOf(F); if (!(nav > 0)) return 0;
  const all = Math.floor(s.u * nav), x = Math.max(0, Math.floor(Math.min(amt, all, fundLiq(F))));
  if (x <= 0) return 0;
  fundDraw(F, x); F.cash -= x; p.cash += x; F.payDay = (F.payDay || 0) + x; S.mmTakeOut = (S.mmTakeOut || 0) + x;
  const du = x >= all ? s.u : Math.min(s.u, x / nav); s.u -= du; F.U -= du;
  if (s.u <= 1e-9) { F.U -= s.u; dropStake(p, s); }
  if (F.U < 1e-9) F.U = 0;
  return x;
}
// Ask back amt cents (Infinity: all) from p's stakes, largest first; what can be paid today is.
function askBack(p, amt) {
  for (const s of stakesOf(p).slice().sort((a, b) => b.u * navOf(S.cit[b.m]) - a.u * navOf(S.cit[a.m]) || a.m - b.m)) {
    if (!(amt > 0)) break;
    const v = s.u * navOf(S.cit[s.m]), x = Math.min(amt, v);
    s.out = Math.max(s.out || 0, x >= v - 1 ? Infinity : x); amt -= x;
  }
  payAsked(p);
}
function payAsked(p) {
  for (const s of stakesOf(p).slice()) if (s.out > 0) { const paid = fundOut(p, s, s.out); if (stakesOf(p).includes(s)) s.out = s.out === Infinity ? Infinity : Math.max(0, s.out - paid); }
}
// Cash raised from p's stakes now (an estate, bankruptcy): up to amt, what the funds can pay today.
function cashFromStakes(p, amt) {
  const c0 = p.cash;
  for (const s of stakesOf(p).slice()) { if (p.cash - c0 >= amt) break; fundOut(p, s, amt - (p.cash - c0)); }
  return p.cash - c0;
}
// The market's common swings: the index's daily variance (RV0 until it has a record), a year.
// Funds judge risk only by what businesses are worth on their earnings, never by how their share prices swing (Nathan,
// 2026-12-07: "the funds shouldn't be influenced by price volatility"). mktVarY: the common swing of all businesses'
// earnings values together (S.vfv, a year); assetVar: one business's own (f.fv), RV0 until each has a record.
const mktVarY = () => 365 * (S.vfv ?? RV0);
const assetVar = f => f.fv ?? RV0;
// A fund's plan at given prices (pxOf(f): the price to judge each business at). Each business that beats its savings rate
// gets er ÷ (risk aversion × variance) of the fund's money, at most all of it (its market maker's own values and risk aversion; er = a year's
// dividends plus closing the gap to its value, over the price, less the savings rate), as people weighed their own
// shares. The whole plan is then sized: at least the fund's money less the cash it keeps (fundCashWant; its clients put
// the rest in to hold shares and sized their stakes by their own risk aversion), but that floor only as far as the plan's
// return over its savings rate is worth its risk (kRaw(rf); Nathan, 2026-12-10: the rest stays in its savings when shares
// don't clearly beat the bank), more when the plan's expected return
// over r (the cost of the extra money: a loan's rate) is worth its risk (its own spread plus the common swing of all
// businesses' earnings values, S.vfv) to its market maker. Returns { k: what each business's share is multiplied by,
// w: Map(f.id -> share before k), kAt(r): k at the extra money's rate r, kRaw(r): k from return and risk alone (what
// borrowed money buys), C: the cash it keeps (cents) }.
// Its dearest loan's yearly rate (0 with none), worked out once a day. While it owes, a dollar of cash it keeps could have
// paid that loan down, so the cash costs it at least that rate less its savings rate (Nathan, 2026-12-11: the funds weigh
// the cash they keep against what their loans cost), not only what shares would have earned.
function fundLoanRate(F) {
  if (F.lrDay !== S.day) { F.lrDay = S.day; F.lr = fundLoans(F).reduce((a, l) => Math.max(a, l.rate / 100), 0); }
  return F.lr;
}
function fundPlan(F, fund, r, pxOf, fs) {
  const m = mgrOf(F), ra = riskAversion(m), rf = fundRf(F), w = new Map(); let S0 = 0, eX = 0, vX = 0;
  for (const f of fs) {
    const px = pxOf(f), ret = (divYear(f) + valueOf(m, f, fund) - px) / Math.max(1, px), vr = 365 * assetVar(f);
    const x = Math.max(0, (ret - rf) / (ra * Math.max(1e-6, vr)));
    if (x > 0) { w.set(f.id, x); S0 += x; eX += x * ret; vX += x * x * vr; }
  }
  if (!(S0 > 0)) return { k: 0, w, kAt: () => 0, kRaw: () => 0, C: 0 };
  const e = eX / S0, v = vX / (S0 * S0) + mktVarY(), E = Math.max(0, fundEq(F, fund)), C = Math.min(E, fundCashWant(F, Math.max(e, fundLoanRate(F)) - rf, fund));
  const own = E > 0 ? 1 - C / E : 0, kRaw = r => Math.max(0, (e - r) / (ra * Math.max(1e-6, v))) / S0, kAt = r => Math.max(Math.min(own / S0, kRaw(rf)), kRaw(r));
  return { k: kAt(r), w, kAt, kRaw, C };
}
// The cash F keeps (cents): up to where one more dollar of cash saves as much in expected forced-sale losses as it would
// earn a year more in shares than in its savings (e: the plan's expected return over its savings rate; the cash sits in
// its savings account). A day's payouts (clients' money paid back
// and loan payments, its own record of the last MM_REC days, F.payRec) beyond its cash must be raised by selling into
// the waiting bids; each dollar raised that way loses d, the discount below its market maker's own values it would take
// selling its holdings into today's bids, best first, for the largest day on record (what the bids can't raise waits
// for cash to come in, as clients' asks do: no sale, no loss). So one more dollar of cash saves d × (the share of days
// paying out more than the cash) a day: it keeps the j-th largest day on record, j = days on record × e ÷ (365 × d).
function fundCashWant(F, e, fund) {
  const rec = F.payRec || []; if (!rec.length || !(e > 0)) return 0;
  if (F.cwDay !== S.day) {   // (the record sorted and the discount, worked out once a day)
    const srt = rec.slice().sort((a, b) => b - a), Q = srt[0], m = mgrOf(F), got = [];
    for (const h of F.hold) {
      const f = S.firms[h.f]; if (f.closed) continue;
      const v = fund[f.id] > 1 ? valueOf(m, f, fund) : f.sp;
      let n = h.shares; for (const b of obook(f.id).b) if (b.ci !== F.id - 1 && n > 0) { const q = Math.min(n, b.qty); got.push([b.lim, Math.max(0, v - b.lim) * q, b.lim * q]); n -= q; }
    }
    let cash = 0, loss = 0;   // best bids first (as fundRaise sells)
    for (const [, l, x] of got.sort((a, b) => b[0] - a[0])) { if (cash >= Q) break; const t = Math.min(1, (Q - cash) / x); cash += x * t; loss += l * t; }
    F.cwDay = S.day; F.cwSrt = srt; F.cwD = cash > 0 ? loss / cash : 0;
  }
  const d = F.cwD, j = d > 0 ? Math.floor(F.cwSrt.length * e / (365 * d)) : Infinity;
  return j < F.cwSrt.length ? F.cwSrt[j] : 0;
}
// What F wants to hold of f (cents) at price px, the plan's size k as it stands; E: the fund's money.
function fundWant(F, f, fund, k, E, px) {
  const m = mgrOf(F), er = (divYear(f) + valueOf(m, f, fund) - px) / Math.max(1, px) - fundRf(F);
  return Math.min(1, k * Math.max(0, er / (riskAversion(m) * Math.max(1e-6, 365 * assetVar(f))))) * Math.max(0, E);
}
// Its reservation price: where it wants exactly what it holds (holding none: the highest price at which it wants any).
// fundWant is k·E·((d + v)/px − 1 − rf)/(ra·var), at most E: equal to held·px where the quadratic
// held·ra·var·px² + k·E·(1 + rf)·px − k·E·(d + v) = 0 has its root, or at E ÷ held if that comes first.
function fundResPx(F, f, fund, k, E, held) {
  const m = mgrOf(F), rf = fundRf(F), dv = divYear(f) + valueOf(m, f, fund), a = held * riskAversion(m) * Math.max(1e-6, 365 * assetVar(f)), b = k * E * (1 + rf), c = k * E * dv;
  if (!(E > 0) || !(k > 0)) return 1;
  const px = a > 0 ? (-b + Math.sqrt(b * b + 4 * a * c)) / (2 * a) : dv / (1 + rf);
  return Math.max(1, held > 0 ? Math.min(px, E / held) : px);
}
const quotable = (open, fund) => open.filter(f => fund[f.id] > 1);
const fundRf = F => (S.firms[F.bk]?.sav || 0) / 100;   // what its money earns in its savings
// Its money to invest, as its market maker sees it: cash, and shares at its own values (not the last sale's price: its own
// sales would otherwise mark its money down and push its next asks lower), less loans and what clients asked back.
function fundEq(F, fund = fundToday()) {
  const m = mgrOf(F); let x = fundMoney(F) - bizLoanOf(F) - outAsked(F);
  for (const h of F.hold) { const f = S.firms[h.f]; if (!f.closed) x += h.shares * (fund[f.id] > 1 ? valueOf(m, f, fund) : f.sp); }
  return x;
}
const nextLoanPay = F => fundLoans(F).reduce((a, l) => a + (l.due - S.day <= 1 ? l.pay : 0), 0);
// What it would hold in shares at today's prices with borrowed money at rate r (cents), and the cash it keeps (C): only
// as much as the plan's expected return over r is worth its risk (kRaw). The plan's floor (the fund's own money less its
// cash, counted at its market maker's values) is no reason to borrow: it doesn't fall as the loan's rate rises.
function fundTarget(F, fund, fs) {
  const P = fundPlan(F, fund, fundRf(F), f => f.sp, fs), E = Math.max(0, fundEq(F, fund));
  return { C: P.C, T: r => { const k = P.kRaw(r); let T = 0; for (const x of P.w.values()) T += Math.min(1, k * x) * E; return T; } };
}
// What a client expects of fund F (a year): { E: return over their savings rate after its fee, V: variance }. The return
// is forward-looking, from what it holds at the client's own values (as people judged their own shares; no momentum: a
// past rise in prices says nothing); its public record (daily return per unit before fees, ~MM_REC days) adds how it has
// done against the funds' average (its market maker's skill: Nathan, 2026-12-07, "posting larger returns") and its swings,
// weighed by how long the record is against the holdings view (MM_REC days weigh as much).
function fundOutlook(p, F, fund, rf, avgR) {
  const A = fundAssets(F), fee = feeNow(mgrOf(F)); if (!(A > 0)) return null;
  let e = 0, vI = 0;
  for (const h of F.hold) {
    const f = S.firms[h.f]; if (f.closed) continue;
    const wt = h.shares * f.sp / A, px = Math.max(1, f.sp), v = fund[f.id] > 1 ? valueOf(p, f, fund) : px;
    e += wt * ((divYear(f) + v - px) / px); vI += wt * wt * 365 * assetVar(f);
  }
  const loans = fundLoans(F), intY = loans.reduce((a, l) => a + l.bal * l.rate / 100, 0);
  const n = F.rn || 0, a = n / (n + MM_REC);
  const E = e + fundRf(F) * fundMoney(F) / A - intY / A - rf - fee + a * 365 * ((F.rR || 0) - avgR);   // (its money earns its bank's savings rate; the client's own savings earn rf)
  return { E, V: Math.max(1e-6, a * 365 * (F.rV || 0) + (1 - a) * vI) };
}
// A loan of amt to fund F over n months, as a bank sees it.
function fundQ(F, amt, n) {
  const E = Math.max(1, fundAssets(F)), M = fundMoney(F) + stocksOf(F), A1 = M + amt, rec = (F.rn || 0) >= MM_WIN;
  let vd;   // daily variance per dollar of the book
  if (rec) vd = (F.rV || 0) * (E / Math.max(1, M)) ** 2;
  else { let v = 0, x = 0; for (const h of F.hold) { const f = S.firms[h.f], wt = h.shares * f.sp / Math.max(1, M); v += wt * wt * (f.rv ?? RV0); x += wt; } vd = v + x * x * (S.idxV ?? RV0); }   // (the shares' price swings: what they'd fetch)
  const int = fundLoans(F).reduce((a, l) => a + l.bal * l.rate / 1200, 0);   // (this loan's own interest: at the rate offered, riskAt)
  const ruin = { E, d: rec ? 30 * (F.rR || 0) * E - int : -int, s: A1 * Math.sqrt(30 * vd) };
  return { kind: "mm", who: "c" + (F.id - 1), amt, n, flat: true, Y: 0, O: 0, buf: 0, hist: histOf(mgrOf(F)), base: 0, ruin, biz: true, lgd: (1 - FORCED_DISC) * bizLGD() };
}
// Its quote on f for the plan's size k: bid and ask prices around its reservation price (spread h) and the shares it
// would buy at the bid (bq) and sell at the ask (aq).
function fundQuote(F, f, fund, k, E, h) {
  const hd = holdOf(F, f), held = hd ? hd.shares : 0, rp = fundResPx(F, f, fund, k, E, held);
  const bid = Math.max(1, Math.round(rp * (1 - h))), ask = Math.max(bid + 1, Math.round(rp * (1 + h)));
  return { bid, ask, held, bq: Math.floor((fundWant(F, f, fund, k, E, bid) - held * bid) / bid), aq: Math.min(held, held - Math.ceil(fundWant(F, f, fund, k, E, ask) / ask)) };
}
// What its own bids would spend today (cents), placed as its quotes place them (best expected return first, each
// taking its whole size out of the budget): the budget at which every share sellers now offer at or below its bid
// prices (the ask side of the book, others' asks) is bought. Money beyond that would wait in bids nobody fills.
function fundFillable(F, fund, fs) {
  const i = F.id - 1, m = mgrOf(F), h = sprNow(m), E = fundEq(F, fund); if (!(E > 0)) return 0;
  const P = fundPlan(F, fund, fundRf(F), f => f.sp, fs), bids = [];
  for (const f of fs) { const q = fundQuote(F, f, fund, P.k, E, h); if (q.bq > 0) bids.push({ f, bid: q.bid, bq: q.bq, er: (divYear(f) + valueOf(m, f, fund) - q.bid) / q.bid }); }
  let cum = 0, need = 0;
  for (const b of bids.sort((x, y) => y.er - x.er || x.f.id - y.f.id)) {
    let n = 0; for (const a of obook(b.f.id).a) if (a.ci !== i && a.lim <= b.bid) n += a.qty;
    const q = Math.min(b.bq, n); if (q > 0) need = cum + q * b.bid;
    cum += b.bq * b.bid;
  }
  return need;
}
// Its bids still waiting from its last quotes (cents): money it put up that no seller took.
const fundUnfilled = F => { let x = 0; for (const h of Object.values(S.book || {})) for (const b of h.b) if (b.ci === F.id - 1) x += b.lim * b.qty; return x; };
// Borrowing and repaying, on its market maker's look days. A loan pays only for shares it can actually buy: money
// borrowed and left waiting in bids nobody fills (or in its savings) costs the loan's rate and earns only its savings
// rate. So it borrows only when its last bids all filled, at most what its bids would need today to buy what sellers
// offer at or below its prices beyond its own money (fundFillable), and no more than the plan at the loan's rate wants
// beyond its shares and all its money (the cash it keeps comes from its own money: it never borrows to hold cash).
function fundBorrow(F, fund, fs) {
  const ls = fundLoans(F).sort((a, b) => b.rate - a.rate || a.id - b.id), { T, C } = fundTarget(F, fund, fs);
  const M = fundMoney(F) + stocksOf(F) - outAsked(F);                        // its shares and money, the cash it keeps included
  const free = fundLiq(F) - outAsked(F) - nextLoanPay(F) - C;               // what its bids could spend of its own today
  const idle = fundUnfilled(F), fill = idle >= MIN_ORDER ? 0 : fundFillable(F, fund, fs);
  // Repay the dearest loan from money the plan at its rate no longer wants, or that waited in unfilled bids and can't
  // buy anything today: it costs the loan's rate and earns only its savings rate. Never from the cash it keeps.
  if (ls.length) {
    const l = ls[0], spare = Math.max(M - C - T(l.rate / 100), Math.min(idle, free - fill));
    if (spare > 0) {
      const x = Math.floor(Math.min(l.bal, spare, fundMoney(F) - outAsked(F) - nextLoanPay(F) - C));   // whole cents (what it owes clients leaving can be fractional)
      if (x > 0) { fundPayBank(F, S.firms[l.bk], x); l.bal -= x; if (l.bal <= 0) endBizLoan(l); }
      return;
    }
  }
  const r0 = (S.rate || 5) / 100, gap = Math.min(T(r0) - M, fill - free);
  if (!(gap >= MIN_ORDER)) return;
  const rho = Math.max(fundRf(F), r0);
  for (const amt of [gap, gap / 2, gap / 4].map(Math.round)) {
    // (Its default odds don't depend on the term: the term is the one whose payments are worth least to it at the offered rate.)
    const pays = o => T(o.r / 100) - M >= amt, q0 = fundQ(F, amt, 12);
    let o0 = null; for (const b of bankList()) { const x = offerFrom(b, q0); if (x && pays(x) && (!o0 || x.r < o0.r)) o0 = x; }
    if (!o0) continue;
    const tm = { n: termFor(o0.r, rho) }; tm.q = fundQ(F, amt, tm.n);
    const o = bestOffer(tm.q, bookMap(), null, 0, pays); if (!o) continue;
    const bank = o.b;
    S.bl.push({ id: S.bl.length, f: null, g: null, mm: true, ci: F.id - 1, bk: bank.id, bal: amt, amt, rate: o.r, pay: o.pay, n: tm.n, pd: o.pd, lgd: o.lgd, m: o.m, x: lx(o), peak: !!o.peak, due: S.day + 30, missed: 0, closed: false, start: S.day });
    bank.res -= amt; F.cash += amt; signLoan(bank, o, amt, tm.n); S.mmLent = (S.mmLent || 0) + amt;
    return;
  }
}
// x cents of fund F's savings to p's savings (through the banks if theirs differ).
function depTo(F, p, x) { if (!(x > 0)) return; F.dep -= x; p.dep += x; ibPay(S.firms[F.bk], S.firms[p.bk], x); }
// Close fund F (its market maker quits, retires or dies, or it's broke).
function closeFund(F) {
  const fi = F.id - 1, m = mgrOf(F); cancelOrders(fi, null);
  F.open = false; S.mmClosed = (S.mmClosed || 0) + 1;
  m.mm = false; m.mmF = null;
  const holders = S.cit.filter(p => stakeIn(p, F));
  const props = () => S.lots.forEach(L => { if (L.biz && L.biz.oc === fi) L.biz.oc = to.id - 1; });
  let to = null;
  if (fundEq(F) + outAsked(F) <= 0) {
    // Broke: the banks get its cash; the rest of each loan is its market maker's debt (collected as any), and its shares are theirs.
    const loans = fundLoans(F).length;
    for (const l of fundLoans(F)) {
      const x = Math.min(l.bal, fundMoney(F)); if (x > 0) { fundPayBank(F, S.firms[l.bk], x); l.bal -= x; }
      if (l.bal > 0) bizDefault(l); else endBizLoan(l);
    }
    for (const p of holders) { const s = stakeIn(p, F); F.U -= s.u; dropStake(p, s); }
    to = m; m.cash += F.cash; F.cash = 0; depTo(F, m, F.dep || 0);
    for (const h of F.hold.slice()) moveShares(S.firms[h.f], fi, m.id - 1, h.shares);
    props(); F.U = 0; if (loans) S.mmBroke = (S.mmBroke || 0) + 1;
    return;
  }
  const others = fundRows().filter(G => G !== F && fundAssets(G) > 0 && navOf(F) > 0).sort((a, b) => fundAssets(b) - fundAssets(a) || a.id - b.id);
  if (others.length) {
    // Into the largest other fund: its unit value doesn't move; each holder's stake keeps its value.
    const G = others[0], navF = navOf(F), navG = navOf(G); to = G;
    G.cash += F.cash; F.cash = 0; depTo(F, G, F.dep || 0);
    for (const h of F.hold.slice()) moveShares(S.firms[h.f], fi, G.id - 1, h.shares);
    for (const l of fundLoans(F)) l.ci = G.id - 1;
    blMoved();
    for (const p of holders) { const s = stakeIn(p, F), out = s.out, u = s.u * navF / navG; dropStake(p, s); if (!(u > 0)) continue; addUnits(p, G, u); if (out > 0) { const t = stakeIn(p, G); t.out = Math.max(t.out || 0, out); } }
    props(); F.U = 0; S.mmMerged = (S.mmMerged || 0) + 1;
    return;
  }
  // The last fund: shared out in kind by claim (each holder's stake; its market maker also the loans, which become theirs).
  // (A claim is never below zero: a fund worth less than its loans at market prices leaves its clients nothing, and its
  // market maker, who takes on the loans, everything. A negative claim once shrank the total, so the shares paid out
  // were more than the fund had and its account went below zero for good.)
  const debt = bizLoanOf(F), claims = holders.map(p => [p, Math.max(0, stakeIn(p, F).u * navOf(F))]);
  for (const l of fundLoans(F)) l.ci = m.id - 1;
  blMoved();
  if (debt > 0) claims.push([m, debt]);
  const tot = claims.reduce((a, c) => a + c[1], 0) || 1;
  const cash0 = F.cash, dep0 = F.dep || 0;
  for (const [p, c] of claims) { const x = Math.floor(cash0 * c / tot); F.cash -= x; p.cash += x; depTo(F, p, Math.floor(dep0 * c / tot)); }
  depTo(F, m, F.dep || 0);
  for (const h of F.hold.slice()) {
    const f = S.firms[h.f], n0 = h.shares;
    for (const [p, c] of claims) { const q = Math.floor(n0 * c / tot); if (q > 0) moveShares(f, fi, p.id - 1, q); }
    const left = holdOf(F, f); if (left) moveShares(f, fi, m.id - 1, left.shares);
  }
  m.cash += F.cash; F.cash = 0; to = m; props();
  for (const p of holders) dropStake(p, stakeIn(p, F));
  F.U = 0;
}
// One fund's day: yesterday's return for its record, the fee, its market maker's spread and fee tests and take.
function fundDay(F, avgPay) {
  const m = mgrOf(F), A = fundAssets(F);
  if (fundLoans(F).length && fundEq(F) + outAsked(F) <= 0) { closeFund(F); return false; }   // owes more than it has, at its market maker's own values
  (F.payRec || (F.payRec = [])).push(F.payDay || 0); F.payDay = 0; if (F.payRec.length > MM_REC) F.payRec.shift();   // (a day's payouts, for the cash it keeps)
  const navG = F.U > 1e-9 ? A / F.U : F.nav, r = F.nav > 0 && navG > 0 ? navG / F.nav - 1 : 0;
  const n = F.rn = (F.rn || 0) + 1, a = Math.max(1 / MM_REC, 1 / n), m0 = F.rR || 0;
  F.rR = m0 + a * (r - m0); F.rV = (1 - a) * (F.rV || 0) + a * (r - m0) ** 2;
  const mine = ownUnits(F), fee = feeNow(m), v = F.U > 1e-9 ? Math.max(0, (F.U - mine) * navG * fee / 365) : 0;
  if (v > 0 && A > 2 * v) { addUnits(m, F, v * F.U / (A - v)); addInc(m, v); S.fi -= v; S.mmFees = (S.mmFees || 0) + v; }   // (the fee is its manager's income and comes out of the clients')
  F.nav = F.U > 1e-9 ? Math.max(0, fundAssets(F)) / F.U : 1;
  const take = v + (F.U > 1e-9 ? F.sprDay * mine / F.U : 0);
  F.spr = F.spr + a * (F.sprDay - F.spr); F.feeDay = v;
  m.mmPnl = (m.mmPnl ?? take) * (29 / 30) + take / 30;
  const t = m.mmT || (m.mmT = { k: 0, days: 0, w: [0, 0] });
  t.w[t.k] += F.sprDay; F.sprDay = 0;
  if (++t.days >= MM_WIN) { t.days = 0; if (++t.k === 2) { if (t.w[0] !== t.w[1]) m.mmH = Math.max(MM_STEP, (m.mmH ?? MM_H0) + Math.sign(t.w[0] - t.w[1]) * MM_STEP); t.k = 0; t.w = [0, 0]; } }
  const ft = m.mmFT || (m.mmFT = { k: 0, days: 0, w: [0, 0] });
  ft.w[ft.k] += v;
  if (++ft.days >= MM_FEE_WIN) { ft.days = 0; if (++ft.k === 2) { if (ft.w[0] !== ft.w[1]) m.mmFee = Math.max(0, (m.mmFee ?? MM_FEE0) + Math.sign(ft.w[0] - ft.w[1]) * MM_FEE_STEP); ft.k = 0; ft.w = [0, 0]; } }
  if (m.dead || m.retired || (S.day - m.mmSince >= MM_TRY && m.mmPnl < avgPay)) { S.mmQuit = (S.mmQuit || 0) + 1; closeFund(F); return false; }
  // A loan payment due tomorrow: cash for it.
  const due = nextLoanPay(F); if (due > fundLiq(F)) fundRaise(F, due);
  return true;
}
function mmDay(open, fund, essDay) {
  S.gapEma = (S.gapEma ?? 0) * (29 / 30) + (S.gapToday || 0) / 30; S.gapToday = 0;
  const avgPay = (S.avgWk || 0) / 7;
  for (const F of fundRows()) fundDay(F, avgPay);
  let funds = fundRows();
  const avgR = (() => { let a = 0, w = 0; for (const F of funds) { const x = Math.max(0, fundAssets(F)); a += x * (F.rR || 0); w += x; } return w > 0 ? a / w : 0; })();   // the funds' average record, by size
  // Clients: money asked back for want of cash, then whoever looks today; then what was asked back is paid as far as it can be.
  for (const p of S.live) {
    if (isMinor(p)) continue;
    const st = stakesOf(p).filter(s => !(p.mm && s.m === p.mmF));
    if (st.length) {
      const need = owes(p) > 0 ? owes(p) : Math.max(0, 30 * essDay + housingCost(p) - p.cash - p.dep);
      if (need > 0) { askBack(p, need * 1.5); continue; }
    }
    if (p.mm && p.mmF != null && stakesOf(p).length && p.cash + p.dep < 30 * essDay + housingCost(p)) { askBack(p, 30 * essDay + housingCost(p) - p.cash - p.dep); continue; }   // a market maker lives on what its own stake pays out
    if ((!funds.length && !st.length) || mmDraw(p, 1) >= lookChance(p)) continue;
    const rf = (S.firms[p.bk]?.sav || 0) / 100, ra = riskAversion(p), spare = Math.max(0, investable(p, essDay)), room = spare + st.reduce((a, s) => a + s.u * navOf(S.cit[s.m]), 0);
    let best = null;
    for (const F of funds) {
      if (p.mmF === F.id - 1) continue;
      const o = fundOutlook(p, F, fund, rf, avgR); if (!o || !(o.E > 0)) continue;
      const sc = o.E * o.E / o.V; if (!best || sc > best.sc) best = { F, sc, want: Math.max(0, Math.min(1, o.E / (ra * o.V))) * room };
    }
    for (const s of st) if (!best || s.m !== best.F.id - 1) s.out = Infinity;   // money in any other fund comes out
    if (!best) continue;
    const s = stakeIn(p, best.F), cur = s ? s.u * navOf(best.F) : 0;
    if (best.want - cur >= MIN_ORDER && spare >= MIN_ORDER) { if (s) s.out = 0; fundIn(p, best.F, Math.floor(Math.min(best.want - cur, spare))); }
    else if (s && cur - best.want >= MIN_ORDER) s.out = best.want <= 0 ? Infinity : cur - best.want;
    else if (s) s.out = 0;
  }
  countAsked();
  for (const p of S.cit) if (stakesOf(p).some(s => s.out > 0)) payAsked(p);
  countAsked();
  // Loans, on the days each market maker looks.
  funds = fundRows();
  const fs = quotable(open, fund);
  for (const F of funds) if (mmDraw(mgrOf(F), 2) < lookChance(mgrOf(F))) fundBorrow(F, fund, fs);
  // Joining: one a day (the next one sees this one's share).
  {
    let feeY = 0, books = 0; for (const F of funds) { feeY += clientMoney(F) * feeNow(mgrOf(F)); books += fundMoney(F) + stocksOf(F); }
    for (const c of S.live) {
      if (c.mm || !inWorkforce(c) || owes(c) > 0 || mmDraw(c, 3) >= lookChance(c)) continue;
      const cap = Math.max(0, investable(c, essDay)); if (cap < MIN_ORDER) continue;   // (a fund needs a book to start trading)
      const expect = feeY / 365 / (funds.length + 1) + S.gapEma * cap / Math.max(1, cap + books);
      const pay = c.job >= 0 ? (S.firms[c.job].weeklyWage || 0) / 7 : avgPay * askShare(c);
      if (expect > pay) {
        if (c.job >= 0) { settleJob(c); c.job = -1; }
        const F = makeFund(c); fundIn(c, F, cap);
        S.mmJoined = (S.mmJoined || 0) + 1; funds.push(F); break;
      }
    }
  }
  // Quotes.
  for (const F of funds) {
    const i = F.id - 1, m = mgrOf(F), h = sprNow(m), r = fundRf(F), E = fundEq(F, fund);
    cancelOrders(i, null);
    if (!(E > 0)) continue;
    const P = fundPlan(F, fund, r, f => f.sp, fs), bids = [];
    for (const f of fs) {
      const { bid, ask, bq, aq } = fundQuote(F, f, fund, P.k, E, h);
      if (aq > 0 && !f.ipo) placeOrder(f, "a", { ci: i, k: "fund", lim: ask, qty: aq });
      if (bq > 0) bids.push({ f, bid, bq, er: (divYear(f) + valueOf(m, f, fund) - bid) / bid });
    }
    let budget = fundLiq(F) - outAsked(F) - nextLoanPay(F) - P.C;   // (the cash it keeps isn't for shares)
    for (const b of bids.sort((x, y) => y.er - x.er || x.f.id - y.f.id)) {
      const q = Math.min(b.bq, Math.floor(budget / b.bid)); if (q <= 0) continue;
      placeOrder(b.f, "b", { ci: i, lim: b.bid, qty: q }); budget -= q * b.bid;
    }
  }
}
// Opening a new business's shares (Nathan 2026-12-06): its founder asks a high price and
// lowers it each day nobody buys, until someone does or it reaches what they think a share is worth themselves (below that
// they'd rather keep it). Each day's ask is the one that brings them the most over keeping the share, (ask - their value) ×
// the chance a buyer values it at least that much, with buyers' views spread evenly up to a top (as bestAsk). That is halfway
// between the top and their own value. The top: on the first day the highest any buyer might value it; after a day with no
// sale, yesterday's ask (nobody valued it above that). They offer the shares
// they wouldn't want to hold at that price (wantStock). Its price is the ask until its first sale; only then does it count
// in the index and its own charts (f.spPrev stays 0 and f.tr unset until then).
function openingAsk(f, fund, essDay) {
  const o = f.owners.length === 1 ? f.owners[0] : null, c = o && S.cit[o.ci];
  if (!c || c.dead) { f.ipo = false; return null; }
  const v = valueOf(c, f, fund), top = f.ipoAsk ?? v / (1 + opinion(c, f)) * (1 + OPINION_SD * Math.sqrt(3)), ask = (top + v) / 2;
  if (!(ask - v >= 1)) { f.ipo = false; f.ipoAsk = null; f.sp = Math.max(1, Math.round(v)); return null; }   // down to their own value: an ordinary market from here
  f.ipoAsk = ask; f.sp = Math.max(1, Math.round(ask));
  const qty = Math.min(o.shares, Math.floor((o.shares * f.sp - wantStock(c, f, v, Math.max(0, investable(c, essDay)) + stocksOf(c))) / f.sp));
  return qty > 0 ? { ci: o.ci, k: "open", lim: f.sp, qty } : null;
}
function stockFund() { const fund = {}; for (const f of S.firms) if (!f.closed) fund[f.id] = Math.max(1, fundPS(f)); return fund; }
function stockDay(essDay) {
  const rng = S.rng, open = openFirms(), fund = stockFund();
  S.tradesDay = 0; S.volDay = 0;
  // Mood: a slow random walk shared by everyone (booms and busts), pulled back toward 0.
  S.mood = MOOD_KEEP * S.mood + MOOD_SD * Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  // The book: a closed business's goes; the dead's orders go (the retirement pool and the funds count as dead but trade).
  for (const id of Object.keys(S.book || {})) {
    if (S.firms[id].closed) { delete S.book[id]; continue; }
    const B = S.book[id], live = o => o.ci < 0 || o.ci === S.trust || S.cit[o.ci].fund || !S.cit[o.ci].dead;
    B.b = B.b.filter(live); B.a = B.a.filter(live);
  }
  const sh0 = new Map(open.map(f => [f.id, f.shares]));
  for (const f of open) {
    f.volDay = 0; f.tradesDay = 0;
    // Its sales a day, a ~33-day average. A business opened after day 0 starts with no record: until it has 1/REV_EMA days it
    // averages the days it has: a slow start from 0 would read its sales far too low at first, and the tests that ask whether
    // its sales carry its crew (a short payday's layoffs, its owners' choice to close) would read every startup as failing.
    { const n = f.revN = (f.revN || 0) + 1, a = f.founded > 0 ? Math.max(REV_EMA, 1 / n) : REV_EMA;
      f.revEma = (1 - a) * f.revEma + a * (f.totalSales - f.salesPrev); f.salesPrev = f.totalSales; }
    f.shortRun = f.short > 0 ? f.shortRun + 1 : 0;
    // New shares: a business turning shoppers away for SHORT_RUN days in a row whose shares
    // trade at or above what its dividends and cash are worth, at most once every ISSUE_GAP days, sells as many as raise
    // the money it can use: the cost of making the units it turns away (today's,
    // at its marginal cost) for FUND_PAYDAYS paydays, less the spare cash it already has. The cash goes into extra
    // wages over the next few paydays. Selling at or above what a share is worth costs its owners nothing.
    if (f.g !== BANK && f.shortRun >= SHORT_RUN && S.day - f.lastIssue >= ISSUE_GAP && f.sp >= fund[f.id] && S.cit.some(c => c.job === f.id)) {
      const lim = Math.round(f.sp * (1 - 3 * MOVE_CAP / 10)), need = f.short * margCost(f) * params.payday * FUND_PAYDAYS - Math.max(0, fLiq(f) - f.fund - f.pre - f.mBud);
      cancelOrders(-1, f, "a");   // it decides afresh each day
      if (need > 0 && lim > 0) placeOrder(f, "a", { ci: -1, k: "issue", lim, qty: Math.ceil(need / lim) });
    } else cancelOrders(-1, f, "a");
  }
  for (const f of open) if (f.ipo) {
    if (f.owners.length === 1) cancelOrders(f.owners[0].ci, f, "a");   // yesterday's opening ask, replaced by today's
    const a = openingAsk(f, fund, essDay); if (a) placeOrder(f, "a", a);
  }
  mmDay(open, fund, essDay);
  // People hold shares of their own only as founders (and their heirs) or bank owners (Nathan, 2026-12-07: everyone else
  // invests through a market maker's fund, see mmDay). They buy none; they sell to whoever bids (the funds, the retirement
  // pool): when short of cash after asking their funds, and on their look days what they hold beyond what they want.
  for (const i of shuffledOrder(S.cit.length, rng)) {
    const c = S.cit[i];
    if (c.dead || isMinor(c) || !c.hold.length) continue;
    const spare = investable(c, essDay), stocks = stocksOf(c);
    // Short of cash (or in debt): sell enough into waiting bids to cover it.
    const need = owes(c) > 0 ? owes(c) : Math.max(0, 30 * essDay + housingCost(c) - c.cash - c.dep);
    if (need > 0) {
      // Short of cash: they sell today into the waiting buy orders, best price first, as low as it takes, until
      // they've raised what they need (Nathan, 2026-12-06: cut the price all the way until it sells, within the same day;
      // waiting orders only). What doesn't sell they try again tomorrow.
      cancelOrders(i, null);
      let left = need * 1.5;
      for (const h of c.hold.slice().sort((a, b) => S.firms[b.f].sp * b.shares - S.firms[a.f].sp * a.shares)) {
        if (left <= 0) break;
        const f = S.firms[h.f]; if (f.closed) continue;
        const cash0 = c.cash; sellIntoBids(c, f, left, "need"); left -= c.cash - cash0;
      }
    } else if (rng() < lookChance(c)) {
      cancelOrders(i, null, "a");   // looking at the market: their offers re-decided
      // Selling what they hold beyond what they want (wantStock; all of them together at most the money they can put at
      // risk): a holding they think overpriced ("profit"), at no less than what they think it is worth; one that is just
      // too big for its risk ("rebal"), at the ask that brings them most (bestAsk).
      const room = Math.max(0, spare + stocks), ws = c.hold.map(h => { const f = S.firms[h.f], v = valueOf(c, f, fund); return [h, f, v, wantStock(c, f, v, room)]; });
      const tot = ws.reduce((a, x) => a + x[3], 0), sc = tot > room ? room / tot : 1;
      for (const [h, f, v, w] of ws) {
        if (f.ipo || f.closed) continue;   // its founder is offering it at the opening ask
        const qty = Math.min(h.shares, Math.floor((h.shares * f.sp - w * sc) / Math.max(1, f.sp)));
        if (qty <= 0) continue;
        const k = v < f.sp ? "profit" : "rebal", lim = k === "profit" ? v : bestAsk(c, f, v, keepPrice(c, f, v, room, h.shares, sc));   // (no floor under what they think it's worth: Nathan, 2026-12-06)
        placeOrder(f, "a", { ci: i, k, lim: Math.max(1, Math.round(lim)), qty });
      }
    }
  }
  trustTrade(open, fund);
  for (const f of open) {
    if (f.ipo) { if (f.tradesDay > 0) { f.ipo = false; f.ipoAsk = null; } else if (f.ipoAsk != null) f.sp = Math.max(1, Math.round(f.ipoAsk)); }   // first sale: trading from here
    if (f.shares > sh0.get(f.id)) { f.lastIssue = S.day; S.issues++; }
  }
  // Index: total return, i.e. what $100 put in on day 0 and kept reinvested would be worth.
  // Market-cap weighted, chained day to day over businesses open both days, using yesterday's
  // share counts (so openings, closings and new shares don't move it), with dividends paid
  // since the last count added back in as if reinvested.
  // A business that closed since the last count stays in for that one last day, at what its owners got a share on closing
  // (closePS: its cash part reaches f.dps through payOwners, its savings handed to them directly are closeDepPS); then it is out.
  // Each business's own total return (f.tr, 100 on its first trading day) is chained the same way.
  let num = 0, den = 0;
  for (const f of open) if (f.spPrev > 0) { const g = (f.sp + (f.dps || 0)) / f.spPrev; num += f.shPrev * f.spPrev * g; den += f.shPrev * f.spPrev; f.tr = (f.tr || 100) * g; }
  for (const f of S.firms) if (f.closed && f.closePS != null && !f.idxOut) {
    f.idxOut = true;
    if (f.spPrev > 0) { const g = ((f.dps || 0) + (f.closeDepPS || 0)) / f.spPrev; num += f.shPrev * f.spPrev * g; den += f.shPrev * f.spPrev; f.tr = (f.tr || 100) * g; }
  }
  for (const f of S.firms) f.dps = 0;
  if (den > 0) { S.idx *= num / den; const x = Math.log(num / den); S.idxV = (S.idxV ?? RV0) + (x * x - (S.idxV ?? RV0)) / RV_DAYS; }   // the index's common price swings (banks' view of a fund's shares as security)
  for (const f of open) {
    if (f.spPrev > 0) { const r = Math.log(f.sp / f.spPrev); f.rv = (f.rv ?? RV0) + (r * r - (f.rv ?? RV0)) / RV_DAYS; }
    else if (!f.ipo) f.tr = 100;
    // Its earnings value's variance a day (wantStock), measured over FV_SPAN-day changes: what a share is worth
    // is re-estimated daily from lumpy dividends and sales, and those day-to-day wobbles mostly cancel out; counted day by
    // day and scaled to a year they would read as huge risk and buyers would hold almost none.
    { const R = f.fRing || (f.fRing = []); R.push(fund[f.id]); if (R.length > FV_SPAN + 1) R.shift();
      // Its spread around its own trend, not the raw size of its changes: a value that grows
      // steadily is no risk to a holder, who knows what it will be; only the part they can't
      // foresee is.
      if (R.length === FV_SPAN + 1 && R[0] > 0) { const r = Math.log(fund[f.id] / R[0]); f.fr1 = (f.fr1 ?? 0) + (r - (f.fr1 ?? 0)) / RV_DAYS; f.fr2 = (f.fr2 ?? RV0 * FV_SPAN) + (r * r - (f.fr2 ?? RV0 * FV_SPAN)) / RV_DAYS; f.fv = Math.max(0, f.fr2 - f.fr1 * f.fr1) / FV_SPAN; } }
  }
  // The common swing of businesses' earnings values (S.vfv, a day; fundPlan): a chained index of what all open businesses
  // are worth on their earnings (S.vIdx), measured over FV_SPAN-day changes around its own trend, as f.fv is.
  { let a = 0, b = 0; for (const f of open) if (f.fundPrev > 0 && fund[f.id] > 0) { a += f.shPrev * fund[f.id]; b += f.shPrev * f.fundPrev; }
    if (b > 0) S.vIdx = (S.vIdx ?? 1) * a / b;
    const R = S.vRing || (S.vRing = []); R.push(S.vIdx ?? 1); if (R.length > FV_SPAN + 1) R.shift();
    if (R.length === FV_SPAN + 1 && R[0] > 0) { const r = Math.log(R[FV_SPAN] / R[0]); S.vr1 = (S.vr1 ?? 0) + (r - (S.vr1 ?? 0)) / RV_DAYS; S.vr2 = (S.vr2 ?? RV0 * FV_SPAN) + (r * r - (S.vr2 ?? RV0 * FV_SPAN)) / RV_DAYS; S.vfv = Math.max(0, S.vr2 - S.vr1 * S.vr1) / FV_SPAN; } }
  for (const f of open) { f.fundPrev = fund[f.id]; f.spPrev = f.ipo ? 0 : f.sp; f.shPrev = f.shares; }
}

// What opening a business in industry g would cost citizen c and whether the bank would lend the
// rest (see "7. Startups"). avgWage: the average weekly wage today (cents). null if no builder is open.
// Workers at each business, counted once each time any job changes (S.accV: accChanged).
function staffN(f) {
  if (S.stN == null || S.stNv !== S.accV) { const n = new Array(S.firms.length).fill(0); for (const x of S.cit) if (x.job >= 0) n[x.job]++; S.stN = n; S.stNv = S.accV; }
  return S.stN[f.id] || 0;
}
function startupTerms(c, g, avgWage, essDay, books) {
  const staff = staffN;
  const builder = openFirms(B).map(f => [f, staff(f)]).sort((a, b) => b[1] - a[1] || a[0].id - b[0].id)[0]?.[0];
  if (g !== BANK && (!builder || !openFirms(MFG).length)) return null;   // a bank buys no premises: its cost is the equity it starts with
  // Its equipment: what entryView's plan buys (sized for its expected sales at the cheapest mix of inputs).
  // A bank: at least BANK_EQ0 of all money as equity (and what an equal share of the loans needs, S.bankEq).
  const v = g === BANK ? null : entryView(g); if (g !== BANK && (!v || !(v.cost > 0) && params.startCostX > 0)) return null;   // nothing it could sell pays for equipment
  const cost = g === BANK ? Math.round(Math.max(IND[g].capWk * avgWage * params.startCostX, BANK_EQ0 * S.total, S.bankEq || 0)) : v.cost;
  let ws = 0, wn = 0; for (const f of openFirms(g)) if (f.weeklyWage != null) { const n = staff(f); ws += f.weeklyWage * n; wn += n; }
  const hrG = avgHr(g) || avgHr(), earnMonth = hrG > 0 ? hrG * prodRel(c, g) * HOURS_WEEK * 30 / 7 : (wn ? ws / wn : avgWage) * 30 / 7;   // what they'd make there a month: its rate × their own productivity in it (a newcomer to a trade makes less than its average worker)
  const pm = bizProfitMonth(g);
  if (g === BANK) return { builder, earnMonth, pm, ...financeTerms(c, cost, g, earnMonth, essDay, pm, 0, books) };
  // Premises (see spaceOptions): the cheapest a month it can finance; none to be had, it can't open. A lease's rent is a
  // running cost the estimate doesn't count, so it comes off the profit; what it buys (land, buildings, machines) backs the loan.
  const opts = spaceOptions(g, cost, pm, v.cb); if (!opts.length) { S.noSpaceStarts++; return null; }
  let first = null; const H = entryYears() * 365;
  for (const o of opts) {
    // Its profit a month over the horizon: none while it waits for its machines or building (o.wait).
    const pmo = (o.kind === "lease" ? pm - o.month : pm) * Math.max(0, 1 - o.wait / H), coll = newKitFetch(g, o.cost - o.wc - (o.kind === "lease" ? o.up : 0));
    const t = { builder, earnMonth, pm: pmo, base: cost, baseB: v.cb, space: o, ...financeTerms(c, o.cost, g, earnMonth, essDay, pmo, coll, books) };
    if (t.ok) return t; first = first || t;
  }
  return first;
}
// How citizen c would pay `cost` cents for a business in industry g (opening or buying one): what they
// can from cash and savings, keeping a month of costs, and the rest as a business loan if a bank offers one (see
// bizQ: their pay there, earnMonth, plus what the business should earn a month after paying them, profitMonth; coll:
// what its capital would fetch if it failed). A bank must be started with the founder's own money (its equity): no loan.
function financeTerms(c, cost, g, earnMonth, essDay, profitMonth, coll, books) {
  const own = Math.max(0, Math.min(cost, c.cash + Math.min(c.dep, S.firms[c.bk].res) - 30 * essDay - housingCost(c)));
  const loan = cost - own, fromDep = Math.max(0, own - c.cash);
  // They take an offer only if the business still pays at that rate: what it should earn over its horizon (entryYears) beyond their
  // pay covers the cost and the interest.
  // The term: the one whose payments are worth least to them, their money earning the business's expected return or their
  // savings rate, whichever is more (see BL_TERMS).
  const EY = entryYears(), H = EY * 365, pays = (o, n) => profitMonth / 30 * H >= cost + loanInterest(loan, o.r, H, n) + risk(o, n);   // (and the chance the payments sink it: what they'd lose, see defaultCost)
  const rho = Math.max(S.firms[c.bk].sav / 100, profitMonth * 12 / Math.max(1, cost));
  // ... and the chance they can't keep paying (see ruinP): their spare money is the cushion; what they clear a month is
  // their pay there and the business's expected profit less their basics and other loan payments; a default loses
  // their stake and the business.
  const fBuf = Math.max(0, cashAvail(c) - own), fD = earnMonth + profitMonth - 30 * essDay - depBasics(c) - otherPays(c), fSw = loan > 0 && g !== BANK ? swingSd(g) : 0, fLose = own + Math.max(0, profitMonth) * EY * 12;
  const risk = (o, n) => defaultCost(fBuf, fD, fSw, fLose, o.pay, n);
  const tm = loan > 0 && g !== BANK ? pickTerm(n => bizQ(c, loan, coll, g, earnMonth, profitMonth, own, n), pays, rho, risk) : null;
  const q = tm ? tm.q : null, o = q ? bestOffer(q, books || bookMap(), c, fromDep, x => pays(x, tm.n)) : null;
  const ok = loan === 0 || !!o;
  return { cost, own, loan, n: tm ? tm.n : null, rate: o ? o.r : bizRate(g, "b"), pay: o ? o.pay : 0, ok, bk: o ? o.b.id : null, o, why: q ? q.why || null : null };
}
function foundBusiness(c, g, t) {
  const cheapest = Math.min(...openFirms(g).map(f => f.price)), v = g === BANK ? null : entryView(g);   // its most-profit price, at most a cent under the cheapest
  const fi = addFirm(newFirm(g, `${c.name}'s ${g === BANK ? "Bank" : IND[g].ind}`, v ? v.entP(cheapest) : cheapest, c.id, S.day));
  const f = S.firms[fi]; if (v) { f.planL = v.LE; f.planQ = v.qE; }                        // the crew it plans (the next founders count it as taken: entryViewNow's Lmax)
  f.shares = Math.max(1, Math.round(t.cost / SHARE_PX0));              // shares worth about SHARE_PX0 each
  f.owners = [{ ci: c.id - 1, shares: f.shares }]; c.hold.push({ f: fi, shares: f.shares });
  if (!payOut(c, t.own)) throw new Error("founder short");
  if (g === BANK) {
    // A new bank: the founder's money is its equity, in its vault. It matches the cheapest mortgage rate and picks the
    // savings rate that pays it best (newBankSav: winning savers from rivals vs paying them); the founder banks there.
    const bs = bankList().filter(b => b !== f);
    newBankState(f, Math.round(Math.max(RATE_MIN + RATE_STEP, Math.min(...bs.map(b => b.rate - (b.lam || 0)))) * 100) / 100, 0);   // the lowest rate in town before any price of scarce money (it has money to lend)
    S.rate = Math.min(S.rate, f.rate);
    f.res += t.cost; f.eq += t.cost; S.startCosts += t.cost; S.bankStarts = (S.bankStarts || 0) + 1; S.lastBankStart = S.day;
    switchBank(c, f);
    f.sav = newBankSav(f);                                            // its savings rate: the same profit choice as every bank's
  } else {
  if (t.loan > 0) {
    const bank = S.firms[t.bk];
    const l = { id: S.bl.length, f: fi, g, ci: c.id - 1, bk: bank.id, bal: t.loan, amt: t.loan, rate: t.rate, pay: t.pay, n: t.n, pd: t.o.pd, lgd: t.o.lgd, m: t.o.m, x: lx(t.o), peak: !!t.o.peak, due: S.day + 30, missed: 0, closed: false, start: S.day };
    S.bl.push(l); f.loan = l.id; bank.res -= t.loan; S.bizLent += t.loan; signLoan(bank, t.o, t.loan, t.n);   // lent straight to the builder
  }
  // The cost buys its premises (see spaceOptions: a lease's first month, a building, or a lot and its first buildings from
  // the builder) and its machines (from manufacturing), split by how much each matters in the industry.
  const sp = t.space, cm = t.base - t.baseB;
  f.cash += t.cost - sp.cb;
  if (sp.kind === "lease") leaseLot(f, sp.lot, sp.up);
  else if (sp.kind === "buy") { sellProp(sp.lot, sp.up, f); S.lots[sp.lot].biz.occ = f.id; S.lots[sp.lot].biz.vac = -1; syncKb(f); }
  else { if (!buyLot(f, sp.lot)) throw new Error("startup lot"); orderBuildings(f, sp.cb, t.builder); }
  budgetMachines(f, cm); S.startCosts += t.cost;
  }
  f.cost = t.cost; f.sp = Math.max(1, Math.round(t.cost / f.shares));   // (until its opening ask sets it: f.ipo, openingAsk)
  f.ipo = true;
  f.ev0 = g === BANK ? null : bizProfitMonth(g, true);                // what its founder expected it to earn a month, before the track record's scaling
  f.wear0 = v ? v.wearE : 0;                                          // the wear on its starting capital it counted (cents a day; see suReal)
  if (c.job >= 0) { c.switches++; settleJob(c); }
  f.hr = (v && v.hrE > 0 ? v.hrE : 0) || avgHr(g) || avgHr() || minHr(cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30));   // pays the rate its plan chose (its industry's going rate, or more to draw its crew: entryViewNow)
  c.job = fi; c.jobSince = S.day; c.postAt = 0; c.lowDays = 0; accChanged(); c.founded++; S.startups++; if (S.abv && S.abv.now[g]) S.abv.o[g]++;   // (no pay was posted to a founder)
  return f;
}
// An industry's technology: its open businesses' tech weighted by their workers' output units (plain average when nobody works).
function indTech(g) {
  const fs = openFirms(g); if (!fs.length) return null;
  let s = 0, n = 0; for (const c of S.cit) if (c.job >= 0 && S.firms[c.job].g === g) { const e = eff(c, g); s += S.firms[c.job].tech * e; n += e; }
  return n > 0 ? s / n : fs.reduce((a, f) => a + f.tech, 0) / fs.length;
}
// Share of all workers' output units sent to research (payroll is split by output units).
function rsAvg() {
  let s = 0, n = 0; for (const c of S.cit) if (c.job >= 0) { const f = S.firms[c.job], e = eff(c, f.g); s += f.rs * e; n += e; }
  return n > 0 ? s / n : 0;
}
// Research (constants and rules: see RS_MAX). Uses its own random stream (S.rrng) so the rest of the run's draws don't move.
function researchDay() {
  const X = params.research, keep = 1 - 1 / (RD_MEM * 365);
  if (!X) { for (const f of S.firms) f.rs = 0; return; }
  for (let g = 0; g < NG; g++) { S.rd.exp[g] *= keep; S.rd.val[g] *= keep; }
  // Each business's share of its industry's workforce (in output units). Effort = √(its researchers as a share of the
  // industry's workforce, ÷ RS_MAX): diminishing returns, and an industry's progress depends on how much of its labor
  // researches, not on how many businesses it's split into.
  const units = S.firms.map(() => 0), indUnits = IND.map(() => 0);
  for (const c of S.cit) if (c.job >= 0) { const f = S.firms[c.job], e = eff(c, f.g); units[f.id] += e; indUnits[f.g] += e; }
  const best = IND.map((_, g) => Math.max(1, ...openFirms(g).map(f => f.tech))), diffuse = 1 - Math.pow(1 - RD_DIFFUSE, 1 / 365);
  for (const f of S.firms) {
    if (f.closed) continue;
    const g = f.g, pay = IND[g].rd, share = indUnits[g] > 0 ? units[f.id] / indUnits[g] : 0;
    f.rdExp *= keep; f.rdVal *= keep;
    if (!pay) { f.rs = 0; continue; }
    // Effort today, in "full-effort years" (the whole industry researching RS_MAX of its time = 1 a year). Earned: a
    // breakthrough's gain on all of its output for RD_HORIZON years.
    const effort = Math.sqrt(f.rs * share / RS_MAX);
    f.rdExp += effort / 365; S.rd.exp[g] += effort / 365;
    if (effort > 0 && S.rrng() < RD_P * pay * X * effort / 365) {
      const gain = RD_GAIN_LO + (RD_GAIN_HI - RD_GAIN_LO) * S.rrng(), val = gain * RD_HORIZON;
      f.tech *= 1 + gain; f.rdHits++; S.breakthroughs++;
      f.rdVal += val; S.rd.val[g] += val;
    }
    if (f.tech < best[g]) f.tech += (best[g] - f.tech) * diffuse;   // copying the industry's best
    // Once a year (on its founding date): estimate what research earns per full-effort year from its own record, shrunk
    // toward its industry's (shrunk toward a guess of RD_PRIOR), and move toward the share that earns the most net of the
    // output it gives up. A breakthrough raises what its producing workers make, so with rs of them researching it makes
    // (1 − rs) × (1 + earned × √(rs × share / RS_MAX)): the share that makes that most (a ternary search).
    if (S.day > f.founded && (S.day - f.founded) % 365 === 0) {
      const ind = (S.rd.val[g] + RD_SHRINK_I * RD_PRIOR) / (S.rd.exp[g] + RD_SHRINK_I), est = (f.rdVal + RD_SHRINK_F * ind) / (f.rdExp + RD_SHRINK_F);
      const a = est * Math.sqrt(share / RS_MAX), F = x => (1 - x) * (1 + a * Math.sqrt(x));
      let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (F(m1) < F(m2)) lo = m1; else hi = m2; }
      f.rs = Math.round((lo + hi) / 2 * 1000) / 1000;
      f.rdEst = est;
    }
  }
}

// Selling a business as a going concern (see "8. Closing"). Its owner-operator (f.founder) has left it
// with nobody working and it can't hire, so before it closes they offer their whole stake to someone who
// would run it: a citizen who's been earning little (the people who'd otherwise open a business), for whom
// running it pays more than they make now. Asking price: what the market counts the stake as worth (last
// year's dividends ÷ the yield buyers want, plus its cash; fundPS). Each buyer offers up to what they can
// pay from cash and savings plus the most the bank would lend them on the startup-loan terms; the seller
// takes the best offer that covers the stake's cash and its capital's resale value (closing would pay them that anyway). The proceeds pay
// off the seller's loan on it first; any loan left over stays theirs (they keep paying it), the rest is
// theirs. Returns the buyer, or null.
function maxOffer(c, ask, f, earnMonth, essDay, books, pm) {
  const fin = p => financeTerms(c, p, f.g, earnMonth, essDay, pm, closeFetch(f), books);
  const t = fin(ask);
  if (t.ok) return ask;
  for (let k = 0, p = Math.floor(ask * 0.85); k < 8 && p > t.own; k++, p = Math.floor(p * 0.85)) if (fin(p).ok) return p;   // a smaller loan is less risky
  return Math.min(t.own, ask);                                         // cash only
}
function sellBusiness(f, essDay) {
  const seller = f.founder ? S.cit[f.founder - 1] : null, h = seller && holdOf(seller, f);
  if (!h || !(f.lastWk > 0)) return null;
  const floor = Math.max(1, Math.ceil((cashPS(f) + closeFetch(f) / f.shares) * h.shares)), ask = Math.max(floor, Math.round(fundPS(f) * h.shares)), earnMonth = f.lastWk * 30 / 7;
  const pays = c => c.job < 0 ? 0 : S.firms[c.job].weeklyWage || 0;
  let c = null, price = 0;
  const books = bookMap(), pm = Math.max(0, ownersEarnY(f)) * h.shares / f.shares / 12;   // what the stake earns its owner a month besides their pay (its owners' record, ownersEarnY, not the dividends it paid)
  for (const b of S.cit) {
    if (b === seller || !inWorkforce(b) || !(b.lowDays > 0) || (b.job >= 0 && S.firms[b.job].founder === b.id) || !(f.lastWk > pays(b))) continue;
    const p = maxOffer(b, ask, f, earnMonth, essDay, books, pm);
    if (p >= floor && p > price) { c = b; price = p; }
  }
  if (c) {
    const t = financeTerms(c, price, f.g, earnMonth, essDay, pm, closeFetch(f));
    if (t.loan > 0) { S.firms[t.bk].res -= t.loan; c.cash += t.loan; }
    if (!payOut(c, price)) throw new Error("buyer short");
    let rest = price;
    if (f.loan != null) {                                               // pay off the seller's loan first
      const l = S.bl[f.loan], x = Math.min(rest, l.bal);
      S.firms[l.bk].res += x; l.bal -= x; rest -= x; S.saleRepaid += x; l.sold = S.day;
      if (l.bal <= 0) endBizLoan(l); else f.loan = null;                // what's left stays the seller's own loan
    }
    seller.cash += rest;
    moveShares(f, seller.id - 1, c.id - 1, h.shares);
    if (t.loan > 0) {
      const l = { id: S.bl.length, f: f.id, g: f.g, ci: c.id - 1, bk: t.bk, bal: t.loan, amt: t.loan, rate: t.rate, pay: t.pay, n: t.n, pd: t.o.pd, lgd: t.o.lgd, m: t.o.m, x: lx(t.o), due: S.day + 30, missed: 0, closed: false, start: S.day, buy: true };
      S.bl.push(l); f.loan = l.id; S.bizLent += t.loan; signLoan(S.firms[t.bk], t.o, t.loan, t.n);
    }
    if (f.starter == null) f.starter = f.founder;
    f.founder = c.id; f.opSince = S.day; f.soldDay = S.day; f.soldFor = price; f.vacant = 0; f.left = false; f.handedOff = null;
    if (c.job >= 0) { c.switches++; settleJob(c); }
    c.job = f.id; c.jobSince = S.day; c.postAt = 0; c.lowDays = 0; accChanged(); S.bizSales++;
  }
  return c;
}
/* ---- Ages, households, births and deaths ----
   Citizens are never removed: the dead stay in S.cit (c.dead) with nothing left, so every index (c.id - 1, h.ownerC,
   loan.ci, owners' ci) stays valid; S.live lists the living. A household is a head (c.with < 0, their own home or none)
   plus everyone whose `with` chain leads to them: their children under 18 and grown children not yet moved out. */
const ageOf = c => (S.day - c.born) / 365;
const isMinor = c => S.day - c.born < ADULT * 365;
const isAdult = c => !c.dead && !isMinor(c);
const inWorkforce = c => !c.dead && !c.retired && !isMinor(c) && !c.mm;   // (market makers: working, but not for an employer)             // can work: adults not retired
function headOf(c) { let x = c; for (let n = 0; x.with >= 0 && n < 8; n++) x = S.cit[x.with]; return x; }
const dwelling = c => headOf(c).home;                                    // the home they live in (-1: none)
const adultsLive = () => S.live.filter(c => !isMinor(c));
// Who pays for their shopping: a child, or a grown child at home without a job, is paid for by whoever they live with.
function payerOf(c) { let x = c; for (let n = 0; x.with >= 0 && (isMinor(x) || x.job < 0) && n < 8; n++) x = S.cit[x.with]; return x; }
// Dependents each payer buys for, in adult-equivalents (a child CHILD_NEED, a grown child at home without a job 1).
function countDeps() {
  const d = new Array(S.cit.length).fill(0);
  for (const c of S.live) { const p = payerOf(c); if (p !== c) d[p.id - 1] += isMinor(c) ? CHILD_NEED : 1; }
  S.depN = d;
}
const depsOf = c => (S.depN && S.depN[c.id - 1]) || 0;
/* ---- Spending vs saving (Nathan 2026-12-02, each person weighs buying today against saving) ----
   Each payer (whoever buys for a household) chooses a daily spending plan once a day by consumption smoothing at their
   own bank's savings rate r: everything they can count on, valued today, is spread evenly over the years they expect to
   live (LIFE_LEFT, from the sim's own death rates):
   - their money (cash, savings, shares at market value, retirement account), less what is set aside (repairs, a
     startup goal) and less a rainy-day fund (below);
   - working: their pay (the last 28 days; out of work: what people out of work have been hired at lately), falling with
     age as their output does (outAt), times the chance of having a job (1 − the town's unemployment rate over ~3 years,
     MEMORY_DAYS), less housing and loan payments, until their own planned retirement age (c.planAge, see retPlanAge);
     then their pension (what they've earned so far, plus what their current employer's plan would add by then), paid
     from PEN_AGE, less their housing;
   - retired: their income after housing (pension, retirement-account draws; less than housing counts against them)
     for the rest of their life.
   Saving for retirement: at the planned age their money and pension must cover their household's essentials and
   housing for the years they then expect to live (retireNeed, the same test they retire by). If the smoothed plan
   would leave less than that, they spend at most what leaves it, so the poorer save harder rather than work longer.
   Rainy-day fund (workers only): the household's daily costs × how long a spell out of work has lasted lately (S.spell).
   Below it, they can't borrow against future pay: they spend at most their income less what rebuilds the fund by the
   time they'd expect to lose a job (the town's daily job-loss rate, S.sep). Wants for extras grow with that plan:
   how many times the plan covers what a person's tastes cost at today's prices (between 0 and RICH_CAP). */
const LIFE_LEFT = (() => { const a = []; for (let age = 0; age <= 120; age++) { let s = 1, e = 0; for (let x = age; x < 140; x++) { const q = 1 - Math.exp(-(MORT_M + MORT_A * Math.exp(MORT_B * (x + 0.5)))); e += s * (1 - q / 2); s *= 1 - q; } a.push(e); } return a; })();
const lifeLeft = age => Math.max(1, LIFE_LEFT[Math.max(0, Math.min(120, Math.floor(age)))]);
const PLAN_HABIT = 90;   // days: the average of a payer's spending plan their essentials are budgeted from
const SPELL0 = 60, SEP0 = 0.001, U0 = 0.05, MEMORY_DAYS = 3 * 365, MEMORY_HIRES = 200;
// Someone out of work hired (weekly pay wk): the town's record of how long spells last (~MEMORY_HIRES hires) and what they are hired at lately (~50).
function rehired(c, wk) { S.spell = (S.spell ?? SPELL0) + (c.run - (S.spell ?? SPELL0)) / MEMORY_HIRES; if (wk > 0) S.rehireWk = S.rehireWk == null ? wk : S.rehireWk + (wk - S.rehireWk) / 50; }
// The household's rainy-day fund (cents): its daily costs over a typical spell out of work. Retirees and children: none.
// A household's own daily costs: groceries and power for everyone it pays for, plus its OWN housing
// (rent or mortgage; the homeless, the rent they'll need). essDay's "day's rent" is the town's average lease, a cost an
// owner-occupier doesn't pay and a renter would count twice, and it swings when few leases are left. The month's cushions people
// keep before spending on something else (a home, a repair, a rebuild, their retirement account, a business property; when
// a seller is pressed; what a debt collector leaves) are a month of this too.
const ownDay = (p, essDay) => (essDay - Math.round(S.mkt.rent / 30)) * (1 + depsOf(p)) + planHousing(p) / 30;
const rainyFund = (p, essDay) => inWorkforce(p) ? Math.round(ownDay(p, essDay) * (S.spell ?? SPELL0)) : 0;
// Value today of 1 a year of today's pay for the next n years as age lowers their output (outAt), discounted at r.
function workPV(age, n, r) {
  const k0 = outAt(age); let v = 0;
  for (let t = 0; t < n; t++) { const d = Math.min(1, n - t); v += d * outAt(age + t + d / 2) / k0 * Math.pow(1 + r, -(t + d / 2)); }
  return v;
}
const savRate = c => Math.max(0.001, (S.firms[c.bk]?.sav || 0) / 100);
// Cents a day the payer plans to spend (essentials and extras; housing and loan payments are already taken out of income).
// The rent a homeless adult expects to pay once housed: the cheapest empty home's asking rent (else the market rent),
// cached for the day. Their spending plan counts it as a cost: otherwise they'd spend their pay as if housing were free.
let RENT_NEED = null;
function rentNeed() {
  if (RENT_NEED && RENT_NEED.S === S && RENT_NEED.day === S.day) return RENT_NEED.v;
  let v = Infinity; for (const h of liveHouses()) if (h.occ < 0 && h.ownerC >= 0 && !h.fore && h.rentAsk > 0 && h.rentAsk < v) v = h.rentAsk;
  if (!isFinite(v)) v = S.mkt.rent;
  return (RENT_NEED = { S, day: S.day, v }).v;
}
const homeless = c => c.home < 0 && !(c.with >= 0 && dwelling(c) >= 0);
const planHousing = c => homeless(c) && inWorkforce(c) ? rentNeed() : housingCost(c);
function spendPlan(p, essDay) {
  const age = ageOf(p), r = savRate(p), T = lifeLeft(age);
  const fixed = (planHousing(p) + bizPayOf(p)) / 30;                  // a day's housing (the homeless: the rent they'll need) and loan payments
  const liq = cashAvail(p) - (p.repFund || 0), goal = p.goal && S.day < p.goal.until ? p.goal.amt : 0;   // (money saved for a startup also backs the rainy-day fund)
  const fnd = stakeOf(p);                                              // their money in funds
  const B = rainyFund(p, essDay), M = Math.max(0, liq - goal) + stocksOf(p) + raValue(p) + fnd, W = Math.max(0, liq - goal - B) + stocksOf(p) + raValue(p) + fnd;
  if (p.retired || !inWorkforce(p)) {
    const pv = W + (p.inc / INC_DAYS - fixed) * 365 * ann(T, r);   // (income short of housing counts against their money)
    return Math.max(0, Math.floor(pv / ann(T, r) / 365 * feel(p, NZ.save)));   // (feel: some spend more freely than others, and more on some days)
  }
  if (p.planAge == null) p.planAge = retPlanAge(p);
  const Tw = Math.min(T, Math.max(1 / 12, p.planAge - age)), e = Math.max(0, 1 - (S.uRate || 0)), dw = Math.pow(1 + r, -Tw);
  const f = p.job >= 0 ? S.firms[p.job] : null, g = f ? p.inc / INC_DAYS : (S.rehireWk ?? S.avgWk ?? 0) / 7;   // a day's pay
  const work = g * 365 * e * workPV(age, Tw, r) - fixed * 365 * ann(Tw, r);
  const P = penYear(p) + (f && penOn(f) ? PEN_ACC * Tw * g * 365 * outAt(p.planAge) / outAt(age) : 0);   // pension by the planned age
  const H = 12 * planHousing(p), Tr = Math.max(0, T - Tw), d = Math.max(0, PEN_AGE - p.planAge);
  const pv = W + work + (P * ann(Tr - d, r) * Math.pow(1 + r, -d) - H * ann(Tr, r)) * dw;
  let c = pv / ann(T, r) / 365;
  // Enough at the planned age to pass the retirement test: spend no more than leaves it.
  const Tp = lifeLeft(p.planAge), need = retireNeed(p) * ann(Tp, r) - P * ann(Tp - d, r) * Math.pow(1 + r, -d);
  if (need > 0) c = Math.min(c, (M + work - need * dw) / ann(Tw, r) / 365);
  const net = Math.max(0, p.inc / INC_DAYS - fixed);
  c *= feel(p, NZ.save);   // (Randomness in choices: their own spending habit and today's mood)
  if (liq < B) c = Math.min(c, Math.max(0, net - (B - liq) * (S.sep ?? SEP0)));   // building the rainy-day fund: no dipping into it
  return Math.max(0, Math.floor(c));
}
// What a person's tastes cost a day at today's prices, essentials and extras (units a day ≈ want growth ÷ RELIEF).
function tasteCost(c, techW) {
  let e = 0, x = 0;
  for (let g = 0; g < NG; g++) { if (!IND[g].rate) continue; const v = IND[g].rate * c.taste[g] * params.wantMult * techW[g] / RELIEF * cents(indPrice(g)); if (IND[g].kind === "Essential") e += v; else x += v; }
  return [e, x];
}
// How much faster extras grow for whoever pays for them: how many times their plan, per person, covers their extras after essentials.
function richOf(pay, plan, techW) {
  const [e, x] = tasteCost(pay, techW);
  return Math.min(RICH_CAP, Math.max(0, x > 0 ? (plan / (1 + depsOf(pay)) - e) / x : 1));
}
const mortality = c => (MORT_M + MORT_A * Math.exp(MORT_B * ageOf(c))) / 365;   // chance of dying today
function childTalent(p, r) {                                             // regresses halfway toward the median of 1
  const z = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  return Math.min(3, Math.max(0.35, Math.exp(TALENT_RHO * Math.log(p.talent) + Math.sqrt(1 - TALENT_RHO * TALENT_RHO) * TALENT_SD * z)));
}
function nameFor(r) { return S.names.size < FIRST.length * 26 * 0.8 ? randName(r, S.names) : randName(r, new Set()) + " " + (S.cit.length + 1); }
function bear(p) {
  const r = S.lrng, c = newCitizen(S.cit.length, nameFor(r), -1, 0);
  c.born = S.day; c.par = p.id - 1; c.with = p.id - 1; c.cashHist = [0];
  c.taste = IND.map(() => 0.5 + r());
  c.want = IND.map((g, k) => k === H ? r() * 40 : g.shop === false || k === REP || g.trip || g.size ? 0 : -50 + r() * 80);
  c.talent = childTalent(p, r); c.incRing.fill(0); c.inc = 0;
  c.bk = p.bk; c.debtBk = p.bk; S.cit.push(c); S.live.push(c); S.births++;
  return c;
}
function retire(c) {
  if (c.job >= 0) { const f = S.firms[c.job]; if (f.founder === c.id) f.left = true; settleJob(c); c.job = -1; }
  c.retired = true; c.retiredDay = S.day; c.lowDays = 0;
  const a = ageOf(c); S.retN = (S.retN || 0) + 1; S.retSum = (S.retSum || 0) + a; S.retAge = S.retAge == null ? a : S.retAge + (a - S.retAge) / 50;   // the town's record (~50 retirements)
  (S.retAges || (S.retAges = [])).push(+a.toFixed(2));
}
/* Retirement (Nathan 2026-12-03: each person picks their own retirement age and saves for it).
   - Planned age (retPlanAge, once a year on their birthday, and when first needed): the first age at which a year of
     free time, worth the "Retired year is worth" setting (X) × a year of their full pay (before age slowed them), beats
     that year's work: their pay at that age's output (outAt) plus, at an employer with a pension, the pension that year
     adds (its value then, from PEN_AGE over the years they'd expect to live). Both sides are money in the same year,
     and with spending smoothed over their life (spendPlan) a dollar then is worth the same to them either way, so the
     comparison is in dollars. Default 80%: about 63 without a pension, later with one.
   - Saving for it: spendPlan counts pay only until that age and makes sure their money and pension will pass the test
     below then.
   - At the planned age (retireDue) they retire if their money (cash, savings, shares, retirement account, less repair
     money) plus their pensions earned (paid from PEN_AGE), valued at their bank's savings rate, cover a year of their
     household's needs (retireNeed: essentials at what their wants for them cost, and housing) for each year they expect
     to live (LIFE_LEFT, the sim's death rates). If not, they push the plan back a year, and spendPlan saves harder. */
let TECH_NOW = null;
function techNow() {
  if (!TECH_NOW || TECH_NOW.S !== S || TECH_NOW.day !== S.day) TECH_NOW = { S, day: S.day, w: IND.map((_, g) => { const a = S.hist.tech[g], v = a[a.length - 1]; return g === REP || !(v > 0) ? 1 : v; }) };
  return TECH_NOW.w;
}
// A year of the household's essentials and housing, cents: essentials at what they've bought of them over about the
// last year (c.essY; until a year of record, what their wants for them cost), housing at today's cost, all at today's prices.
// c.essY is what they bought as a share of what their wants for essentials cost on the day they bought
// (a quantity, not dollars), so a year of record is valued at today's prices (a dollar average from dearer days overstated the need when prices fell).
const essCostY = c => 365 * tasteCost(c, techNow())[0] * (1 + depsOf(c));   // their wants for essentials, a year at today's prices
const retireNeed = c => {
  const d = c.essY == null ? 0 : S.day - c.essFrom + 1, w = Math.min(1, d / 365), t = essCostY(c);
  const rec = d > 0 ? c.essY / (1 - Math.pow(1 - 1 / 365, d)) * t : 0;
  return w * rec + (1 - w) * t + 12 * housingCost(c);
};
function retPlanAge(c) {
  const age = ageOf(c), r = savRate(c), f = c.job >= 0 ? S.firms[c.job] : null, pen = !!(f && penOn(f)), X = (params.retireWorth ?? 80) / 100 * quirk(whoId(c), NZ.retire);   // (quirk: some long to stop sooner than others)
  for (let a = Math.max(ADULT, Math.floor(age)); a < 120; a++) {
    const work = outAt(a + 0.5) * (1 + (pen ? penRate(a, r, a + lifeLeft(a)) : 0));
    if (X > work) return a;
  }
  return 120;
}
function retireDue(c) {
  const age = ageOf(c), r = savRate(c), T = lifeLeft(age), A = ann(T, r);
  const W = Math.max(0, cashAvail(c) - (c.repFund || 0)) + stocksOf(c) + raValue(c) + stakeOf(c), d = Math.max(0, PEN_AGE - age);
  return W + penYear(c) * ann(T - d, r) * Math.pow(1 + r, -d) >= retireNeed(c) * A;
}
// Who takes in a child whose guardian died: an adult brother or sister (one already in the same home first, then the
// eldest), then a grandparent, then an aunt or uncle, otherwise a random household with a home.
function guardianFor(m, gone) {
  const ok = x => x && !x.dead && x !== gone && !isMinor(x);
  const kidsOf = pi => S.live.filter(x => x.par === pi);
  const home = gone ? dwelling(gone) : -1;
  if (m.par >= 0) {
    const sib = kidsOf(m.par).filter(x => x !== m && ok(x)).sort((a, b) => (dwelling(a) === home && home >= 0 ? 0 : 1) - (dwelling(b) === home && home >= 0 ? 0 : 1) || a.born - b.born || a.id - b.id)[0];
    if (sib) return sib;
    const par = S.cit[m.par];
    if (par.par >= 0) {
      if (ok(S.cit[par.par])) return S.cit[par.par];
      const aunt = kidsOf(par.par).filter(x => x !== par && ok(x)).sort((a, b) => a.born - b.born || a.id - b.id)[0];
      if (aunt) return aunt;
    }
  }
  const hs = S.live.filter(x => ok(x) && x.with < 0 && x.home >= 0);
  const pool = hs.length ? hs : S.live.filter(ok);
  return pool.length ? pool[Math.floor(S.lrng() * pool.length)] : null;
}
// A death. Debts are paid from the estate first (business loans, then the bank's debt, then unpaid rent; shares are
// sold if cash and savings don't cover it); what's still owed is written off. Homes pass to heirs with their mortgages.
// Everything else (cash, savings, shares, rent owed to them) is split equally among their children; with none, their
// parent; then their brothers and sisters; with no family at all, every living adult. A child's share goes to whoever
// takes them in. The eldest grown child living with them takes over the home (its lease, or as owner if they inherit it).
function die(d, essDay) {
  const di = d.id - 1;
  const h0 = d.with < 0 && d.home >= 0 ? S.houses[d.home] : null;
  d.dead = true; d.died = S.day; S.live = S.live.filter(x => x !== d);
  S.deathsN++; S.deaths.push({ day: S.day, age: (S.day - d.born) / 365 });
  if (d.job >= 0) { const f = S.firms[d.job]; if (f.founder === d.id) f.left = true; settleJob(d); d.job = -1; }
  // The household they headed (or children they looked after while living with someone else).
  const members = S.live.filter(x => x.with === di);
  const grown = members.filter(x => !isMinor(x)).sort((a, b) => a.born - b.born || a.id - b.id);
  const newHead = h0 ? grown[0] || null : null;
  if (h0 && h0.ownerC !== di) {                                        // renting: the eldest grown child keeps the lease, or it ends
    if (h0.owed > 0 && h0.ownerC >= 0) { addRentDebt(d, S.cit[h0.ownerC], h0.owed); h0.owed = 0; }
    if (newHead) { h0.occ = newHead.id - 1; newHead.home = h0.id; newHead.with = -1; } else evict(h0);
  } else if (h0) { h0.occ = -1; homeVacant(h0); if (newHead) newHead.with = -1; }   // owned: see the homes below
  d.home = -1;
  for (const x of grown) if (x !== newHead) x.with = newHead ? newHead.id - 1 : d.with;
  for (const m of members) if (isMinor(m)) { const g = guardianFor(m, d); m.with = g ? g.id - 1 : -1; }
  // A market maker's fund closes (its clients move to another fund; see closeFund).
  if (d.mm && d.mmF != null) closeFund(S.cit[d.mmF]);
  // Debts, from the estate.
  for (const l of S.bl) if (!l.closed && l.ci === di) {
    const x = Math.min(l.bal, d.cash + Math.min(d.dep, S.firms[d.bk].res));
    if (x > 0 && payOut(d, x)) { S.firms[l.bk].res += x; l.bal -= x; }
    if (l.bal > 0) bizDefault(l); else endBizLoan(l);
  }
  if (owes(d) > 0) collect(d, d.cash + Math.min(d.dep, S.firms[d.bk].res));
  if (owes(d) > 0 && stakesOf(d).length) collect(d, cashFromStakes(d, owes(d)));   // their stakes in funds, as far as the funds can pay today
  if (owes(d) > 0 && d.hold.length) { for (const st of d.hold.slice()) { if (owes(d) <= 0) break; const got = forceSell(d, S.firms[st.f]); if (got > 0) collect(d, got); } }
  if (d.debt > 0) { const prin = d.debt - d.debtInt, biz = Math.min(d.debtBiz, prin); if (biz > 0) { S.bb.wo += Math.min(1, biz / Math.max(1, d.bizDefAmt)); S.bizWritten += biz; } bankLoss(S.firms[d.debtBk], prin, biz); S.estateLoss += prin; }
  wipeRentDebt(d); d.debt = 0; d.debtInt = 0; d.debtBiz = 0; d.bizDefAmt = 0;
  // Heirs; a child's share goes to whoever looks after them.
  const alive = x => x && !x.dead;
  let heirs = S.live.filter(x => x.par === di);
  if (!heirs.length && d.par >= 0 && alive(S.cit[d.par])) heirs = [S.cit[d.par]];
  if (!heirs.length && d.par >= 0) heirs = S.live.filter(x => x.par === d.par);
  if (!heirs.length) { heirs = shuffledOrder(S.live.length, S.lrng).map(i => S.live[i]).filter(x => !isMinor(x)); S.noHeirs++; }
  else heirs.sort((a, b) => a.born - b.born || a.id - b.id);
  const to = heirs.map(x => isMinor(x) && x.with >= 0 ? S.cit[x.with] : x).filter(x => alive(x) && !isMinor(x));
  d.heirs = heirs.length;
  if (to.length) {
    const n = to.length, split = amt => to.map((_, j) => Math.floor(amt / n) + (j < amt % n ? 1 : 0));
    split(d.cash).forEach((x, j) => { to[j].cash += x; }); d.cash = 0;
    split(d.dep).forEach((x, j) => moveDep(d, to[j], x));   // savings go to each heir's own bank (through the banks if it's another)
    if (d.ra > 0) { for (const r of to) r.ra += d.ra / n; d.ra = 0; }   // retirement account: into each heir's own (locked until they retire)
    for (const st of d.hold.slice()) { const f = S.firms[st.f]; split(st.shares).forEach((q, j) => moveShares(f, di, to[j].id - 1, q)); }
    for (const s of stakesOf(d).slice()) { const F = S.cit[s.m]; F.U -= s.u; for (const r of to) addUnits(r, F, s.u / n); }   // stakes in funds: split evenly
    d.fu = [];
    for (const t of S.cit) for (const e of t.rentTo.slice()) if (e.ci === di) {   // rent owed to them
      t.rentTo = t.rentTo.filter(x => x !== e); d.rentClaim -= e.amt;
      split(e.amt).forEach((q, j) => { if (!q) return; const r = to[j], x = t.rentTo.find(y => y.ci === r.id - 1); if (x) x.amt += q; else t.rentTo.push({ ci: r.id - 1, amt: q }); r.rentClaim += q; });
    }
    // Homes, with their mortgages: the one they lived in to the grown child taking over the household if they're an heir,
    // then each to whoever has been left the least home equity so far.
    const eq = to.map(() => 0), mine = S.houses.filter(h => !h.gone && h.ownerC === di).sort((a, b) => (b === h0) - (a === h0) || houseValue(b) - houseValue(a) || a.id - b.id);
    for (const h of mine) {
      let j = h === h0 && newHead ? to.indexOf(newHead) : -1;
      if (j < 0) j = eq.indexOf(Math.min(...eq));
      const r = to[j], val = houseValue(h) - (h.loan != null ? S.loans[h.loan].bal : 0);
      eq[j] += val; h.ownerC = r.id - 1; if (h.loan != null) S.loans[h.loan].ci = r.id - 1;
      if (h === h0 && r === newHead) { h.occ = r.id - 1; r.home = h.id; r.with = -1; }
    }
    for (const f of S.firms) if (!f.closed && f.founder === d.id) { const o = f.owners.find(o => to.some(r => r.id - 1 === o.ci)); if (o) { if (f.starter == null) f.starter = f.founder; f.founder = o.ci + 1; f.inherited = S.day; } }
  }
  for (const L of S.lots) if (L.own === di) L.own = to.length ? to[0].id - 1 : -1;
  for (const L of S.lots) if (L.held) L.held = L.held.map(x => x === di ? (to.length ? to[0].id - 1 : -1) : x);   // a share of a gone apartment building's lot: the same   // empty lots: to the eldest heir (none: back to the builders' land)
  if (to.length) for (const L of S.lots) if (L.biz && L.biz.oc === di) L.biz.oc = to[0].id - 1;   // business property: to the eldest heir (none: stays theirs, like their homes)
  for (const o of S.hq) if (o.ci === di && to.length) { o.ci = to[0].id - 1; if (o.loan != null) S.loans[o.loan].ci = o.ci; }   // and a rebuild they'd paid for (with its loan)
  S.estates++;
  countDeps();
}
// A grown child, else a parent, with a home of their own (the best off of them), or null.
function familyWithHome(c) {
  const ci = c.id - 1, ok = x => x !== c && !x.dead && !isMinor(x) && x.with < 0 && x.home >= 0;
  const by = a => a.sort((x, y) => y.cash + y.dep - x.cash - x.dep || x.id - y.id)[0] || null;
  return by(S.live.filter(x => x.par === ci && ok(x))) || (c.par >= 0 && ok(S.cit[c.par]) ? S.cit[c.par] : null);
}
// Each day: deaths, retirements, births (their own random stream, S.lrng).
function lifeDay(essDay) {
  const r = S.lrng;
  for (const c of S.live.slice()) if (r() < mortality(c)) die(c, essDay);
  for (const c of S.live) {
    if (c.retired || isMinor(c) || (S.day - c.born) % 365) continue;   // once a year on their birthday: re-plan; at the planned age, retire if they can
    const a0 = Math.floor(ageOf(c) + 1e-9), plan = retPlanAge(c);
    if (plan > a0) { c.planAge = plan; continue; }
    if (retireDue(c)) retire(c); else { c.planAge = a0 + 1; S.retPush = (S.retPush || 0) + 1; }
  }
  // Family takes them in: a homeless adult, or a retiree renting who can't cover next month's rent, moves in with a
  // grown child (or a parent) who has a home. Their own children come with them; the household they join pays for a
  // retiree's goods (see payerOf).
  for (const c of S.live) {
    if (c.with >= 0 || isMinor(c)) continue;
    const h = c.home >= 0 ? S.houses[c.home] : null;
    if (h && !(c.retired && h.ownerC !== c.id - 1 && c.cash + c.dep < housingCost(c) + (h.owed || 0))) continue;
    const fam = familyWithHome(c); if (!fam) continue;
    if (h) { if (h.owed > 0 && h.ownerC >= 0) addRentDebt(c, S.cit[h.ownerC], h.owed); h.occ = -1; h.rent = 0; h.owed = 0; homeVacant(h); c.home = -1; }
    c.with = fam.id - 1; c.movedIn = S.day; S.movedIn++;
  }
  const p = params.birthRate / REPLACE / ((FERT_HI - FERT_LO) * 365);
  for (const c of S.live.slice()) { const a = S.day - c.born; if (a >= FERT_LO * 365 && a < FERT_HI * 365 && dwelling(c) >= 0 && r() < p) bear(c); }
  countDeps();
}
/* ---- Pensions and retirement accounts (see DECISIONS, "Pensions and retirement savings") ----
   One pooled fund, "Retirement funds" (S.cit[S.trust], a non-person record: dead, never in S.live), holds the cash and
   shares behind every employer pension fund and every personal retirement account. Each of those owns units of it
   (f.pen.u, c.ra; S.ru = all units). Units are bought and redeemed at market value (cash + shares at today's prices);
   for the money check they count at book value (cash + shares' slice of business cash), so finWorth still adds up to
   all money. The pool buys shares across the whole market (weighted by market value) with cash above its cash target
   and sells when below it, through the daily auctions; dividends flow to it like to any owner.
   - Employer pensions (defined benefit): a business that offers one pays part of each payday's wages into its fund:
     the cost of this period's accrual plus a tenth a year of any shortfall (nothing while 25%+ overfunded; at most 25%
     of wages). Each worker earns PEN_ACC (1.5%) of final pay per year of service there, theirs at once, kept after
     leaving, paid monthly from 65 (once retired) by that employer's fund. A business decides once a year (and on day 0):
     it offers one if its staff value it at least 105% of what it costs (PEN_ON), and stops if they value it under 90% of the cost.
   - Retirement accounts (401(k)-like): workers put a share of each paycheck in (none for ~30% of people, 2-10% for the
     rest, more the better paid; not while in debt or short of a month's costs), locked until they retire, then
     drawn down monthly (balance ÷ months left to age 90, at least 3 years). Passed to heirs at death (into their own
     accounts); not touched by bankruptcy or estate debts. */
const PEN_ACC = 0.015, PEN_LIFE = 82, PEN_SAFE_LIFE = 95, PEN_IMPAT = 0.01, PEN_ON = 1.05, PEN_OFF = 0.9, PEN_AMORT = 10, PEN_MAXC = 0.25, PEN_HOLIDAY = 1.25,
  TRUST_CASH = 0.002, TRUST_BUY = 0.5, TRUST_MAXP = 2, TRUST_OVER = 0.05, RA_NONE = 0.3, RA_LO = 0.02, RA_HI = 0.10, RA_MAX = 0.15, RA_END = 90;
const ann = (n, r) => n <= 0 ? 0 : (1 - Math.pow(1 + r, -n)) / r;                       // value of 1 a year for n years
// Value today, per $1 of yearly pay, of one year's pension accrual for someone this age: an annuity from PEN_AGE to `life`, discounted at r.
const penRate = (age, r, life) => PEN_ACC * ann(life - Math.max(PEN_AGE, age), r) * Math.pow(1 + r, -Math.max(0, PEN_AGE - age));
// To the worker: they'd have to self-insure to 95 and value money now a little more (PEN_IMPAT) than the fund does.
// To the fund: it pays to an average lifespan (82) and earns what share buyers expect.
const penValue = c => penRate(ageOf(c), reqYieldOf(c) + PEN_IMPAT, PEN_SAFE_LIFE);
const penCost = c => penRate(ageOf(c), reqYield(), PEN_LIFE);
const penOn = f => !!(f.pen && f.pen.on);
const offerValue = (c, f, wage) => wage * (penOn(f) ? 1 + penValue(c) : 1);           // what a job paying `wage` a week is worth to c
const trustC = () => S.cit[S.trust];
const penBen = e => PEN_ACC * e.yrs * e.pay * e.cut;                                     // yearly benefit, cents
const penYear = c => c.pens.reduce((a, e) => a + penBen(e), 0);
const navBook = () => FRZ ? frozen(FRZ.g, "book", navBook0) : navBook0();
const navBook0 = () => S.ru > 1e-9 ? (trustC().cash + trustC().dep + shareBook(trustC())) / S.ru : 1;     // cents per unit
const navMkt = () => FRZ ? frozen(FRZ.g, "mkt", navMkt0) : navMkt0();
const navMkt0 = () => S.ru > 1e-9 ? (trustC().cash + trustC().dep + stocksOf(trustC())) / S.ru : 1;
const raValue = c => (c.ra || 0) * navMkt();
const penUnits = () => S.firms.reduce((a, f) => a + (f.pen ? f.pen.u : 0), 0);
function buyUnits(amt) { const n = amt / navMkt(); trustC().cash += amt; S.ru += n; return n; }
// Redeem up to `units` (as far as the pool's cash goes). Returns [cents paid, units used].
function sellUnits(units) {
  if (!(units > 0)) return [0, 0];
  const t = trustC(), nav = navMkt(), want = Math.floor(units * nav + 1e-6);   // (+1e-6: units = cents ÷ nav can land a hair under, which lost a cent)
  if (want > t.cash) withdraw(t, want - t.cash);                                         // from its bank savings
  const amt = Math.max(0, Math.min(t.cash, want)), used = Math.min(units, amt / nav);
  t.cash -= amt; S.ru = Math.max(0, S.ru - used); return [amt, used];
}
// Each person's own contribution habit, fixed by seed and id (no random draws): 0 for RA_NONE of people, else RA_LO-RA_HI.
function raBase(c) {
  let x = (S.seed * 2654435761) ^ (c.id * 40503) ^ 0x7e7;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x ^= x >>> 16;
  const u = (x >>> 0) / 4294967296;
  return u < RA_NONE ? 0 : RA_LO + (RA_HI - RA_LO) * (u - RA_NONE) / (1 - RA_NONE);
}
// Pension liabilities per business: what its fund owes (every living member's benefit as an annuity from 65 to PEN_LIFE, discounted at reqYield).
function penLiab() {
  const L = new Float64Array(S.firms.length), r = reqYield();
  for (const c of S.live) if (c.pens.length) { const k = penRate(ageOf(c), r, PEN_LIFE) / PEN_ACC; for (const e of c.pens) L[e.f] += penBen(e) * k; }
  return L;
}
// Once a year (and on day 0): offer a pension if the staff value it at least PEN_ON (105%) of what it costs.
function penDecide(f) {
  if (f.closed) return;
  const staff = S.cit.filter(c => c.job === f.id); if (!staff.length) return;
  let v = 0, k = 0; for (const c of staff) { const w = eff(c, f.g); v += penValue(c) * w; k += penCost(c) * w; }
  const ratio = k > 0 ? v / k : 0;
  if (!penOn(f) && ratio >= PEN_ON) { f.pen = f.pen || { on: false, u: 0, since: 0 }; f.pen.on = true; f.pen.since = S.day; S.penStarts++; }
  else if (penOn(f) && ratio < PEN_OFF) { f.pen.on = false; S.penStops++; }
  f.penRatio = ratio;
}
// Payday: what a business pays into its fund on top of `wages` (the accruals happen in payWorker).
function penContrib(f, staff, wages, L) {
  if (!f.pen) return 0;
  const yr = 365 / params.payday;
  const nc = penOn(f) ? staff.reduce((a, c) => a + penCost(c) * (c.lastPayDay === S.day ? c.lastPay : 0), 0) : 0;   // this period's accrual
  const A = f.pen.u * navMkt();
  if (L > 0 && A >= PEN_HOLIDAY * L) return 0;
  return Math.max(0, Math.min(Math.floor(wages * PEN_MAXC), Math.floor(nc + Math.max(0, L - A) / (PEN_AMORT * yr))));
}
function retIncome(c, amt, kind) {
  if (amt <= 0) return;
  c.cash += amt; addInc(c, amt);
  if (kind === "pen") { c.penGot = (c.penGot || 0) + amt; S.penDay += amt; } else { c.raGot = (c.raGot || 0) + amt; S.raDay += amt; }
}
// Monthly: pensions paid to retirees by each employer's fund, retirement accounts drawn down, funds of closed businesses
// with nobody left to pay folded into the pool. Yearly per business: the pension decision.
function retireDay() {
  for (const f of S.firms) if (!f.closed && S.day > f.founded && (S.day - f.founded) % 365 === 0) penDecide(f);
  if (S.day % 30) return;
  let out = 0;
  for (const c of S.live) {
    if (!c.retired) continue;
    if (ageOf(c) >= PEN_AGE) for (const e of c.pens) {
      const f = S.firms[e.f], due = Math.round(penBen(e) / 12) + e.owed;
      if (due <= 0) continue;
      out += due;
      const [amt, used] = sellUnits(Math.min(f.pen.u, due / navMkt()));
      f.pen.u = Math.max(0, f.pen.u - used);
      e.owed = f.closed && f.pen.u <= 1e-9 ? 0 : Math.min(due - amt, Math.round(penBen(e)));   // an empty fund of a closed business pays nothing more
      retIncome(c, amt, "pen");
    }
    if (c.ra > 0) {
      const months = Math.max(36, (RA_END - ageOf(c)) * 12), want = c.ra / months;
      out += want * navMkt();
      const [amt, used] = sellUnits(want); c.ra = Math.max(0, c.ra - used);
      retIncome(c, amt, "ra");
    }
  }
  S.penOutM = 0.8 * S.penOutM + 0.2 * out;
  // A closed business's fund with no living members left: its units are cancelled, so the rest of the pool shares what's left.
  const live = new Set(); for (const c of S.live) for (const e of c.pens) live.add(e.f);
  for (const f of S.firms) if (f.closed && f.pen && f.pen.u > 0 && !live.has(f.id)) { S.ru = Math.max(0, S.ru - f.pen.u); f.pen.u = 0; }
}
// A business closing: a surplus goes to its owners (as far as the pool's cash goes today); a shortfall cuts every
// member's benefit pro rata. The fund carries on paying its members.
function penClose(f) {
  if (!f.pen) return;
  f.pen.on = false;
  const L = penLiab()[f.id], A = f.pen.u * navMkt();
  if (A > L) { const [amt, used] = sellUnits((A - L) / navMkt()); f.pen.u = Math.max(0, f.pen.u - used); f.cash += amt; f.pen.surplus = amt; }
  else if (L > 0) { const k = A / L; for (const c of S.live) for (const e of c.pens) if (e.f === f.id) e.cut *= k; f.pen.cutTo = k; }
  f.pen.closedL = L; f.pen.closedA = A;
}
// The pool's daily trading: cash above its reserve (a month of payouts, at least 0.2% of its value) buys shares across the
// market by market value (half the excess a day, up to 5% over the price), skipping any priced over TRUST_MAXP× what its dividends and cash are worth;
// below half the reserve, it sells a slice of every holding a little under the price.
function trustTrade(open, fund) {
  const t = trustC(), sv = stocksOf(t), T = Math.round(Math.max(TRUST_CASH * (t.cash + t.dep + sv), S.penOutM));
  cancelOrders(S.trust, null);   // it re-decides every day
  // Its cash sits in the bank (so the bank can lend it) and comes out for payouts and share purchases.
  if (t.cash > 0) deposit(t, t.cash);
  if (!open.length) return;
  const avail = t.cash + Math.min(t.dep, S.firms[t.bk].res);
  if (avail > T + MIN_ORDER) {
    const spend = (avail - T) * TRUST_BUY, cap = open.reduce((a, f) => a + f.sp * f.shares, 0);
    for (const f of open) {
      if (f.sp > TRUST_MAXP * fund[f.id]) continue;
      const lim = Math.round(f.sp * (1 + TRUST_OVER)), q = Math.floor(spend * f.sp * f.shares / cap / lim);
      if (q > 0) placeOrder(f, "b", { ci: S.trust, lim, qty: q });
    }
  } else if (avail < 0.5 * T && sv > 0) {
    const need = (T - avail) * 0.5;
    for (const h of t.hold) {
      const f = S.firms[h.f], lim = Math.max(1, Math.round(f.sp * (1 - MOVE_CAP / 5))), q = Math.min(h.shares, Math.ceil(need * f.sp * h.shares / sv / lim));
      if (q > 0 && !f.closed) placeOrder(f, "a", { ci: S.trust, k: "trust", lim, qty: q });
    }
  }
}
function makeTrust() {
  const t = newCitizen(S.cit.length, "Retirement funds", -1, 0);
  t.dead = true; t.trust = true; t.retired = true; t.born = -1e7; t.incRing.fill(0); t.inc = 0; t.cashHist = [0];
  t.bk = t.debtBk = bankList().sort((a, b) => b.res - a.res || a.id - b.id)[0].id;
  S.trust = S.cit.length; S.cit.push(t);
  Object.assign(S, { ru: 0, penOutM: 0, penDay: 0, raDay: 0, penStarts: 0, penStops: 0, raIn: 0 });
  for (const f of S.firms) penDecide(f);
}
/* ---- Disasters: fires, random and unlikely, destroying capital (see RULES.md, "Disasters") ----
   Each day, with chance (buildings × DIS_FIRE ÷ 365 × params.disasters; 0 off, 0.3 rare, 1 normal, 3 frequent), one
   random building burns down: a house, a whole apartment building, or a business building. (Storms, floods and
   earthquakes were taken out, Nathan, 2026-12-10.)
   A burned home goes through the same teardown as one that decayed to 0 (the occupant moves out, the mortgage closes
   and its balance becomes the borrower's debt: no insurance). Its lot stays its owner's. A burned business building:
   its business loses its stock and closes for 14 days; a tenant looks for new space. Nothing here creates or destroys
   money: buildings, stock and machines are what is lost. Its own random stream (S.dis.rng), so Off is exactly the same
   run as before. */
const DIS_FIRE = 0.003;
function disState() {
  return S.dis || (S.dis = { rng: mulberry32((S.seed * 40503) ^ 0xd15a57e2), log: [], rubble: {}, fires: 0, razed: 0, hurt: 0 });
}
function clearHouse(h) {                                               // the building is gone (worn out or destroyed); the lot stays its owner's
  if (h.conL != null) { const l = S.cl[h.conL]; h.conL = null; conSold(l, 0); h.ownerF = -1; }   // a home a bank took: its loan is lost (the lot goes back to the builders' land)
  for (const l of S.cl) if (l.con && !l.closed && !l.seized && (l.hs ? l.hs.includes(h.id) : l.h === h.id)) {
    if (l.hs) { l.hs = l.hs.filter(id => id !== h.id); if (l.hs.length) { l.h = l.hs[0]; continue; } l.hs = null; }
    l.h = null; }   // a builder's home on credit: the loan waits for its next home
  if (h.loan != null) { S.firms[S.loans[h.loan].bk].bx.ended += S.loans[h.loan].bal; closeLoan(S.loans[h.loan], 0); }
  evict(h); h.gone = true; h.sale = null; h.dmgTo = null; S.demolished++;
  if (h.occ >= 0) S.cit[h.occ].home = -1;
  lotHandover(h);
}
function razeHouse(h) {                                                // destroyed by a disaster
  clearHouse(h);
  const D = disState(); D.rubble[h.lot] = S.day; D.razed++;
}
function hurtHouse(h, share) {                                         // lose a share of its condition; repairs are wanted back up to the old level
  if (h.dmgTo == null) h.dmgTo = h.cond;
  h.cond = Math.max(1, h.cond * (1 - share)); disState().hurt++;
}
// The event. It returns its log entry { day, kind, x, y, destroyed, damaged, firms, loss } (loss: home value lost, cents).
function disasterHit(kind, homes, x, y, fate) {   // fate(h) -> share of its condition to lose, or -1 to destroy
  const D = disState(), val = () => liveHouses().reduce((a, h) => a + houseValue(h), 0), v0 = val();
  let destroyed = 0, damaged = 0;
  // An apartment building meets one fate: destroyed (every apartment in it) or damaged by the same share.
  const bf = new Map();
  for (const h of homes) {
    if (h.gone) continue;
    let p; if (h.apt) { if (!bf.has(h.bldg)) bf.set(h.bldg, fate(h)); p = bf.get(h.bldg); } else p = fate(h);
    if (p < 0) { for (const x of h.apt ? liveHouses().filter(x => x.apt && x.bldg === h.bldg) : [h]) { razeHouse(x); destroyed++; } }
    else { hurtHouse(h, p); damaged++; }
  }
  const e = { day: S.day, kind, x, y, destroyed, damaged, firms: 0, loss: v0 - val() };
  D.log.push(e); return e;
}
function disFire(h) {
  const e = disasterHit("fire", [h], h.x, h.y, () => -1); disState().fires++; return e;
}
function bizFire(i) {
  const P = S.lots[i].biz, f = P.occ >= 0 ? S.firms[P.occ] : null, v = propVal(i), D = disState();
  bizRaze(i);
  const e = { day: S.day, kind: "fire", x: i % MAP_W, y: Math.floor(i / MAP_W), destroyed: 0, damaged: 0, firms: f ? 1 : 0, loss: v - propVal(i), biz: f ? f.name : "empty business building" };
  D.log.push(e); D.fires++; return e;
}
function disasterDay() {
  const m = params.disasters;
  for (const h of S.dis ? S.houses : []) {                              // repair rush: owners keep buying repairs until the home is back where it was
    if (h.gone || h.dmgTo == null) continue;
    if (h.cond >= h.dmgTo) h.dmgTo = null;
    else if (h.ownerC >= 0) { const c = S.cit[h.ownerC]; if (c.want) c.want[REP] = Math.max(c.want[REP], 100); }   // (an owner who died with no adult heir has no wants)
  }
  if (!(m > 0)) return;
  const D = disState(), r = D.rng, seen = new Set(), live = liveHouses().filter(h => !h.apt || (!seen.has(h.bldg) && seen.add(h.bldg)));   // buildings: a house, or one apartment building
  const a = r(), p = r(); for (let k = 0; k < 5; k++) r();               // the same seven draws every day as when storms and quakes used five of them, so fires fall on the same days
  const bl = bizLotIdx().filter(i => S.lots[i].biz.u >= BIZ_EMPTY_U), nb = live.length + bl.length;   // any building can burn: homes and business buildings
  if (nb && a < nb * DIS_FIRE / 365 * m) { const k = Math.floor(p * nb); if (k < live.length) disFire(live[k]); else bizFire(bl[k - live.length]); }
}
// 7. Startups, for the day (see tick): the industry that draws a newcomer and the first would-be founder who can pay.
// Founders refused a loan, counted once per person a year (S.blRejected counts every day's repeat ask).
function refusedOnce(c) { const y = Math.floor(S.day / 365); if (c.rejY !== y) { c.rejY = y; S.blRejPeople = (S.blRejPeople || 0) + 1; } }
// Saving up to start a business (see DECISIONS, "Fixed money stock"). A would-be founder a bank turns down, or one who'd
// rather save than borrow at the rate offered, sets a target (c.goal: money on hand, cash and savings, by its horizon (entryYears)) and
// cuts their everyday spending to a share k of what's left after housing (goalShare: their own choice), with nothing drawn from savings, banking the
// difference (the daily savings step banks pocket cash over what they keep). Until they reach it they ask a bank only every
// GOAL_ASK days, not daily; they give up after its horizon (entryYears). The target is the smallest stake they'd need to put in for a bank to make
// a loan that still pays at its rate, plus the month of costs they keep; the whole cost if none would.
const GOAL_WAIT = 12;
const afterHousing = c => Math.max(0, incMonth(c) - housingCost(c) - bizPayOf(c));   // a month's income after housing and business-loan payments
// How much of that they keep spending while saving (k, 0-1): the share that earns them the most, weighing the business's
// expected profit a month (pm) for every month sooner it opens within its horizon (entryYears) against what the cut costs them in
// wellbeing. Spending is valued as people value it (each dollar matters less the more they spend: log utility), so
// spending k of their usual for M months costs M × usual × (ln(1/k) − (1 − k)) dollars' worth beyond the money itself,
// which they keep. Never below essentials for the household. 1 = no cut (opening sooner isn't worth it).
function goalShare(c, gap, pm) {
  const m = afterHousing(c), ess = depBasics(c) + 30 * (cents(indPrice(0)) + cents(indPrice(1))), Hm = entryYears() * 365 / 30;
  if (!(gap > 0) || !(m > 0) || !(pm > 0)) return 1;
  let bk = 1, bv = 0;
  for (let i = 19; i >= 1; i--) { const k = i / 20; if (k * m < ess) break; const M = gap / ((1 - k) * m); if (M >= Hm) continue;
    const v = pm * (Hm - M) - M * m * (Math.log(1 / k) - (1 - k)); if (v > bv) { bv = v; bk = k; } }
  return bk;
}
// What they'd save a month at share k (cents).
const saveMonth = (c, k) => Math.max(0, (1 - k) * afterHousing(c));
const saving = c => c.goal && S.day < c.goal.until && cashAvail(c) < c.goal.amt;
// Someone saving asks a bank again only every GOAL_ASK days (terms change: a richer prize, a bank with money to lend).
const GOAL_ASK = 30, asksToday = c => !saving(c) || S.day - (c.goal.asked ?? c.goal.start) >= GOAL_ASK;
function goalFor(c, g, t, essDay) {
  const keep = 30 * essDay + housingCost(c), H = entryYears() * 365;
  // The smallest stake (a bisection between what they have and the whole cost) at which
  // some bank would make a loan for the rest that still pays at its rate.
  const ok = o => BL_TERMS.some(n => { const q = bizQ(c, t.cost - o, newKitFetch(g, t.cost), g, t.earnMonth, t.pm, o, n); q.buf = 0;
      return bankList().some(b => { const x = offerFrom(b, q); return x && t.pm / 30 * H >= t.cost + loanInterest(t.cost - o, x.r, H, n); }); });
  let a = Math.max(0, t.own), z = t.cost;
  if (a < z && ok(Math.round(z * 0.999))) { for (let i = 0; i < 12 && z - a > Math.max(100, t.cost * 0.005); i++) { const m = Math.round((a + z) / 2); if (ok(m)) z = m; else a = m; } }
  return z + keep;
}
function startGoal(c, g, amt, pm) { if (!c.goal || S.day >= c.goal.until || c.goal.g !== g) { c.goal = { g, amt, k: goalShare(c, amt - cashAvail(c), pm), start: S.day, until: S.day + Math.round(entryYears() * 365) }; S.goals = (S.goals || 0) + 1; } }
// Waiting beats borrowing now when a year of saving (saveMonth at the share they'd choose, × GOAL_WAIT) cuts the interest
// over its horizon (entryYears) by more than the profit given up meanwhile (at the rate offered; a smaller loan would usually be offered less).
function waitBetter(c, t, essDay) {
  if (!(t.loan > 0) || !t.o) return false;
  const H = entryYears() * 365, cut = Math.min(t.loan, saveMonth(c, goalShare(c, t.loan, t.pm)) * GOAL_WAIT);
  return cut > 0 && loanInterest(t.loan, t.o.r, H, t.n) - loanInterest(t.loan - cut, t.o.r, H, t.n) > t.pm * GOAL_WAIT;
}
// What founding pays them a month over its horizon (entryYears): a worker's pay there plus the business's profit after its cost and
// the interest on their loan, spread over those months (t from startupTerms). And what they earn now: their job's pay a
// month, or, out of work, the average wage times the town's chance of having a job.
const founderTake = t => { const EY = entryYears(); return t.earnMonth + (t.pm * EY * 12 - t.cost - (t.loan > 0 ? loanInterest(t.loan, t.rate, EY * 365, t.n) : 0)) / (EY * 12); };
const payNow = (c, avgWage) => (c.job >= 0 ? S.firms[c.job].weeklyWage || 0 : avgWage * Math.max(0, 1 - (S.uRate || 0))) * 30 / 7;
// What founding in each industry would pay a typical would-be founder a month (-Infinity: banks, a full industry, nobody
// selling): a worker's pay there plus entryView's profit over its horizon (entryYears) after its cost and loan interest, a month.
function founderTakes(avgWage) {
  const n = new Array(S.firms.length).fill(0); for (const c of S.cit) if (c.job >= 0) n[c.job]++;
  return IND.map((_, x) => { if (x === BANK) return -Infinity; const v = entryView(x); if (!v || !isFinite(v.need)) return -Infinity;
    let ws = 0, wn = 0; for (const f of openFirms(x)) if (f.weeklyWage != null) { ws += f.weeklyWage * n[f.id]; wn += n[f.id]; }
    const t = (wn ? ws / wn : avgWage) * 30 / 7 + (v.profitH - v.need) / (v.EY * 12); return Number.isFinite(t) ? t : -Infinity; });
}
// What founding in g would pay this person a month: as founderTakes, but their own pay there (the industry's rate × their
// own productivity in it: a newcomer to a trade earns less than its seasoned workers), not its average worker's.
function typWages(avgWage) {                                            // each industry's average weekly wage (cents)
  const n = new Array(S.firms.length).fill(0); for (const x of S.cit) if (x.job >= 0) n[x.job]++;
  const w = IND.map((_, g) => { let ws = 0, wn = 0; for (const f of openFirms(g)) if (f.weeklyWage != null) { ws += f.weeklyWage * n[f.id]; wn += n[f.id]; } return wn ? ws / wn : avgWage; });
  const all = avgHr() || 0; w.hr = IND.map((_, g) => avgHr(g) || all); return w;
}
function ownTake(c, g, take, tw) {
  if (!(take[g] > -Infinity)) return -Infinity;
  return take[g] + (tw.hr[g] * prodRel(c, g) * HOURS_WEEK - tw[g]) * 30 / 7;
}
// What this person earns now a month: their job's pay, valued with what staying is worth to them (their loyalty, as
// when they weigh another job), or out of work, what their own trade pays them (its rate × their
// productivity in it) times what looking for it is worth to them now (askShare: their own chance of a job, from the town's
// typical spell out of work plus the days they have already looked, against the town's job-loss rate).
const ownPayNow = (c, avgWage, tw) => c.job >= 0 ? payNow(c, avgWage) * (1 + loyaltyOf(c)) : (c.lastG != null && c.lastG >= 0 && tw.hr[c.lastG] > 0 ? tw.hr[c.lastG] * prodRel(c, c.lastG) * HOURS_WEEK : avgWage) * askShare(c) * 30 / 7;
// The best job open to them today, a month (yesterday's openings, at what each would pay them: its rate × their
// own productivity there, a pension counted as in the job market). Founding is compared with this, not only with their pay out of work.
const bestOpening = c => { let b = 0; for (const f of S.firms) if (!f.closed && f.openings > (f.hired || 0) && f.id !== c.job && f.g !== BANK) { const v = offerValue(c, f, f.hr * prodRel(c, f.g) * HOURS_WEEK); if (v > b) b = v; } return b * 30 / 7; };
// startupsDay runs it in one go; tick runs it in steps (a generator, see tickSteps), pausing between would-be founders.
function startupsDay(avgWage, essDay, take) { const g = startupsSteps(avgWage, essDay, take); let r; while (!(r = g.next()).done); return r.value; }
function* startupsSteps(avgWage, essDay, take = founderTakes(avgWage)) {
  const P = params;
  // take[g]: what founding in g would pay a typical would-be founder a month (see founderTake, with entryView's typical
  // financing). People for whom the best of these beats what they earn now (no waiting period; c.lowDays, the days in a
  // row it has, only orders them) try the industry where it's highest.
  // Not while running a business of their own (a founder's low early pay doesn't send them off to open another).
  const candidates = S.cit.filter(c => inWorkforce(c) && c.lowDays > 0 && !(c.job >= 0 && S.firms[c.job].founder === c.id)).sort((a, b) => b.lowDays - a.lowDays || a.id - b.id);
  // Banking draws a newcomer when founding one pays (the same test as any other industry): a new bank expects an equal
  // share (1/(n+1)) of what the town's banks earn a year on their loans (interest less what they pay savers, bankNet, each
  // loan counted at what it is expected to bring in after its default odds), as far as its own equity lets it lend (CAP_REQ) at what a dollar lent earns them
  // now, less a worker's pay; over its horizon (entryYears) that must beat the equity it puts in (enough to hold an equal
  // share of the loans, at least the minimum to open). No yearly limit and no
  // fixed triggers: after a bank opens, the next founder sees one more bank sharing the same income.
  const bs = bankList(), bankCost = Math.max(IND[BANK].capWk * avgWage * P.startCostX, BANK_EQ0 * S.total);
  const bookL = bs.reduce((a, b) => a + bookOf(b).L, 0), lossY = 12 * (S.bkLoss ? S.bkLoss.m : 0);
  // A newcomer lends at today's rates, not at what the town's old fixed-rate loans pay: the book's
  // interest is counted at the rate of the loans signed in the last 90 days (by amount; public, like any price). Each loan
  // counts at what it is expected to earn, not its rate: (1 − pd) × rate − pd × lgd, the default odds and loss its bank
  // priced it at (riskAt), so a dear loan to a likely defaulter adds only what it is expected to bring in. Loans priced
  // with no such odds (the day-0 book) count at their rate less the town's loss record.
  let nA = 0, nS = 0, bA = 0, bR = 0, bS = 0, bNo = 0;
  const ex = l => l.pd == null ? l.rate : (1 - l.pd) * l.rate - 100 * l.pd * (l.lgd || 0);
  for (const L of [S.loans, S.bl, S.cl]) for (const l of L) { if (l.closed) continue; bA += l.bal; bR += l.bal * l.rate; bS += l.bal * ex(l); if (l.pd == null) bNo += l.bal; if (S.day - l.start < 90) { nA += l.amt; nS += l.amt * ex(l); } }
  const reprice = nA > 0 && bA > 0 ? (nS / nA - bS / bA) / 100 * bookL : 0, risk = (bR - bS) / 100;
  const netY = bs.reduce((a, b) => a + bankNet(b), 0) * 365 - risk + reprice - lossY * bNo, margin = bookL > 0 ? netY / bookL : 0;   // what a dollar lent earns its bank a year, net
  // Its founder puts in the equity an equal share of the loans needs (CAP_REQ of it), at least the minimum (bankCost).
  const bankEq = Math.max(bankCost, Math.round(CAP_REQ * bookL / (bs.length + 1))), newInc = Math.min(netY / (bs.length + 1), margin * bankEq / CAP_REQ) - avgWage * 52;
  S.bankEq = bankEq;
  const bankDraw = bs.length > 0 && newInc * entryYears() > bankEq;
  const draws = x => x === BANK ? bankDraw : take[x] > -Infinity;
  // High profits draw newcomers too: an industry where a newcomer's expected profit over its horizon (entryYears) (an equal share of
  // the units wanted, just under the cheapest price, at the industry's costs and going pay) beats the startup cost plus
  // the interest on its loan (see entryView). Anyone in the workforce may open there, not only the low-paid (longest
  // low-paid first, then the lowest paid), if they can pay for it (own money and a loan if a bank will lend). The best
  // return goes first; after each opening the next looks again. A newcomer pays at least one full-time worker however little it sells, so a small market needs a
  // higher price to draw one.
  const gain = IND.map((_, x) => { const v = entryView(x); return v && v.need > 0 && v.profitH > v.need ? v.profitH / v.need : 0; });
  yield;
  let g = -1, gb = -1, gp = -1;
  for (let x = 0; x < NG; x++) {
    if (x !== BANK && gain[x] > 1 && (gp < 0 || gain[x] > gain[gp])) gp = x;
    if (!draws(x)) continue;
    if (x !== BANK && candidates.length && (g < 0 || take[x] > take[g])) g = x;
    if (x === BANK) gb = x;
  }
  // Where entry pays in several trades, would-be founders try them best first: someone who can't open in the best one
  // (no loan, or it wouldn't pay them) still opens in the next. The low-paid likewise try every trade that would pay a
  // typical founder more than nothing, best first, so a trade that can't be opened at all (startupTerms null: no premises
  // to be had, or nothing it could sell pays for equipment) doesn't stop them looking at the others.
  const tryG = gp >= 0 ? IND.map((_, x) => x).filter(x => x !== BANK && gain[x] > 1).sort((a, b) => gain[b] - gain[a] || a - b)
    : g < 0 ? [] : IND.map((_, x) => x).filter(x => x !== BANK && draws(x)).sort((a, b) => take[b] - take[a] || a - b);
  let pool = gp >= 0 ? founderPool(Infinity) : candidates;
  // A bank needs its founder's own money; if nobody low-paid can put it up, the best other industry gets its chance as before.
  let opened = false;
  // A bank takes a lot of money to start, so its founder is anyone in the workforce who can put it up (richest first),
  // not only the low-paid.
  const bankers = gb < 0 ? [] : S.live.filter(c => inWorkforce(c) && owes(c) <= 0 && !(c.job >= 0 && S.firms[c.job].founder === c.id)).sort((a, b) => cashAvail(b) - cashAvail(a) || a.id - b.id);
  const bankMin = Math.round(Math.max(IND[BANK].capWk * avgWage * params.startCostX, BANK_EQ0 * S.total, S.bankEq || 0));
  if (gb >= 0) for (const c of bankers) {
    if (c.cash + Math.min(c.dep, S.firms[c.bk].res) - 30 * essDay - housingCost(c) < bankMin) continue;   // (a bank is started with its founder's own money: financeTerms)
    const t = startupTerms(c, gb, avgWage, essDay); yield;
    if (!t || !t.ok) continue;
    foundBusiness(c, gb, t); opened = true; break;
  }
  // Someone saving up asks only every GOAL_ASK days until they reach their target; whoever has reached one asks first.
  const asking = pool.filter(asksToday).sort((a, b) => !!b.goal - !!a.goal);
  for (const [gi, g] of tryG.entries()) { if (opened || g < 0) break;   // (refusals and saving goals are recorded for the best trade only)
  for (const [i, c] of asking.entries()) {
    const t = startupTerms(c, g, avgWage, essDay); yield;
    if (!t) break;                                                   // no builder to fit out the premises
    if (c.goal && gi === 0) c.goal.asked = S.day;
    if (!t.ok) { if (gi === 0 && (pool === candidates || i < ENTRY_POOL)) { S.blRejected++; refusedOnce(c); if (t.loan > 0) startGoal(c, g, goalFor(c, g, t, essDay), t.pm); } continue; }   // (refusals counted for the first ENTRY_POOL asked)
    if (founderTake(t) * feel(c, NZ.found, g) <= Math.max(ownPayNow(c, avgWage, typWages(avgWage)), bestOpening(c))) continue;   // (feel: some are keener to be their own boss, some days more than others)   // founding wouldn't pay them more than they earn now (out of work: what their own trade would pay them, at the town's chance of a job), or than the best job open to them today
    if (waitBetter(c, t, essDay)) { if (gi > 0) continue; S.waitSave = (S.waitSave || 0) + 1; startGoal(c, g, cashAvail(c) + saveMonth(c, goalShare(c, t.loan, t.pm)) * GOAL_WAIT, t.pm); continue; }
    c.goal = null; foundBusiness(c, g, t); opened = true; break;
  } }
  return opened;
}
// A day in steps (a generator): the page runs one between frames so it stays responsive while a day is worked out; tick()
// runs them all at once. The same steps in the same order either way, so the same day.
function tick() { const g = tickSteps(); while (!g.next().done); }
function* tickSteps() {
  const rng = S.rng, P = params; S.day++;
  yield;
  disasterDay();
  yield;
  tenantMoveDay();
  // 1. Wants grow; some people fall sick.
  //    Extras (anything not essential) grow faster for people with more cash than they
  //    need, so savings get spent instead of piling up forever.
  yield;
  const essDay = cents(indPrice(0)) + cents(indPrice(1)) + Math.round(S.mkt.rent / 30);   // groceries, power, a day's rent
  // 0. Deaths, retirements, births.
  yield;
  lifeDay(essDay);
  yield;
  const slot = S.day % INC_DAYS;
  yield;
  for (const c of S.live) { c.inc -= c.incRing[slot]; c.incRing[slot] = 0; }   // income older than INC_DAYS drops out
  yield;
  const ownedCount = new Array(S.cit.length).fill(0); for (const h of S.houses) if (!h.gone && h.ownerC >= 0) ownedCount[h.ownerC]++;
  // Better technology makes more of a good per worker; people want more of it in proportion (yesterday's industry
  // tech level), so the extra output is bought rather than leaving workers idle. Repairs and homes are tied to the homes.
  yield;
  const techW = IND.map((_, g) => { const a = S.hist.tech[g], v = a[a.length - 1]; return g === REP || !(v > 0) ? 1 : v; });
  // Each payer's spending plan for today (see spendPlan), and the town's job-loss record it uses.
  yield;
  const plans = new Map(), richs = new Map(), planOf = p => { let v = plans.get(p); if (v == null) { v = spendPlan(p, essDay); plans.set(p, v); p.planD = v; p.planDay = S.day; p.planE = p.planE == null ? v : p.planE + (v - p.planE) / PLAN_HABIT; } return v; };   // (kept on the payer for today's home choices: homeTaste)
  yield;
  let wf = 0, idle = 0, lost = 0;
    for (const c of S.live) {
    if (c.job >= 0) { c.lastG = indOf(c); c.exp[c.lastG]++; c.run = 0; wf++; }
    else if (inWorkforce(c)) { c.idleDays++; if (!c.run) lost++; c.run = (c.run || 0) + 1; wf++; idle++; }
    // Children need CHILD_NEED of an adult's goods (classes in full); extras grow with the spending plan of whoever pays for them.
    const pay = payerOf(c), kid = isMinor(c);
    let rich = richs.get(pay); if (rich == null) { rich = richOf(pay, planOf(pay), techW); richs.set(pay, rich); }
    if (pay.wgDay !== S.day) { pay.wgDay = S.day; pay.wg = new Array(NG).fill(0); }
    const wg = pay.wg;                                                 // the household's wants growing today
    for (let g = 0; g < NG; g++) if (IND[g].rate && !IND[g].trip) { const dw = IND[g].rate * c.taste[g] * P.wantMult * (IND[g].kind === "Essential" ? 1 : rich) * techW[g] * (kid && g !== EDU ? CHILD_NEED : 1); wg[g] += dw; c.want[g] = Math.min(200, c.want[g] + dw); }
    const owned = ownedCount[c.id - 1];   // repairs: owners need upkeep for every home they own
    c.want[REP] = owned ? Math.min(200, c.want[REP] + REPAIR_RATE * owned * P.wantMult) : 0;
    if (!owned) c.repFund = 0;                                         // no home left to repair: what was set aside is ordinary money
    c.want[B] = dwelling(c) >= 0 ? 0 : 100;     // housing: met while they (or their household) have a home
    // Savings: keep some living costs (for the whole household they pay for) in pocket, bank the rest, top up from savings.
    // How much: a month's at a 2% savings rate, less when savings pay more (cashKeep).
    const keep = Math.round(cashKeep(S.firms[c.bk].sav) * ownDay(c, essDay));   // (its own costs: ownDay)
    if (c.cash > 2 * keep) deposit(c, c.cash - keep);
    else if (c.cash < keep && c.dep > 0) withdraw(c, Math.round(keep * 1.5) - c.cash);
    if (rng() < sickChance(ageOf(c), P.sick)) c.want[H] = Math.min(200, c.want[H] + SICK_WANT);   // sicker with age (SICK_AGE)
  }
  yield;
  if (wf) { S.uRate = (S.uRate ?? U0) + (idle / wf - (S.uRate ?? U0)) / MEMORY_DAYS; S.sep = (S.sep ?? SEP0) + (lost / Math.max(1, wf - idle + lost) - (S.sep ?? SEP0)) / MEMORY_DAYS; }   // unemployment and job losses a worker-day, the town's record over ~3 years
  // 2. Production, per business. Unsold stock spoils at its industry's rate: services lose
  //    all unused capacity, durable goods keep. A part-finished unit carries over.
  yield;
  const effSum = new Array(S.firms.length).fill(0), counts = new Array(S.firms.length).fill(0);
  yield;
  for (const c of S.cit) if (c.job >= 0) { effSum[c.job] += eff(c, indOf(c)); counts[c.job]++; }
  // A day's work: each worker earns their hourly pay for HOURS_DAY hours, paid on payday (see 5). Big Mac index: the
  // posted rate a 1.0× worker gets, weighted by headcount.
  yield;
  for (const c of S.cit) if (c.job >= 0) { const f = S.firms[c.job]; c.acc += hourly(c, f) * HOURS_DAY; c.accH += HOURS_DAY; S.bmP += f.hr; S.bmH++; }
  yield;
  accChanged();
  yield;
  for (const L of S.lots) if (L.biz) L.biz.u *= 1 - DEP_B / 365;     // business buildings wear, used or empty
  yield;
  syncAllKb();
  yield;
  for (const f of S.firms) {
    if (f.closed) continue;
    f.km *= 1 - DEP_M / 365;                                           // wear and tear (buildings: on their lots, above)
    if (effSum[f.id] > 0) f.kx = capMult(f, effSum[f.id]);
    f.kxs = f.kxs ? f.kxs + (f.kx - f.kxs) / 30 : f.kx;              // ~30-day average, for costing (see unitPay)
    f.made = f.darkUntil > S.day ? 0 : effSum[f.id] * IND[f.g].per * f.tech * f.kx * (1 - f.rs); f.stock = Math.max(f.stock * (1 - IND[f.g].spoil), f.stock % 1) + f.made; f.sold = 0; f.short = 0; f.lost = 0; f.back = 0;
    if (f.g === B) f.yEma = (1 - REV_EMA) * f.yEma + REV_EMA * f.made * (f.av ?? S.mkt.bld);   // builders' sales are lumpy: value built instead (what its planned work is worth a unit)
    f.revY += ((f.g === B ? f.yEma : f.revEma) - f.revY) / REV_Y_DAYS;
    if (f.bo.length) deliverOrders(f);
  }
  yield;
  S.pmY += (cents(indPrice(MFG)) - S.pmY) / REV_Y_DAYS;
  yield;
  buyMachines();                                                       // businesses buy the machines they budgeted for, before shoppers
  yield;
  commuteDay(essDay); streetWeek(essDay);                                          // getting to work: walking, the line, driving (Streets)
  yield;
  machDemandDay();
  // 3. Shopping, in a random order each day, in two rounds. First everyone buys the essentials they need (want at
  //    BUY_AT or more: up to one unit a pass) from the cash, then savings, of whoever pays for them,
  //    whatever the budget, so a household feeds everyone before anyone buys extras. Then everything else, in passes
  //    that each buy one unit of a good, from a daily budget (their spending plan, within what they can pay today). Later
  //    passes buy past the basic threshold, so cheap goods sell more (demand responds to price). Shoppers buy from the
  //    cheapest business that has stock; if every one is sold out, each business they could have paid counts them as turned away.
  yield;
  const gIdx = IND.map((_, g) => g);
  yield;
  const byInd = IND.map((_, g) => openFirms(g).filter(f => !(f.darkUntil > S.day)));   // a business closed for repairs sells nothing
  yield;
  const isEss = g => IND[g].kind === "Essential";
  // The going price of each good: the cheapest seller that is making it or has it in stock. An essential is
  // bought whatever the day's budget only at that price: paying a dearer seller while the going price's seller is sold out
  // for the day is a choice like any extra, made within the budget (or wait for tomorrow's stock).
  yield;
  const going = byInd.map(fs => fs.reduce((a, x) => (x.made > 0 || x.stock >= 1) && x.price < a ? x.price : a, Infinity));
  yield;
  const anyOk = (g, x) => g === REP || !(x.price > going[g]);   // (repairs are judged by what they add to the home: repairs())
  // Daily budget: the payer's spending plan (spendPlan: consumption smoothing at their savings rate, with a rainy-day
  // fund), within what they can pay today. One budget per payer: a parent's covers what they buy for their children
  // too. Essentials come out of it first.
  yield;
  const budgets = new Map();
  yield;
  const budgetOf = p => { let b = budgets.get(p); if (b == null) { b = Math.min(p.cash + Math.min(p.dep, S.firms[p.bk].res), saving(p) ? Math.min(planOf(p), Math.floor(p.goal.k * afterHousing(p) / 30)) : planOf(p)); budgets.set(p, b); } return b; };
  // What one more unit of an essential is worth to the household that pays for it: the household weighs a unit against
  // its other spending and saving. Its money for living (its usual spending plan, a ~3-month average
  // (PLAN_HABIT): households budget essentials from what they usually have, not today's plan, which swings with every
  // job loss and rainy-day top-up; with no income coming in, at least what it can draw today spread over a typical spell
  // without work, S.spell: the out-of-work, whose plan is ~0 while they rebuild their rainy-day fund, live on that fund) is shared over everything it
  // wants today, each want weighted by how much it matters (IND w: essentials 3, extras 1-2) and by what a unit of it is
  // worth beside the others (IND price: the town's starting relative values; only a ratio, so it moves with the
  // household's money, not a price cap). That gives the price at which this good takes its fair share of their money.
  // How much more they'd pay the longer they've gone without: the money they set aside for it while they went without. Their budget puts that fair share aside for
  // each unit's worth of want (RELIEF) as it builds up; a unit bought takes their want down by RELIEF, so since they last
  // bought (want then BUY_AT − RELIEF) they have put aside fair share × (want − BUY_AT + RELIEF) ÷ RELIEF, and a unit is
  // worth up to all of it: exactly its fair share when they first want it (want BUY_AT), more the longer they go without,
  // never a fixed multiple. Their money is the ceiling: what they set aside for this good from their own budget (and only
  // what they can pay: canPay). Above it they go without and spend or keep the money instead: the poorer households drop
  // out first, so the seller sees its sales fall (the curve townDemand assumes). Paid from cash, then savings.
  yield;
  const vals = new Map();
  yield;
  const essWorth = (c, hp, g) => {
    let v = vals.get(hp);
    if (v == null) { planOf(hp); v = unitWorthK(hp); vals.set(hp, v); }
    return v * IND[g].w * IND[g].price * Math.max(0, c.want[g] - BUY_AT + RELIEF) / RELIEF;
  };
  // One unit of good g for c, paid by pc (from cash, then savings; an adult dependent pays from their own while they can), if in stock and affordable (within the budget unless `any`);
  // counts the turned-away if `count`.
  yield;
  const buy = (c, pc, g, any, count) => {
    let f = null;
      // Only at a price it's worth to them (extras too, so the number bought falls as the price rises). The same worth as an essential's: the
    // good's fair share of the household's usual budget (by IND w and price), more the longer they have gone without; a
    // later pass (want under BUY_AT) buys only when it is cheap, at a share of that worth, so cheap goods sell more.
    const wv = g === REP ? Infinity : essWorth(c, pc, g) * feel(c, NZ.spend, g);   // (feel: how much they care for it, today)
    { const w = walkOf(g), hl = w ? homeLotOf(c) : -1; let fs = Infinity;   // the lowest price plus trip (Location)
      for (const x of byInd[g]) if (x.stock >= 1) { const b = hl >= 0 ? firmLot(x) : -1, s = x.price * (1 + (b >= 0 ? w * TRIP_K * lotGap(hl, b) : 0)) * feel(c, NZ.shop, x.id); if (s < fs) { fs = s; f = x; } } }   // (feel: Randomness in choices)
    if (!f) { if (count) { const could = byInd[g].filter(x => canPay(pc, cents(x.price)) && cents(x.price) <= wv && ((any && anyOk(g, x)) || cents(x.price) <= budgetOf(pc)));
      // Turned away: only shoppers who could have bought it (extras must fit the budget); for pricing, each counts as 1/k of a
      // lost sale at each of the k businesses they could have paid. A shopper turned away again before their want has grown
      // by another unit's worth (RELIEF) since they were last counted is asking for the same unit, not a new one: a sick
      // person turned away for a week is one lost visit, not seven (groceries, wanted about daily, still count daily).
      const ms = c.miss || (c.miss = {}), fresh = ms[g] == null || c.want[g] >= ms[g] + RELIEF;
      // A turned-away shopper who buys the unit later was one sale, not a lost one and a sale: when they
      // buy it, each business that counted them as lost takes that share back (f.back), so units wanted (sold + lost −
      // back) counts it once.
      for (const x of could) { x.short++; if (fresh) x.lost += 1 / could.length; }
      if (could.length && fresh) { ms[g] = c.want[g]; const mq = c.mq || (c.mq = {}); (mq[g] || (mq[g] = [])).push(could.map(x => x.id)); } } return false; }
    const p = cents(f.price), pw = IND[g].inp ? powerFor(g) : null;
    if (p > wv || (IND[g].inp && !pw)) return false;
    if (c !== pc && !isMinor(c) && canPay(c, p)) pc = c;              // a grown-up living with family spends their own money first
    const budget = budgetOf(pc);
    if (!(any && anyOk(g, f)) && p > budget) return false;
    if (p > pc.cash) withdraw(pc, p - pc.cash);                     // short of cash: from savings
    if (p > pc.cash) return false;
    pc.cash -= p; budgets.set(pc, budget - p); pc.spent += p; if (isEss(g)) pc.essToday = (pc.essToday || 0) + p; addOut(p); f.cash += p; f.totalSales += p; S.sp += p; f.stock -= 1; f.sold++;
    if (pw) powerPay(f, pw);                                          // (a charging station's power, drawn as it charges)
    S.gdpD[g === REP ? "rep" : "cons"] += p;                         // GDP: a final sale to a household
    c.want[g] = Math.max(WANT_FLOOR, c.want[g] - RELIEF); if (c.miss) c.miss[g] = null;   // served: a new turn-away is a new lost sale
    { const q = c.mq && c.mq[g]; if (q && q.length) { const ids = q.shift(); for (const id of ids) S.firms[id].back = (S.firms[id].back || 0) + 1 / ids.length; } }   // the lost sale it was, taken back
    if (g === EDU) c.classes++;
    if (g === REP) { const h = homesOf(c).sort((a, b) => a.cond - b.cond)[0]; if (h) h.cond = Math.min(100, h.cond + REPAIR_PTS); }
    c.log.unshift({ day: S.day, g, p, f: f.id }); if (c.log.length > 40) c.log.pop();
    return true;
  };
  yield;
  const shopOrder = shuffledOrder(S.cit.length, rng);
  // Repairs (see DECISIONS, "Repairs from savings"): an owner pays for the repairs their homes need out of cash and savings
  // (keeping a month of costs), not out of the day's spending money, as long as a repair adds more to the home's value than
  // it costs; short of the money, they borrow it against the home (repairLoan) if a repair is worth its price plus the
  // interest, at the price their bank puts on them. Borrowed money (c.repFund) goes only to repairs.
  yield;
  const repairs = (c, pc) => {
    if (c !== pc || c.want[REP] < BUY_AT) return;
    const h = homesOf(c).sort((a, b) => a.cond - b.cond)[0]; if (!h || h.cond >= 100) return;
    let f = null; for (const x of byInd[REP]) if (x.stock >= 1 && (!f || x.price < f.price)) f = x;
    const p = f ? cents(f.price) : cents(indPrice(REP)); if (p > repairWorth(h)) return;
    const cushion = 30 * ownDay(c, essDay), fund = () => Math.min(c.repFund || 0, cashAvail(c)), own = () => cashAvail(c) - (c.repFund || 0) - p >= cushion;
    if (f && fund() < p && !own() && !c.repTry) { c.repTry = S.day; repairLoan(c, h, p); }
    for (let n = 0; n < PASS_AT.length && c.want[REP] >= BUY_AT && (fund() >= p || own()); n++) { const borrowed = fund() >= p; if (!buy(c, c, REP, true, n === 0)) break; if (borrowed) c.repFund -= p; }
  };
  yield;
  for (const i of shopOrder) {
    const c = S.cit[i];
    if (c.dead) continue;
    const pc = payerOf(c);
    for (const g of gIdx) if (isEss(g)) for (let n = 0; n < PASS_AT.length && c.want[g] >= BUY_AT; n++) if (!buy(c, pc, g, true, n === 0)) break;
    if (c.repTry && S.day - c.repTry >= 30) c.repTry = 0;                // asks a bank at most once a month
    repairs(c, pc);
  }
  yield;
  for (const i of shopOrder) {
    const c = S.cit[i];
    if (c.dead) continue;
    const pc = payerOf(c);
    for (let pass = 0; pass < PASS_AT.length; pass++) {
      const order = gIdx.slice().sort((a, b) => c.want[b] * IND[b].w - c.want[a] * IND[a].w);
      for (const g of order) if (IND[g].shop !== false && !IND[g].trip && !IND[g].dur && c.want[g] >= PASS_AT[pass] && !(isEss(g) && c.want[g] >= BUY_AT)) buy(c, pc, g, false, pass === 0);
    }
  }
  // What each payer buys of essentials for their household, a year (~1-year average, restarted when they become a payer; see retireNeed).
  // (As a share of what their wants for essentials cost at today's prices, so retireNeed values it at the prices of its day.)
  yield;
  for (const c of S.live) { if (payerOf(c) !== c) { c.essY = null; c.essToday = 0; continue; } if (c.essY == null) { c.essY = 0; c.essFrom = S.day; } const t = essCostY(c); c.essY += ((t > 0 ? (c.essToday || 0) * 365 / t : 0) - c.essY) / 365; c.essToday = 0; }
  // 3b. Housing market, rent, mortgages, savings.
  yield;
  housingDay(essDay);
  yield;
  bizPropDay(essDay);                                                  // business rents, empty business buildings, conversions
  // 4. Prices. Every business that sells to shoppers prices for the most profit (see "Pricing" and priceWeek): it counts
  //    the units wanted each day (sold + turned away), and once a week, on its own weekday, sets its price, the output it
  //    wants and lets go of workers it doesn't need. Builders price their building work for profit too (buildWeek) and
  //    let go, at the same weekly decision, workers whose work is worth less than their pay (builderLayoffs); banks set their own rates.
  yield;
  for (const f of S.firms) {
    if (f.closed) continue;
    if (f.vacant || f.darkUntil > S.day) { f.pw = { q: 0, d: 0, out: 0, s: 0 }; continue; }   // looking for staff, or closed for repairs: holds its price
    if (IND[f.g].shop === false) {
      if (f.g === B && (S.day + f.id) % 7 === 0) { buildWeek(f); builderLayoffs(f); }   // builders price their building work (see "Construction prices") and size their crew
      continue;
    }
    f.pw.q += Math.max(0, f.sold + f.lost - f.back); f.pw.d++; f.pw.s += f.lost; if (f.stock < 1) f.pw.out++;
    // Units wanted a day: its ~30-day average and variance. Until it has 30 days of record it averages the days it has
    // (each new day weighs 1/n): its record starts at 0, and a plain 1/30 step would read a new business's demand far too low.
    { const x = Math.max(0, f.sold + f.lost - f.back), n = f.qn = (f.qn || 0) + 1;
      if (n < 30) { const a = 1 / n, d = x - f.qd; f.qd += a * d; f.qv = (1 - a) * (f.qv + a * d * d); }
      else { f.qv += ((x - f.qd) ** 2 - f.qv) / 30; f.qd += (x - f.qd) / 30; }
      f.qs = (f.qs || 0) + (f.sold - (f.qs || 0)) / Math.min(n, 30); }   // units sold a day, averaged the same way: posted for all to see (shoppers it turned away are its own to know)
    if ((S.day + f.id) % 7 === 0) priceWeek(f, S.cit.filter(c => c.job === f.id));
  }
  // 5. Payday: each business pays its workers for the hours they put in since the last payday (accrued daily at its
  //    hourly rate × their productivity, see payWorker), from its cash, then a wage loan; past that it pays what it can
  //    and lets workers go (least productive first, keeping one) until the payroll fits. Then its pension contribution.
  //    What's left is the owners' profit: the business keeps what is worth more inside it (keepCash), reinvests what
  //    pays, pays off dear loans, and pays the rest as dividends.
  yield;
  if (S.day % P.payday === 0) {
    const penL = penLiab();
    let aw = 0, an = 0; for (const f of S.firms) if (!f.closed && f.weeklyWage != null) { aw += f.weeklyWage; an++; }
    const avgWk = an ? aw / an : 0; S.avgWk = avgWk;
    for (const f of S.firms) {
      if (f.closed) continue;
      if (f.g === BANK) {                                              // a bank first keeps some of its earnings as equity (staff or not);
        const rel = bankEquityPayday(f, S.cit.some(c => c.job === f.id));   // equity above what it chooses to keep goes back to its cash
        f.capBack = (f.capBack || 0) + rel;   // owners' own money handed back when next paid out: not a dividend buyers can expect again (divYear)
        // What it earned this payday: its cash's growth, less the equity it just released. That is its owners'
        // own money coming back, not income (counting it would inflate pay rates, which aren't cut for losses).
        f.bkInc = (f.bkInc ?? Math.max(0, f.cash - rel) / P.payday) * 0.75 + 0.25 * Math.max(0, f.cash - rel - (f.cashAfter || 0)) / P.payday;
      }
      const staff = S.cit.filter(c => c.job === f.id);
      if (!staff.length) { f.payPerWorker = null; if (!f.vacant) f.weeklyWage = null; f.cashAfter = f.g === BANK ? f.cash : fLiq(f); f.payShort = false; continue; }   // dormant: nothing paid out (one looking for staff still shows what it paid)
      if (f.cls.length) coPayDay(f);                                   // company loans are paid before wages and dividends
      const owed = staff.map(c => Math.max(0, Math.floor(c.acc))), due = owed.reduce((a, b) => a + b, 0);
      // A business pays from its till, then from its savings by transfer into the worker's account: a
      // transfer moves deposits and the banks settle between themselves (ibPay), so it needs no cash from its bank's vault
      // (paid in cash, businesses paying later on a payday would find their banks' vaults emptied by earlier ones).
      // Everything else it pays in cash: its till, then its savings as far as its bank's vault can pay.
      const liq = () => f.g === BANK ? f.cash : fLiq(f), pay = x => { if (f.g === BANK) f.cash -= x; else fPay(f, x); };
      // A bank pays from its cash, then from its owners' equity above what it chooses to hold (bankEqNeed:
      // the legal minimum on its loans plus its buffer against losses), by transfer into the worker's account (its vault pays
      // their bank, or owes it overnight). A cent of payroll short costs more (MISS_COST) than a cent of equity earns, so
      // equity it doesn't need pays wages before any is missed. Its income is interest (paid into its cash monthly) and a new
      // bank's money is all equity.
      const eqFree = f.g === BANK ? Math.max(0, Math.floor(f.eq - bankEqNeed(f, bookOf(f)).need)) : 0;
      const liqW = () => f.g === BANK ? Math.max(0, f.cash) + eqFree : Math.max(0, f.cash) + Math.max(0, f.dep);
      let eqUsed = 0;
      const payC = (c, amt) => {                                        // returns the part paid in cash
        if (f.g === BANK) { const t = Math.min(Math.max(0, f.cash), amt), x = Math.min(amt - t, eqFree - eqUsed); f.cash -= amt - x; if (x > 0) { f.eq -= x; eqUsed += x; c.dep += x; ibPay(f, S.firms[c.bk], x); } return amt - x; }
        const t = Math.min(Math.max(0, f.cash), amt); f.cash -= t;
        if (amt > t) { f.dep -= amt - t; c.dep += amt - t; ibPay(fBank(f), S.firms[c.bk], amt - t); }
        return t;
      };
      // Wages come before machines still to be bought: the machine budget is its own money set aside, and an
      // owner would rather buy machines a little later than miss a payroll (losing its crew and its standing).
      const liq0 = liqW(), freeB = Math.max(0, liq0 - f.pre - f.mBud);
      let avail = Math.max(0, liq0 - f.pre);
      // A builder's prepaid orders pay the crew that builds them: the orders' share of its output (f.ordFrac) of this
      // payroll may come out of what customers prepaid (it is earned as it is built, see deliverOrders).
      if (f.g === B && f.pre > 0) avail = Math.max(0, Math.min(liq0, avail + Math.min(f.pre, Math.ceil(due * (f.ordFrac ?? 1)))));
      // Its homes for sale's share of the payroll that its own money doesn't cover: drawn on its construction loans.
      if (f.g === B && avail < due) avail += conDraw(f, Math.min(due - avail, Math.ceil(due * (1 - (f.ordFrac ?? 1)))));
      // What it can't cover, its owners put in from their own money when carrying on is worth more to
      // them than closing (the same choice as below), so a payday that comes short is a gap they bridge, not a reason to
      // let the crew go (see ownersBridge).
      // A founder working alone in their own business is its owner-operator: what it pays them is a
      // draw on what it has, not a wage owed (their pay and its profit are the same pocket), so what it can't pay them is
      // no missed payroll: no layoff, no bridge from their own savings to pay themselves. Whether it is worth running is
      // their own choice in the job market (mineOf: what they draw here and their stake, against the best job offered).
      const solo = staff.length === 1 && staff[0].id === f.founder && f.g !== BANK && f.g !== B && !!holdOf(staff[0], f);
      // An owner-operator draws what is left after the business's bills for the coming payday period (its rent and company
      // loan payments). Drawing everything leaves nothing for the rent (two months behind is an eviction).
      if (solo) avail = Math.max(0, Math.min(avail, liq0 - f.pre - Math.round((bizRentOf(f) + coPayOf(f)) * P.payday / 30)));
      else if (avail < due) avail += wageLoan(f, due - avail);
      // What the coming payday's sales carry (its ~30-day average, and a maker's orders in hand, less its loan payments and rent; a builder's lumpy sales:
      // what it has): the crew those sales pay for is the crew worth keeping; the owners bridge up to that, no further.
      // A maker's orders already placed and waiting are sales in hand: its share of the machine budgets its buyers spend
      // over the coming payday (machDemand's back, at its price).
      const inHand = f.g === MFG ? (() => { const M = machDemand(f); return M ? Math.round(M.back * cents(f.price)) : 0; })() : 0;
      const carryS = f.g === B ? avail : Math.max(avail, Math.round(f.revEma * P.payday + inHand - (coPayOf(f) + bizRentOf(f)) * P.payday / 30));
      const bridge = avail < due && !solo && f.g !== BANK && !(f.g === B && f.pre > 0) ? ownersBridge(f, Math.min(due, carryS) - avail, essDay) : 0;
      avail += bridge;
      const k = avail >= due ? 1 : avail / due;
      let wages = 0;
      staff.forEach((c, i) => { const amt = k < 1 ? Math.floor(owed[i] * k) : owed[i]; const t = payC(c, amt); payWorker(f, c, amt, c.accH, avgWk, essDay, t); c.acc = k < 1 ? 0 : c.acc - owed[i]; accChanged(); c.accH = 0; wages += amt; });
      if (f.ev0 != null && !f.suDone) f.suW = (f.suW || 0) + wages;     // for the startup track record
      if (wages > freeB && f.mBud > 0) { mCancel(f, wages - freeB); f.mDaily = Math.ceil(f.mBud / params.payday); }   // (what wages took from the machine budget)
      f.payShort = k < 1; f.payK = k; if (k < 1 && !solo) { f.losing = true; S.payShorts = (S.payShorts || 0) + 1; f.unpaid = (f.unpaid || 0) + due - wages; }
      if (k < 1 && solo) S.soloDraws = (S.soloDraws || 0) + 1;
      if (k < 1 && !solo) {                                                     // couldn't make payroll: let people go until it fits what it could pay
        const keep = staff.filter(c => c.job === f.id).sort((a, b) => (a.id === f.founder) - (b.id === f.founder) || prodRel(a, f.g) - prodRel(b, f.g) || b.id - a.id);
        // ... until it fits what it can pay by the next payday: what it has now or what its sales bring in a
        // payday (its ~30-day average) less its loan payments and rent, whichever is more. A payday that comes short while its
        // sales carry its crew is a timing gap, not too many workers. Builders' sales are lumpy: what they have.
        const carry = Math.max(avail, carryS);
        let cost = due;
        for (const c of keep) { if (cost <= carry || S.cit.filter(x => x.job === f.id).length <= 1 || c.id === f.founder) break; cost -= owed[staff.indexOf(c)]; layOff(c, f); S.payLayoffs = (S.payLayoffs || 0) + 1; }
        // Its owners then choose between carrying on and closing. Carrying on with this crew is worth what it is
        // expected to bring them: their own record of what it earns a payday (the change in its free cash, flowSeen), for a
        // business opened after day 0 weighed with the profit its founder opened it on (scaled by how the town's startups have
        // done against their forecasts, suTrack) as if that were a year of record, a year of that at their required yield;
        // closing brings what its property and machines would fetch (closeFetch). The pay it couldn't pay today is past, not part of
        // what carrying on brings. They close it when carrying on is worth no more, and a rival is open to serve its customers
        // (the last business in a trade keeps looking, as an empty one does). Kept open regardless, it would run on pay it never
        // paid. Not measured as a payday of sales less the kept crew's full pay and its capital's wear: the layoffs above size the
        // kept crew to what its sales carry, so that is about 0 after any short payday and it would close nearly every business that had one.
        // Not closed outright that day either: let go of its crew, an empty business makes the owners' choice
        // below (keeps looking for staff while its earnings are worth more than its capital sold, else sells or closes).
        f.missRun = (f.missRun || 0) + 1;
        // Builders make the same choice once they hold no prepaid orders; their record of what they earn is a year's average like anyone's.
        if (f.g !== BANK && !(f.pre > 0) && openFirms(f.g).length >= 2 && earnView(f) / ownReq(f) <= closeFetch(f)) {
          for (const c of S.cit) if (c.job === f.id) layOff(c, f);
          S.ownerCloses = (S.ownerCloses || 0) + 1;   // (then, empty, it closes or looks for a new crew by the same choice as any empty business, below)
        }
      } else f.missRun = 0;
      // Pension: the business pays into its fund on top of wages (see penContrib), as far as its spare cash goes.
      const pc = Math.min(penContrib(f, staff, wages, penL[f.id]), Math.max(0, liq() - f.pre - f.mBud));
      if (pc > 0) { pay(pc); f.pen.u += buyUnits(pc); f.pen.paidIn = (f.pen.paidIn || 0) + pc; }
      // Cash raised by selling new shares (f.fund) isn't paid out as dividends: it is released over FUND_PAYDAYS paydays
      // (it can pay wages meanwhile). What is left is the owners' to take, and the business keeps whatever is worth more
      // inside it than in their hands (keepCash): a payroll cushion and a builder's crew money for homes it plans to sell.
      // Of the rest it first buys the capital that pays (invest), then pays off loans that cost more than the owners'
      // required yield (prepayLoans), and pays out what's left.
      f.fund = Math.max(0, Math.min(f.fund - Math.ceil(f.fund / FUND_PAYDAYS), liq() - f.pre - f.mBud));
      const free = liq() - f.fund - f.pre - f.mBud;
      flowSeen(f, free - bridge, wages, k < 1 && !solo ? due - wages : 0);   // (the owners' money put in is not what it earned) { const fo = S.cit[f.founder - 1]; f.fdisc = fo && fo.job === f.id ? fo.disc : 1; }   // (the founder's pay it was earned after: keepRaise)
      const div = Math.floor(Math.max(0, free - keepCash(f, wages) - bizRentOf(f) - (f.g === B ? conOwed(f) : 0)));   // (a builder's construction loans: not paid out while owed)
      const bk = f.g === BANK ? bankKeep(f, div) : 0;                  // a bank keeps the equity it chooses (bankEqNeed)
      const inv = invest(f, div - bk) + bk;                            // capital comes out of profit (retained earnings)
      const pre = f.g === BANK ? 0 : prepayLoans(f, div - inv);
      const capPart = Math.min(f.capBack || 0, Math.max(0, div - inv - pre)); if (capPart > 0) f.capBack -= capPart;
      payOwners(f, div - inv - pre, capPart); pay(div - inv - pre);
      f.freeAfter = liq() - f.fund - f.pre - f.mBud;
      const now = S.cit.filter(c => c.job === f.id);
      f.weeklyWage = now.length ? now.reduce((a, c) => a + hourly(c, f), 0) * HOURS_WEEK / now.length : f.weeklyWage;   // what a worker here earns a week at today's rate
      f.payPerWorker = f.weeklyWage * P.payday / 7; f.lastWk = f.weeklyWage; f.wagesPaid = wages; f.profitPaid = div - inv - pre; f.kept = f.freeAfter; f.cashAfter = liq();
    }
  }
  yield;
  retireDay();
  yield;
  debtDay(essDay);
  yield;
  bizLoanDay();
  yield;
  conDay();                                                            // construction loans: interest, and the ones due
  yield;
  banksDay();                                                          // interbank market, failures, savings rates, savers switching
  // 5b. Stock market: one call auction per business.
  yield;
  stockDay(essDay);
  // 5c. Research: breakthroughs, rivals copying, and once a year each business resets how much it researches.
  yield;
  researchDay();
  // 6. Job market. Everyone knows every open job. A business has openings when it's short-handed (turning shoppers
  //    away, or nobody working; a builder below its crew size). The unemployed apply to the best-paying one every day.
  //    Every day, each worker with a job compares it with their own last 30 days of pay (pay30) and applies with the
  //    daily chance jobHop gives for that raise, counted against their pay × (1 + loyalty). A business hires as many as it
  //    wants (no daily cap) while a worker's output is worth more than their pay, most productive applicants first. The rest
  //    are turned down.
  yield;
  for (const x of counts.keys()) { counts[x] = 0; effSum[x] = 0; }
  yield;
  for (const c of S.cit) if (c.job >= 0) { counts[c.job]++; effSum[c.job] += eff(c, indOf(c)); }
  // Posted pay: its hourly rate × their productivity there, for a 40-hour week (what they will be paid). A pension is worth
  // penValue(c) of a year's pay per year worked there to this person (more the older they are).
  yield;
  const posted = (c, f) => f.hr * prodRel(c, f.g) * HOURS_WEEK;
  yield;
  const expected = (c, f) => offerValue(c, f, posted(c, f));
  // A builder with its full crew isn't hiring, so job seekers try the next-best opening instead.
  // A builder losing money (see "Hourly rates") or a business that couldn't make its last payroll doesn't add workers it can't pay.
  // Others hire the workers their weekly decision called for (f.hireN, see "Pricing"); before their first decision, enough
  // to make what they make plus their share of the shoppers turned away today.
  yield;
  const capNow = f => effSum[f.id] * outPer(f);
  yield;
  const wantN = f => f.hireN ?? (counts[f.id] ? Math.ceil(Math.max(0, f.made + f.lost - capNow(f)) / (capNow(f) / counts[f.id]) - 1e-9) : 1);
  yield;
  const hiring = S.firms.filter(f => !f.closed && (counts[f.id] === 0 || (f.g === B ? (!f.losing || f.workPays) && (f.crew || 0) > counts[f.id] : f.g !== BANK && !f.payShort && wantN(f) > 0)));
  yield;
  const apps = S.firms.map(() => []);
  // Their own job: the last 30 days' pay here (before the first paycheck, what it posts). A founder gives their own
  // business, counting their stake in it (see mineOf).
  yield;
  const mineOf = c => {
    const f = S.firms[c.job];
    const p = pay30(c), w = p != null ? offerValue(c, f, p) : c.offerAt != null && c.offerSince === c.jobSince ? c.offerAt : expected(c, f);   // before the first paycheck: what they were offered
    if (f.founder !== c.id) return w;
    // Their stake: its dividends, or, in its first year (no year of dividends yet), what they expected it to earn a month (f.ev0) as the startup record scales it.
    // After its first year: what it earns its owners, paid out or kept (its free cash's growth a payday after
    // wages and loan payments, flowM, see flowSeen), not only the dividends: a startup keeping its profit for machines or a
    // cushion pays none, which would send its founder to the first job paying a little more than their own pay.
    const h = holdOf(c, f), young = S.day - (f.opSince ?? f.founded) < 365 && f.ev0 > 0;
    const earnWk = Math.max(divYear(f) * f.shares * 7 / 365, (f.flowM || 0) * 7 / params.payday);
    const stake = !h ? 0 : (young ? Math.max(divYear(f) * h.shares * 7 / 365, f.ev0 * 7 / 30 * h.shares / f.shares) : earnWk * h.shares / f.shares);
    return w == null ? null : w + stake;
  };
  // Job seekers apply to the best-paying opening first; one turned down there (or that filled up) tries the next best
  // still hiring the same day, and so on down their list (people apply to more than one job).
  yield;
  const tried = new Map(), mineC = new Map();
  // A founder about to leave the business they run alone (nobody else working there, so it would stand
  // empty and most likely close) is first offered more by its other owners, who lose their stake's worth too: they raise
  // the founder's own pay (c.disc) to what keeps them (the offer less their loyalty: no raise left to tempt them), if that
  // costs less a year than the business earns over what its capital would earn sold (what closing costs the owners).
  yield;
  const keepRaise = (c, f, bestPay, mine) => {
    if (f.founder !== c.id || counts[f.id] !== 1 || f.g === BANK || !(mine > 0)) return 0;
    const h = holdOf(c, f); if (h && h.shares >= f.shares) return 0;   // no other owners to ask
    const need = bestPay / (1 + loyaltyOf(c)) - mine; if (!(need > 0)) return 0;
    // The test counts everything the founder is paid over the posted rate, not this raise alone: what the
    // business earns its owners is measured at a payday, after the founder's pay of that day (f.fdisc), so earlier raises
    // would otherwise stack unseen.
    // And not while it couldn't pay its last payroll: what it "earned" then was the pay it owed and didn't pay.
    const base = hourly(c, f) / c.disc * HOURS_WEEK; if (!(base > 0) || f.payShort) return 0;
    const earnY = f.flowN > 0 ? (f.flowM || 0) * 365 / params.payday : divYear(f) * f.shares;
    const gross = earnY + Math.max(0, (f.fdisc ?? c.disc) - 1) * base * 52, d1 = c.disc + need / base;
    return (d1 - 1) * base * 52 <= gross - ownReq(f) * closeFetch(f) ? need : 0;
  };
  yield;
  const applyNext = c => {
    const t = tried.get(c); let mine = mineC.get(c);
    let best = null, bestPay = 0, bestFelt = 0;   // (one with no openings still sees who would come: it turns them away)
    // They apply where the job feels best to them today (feel: Randomness in choices); what it pays is still its pay.
    for (const f of hiring) { if (f.id === c.job || t.has(f.id) || (f.openings > 0 && f.hired >= f.openings)) continue; const v = expected(c, f); if (v == null) continue; const fv = v * feel(c, NZ.job, f.id); if (fv > bestFelt) { best = f; bestPay = v; bestFelt = fv; } }
    if (!best) return false;
    t.add(best.id);
    if (c.job >= 0) { const o = S.firms[c.job], k = keepRaise(c, o, bestPay, mine), cur = hourly(c, o) * HOURS_WEEK;
      if (k > 0 && cur > 0) { c.disc *= (cur + k) / cur; mine += k; mineC.set(c, mine); S.keepRaises = (S.keepRaises || 0) + 1; } }
    if (!takesJob(c, mine, bestPay * feel(c, NZ.quit), rng)) return false;   // (how ready they are to leave: their quirk and today's mood)
    apps[best.id].push(c); return true;
  };
  yield;
  const st0 = new Map();
  yield;
  for (const f of S.firms) {
    if (f.closed) continue;
    // Builders hire up to their crew size; others enough workers (at their average output) to make what they want.
    const need = f.g === B ? Math.max(0, (f.crew || 0) - counts[f.id]) : f.g === BANK || !counts[f.id] ? 0 : wantN(f);
    // Each one is hired only while their work is worth more than their pay (outVal over the rate; a builder's crew plan and
    // a business with nobody working decide on their own terms).
    const pays = counts[f.id] === 0 || f.g === B || f.g === BANK || outVal(f) > f.hr;
    f.openings = counts[f.id] === 0 ? Math.max(1, need) : pays ? need : 0;
    f.applicants = 0; f.hired = 0;
    // ... and each next one only while what they add to its output (with the buildings and machines it has: diminishing
    // returns, after the ones hired before them today) is worth more than their pay (its marginal worker, not its average).
    st0.set(f, { margin: counts[f.id] > 0 && f.g !== B && f.g !== BANK && IND[f.g].aB + IND[f.g].aM > 0, uNow: effSum[f.id] });
  }
  yield;
  if (hiring.length) for (const c of S.cit) {
    if (!inWorkforce(c)) continue;                                     // children, retirees and the dead don't look for work
    const mine = c.job < 0 ? 0 : mineOf(c);
    if (mine === Infinity) continue;
    tried.set(c, new Set()); mineC.set(c, mine);
    applyNext(c);
  }
  yield;
  for (let round = 0; round < 50; round++) {
    const rej = [];
    for (const f of S.firms) {
      if (f.closed || !apps[f.id].length) continue;
      const list = apps[f.id]; apps[f.id] = [];
      f.applicants += list.length;
      const z = st0.get(f);
      // (What a hire adds with the buildings and machines it really has: the minimum-output rule's floor is no reason to hire
      // a worker it has nothing for.)
      const outAt = u => u > 0 ? IND[f.g].per * f.tech * (1 - f.rs) * capMult(f, u, false) * u : 0;
      list.sort((a, b) => eff(b, f.g) - eff(a, f.g) || a.id - b.id);
      for (const c of list) {
        if (f.hired < f.openings && z.margin && (outAt(z.uNow + eff(c, f.g)) - outAt(z.uNow)) * cents(f.price) <= f.hr * prodRel(c, f.g) * HOURS_DAY) { f.openings = f.hired; }
        if (f.hired < f.openings) {
          z.uNow += eff(c, f.g);
          if (c.job >= 0) { const o = S.firms[c.job]; c.switches++; o.quits++; if (o.founder === c.id) o.left = true; }
          if (c.job < 0 && c.run > 0) rehired(c, posted(c, f));
          settleJob(c); c.job = f.id; c.jobSince = S.day; c.offerAt = expected(c, f); c.postAt = posted(c, f); c.offerSince = S.day; f.hired++;
        } else { c.turnedDown++; f.tdw++; rej.push(c); }
      }
    }
    let more = false;
    for (const c of rej) if (applyNext(c)) more = true;
    if (!more) break;
  }
  yield;
  for (const f of S.firms) {
    if (f.closed) continue;
    if (hiring.includes(f) && f.hired < f.openings) { f.unf++; f.unfP = (f.unfP || 0) + 1; }   // still short-handed after today's hiring (unfP: since its last price review)
    if (f.hireN != null) f.hireN = Math.max(0, f.hireN - f.hired);
  }
  yield;
  undercutDay();                                                      // people out of work offer to work for less
  // Hourly rates, once a week (never twice within 7 days): each business picks the rate that earns it the most over the
  // next year (rateChoice, Nathan 2026-12-02, pay up to the value of one more worker). Losing money is not a
  // reason to cut: a business may cut only when the job market lets it (it turned applicants away or got offers from
  // people asking less); otherwise it holds or raises. A business losing money raises its price (if its customers bear
  // it), makes less and lays off (see "Pricing"), or closes. Every worker's pay moves with it.
  yield;
  if (S.day % 7 === 0) {
    const town = avgHr() || 0, crew = S.firms.map(() => []);
    for (const c of S.cit) if (c.job >= 0) crew[c.job].push(c);
    const hiringNow = S.firms.filter(f => !f.closed && f.openings > 0 && f.hr > 0);
    const U = S.cit.filter(c => c.job < 0 && inWorkforce(c)).length, E = S.cit.filter(c => c.job >= 0 && inWorkforce(c)).length;
    for (const f of S.firms) {
      if (f.closed) continue;
      const st = crew[f.id], units = st.reduce((a, c) => a + prodRel(c, f.g), 0);
      const pay7 = st.reduce((a, c) => a + hourly(c, f), 0) * HOURS_WEEK;
      const rev7 = 7 * (f.g === B ? f.yEma : f.g === BANK ? (f.bkInc ?? bankNet(f)) : f.revEma);   // its sales, smoothed over about a month
      // Losing money: its sales don't cover its pay, loan payments and the wear on its buildings and machines (or it couldn't
      // make its last payroll; that counts until the next payday). Not a reason to cut pay; a builder losing money doesn't hire.
      const net7 = rev7 - (coPayOf(f) + bizRentOf(f)) * 7 / 30 - (capValB(f) * DEP_B + capValM(f) * DEP_M) * 7 / 365;
      f.losing = f.payShort || (st.length > 0 && net7 < pay7);
      const hr = rateChoice(f, st, units, hiringNow, U, E, town);
      if (hr !== f.hr && S.day - f.hrDay >= 7) { f.hr = hr; f.hrDay = S.day; }
      f.unf = 0; f.quits = 0; f.tdw = 0; f.bids = 0;
    }
  }
  // 7. Startups. Someone for whom founding pays more than what they earn now (no waiting period)
  //    can open their own business in an industry that's turning shoppers
  //    away, without being hired. It costs IND[g].capWk weeks of the average wage (premises and
  //    equipment), paid to the builders as a sale. They pay what they can from cash and savings,
  //    keeping a month of costs, and borrow the rest from the bank if it will lend (see bizLoanDay).
  //    They own all of it and start just under the industry's cheapest price.
  //    As many a day, and per industry, as find it worth it.
  yield;
  for (const x of counts.keys()) counts[x] = 0;
  yield;
  for (const c of S.cit) if (c.job >= 0) counts[c.job]++;
  yield;
  let wSum = 0, wN = 0;
  yield;
  for (const f of S.firms) if (!f.closed && f.weeklyWage != null) { wSum += f.weeklyWage * counts[f.id]; wN += counts[f.id]; }
  yield;
  const avgWage = wN ? wSum / wN : 0;
  // Each day everyone in the workforce compares what founding would pay them a month (the best industry with room, for a
  // typical would-be founder: a worker's pay there plus its expected profit after its cost and loan interest, over
  // its horizon (entryYears)) with what they earn now (payNow); c.lowDays counts the days in a row founding has looked better.
  yield;
  const take = founderTakes(avgWage);
  yield;
  const best = Math.max(...take), gs = IND.map((_, x) => x).filter(x => take[x] > -Infinity), tw = typWages(avgWage);
  yield;
  for (const c of S.cit) {
    if (!inWorkforce(c)) { c.lowDays = 0; continue; }
    const own = best > -Infinity ? Math.max(...gs.map(x => ownTake(c, x, take, tw))) : -Infinity;
    if (own > ownPayNow(c, avgWage, tw)) c.lowDays++; else c.lowDays = 0;
  }
  // As many as find it worth it: after each opening the next would-be founder looks again (the newcomer takes its share).
  yield;
  if (!S.noStartups) for (let t = take; yield* startupsSteps(avgWage, essDay, t); ) { BP_CACHE = null; EV_CACHE = null; yield; t = founderTakes(avgWage); }   // after an opening the next founder sees it (the day's cached forecasts were from before it)
  // 8. Closing: a business with nobody working closes if its industry has another open one.
  //    Its cash goes to its owners as a final dividend. Before that:
  //    - Handing off: while it's worth more running than closed by more than the wait has cost, it stays open
  //      looking for staff (offering what it paid). An owner-operator who left for another job (f.left)
  //      keeps their shares, dividends and loan; whoever it hires runs it.
  //    - Selling: otherwise its owner-operator sells it to someone who'll run it (sellBusiness).
  yield;
  for (const f of S.firms) {
    if (f.closed) continue;
    // A business that has had no premises for BIZ_GRACE days (evicted, or its leased building burned, and nothing it can
    // afford since) closes: its workers are let go (not the last in its industry, which never closes: it keeps looking).
    const noSpace = f.g !== BANK && f.noSp > BIZ_GRACE && openFirms(f.g).length >= 2;
    if (noSpace) { for (const c of S.cit) if (c.job === f.id) layOff(c, f); S.noSpaceClosed++; }
    if (S.cit.some(c => c.job === f.id)) {
      if (f.left && !f.handedOff && holdOf(S.cit[f.founder - 1], f)) { S.handoffs++; f.handedOff = S.day; }   // its owner-operator left for another job; it carries on
      f.left = false;
      f.vacant = 0; continue;
    }
    if (f.g === BANK || openFirms(f.g).length < 2) continue;          // a bank closes only by failing (see bankFail); the last in a trade keeps looking (a newcomer can't yet judge an empty trade)
    // (A builder holding customers' prepaid orders looks for a crew too, rather than closing on work it was paid for.)
    // Its owners keep looking for staff while it is worth more running than closed (its earnings at the owners' required
    // yield, against what its capital would fetch secondhand) by more than the waiting has cost so far (rent, company-loan
    // payments and the earnings forgone, a day). Only for a business that paid at
    // least half the average wage (HANDOFF_PAY).
    // Its earnings are the same measure its owners used when its payroll came short (ownersEarnY), not
    // the dividends it paid over the last year: a business paying out its cash while it lost money would read as earning, keep
    // looking, hire again at its old rate and come short again.
    // A rate under what keeps a worker in essentials finds nobody: the owners would have to offer that much, and count
    // the raise (for the crew it had) against what it earns.
    const hrNeed = Math.max(f.hr || 0, minHr(essDay)), raiseY = (hrNeed - (f.hr || 0)) * HOURS_WEEK * 52 * Math.max(1, f.crew || 1);
    const earnY = Math.max(0, earnView(f) - raiseY), gain = earnY / ownReq(f) - closeFetch(f), waitDay = (bizRentOf(f) + coPayOf(f)) / 30 + earnY / 365;
    if (!noSpace && (f.pre > 0 || gain > ((f.vacant || 0) + 1) * waitDay)) { if (hrNeed > (f.hr || 0)) f.hr = hrNeed; f.vacant = (f.vacant || 0) + 1; continue; }   // (only while its pay would keep a worker in essentials: nobody takes less for long)
    if (!noSpace && sellBusiness(f, essDay)) continue;
    f.left = false; f.vacant = 0;
    const heir = bizHeir(f);
    fDrawAll(f);                                                       // its savings first, as far as its bank can pay (they pay its loans before its property is sold)
    closeCapital(f, heir);                                             // machines sold secondhand or scrapped; buildings and land to the heir or sold; company loans repaid or written off
    penClose(f);                                                       // its pension fund: surplus to the owners, or benefits cut pro rata
    fDrawAll(f); const closedDep = Math.max(0, f.dep || 0); closeDeposits(f);   // its savings come out (what its bank's vault can't pay goes to its owners' savings)
    if (f.loan != null) { const l = S.bl[f.loan], x = Math.max(0, Math.min(l.bal, f.cash)); if (x > 0) { f.cash -= x; S.firms[l.bk].res += x; l.bal -= x; S.bizCollat = (S.bizCollat || 0) + x; } }   // its capital (sold above) and cash back the founder's loan: the bank is paid first
    f.closePS = (Math.max(0, f.cash) + closedDep) / f.shares; f.closeDepPS = closedDep / f.shares;   // what its owners got a share on closing (the index's and its own last price; the cash part reaches f.dps through payOwners)
    if (f.cash > 0) payOwners(f, f.cash);
    if (f.loan != null) callBizLoan(S.bl[f.loan], essDay);            // closed with the loan unpaid: they pay what they can, the rest is their debt
    for (const h of S.houses) if (h.ownerF === f.id) { h.ownerF = -1; h.ownerC = heir; }   // its unsold homes
    f.cash = 0; f.closed = true; f.closedDay = S.day; f.stock = 0; S.closures++;
    for (const o of f.owners) S.cit[o.ci].hold = S.cit[o.ci].hold.filter(h => h.f !== f.id);
  }
  yield;
  suRecordDay(); S.bizDays = (S.bizDays || 0) + openFirms().filter(f => f.g !== BANK).length;
  yield;
  townSurveyDay(); entryRecordDay();                                                       // startups that closed or turned its horizon (entryYears): how they did
  yield;
  firmBankDay();                                                       // businesses bank what's above their working cash
  yield;
  fundBankDay();                                                       // the funds bank what came in today
  yield;
  for (const c of S.live) { c.cashHist.push(c.cash); if (c.cashHist.length > CIT_HIST_CAP) c.cashHist.shift(); }
  yield;
  recordHistory();
}

// Two values for a citizen's shares. Book value (shareBook): their stake in the cash their
// businesses are holding (the bank's also counts interest it's owed but hasn't collected).
// Book values add up to all business cash, so finWorth (which uses book value) sums to all
// money: that's the money check. Market value (shareValue): shares × today's share price, what
// they'd fetch at today's price. That's what net worth, inequality and the tables show; it
// doesn't add up to any amount of money (a share price is an opinion about future dividends).
function shareBook(c) { let v = 0; for (const h of c.hold) v += cashPS(S.firms[h.f]) * h.shares; return v; }
function shareValue(c) { return stocksOf(c); }
function homeValue(c) { return homesOf(c).reduce((a, h) => a + houseValue(h), 0) + lotsVal(c); }   // homes, and any empty lot they hold
const realEstate = c => homeValue(c) + propsOfC(c);                    // plus business property they own
// Money they hold or are owed (cash, savings, shares at book value, unpaid rent owed to them) minus what they owe
// (mortgages, business loans, leftover debt, unpaid rent to a past landlord). Rent claims cancel out across citizens.
// A fund's record: its book less what its unit holders own (nothing while it has any); theirs: their units at book value.
function finWorth(c) {
  if (c.trust) return penUnits() * navBook();
  if (c.fund) return c.cash + (c.dep || 0) + shareBook(c) - bizLoanOf(c) - c.U * navBookOf(c);
  return c.cash + c.dep + shareBook(c) + c.rentClaim - loanOf(c) - bizLoanOf(c) - c.debt - c.rentDebt + c.ra * navBook() + stakeBook(c);
}
function netWorth(c) { return c.trust ? penUnits() * navMkt() : c.fund ? 0 : finWorth(c) - shareBook(c) + shareValue(c) + realEstate(c) + c.ra * (navMkt() - navBook()) + stakeOf(c) - stakeBook(c); }   // shares, funds and retirement accounts at market price
// The pool's row (S.cit[S.trust]) stands for the employer pension funds: their units, so the totals still add up.
const stakePct = (f, n) => { const p = n / f.shares * 100; return p >= 10 ? Math.round(p) : +p.toFixed(1); };
function ownsText(c) { return c.hold.length ? c.hold.slice().sort((a, b) => b.shares / S.firms[b.f].shares - a.shares / S.firms[a.f].shares).map(h => `${S.firms[h.f].name} ${stakePct(S.firms[h.f], h.shares)}%`).join(", ") : null; }

function gini(vals) {
  const x = vals.slice().sort((a, b) => a - b), n = x.length, sum = x.reduce((a, b) => a + b, 0);
  if (!sum) return 0;
  let acc = 0; for (let i = 0; i < n; i++) acc += (2 * (i + 1) - n - 1) * x[i];
  return acc / (n * sum);
}

function recordHistory() {
  const h = S.hist, counts = workerCounts(), live = S.live, adults = live.filter(c => !isMinor(c));
  { const t = live.filter(c => c.job >= 0).map(c => S.day - c.jobSince).sort((a, b) => a - b); h.tenure.push(t.length ? t[t.length >> 1] : 0); }   // median days in the current job
  h.unemp.push(live.filter(c => c.job < 0 && inWorkforce(c)).length);   // adults under retirement without a job
  // Population: people alive, births and deaths so far, age groups, median age, households.
  { const ag = [0, 0, 0, 0], ages = live.map(c => S.day - c.born).sort((a, b) => a - b);
    for (const a of ages) ag[a < ADULT * 365 ? 0 : a < 40 * 365 ? 1 : a < RETIRE0 * 365 ? 2 : 3]++;
    h.pop.push(live.length); h.birthCum.push(S.births); h.deathCum.push(S.deathsN);
    h.ag0.push(ag[0]); h.ag18.push(ag[1]); h.ag40.push(ag[2]); h.ag65.push(ag[3]); h.medAge.push(ages.length ? ages[Math.floor(ages.length / 2)] / 365 : null); }
  h.firms.push(openFirms().length);
  for (let g = 0; g < NG; g++) {
    h.price[g].push(g === B ? S.mkt.price / 100 : g === BANK ? bankList().reduce((a, b) => a + b.rate, 0) / Math.max(1, bankList().length) : indPrice(g)); h.workers[g].push(counts[g]);
    // Industry wage: weekly wage per worker averaged over its businesses' workers.
    let s = 0, n = 0;
    for (const f of openFirms(g)) { const w = S.cit.filter(c => c.job === f.id).length; if (f.weeklyWage != null && w) { s += f.weeklyWage * w; n += w; } }
    h.wage[g].push(n ? s / n : null);
  }
  const cc = S.cit.reduce((s, c) => s + (c.trust ? 0 : c.cash), 0), fc = S.firms.reduce((s, f) => s + f.cash, 0);   // the retirement pool's cash is in its own chart
  h.citCash.push(cc); h.firmCash.push(fc);
  h.deps.push(S.cit.reduce((s, c) => s + c.dep, 0) + firmDeps()); h.vault.push(vaultTotal());
  h.ratio.push(S.mkt.price / (S.mkt.rent * 12));
  // The rent chart and the CPI's rent: the median current rent (at full condition), and how many leases it's from (Nathan,
  // 2026-12-11). With few homes let, one odd lease moved the average a lot. The town's market rent (S.mkt.rent, which
  // people and landlords go by) is still the average. A day with no leases keeps the last figure.
  { const a = liveHouses().filter(x => x.occ >= 0 && x.occ !== x.ownerC && x.rent > 0).map(x => x.rent / rentF(x)).sort((x, y) => x - y), n = a.length;
    h.rent.push(n ? (n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2) / 100 : h.rent.length ? h.rent[h.rent.length - 1] : S.mkt.rent / 100);
    if (!h.rentN) h.rentN = Array(h.rent.length - 1).fill(null);
    h.rentN.push(n); }
  // Homeowners: % of households (adults with a home of their own or none) living in a home they own. Homeless: people,
  // children included, whose household has no home.
  const heads = adults.filter(c => c.with < 0); h.heads.push(heads.length);
  h.own.push(heads.length ? Math.round(heads.filter(c => homeStatus(c) === "Owns").length / heads.length * 1000) / 10 : 0); h.homeless.push(live.filter(c => dwelling(c) < 0).length);
  { const nw = withFrozen(() => adults.map(netWorth)); h.gini.push(gini(nw));
    // Top 10% of adults' share of all net worth, in %; Gini of each adult's income over the last INC_DAYS days. (Children own nothing.)
    const tot = nw.reduce((a, b) => a + b, 0), top = nw.slice().sort((a, b) => b - a).slice(0, Math.max(1, Math.round(adults.length / 10))).reduce((a, b) => a + b, 0);
    h.top10.push(tot > 0 ? top / tot * 100 : 0); h.giniInc.push(gini(adults.map(c => c.inc))); h.bkCum.push(S.bankruptcies); }
  h.index.push(S.idx); h.trades.push(S.tradesDay); h.vol.push(S.volDay);
  // Each business's market value (share price × shares, dollars) and own total return, one entry a day while it exists (its
  // last on the day it closed, at its closing payout, as the index counts it the next day); d0 = the history day of its first entry.
  { const bz = h.biz || (h.biz = {}), di = h.index.length - 1;
    for (const f of S.firms) {
      const last = f.closed && !f.idxOut && f.closePS != null && f.spPrev > 0;   // closed today: its last entry, at its closing payout
      if ((f.closed && !last) || !(f.tr > 0)) continue;
      const e = bz[f.id] || (bz[f.id] = { d0: di, mv: [], tr: [] });
      e.mv.push(Math.round(last ? f.closePS * f.shares : f.sp * f.shares) / 100);
      e.tr.push(Math.round((last ? f.tr * ((f.dps || 0) + (f.closeDepPS || 0)) / f.spPrev : f.tr) * 100) / 100);
    } }
  // Saving rate: share of the last ~30 days' income not spent. Blank until a full window exists. Income: wages, rent,
  // interest, dividends, and what funds earn for their clients (dividends less the funds' loan interest and fees);
  // spending: goods, rent, and the interest part of loan payments (principal paid down is saving).
  h.flowInc.push(S.fi); h.flowOut.push(S.fo); S.fi = 0; S.fo = 0;
  const n = h.flowInc.length;
  const win = Math.max(1, Math.round(SAVE_DAYS / params.payday)) * params.payday;   // whole pay periods, or paydays alias into the average
  let si = 0, so = 0; if (n > win) for (let i = n - win; i < n; i++) { si += h.flowInc[i]; so += h.flowOut[i]; }
  h.save.push(si > 0 ? (1 - so / si) * 100 : null);
  // Money velocity: yearly spending on goods, services and rent (each firm's daily sales plus rent paid; no home sales,
  // share trades or loans: those swap assets) divided by all money, over the same whole-pay-period window.
  h.spend.push(S.sp); S.sp = 0;
  let sp = 0; if (n > win) for (let i = n - win; i < n; i++) sp += h.spend[i];
  h.vel.push(n > win ? sp / win * 365 / S.total : null);
  // Total market value of every standing home and of every open business (share price x shares), in cents.
  h.homesVal.push(liveHouses().reduce((a, x) => a + houseValue(x), 0)); h.bld.push(S.mkt.bld / 100);   // the going construction quote, dollars a unit
  h.bizVal.push(openFirms().reduce((a, f) => a + f.sp * f.shares, 0));
  withFrozen(() => {
  h.netWorth.push(S.cit.reduce((a, c) => a + (c.trust ? 0 : netWorth(c)), 0));   // all citizens' market-value net worth, in cents
  { const p = [0, 0, 0, 0, 0, 0];   // its pieces, which add up to it exactly: homes and empty lots, business buildings, shares, retirement accounts, cash + savings + rent owed to them, minus debts
    for (const c of S.cit) { if (c.trust) continue;
      p[0] += homeValue(c); p[1] += propsOfC(c); p[2] += shareValue(c); p[3] += c.ra * navMkt(); p[4] += c.cash + c.dep + c.rentClaim;
      p[5] -= loanOf(c) + bizLoanOf(c) + c.debt + c.rentDebt; }
    p.forEach((v, k) => h.nwParts[k].push(v)); }
  });
  // Retirement savings: personal accounts and employer pension funds at market value; businesses offering a pension and
  // the share of workers at one; what retirees got today from pensions, their accounts and everything else (dividends,
  // rent, interest), per retiree, kept as running totals so the chart can show the past year's.
  { const nav = navMkt(), open = openFirms().filter(f => f.g !== BANK), wk = live.filter(c => c.job >= 0), ret = live.filter(c => c.retired);
    h.raVal.push(live.reduce((a, c) => a + c.ra, 0) * nav); h.pfVal.push(penUnits() * nav);
    h.penBiz.push(open.length ? open.filter(penOn).length / open.length * 100 : 0); h.penCov.push(wk.length ? wk.filter(c => penOn(S.firms[c.job])).length / wk.length * 100 : 0);
    const slot = S.day % INC_DAYS, all = ret.reduce((a, c) => a + c.incRing[slot], 0), n = Math.max(1, ret.length), cum = a => a.length ? a[a.length - 1] : 0;
    h.retPen.push(cum(h.retPen) + S.penDay / n); h.retRA.push(cum(h.retRA) + S.raDay / n); h.retOth.push(cum(h.retOth) + Math.max(0, all - S.penDay - S.raDay) / n);
    S.penDay = 0; S.raDay = 0; }
  h.bmPay.push(S.bmP); h.bmHead.push(S.bmH); S.bmP = 0; S.bmH = 0;
  for (let g = 0; g < NG; g++) h.tech[g].push(indTech(g));   // technology per industry (1 = day 0)
  // Overall technology (Nathan 2026-12-06): each industry's, weighted by how many people work in it today, so it reads as the
  // whole town's output per worker against day 0 (banks have none). A save from before it existed starts it blank.
  { const n = IND.map(() => 0); for (const c of S.cit) if (!c.dead && c.job >= 0) n[S.firms[c.job].g]++;
    let sw = 0, st = 0; for (let g = 0; g < NG; g++) if (g !== BANK && n[g] > 0) { const v = h.tech[g][h.tech[g].length - 1]; if (v > 0) { sw += n[g]; st += n[g] * v; } }
    if (!h.techAll) h.techAll = Array(h.tech[0].length - 1).fill(null);
    h.techAll.push(sw > 0 ? st / sw : null); }
  // Money supply (Nathan, 2026-12-06). M1: the money people and businesses can spend on demand, their cash
  // plus their bank savings (withdrawable any day), banks' own cash left out. It starts at the town's base money (S.total,
  // ~M0) and grows as banks lend savings back out. (M2, adding the retirement funds' locked money, was taken out: Nathan,
  // 2026-12-11; that money has its own charts.) A save from before this existed starts it blank.
  { let m1 = 0; for (const c of S.cit) if (!c.trust) m1 += c.cash + c.dep; for (const f of S.firms) if (f.g !== BANK) m1 += f.cash + (f.dep || 0);
    if (!h.m1) h.m1 = Array(h.rsAvg.length).fill(null);
    h.m1.push(m1 / 100); }
  if (!h.mmN) h.mmN = Array(h.rsAvg.length).fill(null);
  h.mmN.push(S.cit.filter(c => c.mm && !c.dead).length);   // market makers at work
  // Money in market makers' funds (dollars, unit holders' money at market prices) and what the funds owe banks.
  { let a = 0, l = 0; for (const F of fundRows()) { a += fundAssets(F); l += bizLoanOf(F); }
    for (const k of ["mmFund", "mmBor"]) if (!h[k]) h[k] = Array(h.rsAvg.length).fill(null);
    h.mmFund.push(a / 100); h.mmBor.push(l / 100);
    // The funds' balance sheet, all funds together (dollars): money on hand not yet banked, savings at their banks,
    // shares at today's prices; and what they owe banks.
    let fc = 0, fd = 0, fs = 0; for (const F of fundRows()) { fc += F.cash; fd += F.dep || 0; fs += stocksOf(F); }
    for (const k of ["fbCash", "fbDep", "fbStk"]) if (!h[k]) h[k] = Array(h.mmFund.length - 1).fill(null);
    h.fbCash.push(fc / 100); h.fbDep.push(fd / 100); h.fbStk.push(fs / 100); }
  if (!h.homesN) h.homesN = Array(h.rsAvg.length).fill(null);
  h.homesN.push(liveHouses().length);   // homes standing (each apartment counts as one)
  h.btCum.push(S.breakthroughs); h.rsAvg.push(rsAvg());
  h.rate.push(S.rate); h.bizRate.push(bizRateAvg());
  // Each bank's mortgage and savings rates (null while it isn't open), and the interbank rate.
  { const n = h.rate.length; for (const b of S.firms) if (b.g === BANK && (!b.closed || h.bkRate[b.id])) {
      const r = h.bkRate[b.id] || (h.bkRate[b.id] = new Array(n - 1).fill(null)), v = h.bkSav[b.id] || (h.bkSav[b.id] = new Array(n - 1).fill(null));
      r.push(b.closed ? null : b.rate); v.push(b.closed ? null : b.sav); }
    h.ibRate.push(S.ib ? S.ib.rate : null); }
  // What borrowers actually pay on each kind of open loan (balance-weighted, %/yr; null while there are none):
  // businesses' own loans (capital, wages, builders' construction), founders' and buyers' loans for a business, funds' loans.
  { const avg = (L, ok) => { let b = 0, br = 0; for (const l of L) if (!l.closed && l.bal > 0 && ok(l)) { b += l.bal; br += l.bal * l.rate; } return b ? br / b : null; };
    for (const k of ["rBizL", "rFound", "rFund"]) if (!h[k]) h[k] = Array(h.rate.length - 1).fill(null);
    h.rBizL.push(avg(S.cl, () => true)); h.rFound.push(avg(S.bl, l => !l.mm)); h.rFund.push(avg(S.bl, l => l.mm)); }
  { let vb = 0, vm = 0; for (const f of S.firms) if (!f.closed) { vb += capValB(f); vm += f.km * (S.pmY || kPrices().m); }   // business capital, dollars (chart: machines at their 180-day average price, so it doesn't jump with the daily price)
    h.capB.push(vb / 100); h.capM.push(vm / 100); S.invCum += S.invDay; S.invDay = 0; h.invCum.push(S.invCum / 100); }                   // %/yr on new mortgages; average business-loan offer
  recordCpi(h);
  recordBigMac(h);
  recordGdp(h);
}

// Consumer price index: fixed-basket (Laspeyres), 100 on day 0. The basket is every shopped good
// (all industries except Construction and Banking: homes are assets, not consumption) plus rent.
// Quantities are measured over the first CPI_WIN days (spending on each good, or rent paid, divided by
// its average price over those days) and then frozen, so the index only moves with prices. Days 0-59
// are filled in once the basket exists. Prices are each industry's output-weighted average and the
// market rent (both already in the price history).
const CPI_WIN = 60, CPI_GOODS = IND.map((g, k) => k).filter(k => IND[k].shop !== false);
function cpiSeries(h, key) { return key === "rent" ? h.rent : h.price[key]; }
function cpiAt(h, i) {
  let num = 0, den = 0;
  for (const k of [...CPI_GOODS, "rent"]) {
    const a = cpiSeries(h, k), q = S.cpiQ[k]; if (!(q > 0)) continue;
    let p = NaN; for (let j = i; j >= 0 && !(p > 0); j--) p = a[j];   // an industry with no open business keeps its last price
    num += q * p; den += q * a[0];
  }
  return den > 0 ? 100 * num / den : 100;
}
function recordCpi(h) {
  const i = h.cpi.length;
  if (i === 0) { h.cpi.push(100); return; }
  if (i < CPI_WIN) { h.cpi.push(null); return; }
  if (i === CPI_WIN) {
    const mean = a => { let s = 0, n = 0; for (let j = 1; j <= i; j++) if (a[j] > 0) { s += a[j]; n++; } return n ? s / n : NaN; };
    const q = {}, fin = v => Number.isFinite(v) ? v : 0;
    for (const g of CPI_GOODS) q[g] = fin(S.firms.reduce((a, f) => f.g === g ? a + f.totalSales : a, 0) / mean(h.price[g]));
    q.rent = fin(S.cit.reduce((a, c) => a + c.rentPaid, 0) / mean(h.rent));
    S.cpiQ = q; S.cpiPop = h.pop.slice(1, i + 1).reduce((a, b) => a + b, 0) / i;   // people the basket fed, on average
    for (let j = 1; j < i; j++) h.cpi[j] = cpiAt(h, j);
  }
  h.cpi.push(cpiAt(h, i));
}
// "Big Mac index": hours a 1.0x worker (the "Productivity" column's 1.00x) must work to buy one week of the
// average citizen's goods and rent, in the CPI basket's quantities, at that day's prices. A 1.0x worker earns the
// business's posted hourly rate (f.hr), so hours = basket cost ÷ the average posted rate, weighted by headcount
// (recorded daily; averaged over the last BM_WIN days, since a rate moves at most once a week).
const BM_WIN = 7;
function bigMacAt(h, i) {
  let P = 0, H = 0; for (let j = Math.max(1, i - BM_WIN + 1); j <= i; j++) { P += h.bmPay[j]; H += h.bmHead[j]; }
  if (!(H > 0 && P > 0)) return null;
  const hr = P / H;                                                // cents an hour for a 1.0x worker
  let cost = 0;
  for (const k of [...CPI_GOODS, "rent"]) {
    const a = cpiSeries(h, k), q = S.cpiQ[k]; if (!(q > 0)) continue;
    let p = NaN; for (let j = i; j >= 0 && !(p > 0); j--) p = a[j];
    cost += q * p;
  }
  cost *= 7 / CPI_WIN / (S.cpiPop || N_CIT);                       // one week for the average person (children included) when the basket was set
  return cost / hr;
}
function recordBigMac(h) {
  const i = h.bigmac.length;
  if (i < CPI_WIN) { h.bigmac.push(null); return; }
  if (i === CPI_WIN) for (let j = 1; j < i; j++) h.bigmac[j] = bigMacAt(h, j);
  h.bigmac.push(bigMacAt(h, i));
}
/* ---- GDP (expenditure side): final spending only, in cents a day (see DECISIONS, "GDP") ----
   cons: everything households buy from businesses but repairs (rep); rent: rent paid to landlords; imp: the rent an
   owner-occupier would pay for their own home (market rent for that home, a day's worth); home: new homes and rebuilds
   at what was paid for the building: a rebuild when finished (what the owner paid), a builder's home for sale when it
   sells (the price less the lot's part; lots are not produced, so they're left out);
   bizB / mach: business buildings delivered and machines bought (investment). Home resales, share trades, loans, interest
   and secondhand capital only swap existing things or money and are not counted. Real GDP is in day-0 dollars (÷ CPI/100;
   the CPI's first 60 days are filled in once its basket exists, so real GDP's are too). */
const gdpZero = () => ({ cons: 0, rep: 0, rent: 0, home: 0, bizB: 0, mach: 0 });
const cpiOr100 = (h, i) => h.cpi[i] > 0 ? h.cpi[i] : 100;
function recordGdp(h) {
  const d = S.gdpD, P = h.gdpParts; let imp = 0;
  for (const x of liveHouses()) if (x.occ >= 0 && x.occ === x.ownerC) imp += S.mkt.rent * rentF(x) / 30;
  const parts = { ...d, imp: Math.round(imp) }; let tot = 0;
  for (const k in P) { P[k].push(Math.round(parts[k])); tot += Math.round(parts[k]); }
  h.gdp.push(tot); h.gdpReal.push(tot * 100 / cpiOr100(h, h.gdp.length - 1)); S.gdpD = gdpZero();
  const i = h.gdp.length - 1;
  if (i === CPI_WIN) for (let j = 1; j < i; j++) h.gdpReal[j] = h.gdp[j] * 100 / cpiOr100(h, j);   // the CPI was just filled in back to day 1
}
// Yearly rate at day i: the last 30 days (fewer at the start; day 0 has no spending) × 365 ÷ days, in dollars; pc: per person alive.
function gdpYear(arr, i, pc) {
  const j0 = Math.max(1, i - 29); if (i < 1) return null;
  let s = 0; for (let j = j0; j <= i; j++) s += pc ? arr[j] / Math.max(1, S.hist.pop[j]) : arr[j];
  return s / (i - j0 + 1) * 365 / 100;
}
// Share of the day-0 basket's cost held by each good (and rent): what the index weights come to.
function cpiWeights() {
  const h = S.hist, q = S.cpiQ; if (!q) return null;
  const w = {}; let t = 0;
  for (const k of [...CPI_GOODS, "rent"]) { w[k] = q[k] * cpiSeries(h, k)[0]; t += w[k]; }
  for (const k in w) w[k] /= t;
  return w;
}
// Inflation over the past year, in percent (null until a year of index exists).
function inflation(i) { const c = S.hist.cpi; return i >= 365 && c[i] != null && c[i - 365] != null ? (c[i] / c[i - 365] - 1) * 100 : null; }

function workerCounts() { const a = new Array(NG).fill(0); for (const c of S.cit) if (c.job >= 0) a[indOf(c)]++; return a; }
function topWant(c) {
  let best = -1, bv = 0;
  for (let g = 0; g < NG; g++) { const v = c.want[g] * IND[g].w; if (c.want[g] >= BUY_AT && v > bv) { bv = v; best = g; } }
  return best < 0 ? null : IND[best].wantLabel || IND[best].good;
}
