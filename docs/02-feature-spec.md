# 2. Feature specification

Priorities: **P0** the app is not useful without it, **P1** needed to compete, **P2** later. Every P0 and P1 feature is built. No P2 feature is.

## P0

### Accounts (wallets)
- **What it does:** Holds cash, e-wallet, bank, savings, credit card, loan and investment accounts.
- **Why it exists:** Totals only help if they match real life.
- **How people use it:** Accounts tab, **+**; tap a card for detail; hold and drag to rearrange; switch between grid and list; use the card's options to add an entry, edit or archive.
- **Required inputs:** Name, type, currency, balance now. Optional credit limit, due day, maintaining balance, QR picture, color. A rate if the currency is not the main one.
- **Expected outputs:** Balance, spendable amount, available credit, net worth, 12-week trend.
- **Business rules:** Balance is always calculated from the opening amount and entries. Editing the balance adjusts the opening amount and is not income. Credit cards and loans are held as negative balances. Spendable is the balance minus the maintaining balance, never below zero. Deleting an account removes its entries and planned items for good; other accounts keep their balances.
- **Data dependencies:** Exchange rates.
- **Edge cases:** Archiving needs a zero balance and no planned item. Currency is locked after the first entry.
- **Validation:** Name 1 to 40 characters; limit above zero; due day 1 to 31; rate above zero.

### Entries: expense, income, transfer
- **What it does:** Records money in, money out, and moves between accounts.
- **Why it exists:** Everything else is calculated from these records.
- **How people use it:** **+**, keypad with sums, category, save. Tap any entry to edit. "Save, add more" keeps the form open.
- **Required inputs:** Amount, type, account, date and time. Optional category and note. Transfers need a second account, and the received amount if currencies differ.
- **Expected outputs:** Updated balances, budgets and reports, and a message with what is left in the budget.
- **Business rules:** Transfers are never income or spending. The exchange rate is stored with the entry. Delete can be undone.
- **Data dependencies:** Accounts, categories.
- **Edge cases:** Archived account or category on an old entry; changing type; cross-currency transfer; restoring an entry whose account is now archived.
- **Validation:** Amount above zero and within the safe limit; two different accounts; a real date, no more than a day ahead; note up to 200 characters.

### Categories
- **What it does:** Sorts entries into groups and subgroups.
- **Why it exists:** A total means little until you know what it went on.
- **How people use it:** Settings or the New chip on the entry form.
- **Required inputs:** Name, icon, color, optional parent.
- **Expected outputs:** Breakdown and budgets.
- **Business rules:** One level of subcategories, which count toward the parent. Archived categories stay on old entries.
- **Data dependencies:** Nothing.
- **Edge cases:** A category used by an active budget or planned item cannot be archived.
- **Validation:** Name 1 to 30 characters, unique within income or spending, ignoring letter case.

### Budgets
- **What it does:** Sets a limit and tracks what is left.
- **Why it exists:** It turns a monthly limit into a decision for today.
- **How people use it:** Set at onboarding or in Budgets.
- **Required inputs:** Category or all spending, limit, period (week, 2 weeks, month, year), start date, carry over.
- **Expected outputs:** Spent, left, percent, state, safe amount per day, past periods.
- **Business rules:** One budget per category and one overall. Changing a limit does not rewrite past periods. Only unspent money carries over.
- **Data dependencies:** Entries, categories, rates.
- **Edge cases:** Payday-to-payday months, start on the 31st, edits to last month.
- **Validation:** Limit above zero; start date valid; no duplicate.

### Home, history and reports
- **What it does:** Summarizes the present, lists the past, and charts trends.
- **Why it exists:** People need the answer first and the detail second.
- **How people use it:** Switch Today / Week / Month; search everything; filter by type, account, category or month.
- **Required inputs:** Range, search text, filters.
- **Expected outputs:** Totals, category shares, daily and monthly charts, net worth, comparison.
- **Business rules:** A partly finished period is compared with the same number of days before it.
- **Data dependencies:** Entries.
- **Edge cases:** No earlier data gives no percentage; shares always add to 100.
- **Validation:** Search treats % and _ as plain text.

