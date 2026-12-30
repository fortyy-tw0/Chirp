# 4. Data architecture

SQLite on the device. The full definition is in [`src/db/schema.ts`](../src/db/schema.ts).

```mermaid
erDiagram
  users ||--o{ preferences : sets
  users ||--o{ exchange_rates : sets
  users ||--o{ accounts : owns
  users ||--o{ categories : owns
  categories ||--o{ categories : "parent of"
  accounts ||--o{ transactions : "from"
  accounts |o--o{ transactions : "to"
  categories |o--o{ transactions : labels
  users ||--o{ budgets : sets
  categories |o--o{ budgets : limits
  budgets ||--o{ budget_periods : "freezes"
  accounts ||--o{ recurring_rules : "paid from"
  recurring_rules ||--o{ recurring_occurrences : "handled on"
  transactions |o--o| recurring_occurrences : "created by"
  users ||--o{ goals : has
  goals ||--o{ goal_entries : "added to"
  users ||--o{ debts : has
  debts ||--o{ debt_payments : "paid by"
  transactions |o--o| debt_payments : "moved by"
```

## Conventions

- Primary keys are UUID text, so records from two devices can be merged later.
- Money is a whole number of the smallest unit (centavos), in columns ending `_minor`. No money column holds a decimal.
- Exchange rates are decimal text, such as `56.25`, and are calculated with whole-number math.
- `created_at` and `updated_at` are UTC timestamps. Calendar days are `YYYY-MM-DD` text.
- `deleted_at` and `archived_at` hide a record without losing it.

## Tables

| Table | Key fields | Optional | Notable constraints and indexes |
|---|---|---|---|
| users | id, display_name, base_currency | | Main currency is fixed after setup |
| preferences | user_id + key, value | | Composite primary key |
| exchange_rates | user_id + currency, rate_to_base | | Composite primary key |
| accounts | id, user_id, name, type, currency, opening_minor | credit_limit_minor, due_day, archived_at | Type list, limit above 0, day 1 to 31; index by owner and order |
| categories | id, user_id, name, kind, icon, color | parent_id, archived_at | Unique active name per kind; not its own parent |
| transactions | id, user_id, type, account_id, amount_minor, base_minor, fx_rate, occurred_at, local_date, tz_offset_min | to_account_id, to_amount_minor, category_id, deleted_at | Amount above 0; transfer fields required only for transfers; partial indexes by date, each account and category |
| budgets | id, user_id, period, limit_minor, anchor_date, rollover | category_id (empty means all spending) | One active budget per category |
| budget_periods | id, budget_id, start_date, end_date, limit_minor | | Unique per budget and start |
| recurring_rules | id, user_id, name, kind, amount_minor, account_id, frequency, interval, anchor_date, active_from, auto_post | category_id, end_date | Interval 1 to 99; end not before start |
| recurring_occurrences | id, rule_id, due_date, status | transaction_id | **Unique rule and date**, so nothing is added twice |
| goals, goal_entries | id, target_minor; amount_minor, local_date | target_date | Target above 0; entry not 0 |
| debts, debt_payments | id, direction, person, principal_minor; amount_minor, local_date | due_date, transaction_id | Principal and payment above 0 |

Deleting a user removes everything they own. Accounts and categories in use cannot be deleted, only archived.

## Items in the brief that are not separate tables

| Item | Decision |
|---|---|
| Wallets | A wallet is an account of type `cash` or `ewallet`. Two tables would mean two balance rules |
| Financial reports | Calculated when opened. A stored report would be wrong after the next edit |
| Subscription records | A person's subscriptions are `recurring_rules` of kind `subscription`. There is no paid plan, so there is no billing record |

## How each need is met

| Need | Design |
|---|---|
| Several accounts | Balance = opening + entries, by account |
| Several currencies | Each account has one. Each entry stores its amount in the main currency and the rate used |
| Budget periods | Period and start date give any range. Limits are frozen per period |
| History | Entries are soft-deleted. Archived names stay on old entries |
| Backup | One versioned JSON file with every table. Restore validates, then replaces everything in one database transaction |
| Upgrades | Numbered migrations, each applied fully or not at all. Data from a newer version is refused, not damaged |
| Future sync | UUID keys, owner on each top-level record, update times, and soft delete are in place. Conflict rules and a server are not |
