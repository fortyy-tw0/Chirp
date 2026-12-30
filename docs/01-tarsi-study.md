# 1. How Tarsi works, from public material

Studied in December 2026 from the [App Store listing](https://apps.apple.com/ph/app/tarsi-budget-tracker/id6760278399), the [Google Play listing](https://play.google.com/store/apps/details?id=com.tarsi.app), and [tarsi.cloud](https://www.tarsi.cloud/) (features, pricing, guide, cloud, roadmap and support pages, screenshots and demo video), plus the version history on the App Store. The app was not installed, decompiled or signed in to. No Tarsi code or artwork is in this repository.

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

### Onboarding

| Field | Detail |
|---|---|
| Screen name | Onboarding |
| Purpose | Get a new person from install to a first account without signing up [O] |
| UI components | Welcome steps, continuous progress bar, gently animated tap hint, green splash screen [O, release notes 2.5.9 and 2.5.3] |
| Buttons and actions | Continue through each step [I]; exact labels [U] |
| Input fields | The first guide lesson is adding an account, so its name, type and balance are probably first [I] |
| Navigation | Forward through steps, ending on Home [I] |
| Data displayed | Progress through the steps [O] |
| Empty state | Not applicable: it is the starting state |
| Loading state | Green splash screen while the app opens [O] |
| Error state | A startup crash on older iOS was fixed in 2.5.3 [O]; messages for bad input [U] |
| User interactions | Tap where the animated hint points [O] |
| Transitions to other screens | To Home [I] |

### Cloud sign-in

| Field | Detail |
|---|---|
| Screen name | Cloud sign-in |
| Purpose | Turn on sync, sharing and the web app; the rest works without it [O] |
| UI components | Sign-in buttons [O, support page] |
| Buttons and actions | Continue with Apple, Continue with Google [O]; delete account, erase synced data [O, release notes] |
| Input fields | None beyond the chosen provider [O] |
| Navigation | Opened when someone chooses Cloud [I] |
| Data displayed | Account in use [I] |
| Empty state | Signed out: the app keeps working locally [O] |
| Loading state | "Loading" text on the web support page [O]; in the app [U] |
| Error state | An expired sign-in asks the person to sign in again [O] |
| User interactions | Tap a provider [O] |
| Transitions to other screens | To the provider, then back to Tarsi [I] |

### Home

| Field | Detail |
|---|---|
| Screen name | Home |
| Purpose | Answer "how am I doing, and what needs me today?" |
| UI components | Streak flame, date in capitals, greeting, mascot with a speech bubble, quick actions, category donut, range card, payday countdown, payments due, upcoming items, budgets [O] |
| Buttons and actions | Bell, people, gear; pencil to edit quick actions; Tap to view breakdown; Day / Week / Month; Manage; Show subcategories [O] |
| Input fields | None [O] |
| Navigation | First tab [O] |
| Data displayed | Income and spending for the range, spending by category, days to payday, payment count and total due, amount left per budget [O] |
| Empty state | [U]. Probably a mascot message that invites a first entry [I] |
| Loading state | The demo fades content in with a blur [O] |
| Error state | An unavailable animation falls back to a still mascot [O]. Data errors [U] |
| User interactions | Scroll; slide quick actions sideways; due dates are orange for the next three days and red when overdue [O] |
| Transitions to other screens | Breakdown, Budgets, Planned payments, Chat, Settings, notifications [O, I] |

### Wallet (accounts)

| Field | Detail |
|---|---|
| Screen name | Wallet (accounts) |
| Purpose | See and manage every balance |
| UI components | Net worth card, insight card, 7-day balance bars, type chips, collapsible groups with subtotals, two-column cards [O] |
| Buttons and actions | Hide balances, All / Assets / Liabilities, Forecast cashflow, grid or list, add account, card menu [O] |
| Input fields | None [O] |
| Navigation | Second tab [O] |
| Data displayed | Balance, currency, interest; card used, percent, left and due day; loan owed, payment, next due [O] |
| Empty state | [U] |
| Loading state | [U]. Release 2.6.3 says large histories open faster, so a wait existed [O] |
| Error state | If an exchange rate is missing, net worth covers what it can convert and says what is left out [O] |
| User interactions | Press and hold to reorder; the tab bar shrinks on scroll; collapse a group [O] |
| Transitions to other screens | Account detail, Add account, Cashflow forecast [O] |

### Add or edit account

| Field | Detail |
|---|---|
| Screen name | Add or edit account |
| Purpose | Create a wallet that matches a real one |
| UI components | Form with a card preview, color and icon [I from the cards] |
| Buttons and actions | Save, choose color and logo [I] |
| Input fields | Name, type, currency, balance [O from cards, I as fields]; maintaining balance, minimum balance for interest, credit limit, statement and due day [O, release notes and guide] |
| Navigation | Opened from Wallet or an account's edit icon [O] |
| Data displayed | Current values when editing [I] |
| Empty state | New form starts blank [I] |
| Loading state | [U] No loading view is visible. Data is on the device, so it is probably brief [I] |
| Error state | [U] |
| User interactions | Pick from choices rather than type, where possible [I] |
| Transitions to other screens | Back to Wallet or account detail [I] |

### Account detail

| Field | Detail |
|---|---|
| Screen name | Account detail |
| Purpose | One account's balance and history |
| UI components | Colored card, goals chip, entries by day [O] |
| Buttons and actions | Transfer, Add expense, edit, delete, arrows to the next or previous account [O] |
| Input fields | None [O] |
| Navigation | Pushed from Wallet, with back [O] |
| Data displayed | Balance, note, category, amount, time; total paid on loans [O] |
| Empty state | [U] |
| Loading state | Shared accounts keep loaded entries visible while offline [O]; first load [U] |
| Error state | Delete probably asks first [I]; wording [U] |
| User interactions | Tap an entry to edit it; use arrows to change account [O] |
| Transitions to other screens | Add entry, Transfer, Edit account, Wallet [O] |

### Add expense or income

| Field | Detail |
|---|---|
| Screen name | Add expense or income |
| Purpose | Record money in or out within seconds |
| UI components | Sheet, type switch, large amount, note, category chips with budget rings, calculator keypad, fixed footer [O] |
| Buttons and actions | Close, tag, + Add category, Split this bill, account picker, Save expense, Copy and Paste on the calculator [O] |
| Input fields | Amount and currency, note, category or subcategory, date and time, tag, optional cashback, photo [O] |
| Navigation | Opens from **+**, Home or an account; closes to where it began [O, I] |
| Data displayed | Budget used on chips, such as "₱220/₱500" [O] |
| Empty state | Amount starts at zero with "Add a note…" [O] |
| Loading state | [U] No loading view is visible. Data is on the device, so it is probably brief [I] |
| Error state | [U]. A blank account list was fixed in 2.4.7 [O] |
| User interactions | Tap keys; do sums; search categories; paste an amount; shake to undo [O] |
| Transitions to other screens | Split bill, category picker, previous screen after saving [O, I] |

### Transfer

| Field | Detail |
|---|---|
| Screen name | Transfer |
| Purpose | Move money without counting it as spending [O] |
| UI components | From and to accounts, amount, note [O] |
| Buttons and actions | Swap or choose accounts [I]; Transfer [O] |
| Input fields | Amount, from, to (including outside Tarsi), note [O] |
| Navigation | From account detail or chat [O] |
| Data displayed | Balances of the chosen accounts [I] |
| Empty state | Destination not chosen yet [I] |
| Loading state | [U] No loading view is visible. Data is on the device, so it is probably brief [I] |
| Error state | Repeated taps no longer create duplicates (2.5.7) [O]; same-account message [U] |
| User interactions | Pick both accounts, enter an amount [O] |
| Transitions to other screens | Back to the account, with a transfer row in History [O] |

### Chat (Talk to Tarsi)

| Field | Detail |
|---|---|
| Screen name | Chat (Talk to Tarsi) |
| Purpose | Log by typing or speaking |
| UI components | Greeting, green bubbles, LOGGED chip, result cards [O] |
| Buttons and actions | Microphone, send, Cancel on a result [O] |
| Input fields | Free text, several lines, or an attached image [O] |
| Navigation | From Home quick actions [O] |
| Data displayed | Number of entries logged, with a card for each [O] |
| Empty state | A greeting that invites a first message [O] |
| Loading state | [U]. Runs on the device, so no network wait [O] |
| Error state | Unreadable input [U]; reviewers found chat unclear at first [O] |
| User interactions | Type, speak or attach; cancel a result [O] |
| Transitions to other screens | Back to Home; entries appear in History [I] |

### Plan

| Field | Detail |
|---|---|
| Screen name | Plan |
| Purpose | One doorway to everything ahead |
| UI components | Rows with live counts, tiles, header icons [O] |
| Buttons and actions | Budgets, goals, debt, owed to you, planned, installments, investments, travel, tags, tools, overview, notes, stats, coach [O] |
| Input fields | None [O] |
| Navigation | Third tab [O] |
| Data displayed | "11 active", "9 recurring, 0 one-time" [O] |
| Empty state | "0 one-time" shows zero as plain text [O] |
| Loading state | [U] No loading view is visible. Data is on the device, so it is probably brief [I] |
| Error state | [U] |
| User interactions | Tap a row or tile [O] |
| Transitions to other screens | The page named on each row [O] |

### Category budgets

| Field | Detail |
|---|---|
| Screen name | Category budgets |
| Purpose | Cap spending per category |
| UI components | Progress bars, subcategories, total [O] |
| Buttons and actions | Add, edit, rearrange [O] |
| Input fields | Category, limit, subcategory limits; the total can be left empty and becomes their sum [O] |
| Navigation | From Plan or Manage on Home [O] |
| Data displayed | Spent, limit, amount left this month [O] |
| Empty state | [U] |
| Loading state | [U] No loading view is visible. Data is on the device, so it is probably brief [I] |
| Error state | Message for a missing limit [U]; over-limit wording appears on Home [O] |
| User interactions | Drag into order; expand subcategories [O] |
| Transitions to other screens | Budget form, Plan, Home [I] |

### Planned payments

| Field | Detail |
|---|---|
| Screen name | Planned payments |
| Purpose | Never miss a due date |
| UI components | Date tiles, cards, daily totals [O] |
| Buttons and actions | Log from a card's menu, postpone, add recurring or one-time, automatic or manual [O] |
| Input fields | Name, amount, account, category, schedule, payment limit [O in part, I] |
| Navigation | From Plan or Payments due on Home [O] |
| Data displayed | Count, total due, days left, account used [O] |
| Empty state | [U] |
| Loading state | [U] No loading view is visible. Data is on the device, so it is probably brief [I] |
| Error state | Overdue is red [O]; save errors [U] |
| User interactions | Open the card menu to log or postpone [O] |
| Transitions to other screens | Entry form or History after logging [I] |

### Installments

| Field | Detail |
|---|---|
| Screen name | Installments |
| Purpose | Follow a purchase paid in parts |
| UI components | Plan cards with progress and schedule [O] |
| Buttons and actions | Record Payment, set a bill date for each part [O] |
| Input fields | Item, total, number of payments, card, bill date [O in part, I] |
| Navigation | From Plan or Home quick actions [O] |
| Data displayed | Paid and unpaid parts, overdue label [O] |
| Empty state | [U] |
| Loading state | [U] No loading view is visible. Data is on the device, so it is probably brief [I] |
| Error state | Past unpaid parts show Overdue [O]; input errors [U] |
| User interactions | Tap a plan, record a payment [O] |
| Transitions to other screens | Stays on the chosen plan after a payment [O] |

### Goals

| Field | Detail |
|---|---|
| Screen name | Goals |
| Purpose | "Save for what matters" [O] |
| UI components | Total saved, counts, ring for each goal, transaction log [O] |
| Buttons and actions | New goal, deposit, withdraw, archive, restore, correct interest [O] |
| Input fields | Name, target, date, amount and date of each move [O in part, I] |
| Navigation | From Plan or an account's goals chip [O] |
| Data displayed | Saved so far, remaining, interest [O] |
| Empty state | "No target set" when a goal has no target [O]; no goals at all [U] |
| Loading state | [U] No loading view is visible. Data is on the device, so it is probably brief [I] |
| Error state | [U] |
| User interactions | Tap a goal to see its log; reaching it triggers a celebration [O] |
| Transitions to other screens | Goal detail, Archived goals [O] |

### Debt

| Field | Detail |
|---|---|
| Screen name | Debt |
| Purpose | "Track what you still owe" [O] |
| UI components | Outstanding total, progress, tiles [O] |
| Buttons and actions | New debt, record payment, count as expense or not [O] |
| Input fields | Who, amount, currency, due date, category for a payment [O in part, I] |
| Navigation | From Plan [O] |
| Data displayed | Outstanding, paid, original; any excess payment [O] |
| Empty state | [U] |
| Loading state | [U] No loading view is visible. Data is on the device, so it is probably brief [I] |
| Error state | Paying more than is left is allowed and shown as excess [O]; other errors [U] |
| User interactions | Tap a debt, record a payment [O] |
| Transitions to other screens | Debt detail, Plan [I] |

### Money owed to you

| Field | Detail |
|---|---|
| Screen name | Money owed to you |
| Purpose | Remember who should pay you back |
| UI components | Still to collect, open / collected / original tiles, More details section [O] |
| Buttons and actions | New entry, collect a payment, set a payment plan [O] |
| Input fields | Who, amount, account to lend from; interest, plan, dates and notes under More details [O] |
| Navigation | From Plan [O] |
| Data displayed | Description, opened and expected dates, amounts [O] |
| Empty state | [U] |
| Loading state | [U] No loading view is visible. Data is on the device, so it is probably brief [I] |
| Error state | Duplicate names are recognized and reused; the form explains why the Wallet total does not change [O] |
| User interactions | Tap a suggested name to fill the form [O] |
| Transitions to other screens | Entry detail, Plan [I] |

### History

| Field | Detail |
|---|---|
| Screen name | History |
| Purpose | Find and fix any entry |
| UI components | Collapsible days, timeline dots, category tiles, spent and income pills [O] |
| Buttons and actions | Search, calendar, filter, entry menu, edit, delete [O] |
| Input fields | Search text; filters including tags [O] |
| Navigation | Fourth tab [O] |
| Data displayed | Time, note, category, amount, account, daily totals [O] |
| Empty state | No entries or no results [U] |
| Loading state | [U]. Long histories load faster since 2.6.3 [O] |
| Error state | A search crash was improved in 2.5.5 [O]; messages [U] |
| User interactions | Collapse a day; swipe an entry; tap to edit [O] |
| Transitions to other screens | Entry form, Calendar [O] |

### Calendar

| Field | Detail |
|---|---|
| Screen name | Calendar |
| Purpose | See money by date |
| UI components | Month grid with a spending breakdown [O] |
| Buttons and actions | Change month, filter by tag [O in part] |
| Input fields | None [O] |
| Navigation | From History [O] |
| Data displayed | Entries and due items for each day [O in part] |
| Empty state | [U]. Empty installment placeholders are hidden [O] |
| Loading state | [U] |
| Error state | It appeared blank with Reduce Motion on, fixed in 2.5.2 [O] |
| User interactions | Tap a day [I] |
| Transitions to other screens | History, entry detail [I] |

### Statistics and insights

| Field | Detail |
|---|---|
| Screen name | Statistics and insights |
| Purpose | Explain where money went |
| UI components | Net worth trend, tiles, category donut, 7-day bars, spending by tag [O] |
| Buttons and actions | Date range, accounts, Categories or Tags, clear the "From Insights" filter [O] |
| Input fields | Custom date range [O] |
| Navigation | From Plan, or Home's breakdown [O] |
| Data displayed | Spent, income, net flow, number of entries, comparison with the previous period [O] |
| Empty state | [U] |
| Loading state | [U] |
| Error state | A missing exchange rate once showed ₱0.00, now fixed [O]; messages [U] |
| User interactions | Tap small items grouped under Other; collapse tags [O] |
| Transitions to other screens | Spending, Cash flow, Net worth, with filters carried over [O] |

### Cashflow forecast

| Field | Detail |
|---|---|
| Screen name | Cashflow forecast |
| Purpose | Show the balance ahead |
| UI components | Projected curve, grouped expected items, day timeline [O] |
| Buttons and actions | Change range, open a group [O in part] |
| Input fields | Range [O in part] |
| Navigation | From Wallet's insight card or Insights [O] |
| Data displayed | Expected and actual inflow and outflow, projection, subtotals by type [O] |
| Empty state | [U] |
| Loading state | [U] |
| Error state | [U] |
| User interactions | Tap a group to see its items [O] |
| Transitions to other screens | Items behind a subtotal, Wallet [O, I] |

### Settings

| Field | Detail |
|---|---|
| Screen name | Settings |
| Purpose | Preferences, data and support |
| UI components | Sections such as Home and Preferences; appearance preview [O] |
| Buttons and actions | Theme and app color; hide Home and Wallet cards; choose widgets; privacy blur; iCloud backup; contact support [O] |
| Input fields | Choices and switches; restore file [O in part, I] |
| Navigation | Gear on Home [O] |
| Data displayed | Current choices, release notes [O in part] |
| Empty state | Not applicable |
| Loading state | [U] |
| Error state | Failed restores explain what is missing; backup images that do not fit show a warning [O] |
| User interactions | Preview System, Light, Dark and AMOLED before choosing [O] |
| Transitions to other screens | Backup, categories, widgets, support email [O in part, I] |

### Notes

| Field | Detail |
|---|---|
| Screen name | Notes |
| Purpose | Keep plans that are not entries yet |
| UI components | Message-like list and a composer [O] |
| Buttons and actions | Send a note [O] |
| Input fields | Note text [O] |
| Navigation | From Plan [O] |
| Data displayed | Saved notes [O] |
| Empty state | "Your money notes live here… Log your first note below." [O] |
| Loading state | [U] No loading view is visible. Data is on the device, so it is probably brief [I] |
| Error state | [U] |
| User interactions | Type and send [O] |
| Transitions to other screens | Back to Plan [I] |

### Streaks and outfits

| Field | Detail |
|---|---|
| Screen name | Streaks and outfits |
| Purpose | Reward regular logging |
| UI components | Animated flame, last 7 days, next badge, outfit preview [O] |
| Buttons and actions | Restore a streak, try an outfit, pick a color [O] |
| Input fields | Color choice [O] |
| Navigation | Flame on Home [O] |
| Data displayed | Day streak, badges earned [O] |
| Empty state | Badges not yet earned are shown as goals [O, I] |
| Loading state | [U] |
| Error state | A still mascot replaces a failed animation [O] |
| User interactions | Try items on the mascot [O] |
| Transitions to other screens | Home [I] |

### Tools

| Field | Detail |
|---|---|
| Screen name | Tools |
| Purpose | Extra helpers near the money |
| UI components | Tiles for each tool [O] |
| Buttons and actions | Currency exchange, invoice generator, tax calculator, shopping list, warranty tracker, bill split [O] |
| Input fields | Depends on the tool [O] |
| Navigation | From Plan [O] |
| Data displayed | Results for each tool [O] |
| Empty state | [U] |
| Loading state | Exchange rates refresh in the background [O, I] |
| Error state | [U] |
| User interactions | Open a tool and fill it in [O] |
| Transitions to other screens | The chosen tool, then back to Plan [I] |

### Reading the unknown states

A screen-by-screen study from public material cannot see every state. Where a row says [U], no page, screenshot, video or release note showed it. Chirp does not copy a guess. It defines its own behavior for each:

| State | Chirp's rule on every screen |
|---|---|
| Empty | An icon, one sentence on what belongs here, and a button that adds the first item. A search with no match offers to clear filters |
| Loading | Placeholder blocks in the shape of the list, with no text. The app itself opens on the bird |
| Error, form | The message sits under the field and says how to fix it. Nothing is saved |
| Error, reading data | A message with a Try again button |
| Error, opening the app | A full-screen message with Try again. Data is left untouched |

## User journeys

| Journey | Steps in Tarsi | Steps in Chirp |
|---|---|---|
| First use | Install, start free, guided steps with a progress bar, add an account, log an entry [O]; exact wording [U] | Welcome, name and currency, balances, optional limit, Home. Or tap once for sample data |
| Creating an account | Only needed for Cloud [O] | None. Data stays on the device, with an optional phone lock |
| Initial budget | Plan, Category budgets, add [O] | Last onboarding step, or Budgets with a suggested limit from your 3-month average |
| Adding income | **+**, Income, amount, category, account, save [O] | Same, or type `salary 30k` |
| Recording an expense | **+**, amount, category, save [O]; or chat, scan or Siri [O] | **+**, amount, category, save; repeat a recent entry with one tap; or type several lines |
| Editing or deleting | History, entry menu, edit or delete [O]; shake to undo [O] | Tap the entry anywhere. Delete asks first, then offers Undo |
| Spending breakdown | Home donut, "Tap to view breakdown" [O] | Home donut, Reports, tap a category to see its entries |
| Monitoring budgets | Home bars, chip rings, mascot message [O] | Home shows the safe daily amount; the save message says what is left |
| Reports | Plan, stats icon [O] | Reports by month, quarter or year, with fair comparison and CSV |
| Settings | Gear on Home, then theme, Home and Wallet cards, widgets, privacy and backup [O] | Theme, week start, warning level, lock, rates, backup, restore, erase |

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
