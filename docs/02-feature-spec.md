# 2. Feature specification

Priorities: **P0** the app is not useful without it, **P1** needed to compete, **P2** later. Every P0 and P1 feature below is built unless marked otherwise.

## P0

### Accounts (wallets)
- **What and why:** Cash, e-wallet, bank, savings, credit card, loan and investment accounts, so balances match real life.
- **How people use it:** Accounts tab, **+**; tap a card for detail; reorder, edit or archive.
- **Inputs:** Name, type, currency, balance now. Optional credit limit, due day, color. A rate if the currency is not the main one.
- **Outputs:** Balance, available credit, net worth, 12-week trend.
- **Rules:** Balance is always calculated from the opening amount and entries. Editing the balance adjusts the opening amount and is not income. Credit cards and loans are held as negative balances.
- **Depends on:** Exchange rates.
- **Edge cases:** Archiving needs a zero balance and no planned item. Currency is locked after the first entry.
- **Validation:** Name 1 to 40 characters; limit above zero; due day 1 to 31; rate above zero.

### Entries: expense, income, transfer
- **What and why:** The record everything else is built on.
- **How people use it:** **+**, keypad with sums, category, save. Tap any entry to edit. "Save, add more" keeps the form open.
- **Inputs:** Amount, type, account, date and time. Optional category and note. Transfers need a second account, and the received amount if currencies differ.
- **Outputs:** Updated balances, budgets and reports, and a message with what is left in the budget.
- **Rules:** Transfers are never income or spending. The exchange rate is stored with the entry. Delete can be undone.
- **Depends on:** Accounts, categories.
- **Edge cases:** Archived account or category on an old entry; changing type; cross-currency transfer; restoring an entry whose account is now archived.
- **Validation:** Amount above zero and within the safe limit; two different accounts; a real date, no more than a day ahead; note up to 200 characters.

### Categories
- **What and why:** Give spending meaning.
- **How people use it:** Settings or the New chip on the entry form.
- **Inputs:** Name, icon, color, optional parent.
- **Outputs:** Breakdown and budgets.
- **Rules:** One level of subcategories, which count toward the parent. Archived categories stay on old entries.
- **Depends on:** Nothing.
- **Edge cases:** A category used by an active budget or planned item cannot be archived.
- **Validation:** Name 1 to 30 characters, unique within income or spending, ignoring letter case.

### Budgets
- **What and why:** Turn a limit into a decision for today.
- **How people use it:** Set at onboarding or in Budgets.
- **Inputs:** Category or all spending, limit, period (week, 2 weeks, month, year), start date, carry over.
- **Outputs:** Spent, left, percent, state, safe amount per day, past periods.
- **Rules:** One budget per category and one overall. Changing a limit does not rewrite past periods. Only unspent money carries over.
- **Depends on:** Entries, categories, rates.
- **Edge cases:** Payday-to-payday months, start on the 31st, edits to last month.
- **Validation:** Limit above zero; start date valid; no duplicate.

### Home, history and reports
- **What and why:** See the state of things, find entries, understand trends.
- **How people use it:** Switch Today / Week / Month; search everything; filter by type, account, category or month.
- **Inputs:** Range, search text, filters.
- **Outputs:** Totals, category shares, daily and monthly charts, net worth, comparison.
- **Rules:** A partly finished period is compared with the same number of days before it.
- **Depends on:** Entries.
- **Edge cases:** No earlier data gives no percentage; shares always add to 100.
- **Validation:** Search treats % and _ as plain text.

### Data safety
- **What and why:** People will not trust a money app that can lose data.
- **How people use it:** Settings: backup, restore, CSV, erase.
- **Inputs:** A backup file, or the word ERASE.
- **Outputs:** One JSON file or a CSV.
- **Rules:** Restore is all or nothing. The phone app keeps 7 daily copies.
- **Depends on:** Database.
- **Edge cases:** Damaged file, file from a newer version, spreadsheet formulas in notes.
- **Validation:** Structure, version, and links between records are checked before the old data is replaced.

## P1

### Planned items (bills, subscriptions, income)
- **What and why:** See what is due and stop paying late.
- **How people use it:** Mark as paid, skip, undo, or let Chirp add it automatically.
- **Inputs:** Name, kind, amount, account, category, first date, repeat, optional end.
- **Outputs:** Due list, 30-day totals, forecast.
- **Rules:** Each date can be handled once. Dates in the past only set the pattern. The 31st moves to the end of shorter months and returns.
- **Depends on:** Accounts, categories.
- **Edge cases:** Double tap, app closed for months, deleted automatic entry.
- **Validation:** Amount above zero, repeat 1 to 99, end not before start.

### Forecast and "Can I afford it?"
- **What and why:** Answer the question people actually have before buying.
- **How people use it:** Pick 30, 60 or 90 days; type a price.
- **Inputs:** Range, price.
- **Outputs:** Lowest balance and its date, closing balance, a yes or no with the reason.
- **Rules:** Only cash, e-wallet, bank and savings, and only planned items. The screen says so.
- **Depends on:** Planned items, accounts.
- **Edge cases:** Overdue items count today.
- **Validation:** Price above zero.

### Quick entry
- **What and why:** Faster than any form, and works offline.
- **How people use it:** Hold **+**, or the speech icon. One entry per line.
- **Inputs:** Text such as `groceries 1,450 yesterday`.
- **Outputs:** A preview to correct, then all entries saved together.
- **Rules:** Nothing is saved until confirmed. Unclear lines block saving and say why. Past notes teach categories.
- **Depends on:** Accounts, categories, history.
- **Edge cases:** Two amounts, unknown account, transfers in any order.
- **Validation:** Same as entries.

### Goals
- **What and why:** Give savings a purpose.
- **Inputs and use:** Name, target, optional date; add or take out.
- **Outputs:** Percent, amount needed each month.
- **Rules:** A goal labels money and does not move it.
- **Depends on:** Main currency. **Edge cases:** target passed, date passed. **Validation:** cannot take out more than is saved.

### Debts, both directions
- **What and why:** Remember who owes what.
- **Inputs and use:** Person, amount, optional due date; record payments, with or without an account.
- **Outputs:** Left to pay or collect, progress.
- **Rules:** Payments can move a balance but are never spending or income. The unpaid part is not in net worth.
- **Depends on:** Accounts. **Edge cases:** payment deleted then restored. **Validation:** cannot pay more than is left.

### Privacy and preferences
- **What and why:** Money is personal.
- **Inputs and use:** Hide amounts, phone lock, theme, week start, warning level.
- **Rules:** The lock uses the phone's own face, fingerprint or passcode check. Chirp has no password of its own.
- **Depends on:** Phone settings. **Edge cases:** no screen lock set up. **Validation:** you must unlock to change the setting.

### Multiple currencies
- **What and why:** Travel and foreign income.
- **Inputs and use:** You type the rate, so it works offline.
- **Rules:** Old entries keep their rate. Balances use the latest one.
- **Depends on:** Accounts. **Edge cases:** currencies with 0 or 3 decimal places. **Validation:** rate above zero.

## P2, not built

| Feature | Why it waits |
|---|---|
| Reminders outside the app | Needs testing on real phones; due items show on Home for now |
| Cloud sync and web sign-in | Needs a server, accounts and end-to-end encryption; the data model is ready for it |
| Receipt scanning | Needs on-device text recognition on real phones |
| Home screen widgets, watch app | Native work for each platform |
| CSV import | Useful for people who switch from another app |
| Bill splitting, travel, tags, investment prices | Broadens the app before the core is proven |
| Paid plan | No billing exists, so there is no entitlement record |
