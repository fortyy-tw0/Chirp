# 7. Testing and QA

## Run the tests

```bash
npm test
```

```bash
npm run test:tz
```

```bash
npm run build:web
```

```bash
npm run test:e2e
```

## What is covered

| Area | Where | Examples |
|---|---|---|
| Calculation accuracy | `core.test.ts` | Exact parsing, no drift over many sums, rounding both ways, currencies with 0, 2 and 3 decimals, shares that add to 100 |
| Entries | `repo.test.ts`, `e2e.cjs` | Create, edit, delete, undo, change type, cross-currency transfer |
| Budgets | all three | Every boundary, periods that tile time without gaps, frozen limits, carry over |
| Recurring | `core.test.ts`, `repo.test.ts`, `e2e.cjs` | Month ends, leap day, catch-up once, double tap, undo, skip |
| Categories | `repo.test.ts` | Unique names, subcategories, learning from notes |
| Persistence | `repo.test.ts`, `e2e.cjs` | Reopen the file, reload the page, identical restore, refused bad backup |
| Offline | `e2e.cjs` | Reload and add an entry with no connection |
| Navigation and forms | `e2e.cjs` | Dragging accounts, tabs, sheets, field errors, empty states, dressing the mascot |
| Layouts | `e2e.cjs` | 18 screens at 320, 390, 820 and 1280 pixels wide |
| Time zones | `test:tz` | New York, Manila and Kiritimati |

## Rules for financial data

1. Any change to a formula needs a test with a hand-calculated answer.
2. Any bug that affected an amount gets a test before the fix.
3. Restoring a backup must give an identical database.
4. Two routes to the same number must agree, such as a category total and its entry list.

## Results on 31 December 2026

- 84 unit and database tests passed, in the default time zone and in each of the three others.
- All 28 browser tests passed.
- The iPhone and Android code bundles built.
- `npm audit` reports 7 advisories (2 high). The one traced comes through Expo's own tooling, and the offered fix is a downgrade to Expo 52, so it was not applied.

## Not tested yet

These need a real phone or a simulator:

- The app running on iPhone or Android, including keyboard behavior, sheets and safe areas
- Face or fingerprint unlock, haptics, share sheet, file picker, daily automatic copies
- VoiceOver and TalkBack, and very large text sizes
- Speed with tens of thousands of entries

## Before each release

Go through [the journeys](01-tarsi-study.md#user-journeys) on one small and one large phone of each platform, in light and dark. Then install over the previous version and check that balances match.
