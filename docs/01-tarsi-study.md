# 1. How Tarsi works, from public material

Studied in December 2026 from the [App Store listing](https://apps.apple.com/ph/app/tarsi-budget-tracker/id6760278399), the [Google Play listing](https://play.google.com/store/apps/details?id=com.tarsi.app), and [tarsi.cloud](https://www.tarsi.cloud/) (features, pricing, guide, cloud, roadmap and support pages, screenshots and demo video). The app was not installed, decompiled or signed in to. No Tarsi code or artwork is in this repository.

Every claim carries one of these marks:

- **[O]** observed in a public screenshot, video or page
- **[I]** inferred from what is visible, and possibly wrong
- **[U]** not visible in public material

## Product snapshot

| Item | Finding |
|---|---|
| Maker | Bryl Kezter Lim, independent developer [O] |
| Platforms | iPhone, iPad, Apple Watch, Android, and a web app for Cloud users [O] |
| Ratings | App Store 4.5 from 501 ratings; Google Play 4.4 from about 320 reviews, 5K+ downloads [O] |
| Free plan | Up to 2 accounts, 1 category budget, this month and last month of history, no sign-up [O] |
| Paid | Pro with Cloud ₱199 a month or ₱1,999 a year; lifetime ₱1,999 without Cloud; Cloud add-on ₱149 a month or ₱1,290 a year [O] |
| Praise in reviews | Speed, clean look, responsive developer [O] |
| Complaints in reviews | A lot to learn, some Android layout problems, chat unclear at first [O] |
| Likely stack | React Native and RevenueCat, according to a third-party profile that was seen only in search results [I] |

## Navigation map

A floating pill bar holds Home, Wallet, Plan and History. A separate round **+** opens Add entry [O]. The bar shrinks to one icon while Wallet scrolls [O]. Detail pages push over the tabs, and entry forms rise as sheets [O]. The demo shows screens blurring and fading into place [O].

```
Home ─ quick actions ─ Budgets, Goals, Debt, Planned, Installments, Chat, More
Wallet ─ account detail ─ transfer / add expense / edit / delete
     └ forecast, statistics
Plan ─ budgets, goals, debt, money owed, planned, installments, investments, travel, tags, tools
History ─ search, calendar, filter ─ entry menu
 +   ─ add expense or income
```

## Screen by screen

### Onboarding and sign-in
| Aspect | Detail |
|---|---|
| Purpose | Start without an account; sign in only for Cloud [O, from pricing and Cloud pages] |
| Components, inputs, actions | [U]. The guide's first lesson is "add an account", so naming a wallet and entering a balance is probably the first real task [I] |
| Navigation and transitions | Ends on Home [I] |
| Data shown | None [I] |
| Empty, loading, error | [U] |

### Home
| Aspect | Detail |
|---|---|
| Purpose | Answer "how am I doing, and what needs me today?" |
| Components | Streak flame, date in capitals, greeting by name, mascot with a speech bubble on a scenic banner, quick actions row, category donut, Today / This month card, payday countdown, payments due, upcoming items, budgets [O] |
| Buttons and actions | Bell, people and gear at the top right; pencil to edit quick actions; "Tap to view breakdown"; Day / Week / Month switch; Manage budgets [O] |
| Inputs | None [O] |
| Data shown | Income and spending for the range, spending by category, days to payday with amount, payment count and total due, per-item status such as "3 days left" or a red "5 days overdue", amount left per budget [O] |
| Navigation | Cards lead to their full screens [O for breakdown, I for the rest] |
| States | The mascot's message changes with the data, for example when a budget is exceeded [O]. Empty, loading and error states [U] |
| Interactions and transitions | Vertical scroll, horizontal quick actions, blur and fade in [O] |

### Wallet
| Aspect | Detail |
|---|---|
| Purpose | See and manage every balance |
| Components | Net worth card with percent change, insight card, 7-day balance bars, type chips, account groups with subtotals, two-column coloured cards [O] |
| Buttons and actions | Hide-balance eye, All / Assets / Liabilities, "Forecast cashflow", type chips, grid or list view, collapse a group, add account, card menu [O] |
| Inputs | None on the list; the add form is [U] beyond name, type and balance shown in the guide |
| Data shown | Balance, currency, interest rate; for credit cards, used amount, percent used, amount left and due day; for loans, amount owed, payment and next due date [O] |
| Navigation | Card opens account detail [O] |
| States | Negative subtotals are red [O]. Empty, loading and error [U] |
| Interactions | Press and hold a card to reorder it; the tab bar shrinks on scroll [O] |

### Account detail
| Aspect | Detail |
|---|---|
| Purpose | One account's balance and history |
| Components | Large coloured card, goals chip, entries grouped by day [O] |
| Buttons and actions | Transfer, Add expense, edit, delete [O] |
| Inputs | None; actions open forms [O] |
| Data shown | Balance, note, category, amount, time [O] |
| Navigation and transitions | Pushed from Wallet, with a back control [O] |
| States | Delete probably asks for confirmation [I]; others [U] |

### Add entry
| Aspect | Detail |
|---|---|
| Purpose | Record money in or out within seconds |
| Components | Sheet with a close button, red Expense / Income switch, large amount, note, category chips, keypad, sticky footer [O] |
| Buttons and actions | Tag, currency, "+ Add" category, Split this bill, account picker, Save expense [O] |
| Inputs | Amount through a calculator keypad (÷ × − + % 00 .), note, category, optional cashback, date and time [O] |
| Data shown | Some category chips carry a ring and "₱220/₱500", so budget impact shows before saving [O] |
| Navigation | Opens from **+** and account detail; closes to where you were [O, I] |
| States | Save label follows the type [O]; validation messages [U] |
| Interactions | Receipt scan, Siri, Back Tap, Action Button, shake to undo [O, from feature pages] |

### Chat
| Aspect | Detail |
|---|---|
| Purpose | Log by typing or speaking a sentence |
| Components | Greeting, green user bubbles, "LOGGED" chip, result cards [O] |
| Buttons and actions | Microphone, send, Cancel on a result [O] |
| Inputs | Free text over several lines: "Starbucks 250", "Salary 30k", "Transfer 40k from my BDO account to my BPI savings account" [O] |
| Data shown | How many entries were logged, and each one [O] |
| Navigation | From Home quick actions [O] |
| States | Unreadable input [U]; reviewers found it confusing at first [O] |

### Plan
| Aspect | Detail |
|---|---|
| Purpose | One doorway to everything that looks ahead |
| Components | Rows with live counts ("11 active", "9 recurring, 0 one-time") and tiles [O] |
| Buttons and actions | Category budgets, personal goals, debt, money owed to you, planned payments, installments, investments, travel, tags, tools, overview; notes, stats and coach icons on top [O] |
| Inputs | None [O] |
| States and transitions | Counts at zero [O]; loading and errors [U]; rows push a page [O] |

### Budgets
| Aspect | Detail |
|---|---|
| Purpose | Cap spending per category |
| Components and data | Progress bars and "₱1,701 left this month" [O] |
| Buttons and inputs | Manage, add; category, limit and period [O from the guide, fields I] |
| States | Warns before you overspend [O from the guide]; over-limit wording on Home [O]; empty [U] |

### Planned payments and installments
| Aspect | Detail |
|---|---|
| Purpose | Never miss a due date |
| Components and data | Date tiles, count, total due, days left or overdue [O] |
| Buttons and inputs | Add recurring or one-time item with amount, account and schedule [O from the guide, fields I] |
| States | Overdue shown as a red chip [O]; others [U] |

### Goals
| Aspect | Detail |
|---|---|
| Purpose | "Save for what matters" [O] |
| Components and data | Total saved, active / completed / targeted counts, a ring for each goal, linked money moves [O] |
| Buttons and inputs | New goal; name, target and date [O, fields I] |
| States | Completed goals are counted separately [O]; others [U] |

### Debt and money owed to you
| Aspect | Detail |
|---|---|
| Purpose | Track borrowing in both directions |
| Components and data | Outstanding or still to collect, progress, open / collected / original tiles [O] |
| Buttons and inputs | New debt, New entry; person, amount and date [O, fields I] |
| States | Progress to settled [O]; others [U] |

### History
| Aspect | Detail |
|---|---|
| Purpose | Find and fix any entry |
| Components and data | Collapsible days with red spent and green income pills, timeline dots, time, category tile, note, amount, account chip [O] |
| Buttons and actions | Search, calendar, filter, a menu on each entry; edit and delete on transfers [O] |
| Inputs | Search text and filters [O] |
| States | No results [U] |
| Interactions | Tap a day to collapse it [O] |

### Statistics and forecast
| Aspect | Detail |
|---|---|
| Purpose | Explain the past and project the near future |
| Components and data | Net worth trend with a custom range; spent, income, net flow and transaction tiles; category donut with amounts; 7-day bars; expected against actual inflow and outflow; projected curve and timeline [O] |
| Buttons and inputs | Range picker [O] |
| Also | Categories or tags view, and comparison with the previous period [O, from release notes] |
| States | Not enough history [U] |

### Settings, notes, tools and extras
| Aspect | Detail |
|---|---|
| Purpose | Preferences, data and side tools |
| Components and data | Backups on the device each day, CSV and JSON export, light and dark themes, several profiles, widgets, shared accounts, mascot outfits, streak badges [O from feature pages and release notes] |
| Tools | Currency exchange, invoice generator, tax calculator, notes, shopping list, warranty tracker, bill split [O] |
| States | Notes has a warm empty state: "Your money notes live here" [O]; the settings screen itself is [U] |

## User journeys

| Journey | Steps in Tarsi | Steps in Chirp |
|---|---|---|
| First use | Install, start free, add an account, log an entry [O from the guide]; exact screens [U] | Welcome, name and currency, balances, optional limit, Home. Or tap once for sample data |
| Creating an account | Only needed for Cloud [O] | None. Data stays on the device, with an optional phone lock |
| Initial budget | Plan, Category budgets, add [O] | Last onboarding step, or Budgets with a suggested limit from your 3-month average |
| Adding income | **+**, Income, amount, category, account, save [O] | Same, or type `salary 30k` |
| Recording an expense | **+**, amount, category, save [O]; or chat, scan or Siri [O] | **+**, amount, category, save; repeat a recent entry with one tap; or type several lines |
| Editing or deleting | History, entry menu, edit or delete [O]; shake to undo [O] | Tap the entry anywhere. Delete asks first, then offers Undo |
| Spending breakdown | Home donut, "Tap to view breakdown" [O] | Home donut, Reports, tap a category to see its entries |
| Monitoring budgets | Home bars, chip rings, mascot message [O] | Home shows the safe daily amount; the save message says what is left |
| Reports | Plan, stats icon [O] | Reports by month, quarter or year, with fair comparison and CSV |
| Settings | Gear on Home [O]; contents [U] | Theme, week start, warning level, lock, rates, backup, restore, erase |

## Small details worth learning from

1. **Budget impact appears where the decision is made**, on the category chip. Chirp shows the full budget line as soon as a category is picked.
2. **Sums happen in the amount field**, so a shared bill needs no other app.
3. **Status is a sentence, not a number.** "₱1,701 left this month" needs no working out.
4. **Late items count in days**, which makes urgency obvious.
5. **Credit cards show what is left to use**, not only what is owed.
6. **The add button is always in thumb reach** and stands apart from navigation.
7. **The mascot carries one message**, tied to real data, so it stays useful.
8. **No sign-up wall** before the first entry.
9. **Rows show live counts**, so Plan is a status page as well as a menu.
