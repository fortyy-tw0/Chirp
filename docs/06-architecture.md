# 6. Technical architecture

## Choices

| Area | Options | Decision and reason |
|---|---|---|
| App framework | **Expo / React Native**, Flutter, Swift and Kotlin | Expo. One TypeScript codebase for iPhone, Android and web, with maintained modules for SQLite, biometrics and files. Flutter would work equally well, but the logic could not be shared with a web back end in the same language. Two native apps would double the work for a small team |
| Database | **SQLite**, AsyncStorage, Realm | SQLite. Constraints and transactions protect money data, and grouping by day or category is one query |
| Back end | **None for now**, Supabase, Firebase | None. Every P0 and P1 feature works offline. If sync is added, Supabase fits better than Firebase because the data is relational and Postgres can hold the same constraints |
| Sign-in | **Phone lock**, Supabase Auth, Clerk | No server means no account. The optional lock uses the phone's own security |
| Charts | **react-native-svg**, Victory, Skia | Four small charts drawn in SVG. A library would add weight and still need restyling |
| State | **React context and queries**, Redux, Zustand | The database is the single source of truth. A write raises a version number, and visible screens read again |

## Structure

```
src/
  core/    money, dates, budgets, recurrence, reports, text parser. No React, no database
  db/      schema, migrations, repository, backup, sample data
  state/   app provider, queries, forms, files, lock
  ui/      theme, components, charts, bird
  app/     screens; the file path is the route
tests/     unit, database and browser tests
```

Dependencies point one way: `app → ui, state → db → core`.

- **Database access:** screens call the repository, never SQL. All rules live there, so the form, quick entry and automatic items cannot disagree.
- **Writes:** queued and run in a database transaction.
- **Errors:** a rule that fails names its field, and the form shows the message there. Unexpected errors appear as a message, and nothing is half saved.

## Security and privacy

- No analytics, ads or network calls for data.
- The database relies on the phone's own storage encryption. Chirp does not encrypt it again. SQLCipher is an option to add and test.
- Backup files are plain JSON, and the app says so before saving.
- The phone lock hides the app. It does not encrypt data.
- With the lock on, leaving the app closes any unsaved form.

## The browser version

It stores data in the browser and works offline after the first visit. Clearing site data erases it, and the app says so in Settings. It also has no phone lock and no automatic copies.

A browser lets only one tab have the records open at a time. [`database.web.ts`](../src/state/database.web.ts) gives them up when a tab goes to the background or another tab asks, never in the middle of a save, and opens them again with the next read or write.