### Data safety
- **What it does:** Backs up, restores, exports and erases everything.
- **Why it exists:** People will not trust a money app that can lose data.
- **How people use it:** Settings: backup, restore, CSV, erase.
- **Required inputs:** A backup file, or the word ERASE.
- **Expected outputs:** One JSON file or a CSV.
- **Business rules:** Restore is all or nothing. The phone app keeps 7 daily copies.
- **Data dependencies:** Database.
- **Edge cases:** Damaged file, file from a newer version, spreadsheet formulas in notes.
- **Validation:** Structure, version, and links between records are checked before the old data is replaced.

## P1

### Planned items (bills, subscriptions, income)
- **What it does:** Lists bills, subscriptions and income before they happen.
- **Why it exists:** It prevents late payments and feeds the forecast.
- **How people use it:** Mark as paid, skip, undo, or let Chirp add it automatically.
- **Required inputs:** Name, kind, amount, account, category, first date, repeat, optional end.
- **Expected outputs:** Due list, 30-day totals, forecast.
- **Business rules:** Each date can be handled once. Dates in the past only set the pattern. The 31st moves to the end of shorter months and returns.
- **Data dependencies:** Accounts, categories.
- **Edge cases:** Double tap, app closed for months, deleted automatic entry.
- **Validation:** Amount above zero, repeat 1 to 99, end not before start.

### Forecast and "Can I afford it?"
- **What it does:** Projects the balance and tests a price against it.
- **Why it exists:** It answers the question people have before buying.
- **How people use it:** Pick 30, 60 or 90 days; type a price.
- **Required inputs:** Range, price.
- **Expected outputs:** Lowest balance and its date, closing balance, a yes or no with the reason.
- **Business rules:** Only cash, e-wallet, bank and savings, and only planned items. The screen says so.
- **Data dependencies:** Planned items, accounts.
- **Edge cases:** Overdue items count today.
- **Validation:** Price above zero.

### Quick entry
- **What it does:** Turns typed lines into entries.
- **Why it exists:** It is faster than a form and works offline.
- **How people use it:** Hold **+**, or the speech icon. One entry per line.
- **Required inputs:** Text such as `groceries 1,450 yesterday`.
- **Expected outputs:** A preview to correct, then all entries saved together.
- **Business rules:** Nothing is saved until confirmed. Unclear lines block saving and say why. Past notes teach categories.
- **Data dependencies:** Accounts, categories, history.
- **Edge cases:** Two amounts, unknown account, transfers in any order.
- **Validation:** Same as entries.

### Goals
- **What it does:** Tracks saving toward a target.
- **Why it exists:** Money with a name is easier to keep.
- **How people use it:** Create a goal, then add or take out amounts.
- **Required inputs:** Name and target. The target date is optional.
- **Expected outputs:** Percent saved, amount left, amount needed each month.
- **Business rules:** A goal labels money and does not move it between accounts.
- **Data dependencies:** Main currency, goal entries.
- **Edge cases:** Target already passed, date already passed, goal made smaller than what is saved.
- **Validation:** Name 1 to 40 characters, target above zero, cannot take out more than is saved.

### Debts, both directions
- **What it does:** Tracks money you owe and money owed to you.
- **Why it exists:** Informal loans are easy to forget.
- **How people use it:** Add a person and amount, then record payments with or without an account.
- **Required inputs:** Direction, person, amount. Due date and note are optional.
- **Expected outputs:** Amount left, progress, payment list.
- **Business rules:** Payments can move a balance but are never spending or income. The unpaid part is not in net worth.
- **Data dependencies:** Accounts, entries.
- **Edge cases:** A payment deleted and then restored, an account in another currency.
- **Validation:** Amount above zero, payment not more than is left, direction locked after a payment.

