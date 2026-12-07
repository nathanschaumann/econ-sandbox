# Nathan 2026-12-02: every person, business and bank chooses for itself to maximize its own profit/wellbeing; no fixed formulas.
(line numbers ~ land worktree sim.js)
1. Construction: drop building-cost formula (S.mkt.bld = day-0 cost x CPI over BLD_DAYS ~789-793). Builders price for profit, sensing demand from orders, how long finished homes sit unsold, and comparable sales, tested over months; floor = crew cost. Crew size (BUILD_DAYS/ORDER_DAYS/BUILD_MAX ~2184-2197): hire while one more worker's homes are worth more than their pay. FIRST; land branch blocked on it.
2. DONE 2026-12-02 (land): Business payouts (buffer 10%, BUILD_PAYOUT ~3308-3312): keep cash when worth more inside the business than to owners.
3. DONE 2026-12-02 (land): Home rents (VACANCY ~2018, weekly ask cuts ~2081, rentF start): landlord weighs higher rent vs chance and cost of sitting empty.
4. DONE 2026-12-02 (land): Business rents (bizRentMkt ~1724, 1872, 0.3x floor ~1880): same tradeoff.
5. DONE 2026-12-02 (land): Spending vs saving (CUSHION_DAYS, RET_CUSHION, DRAW, RICH_DAYS ~3184-3189): weigh buying today vs interest from saving and future needs.
6. DONE 2026-12-02 (land): Home asking prices (ASK_START, ASK_CUT, 0.85 floor, 180-day give-up): weigh holding costs and interest vs chance of a better offer.
7. DONE 2026-12-02 (land): Buy vs rent (BUY_VS_RENT, HOME_STOCKS 0.5): compare full cost of owning with renting.
8. DONE 2026-12-02 (land): New-bank capital target CAP_TARGET 12% and BANK_RETAIN (keep legal 8% minimum); new banks' savings rate (SAV_GAP ~2512): use existing banks' profit choice.
9. DONE 2026-12-02 (land): Hiring cap HIRE_CAP 3; undercut steps UC_*: business values each worker's output; job seeker weighs lower wage vs more time without work.
10. DONE 2026-12-02 (land): Pay (HR_STEP/HR_MAX triggers): pay up to the value of one more worker; keep rule that losses don't cut pay directly.
11. DONE 2026-12-02 (land): Stocks (INVEST_SHARE/BUY_SHARE 0.5, 1.3x take-profit, 95% rebalance): weigh expected return vs risk and cash needs.
12. DONE 2026-12-03 (land): Founder saving GOAL_SPEND 0.5: weigh business's expected profit vs spending given up. Startup triggers (LOW_PAY, ENTRY_PAY), BL_DOWN 10%, BL_MONTHS 84, UNDERCUT 5%: anyone compares expected profit with current pay; loan terms chosen and priced.
13. DONE 2026-12-03 (land): Retirement (RETIRE 65, RETIRE_LATE 70, RETIRE_YEARS 5 ~2779-2780): no forced age. From ~60, each year compare this year's pay + bigger later pension/savings vs value of a year of free time (new setting: a year of retirement is worth X% of a year's pay). Check savings+pension last expected remaining life using the sim's death rates. Output declines with age.
14. DONE 2026-12-03 (land): Small: MOVE_CHEAPER/ROOMIER; fixed daily chances of selling a rented home and walking away from a mortgage; HOME_SHARE 35% as renter's own cap (keep as bank lending limit); K_ADJ machine orders; ISSUE_FRAC.
15. ADD-ON 2026-12-03 (land, Nathan): asks start high and come down (homes for sale and to let, each owner picks its own daily cut speed for profit; replaces the starting asks of items 3 and 6), and buyers and renters choose homes by their own taste (household size, commute, condition by wealth, location, size, quality) instead of ask ÷ appraisal; banks still lend on the appraisal. See RULES.md "Selling and letting" (history: HISTORY.md "Asks start high and come down" and "Choosing a home by one's own taste".
Keep births on the Birth rate setting. Already fine: shop prices, research, capWant, existing banks' rates.
Order: construction pricing+crew -> housing (3,4,6,7) -> spending and payouts (2,5) -> the rest (8-14). quick.sh between steps; full.sh + selftest at end of each group.
