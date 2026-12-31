# Chirp

Chirp is a personal budget app that tells you how much you can spend today, with a small yellow bird to keep you company.

You write down what you spend and earn. Chirp keeps your balances right, turns your monthly budgets into a daily amount, and shows what is coming before it arrives. There is no sign-up, no bank login and no ads. Everything stays on your device and works offline. It runs on iPhone, Android and the web from one codebase.

## Why it exists

Most people stop tracking money because it takes too long, or because the app asks for a bank password first. Chirp is built around three ideas:

1. **Logging should take seconds.** A few taps, or one typed line.
2. **A budget should give an answer.** "₱231.50 a day until the 31st" is easier to act on than a pie chart.
3. **Your money is your business.** No account is needed, and nothing is sent to a server.

## A day with Chirp

- **Morning:** Home shows what you can still spend today, what is due, and anything that needs attention.
- **After lunch:** tap Add, type 165, choose Food. Or type `lunch 165` in quick entry.
- **Payday:** your salary was planned, so it is added for you or waits for one tap.
- **Before a big purchase:** type the price into Forecast to see if you can afford it.
- **End of the month:** Reports shows where the money went, compared with the month before.

## Features

### Log money in and out
- Expenses, income, and transfers between your own accounts. Transfers never count as spending.
- A calculator keypad, so you can add up a receipt as you type.
- Quick entry reads plain lines such as `coffee 120`, `salary 30k` or `groceries 1,450 yesterday`. It also understands Filipino words such as *sweldo* and *kahapon*, picks up account names, and learns categories from your past notes. You check every line before it is saved.
- Repeat a recent entry in one tap, edit anything later, and undo a delete.

### Accounts
- Cash, e-wallets, banks, savings, credit cards, loans, stocks, crypto and other assets, together in one grid. Hold a card to move it.
- Balances are worked out from your entries. Correcting one does not create fake income.
- Set a maintaining balance and Chirp shows what is really spendable.
- Credit cards show what you owe and how much of the limit is used.
- 13 currencies, with exchange rates you set. Old entries keep the rate they were saved with.

### Budgets
- One overall limit, plus limits for each category. Budgets can be weekly, every two weeks, monthly or yearly, and can start on your payday.
- Each budget shows what is left and a safe amount for each remaining day.
- Warnings as you get close, at a level you choose.
- Unspent money can carry over to the next period.

### Bills, subscriptions and income
- Plan anything that repeats, and let it be added automatically or wait for you to confirm.
- Each date is handled once, even if you tap twice or restart the app.
- An item due on the 31st moves to the last day of shorter months, then goes back.

### Forecast
- See your balance for the next 30, 60 or 90 days, based on what you have planned.
- **Can I afford it?** checks a price against the lowest point ahead.
- Everyday spending is not guessed, and the screen says so.

### Goals and debts
- Save toward a target and see how much to set aside each month.
- Track money you owe and money owed to you, with part payments. Neither is mistaken for spending or income.

### Reports
- Spending by day, month and category, income against spending, and net worth over time.
- View one month, three months or a year. A month still in progress is compared with the same number of days before it.
- Export to CSV for any spreadsheet.

### The mascot
- The bird reacts to how you are doing: thinking when something needs attention, smiling when things are on track, cheering when you spend less than last month.
- It says something new on each visit, drawn from your own records: your biggest category, what went up or down since last month, how much you can spend a day, the next bill, how much income you have kept and more.
- Tap it to change its look, with five hats and headpieces, three pairs of glasses and six backgrounds.

### Look and feel
- A simple layout: one card style, few lines, and yellow only where it matters.
- On a computer, a sidebar on every page, Home and Accounts in columns, and shortcut keys: Q, W, E and R switch pages, T, Y, U and I add an entry, O hides amounts and P opens Settings.
- Light and dark themes, which can follow your phone.
- Account cards in the color and logo of 116 Philippine banks and e-wallets, or a color you pick, and a glass tab bar that uses Apple's Liquid Glass on iOS 26.
- San Francisco on Apple devices and Inter everywhere else.
- Gentle animation throughout: a mascot that breathes and hops, cards that spring in and charts that draw themselves. It all turns off if your device is set to reduce motion.
- Labels for screen readers, and warnings that use an icon and words as well as color.

## Privacy and your data

- Entries are stored in a database on your device. There are no analytics, ads or trackers.
- Hide all amounts with one tap.
- On phones, lock the app with your face, fingerprint or passcode.
- Save a full backup to a file and restore it on another device. A restore replaces everything or changes nothing.
- The phone app also keeps seven daily copies.

Good to know: backup files are not encrypted, so keep them somewhere safe. In the browser version, clearing site data erases your entries, and there is no app lock.

## How the numbers stay right

- Amounts are stored as whole centavos, never as decimals that can drift.
- Every balance, budget and report is calculated from the same entries, so one edit is correct everywhere.
- Saves are all or nothing, so a crash cannot leave half a transfer behind.
- Days follow the calendar where you were, so travel does not move an entry to another date.

The exact formulas are in [Business logic](docs/05-business-logic.md).

## Built with

| Part | Choice |
|---|---|
| App | Expo, React Native and TypeScript |
| Database | SQLite, on the device |
| Charts and accessories | Drawn in code with react-native-svg |
| Tests | Vitest for the logic and database, Playwright for the app in a browser |

```
src/
  core/    money, dates, budgets, recurrence, reports, quick entry
  db/      database, backup and sample data
  state/   app state, forms, files and lock
  ui/      theme, components, charts and mascot
  app/     screens
tests/     logic, database and browser tests
docs/      research, specification and design
```

## Run it

```bash
npm install
```

```bash
npm start
```

Then press `w` for the browser, or scan the code with a phone. Choose **Explore with sample data** to look around.

The web version can also be added to a phone's home screen, where it opens full screen like an app: open it in Safari or Chrome, tap Share, then **Add to Home Screen**.

### Check it

```bash
npm run typecheck
```

```bash
npm test
```

The browser tests need a web build first:

```bash
npm run build:web
```

```bash
npm run test:e2e
```

## Status

All the features above are built. The browser version is tested from end to end. The iPhone and Android versions build their code bundles but have **not been run on a phone yet**. See [what is and is not tested](docs/07-testing.md).

**Designed but not built:** phone notifications, sync between devices, receipt scanning, widgets, CSV import, bill splitting, and tags. They are described in the [feature specification](docs/02-feature-spec.md).

## About

It is inspired by what [Tarsi](https://www.tarsi.cloud/) does well, studied from public material only. The code and design are original, the mascot artwork was supplied by the project owner, and Chirp is not affiliated with Tarsi. Bank and e-wallet names and logos belong to their owners. They only identify your accounts, and none of those companies is connected with or endorses Chirp.

## Documents

1. [How Tarsi works, screen by screen](docs/01-tarsi-study.md)
2. [Feature specification](docs/02-feature-spec.md)
3. [Design system](docs/03-design-system.md)
4. [Data architecture](docs/04-data-architecture.md)
5. [Business logic](docs/05-business-logic.md)
6. [Technical architecture](docs/06-architecture.md)
7. [Testing](docs/07-testing.md)
8. [Competitive analysis](docs/08-competitive-analysis.md)