### Privacy and preferences
- **What it does:** Hides amounts, locks the app, and sets theme, week start and warning level.
- **Why it exists:** Money is personal and phones are shared.
- **How people use it:** Eye button on Home, or Settings.
- **Required inputs:** A choice for each setting.
- **Expected outputs:** Covered amounts, a locked screen, a changed look.
- **Business rules:** The lock uses the phone's own face, fingerprint or passcode check. Chirp has no password.
- **Data dependencies:** Preferences, phone security.
- **Edge cases:** No screen lock on the phone, or the browser version, where the lock is unavailable.
- **Validation:** The person must unlock to turn the lock on or off.

### Mascot
- **What it does:** Dresses the mascot in a hat, glasses and something around the neck, and changes the background it rests on.
- **Why it exists:** An app that feels like yours is easier to open every day.
- **How people use it:** Tap the mascot on Home or Accounts, or go to Settings, Mascot.
- **Required inputs:** None. Every choice has a None or a default.
- **Expected outputs:** The same outfit and background on Home and Accounts, with the outfit everywhere else the mascot appears.
- **Business rules:** Choices save at once. One item per place. "Back to the original look" clears them all.
- **Data dependencies:** Preferences.
- **Edge cases:** Dark theme, narrow phones, a saved item that a later version removes.
- **Validation:** An unknown item or background falls back to the original look.

### Multiple currencies
- **What it does:** Lets each account use its own currency.
- **Why it exists:** Travel, remote work and foreign savings.
- **How people use it:** Choose a currency for an account and type its rate.
- **Required inputs:** Currency and rate to the main currency.
- **Expected outputs:** Totals in the main currency, and both sides of a transfer.
- **Business rules:** Old entries keep their rate. Balances use the latest one.
- **Data dependencies:** Accounts, exchange rates.
- **Edge cases:** Currencies with 0 or 3 decimal places, a rate that changes later.
- **Validation:** Rate above zero, currency locked after the first entry.

## P2, designed but not built

Each needs work that could not be proven here, such as real phones, a server or an outside service.

### Reminders outside the app
- **What it does:** Sends a phone notification for due items and budgets near their limit.
- **Why it exists:** People forget to open the app.
- **How people use it:** Turn on for each kind, choose a time.
- **Required inputs:** Permission, time of day, days ahead.
- **Expected outputs:** A notification that opens the item.
- **Business rules:** At most one for each item and date. Amounts are left out when hidden.
- **Data dependencies:** Planned items, budgets, preferences.
- **Edge cases:** Permission refused, time zone change, item paid before the reminder.
- **Validation:** Time is valid, days ahead 0 to 14.

### Cloud sync and web sign-in
- **What it does:** Keeps several devices the same.
- **Why it exists:** Lost phones, and people with a tablet or laptop.
- **How people use it:** Sign in, choose what to do with data already on the device.
- **Required inputs:** Email or provider sign-in, recovery key.
- **Expected outputs:** The same data on every device, and time of last sync.
- **Business rules:** Data is encrypted before it leaves. The latest edit of a record wins, and deletes win over edits.
- **Data dependencies:** Every table, a server, a sign-in provider.
- **Edge cases:** Two offline edits, a clock that is wrong, a lost recovery key.
- **Validation:** Links between records are checked before merging, and versions must match.

### Receipt scanning
- **What it does:** Reads the total, date and shop from a photo.
- **Why it exists:** Faster for long receipts.
- **How people use it:** Take a photo, check the result, save.
- **Required inputs:** A photo or image.
- **Expected outputs:** A filled-in entry to confirm.
- **Business rules:** Read on the device. Nothing is saved until confirmed.
- **Data dependencies:** Camera, entries, categories.
- **Edge cases:** Blurred photo, several totals, another currency.
- **Validation:** Same as entries, and an unclear total is left blank.

