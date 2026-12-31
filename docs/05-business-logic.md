# 5. Business logic

Code: [`src/core`](../src/core) (pure functions) and [`src/db/repo.ts`](../src/db/repo.ts) (rules that need data).

## Precision

- Amounts are whole numbers of the smallest unit. `₱165.50` is `16550`. JavaScript decimals are never used for money.
- Typed text is parsed character by character. Too many decimal places is an error, not a silent rounding.
- Products and ratios use BigInt and round once, half away from zero.
- Anything beyond 9 quadrillion smallest units is refused.

## Formulas

Only entries that are not deleted count. Reports use `base_minor`, the amount in the main currency at the rate saved with the entry.

| Result | Formula |
|---|---|
| Account balance | opening + income + debt in + transfers in − expenses − debt out − transfers out |
| Net worth | Σ account balance × latest saved rate |
| Total income, total expenses | Σ entries of that type in range |
| Net balance (kept) | income − expenses |
| Daily, monthly, category spending | expenses grouped by local day, month, or top-level category |
| Category share | category ÷ total, adjusted so shares add to exactly 100% |
| Budget allocated | limit for that period + amount carried over |
| Budget spent | expenses in the period, including subcategories |
| Budget remaining | allocated − spent |
| Budget percent | ⌊spent ÷ allocated × 100⌋, so 99.9% never shows as 100% |
| Budget state | over if remaining < 0; reached if 0; near if percent ≥ warning level; otherwise fine |
| Safe to spend each day | ⌊remaining ÷ days left, counting today⌋, never below 0 |
| Carry over | max(0, limit + carried − spent), period by period |
| Change | (now − before) ÷ \|before\|, or no figure when before is 0 |
| Average per day | expenses ÷ days so far in the period |
| Forecast | cash, e-wallet, bank and savings balances + planned items, day by day |
| Can I afford it | lowest forecast balance − price ≥ 0 |
| Goal amount per month | ⌈(target − saved) ÷ months left⌉ |
| Debt left | principal − payments |

## Time

- An entry stores the exact UTC moment, the local calendar day, and the time difference in force.
- Grouping uses the stored local day. Lunch on 3 March stays on 3 March after you fly somewhere else.
- "Today" refreshes when the app returns to the foreground and when midnight passes.
- Day arithmetic uses calendar dates, so clock changes cannot shift a day.

## Edits and deletes

- Balances, budgets and reports are calculated from entries, so an edit is correct everywhere at once.
- An edited entry keeps its saved rate unless it moves to another account.
- Restoring checks the rules again. A debt payment cannot be restored if the debt has since been paid another way.

## Recurring items

- Dates are always counted from the first date, so the 31st gives 28 February, then 31 March.
- Each rule and date can be handled once. The database enforces it, so a double tap or a restart cannot add a second entry.
- After a long break, automatic items catch up with one entry for each missed date.
- Deleting an entry that was added automatically does not bring it back.
- Creating or changing a rule never adds entries for past dates.

## Assumptions

1. Transfers and debt payments are not income or spending.
2. Unpaid debts are shown separately and are not in net worth.
3. Goals label money. They do not change balances.
4. Overspending is not carried into the next period.
5. The forecast's headline is planned money in minus planned money out. Items recorded today still count, and the balance it starts from is the one before them. The forecast leaves out everyday spending, and the screen says so.
6. Entries can be dated up to one day ahead, to allow for time zones.
7. Net worth history uses today's rates.