### Widgets and watch app
- **What it does:** Shows the safe daily amount and opens quick entry.
- **Why it exists:** The answer without opening the app.
- **How people use it:** Add a widget, choose a budget.
- **Required inputs:** Which budget to show.
- **Expected outputs:** Amount left, updated after each entry.
- **Business rules:** Follows Hide amounts and the app lock.
- **Data dependencies:** Budgets, preferences, native code.
- **Edge cases:** No budget, budget deleted, stale data after midnight.
- **Validation:** The chosen budget must still exist.

### CSV and statement import
- **What it does:** Brings in entries from a bank or another app.
- **Why it exists:** People will not retype their history.
- **How people use it:** Choose a file, match its columns, review, import.
- **Required inputs:** CSV file, account, date and number format.
- **Expected outputs:** Number added, skipped and refused, with reasons.
- **Business rules:** All or nothing. Likely duplicates are skipped by default.
- **Data dependencies:** Accounts, categories, entries.
- **Edge cases:** 1,234.56 against 1.234,56, day and month order, same purchase twice.
- **Validation:** Every row needs a date and amount. The file has a size limit.

### Bill splitting
- **What it does:** Divides one payment among people.
- **Why it exists:** Shared meals and rent.
- **How people use it:** Choose Split on an expense, pick people and shares.
- **Required inputs:** Total, people, share type.
- **Expected outputs:** Your share as spending, and the rest as money owed to you.
- **Business rules:** Shares add up exactly to the total. Leftover centavos go to the payer.
- **Data dependencies:** Entries, debts.
- **Edge cases:** Uneven split, someone pays part, expense edited later.
- **Validation:** At least two people, no negative share, sum equals the total.

### Tags and trips
- **What it does:** Groups entries across categories.
- **Why it exists:** "What did the Baguio trip cost?".
- **How people use it:** Add tags on the entry form, then filter reports.
- **Required inputs:** Tag name. Dates are optional for a trip.
- **Expected outputs:** Total and categories for each tag.
- **Business rules:** An entry with two tags counts once in a combined total.
- **Data dependencies:** Entries, a new link table.
- **Edge cases:** Renamed or merged tags, deleted tag.
- **Validation:** Name 1 to 30 characters, unique.

### Investment prices
- **What it does:** Updates the value of holdings.
- **Why it exists:** Manual values go out of date.
- **How people use it:** Add a holding and quantity.
- **Required inputs:** Symbol, quantity, currency.
- **Expected outputs:** Current value and change since bought.
- **Business rules:** A price change is not income. The time of each price is shown.
- **Data dependencies:** Investment accounts, a price service.
- **Edge cases:** No connection, market closed, stock not covered.
- **Validation:** Quantity above zero, symbol found.

### Learned suggestions
- **What it does:** Spots unusual spending and offers a new limit or planned item.
- **Why it exists:** Turns history into a next step.
- **How people use it:** Accept or dismiss a suggestion.
- **Required inputs:** At least three months of entries.
- **Expected outputs:** One suggestion at a time, with the numbers behind it.
- **Business rules:** Calculated on the device. A dismissed suggestion does not return for 60 days.
- **Data dependencies:** Entries, budgets, planned items.
- **Edge cases:** Irregular income, one large purchase, little history.
- **Validation:** Never changes data without a tap.

### Paid plan
- **What it does:** Funds work that has a running cost, such as sync.
- **Why it exists:** Servers cost money.
- **How people use it:** See the price, buy or restore through the app store.
- **Required inputs:** Store purchase.
- **Expected outputs:** Access to paid features, and the renewal date.
- **Business rules:** Nothing free today becomes paid. Data stays readable and exportable after it ends.
- **Data dependencies:** Store receipts, a new subscription table.
- **Edge cases:** Refund, expired card, offline at renewal, family sharing.
- **Validation:** Receipt checked with the store.
