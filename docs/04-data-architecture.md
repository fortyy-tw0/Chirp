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
| accounts | id, user_id, name, type, currency, opening_minor | credit_limit_minor, due_day, min_balance_minor, qr_image, archived_at | Type list, limit above 0, day 1 to 31; index by owner and order |
| categories | id, user_id, name, kind, icon, color | parent_id, archived_at | Unique active name per kind; not its own parent |
| transactions | id, user_id, type, account_id, amount_minor, base_minor, fx_rate, occurred_at, local_date, tz_offset_min | to_account_id, to_amount_minor, category_id, deleted_at | Amount above 0; transfer fields required only for transfers; partial indexes by date, each account and category |
| budgets | id, user_id, period, limit_minor, anchor_date, rollover | category_id (empty means all spending) | One active budget per category |
| budget_periods | id, budget_id, start_date, end_date, limit_minor | | Unique per budget and start |
| recurring_rules | id, user_id, name, kind, amount_minor, account_id, frequency, interval, anchor_date, active_from, auto_post | category_id, end_date | Interval 1 to 99; end not before start |
| recurring_occurrences | id, rule_id, due_date, status | transaction_id | **Unique rule and date**, so nothing is added twice |
| goals, goal_entries | id, target_minor; amount_minor, local_date | target_date | Target above 0; entry not 0 |
| debts, debt_payments | id, direction, person, principal_minor; amount_minor, local_date | due_date, transaction_id | Principal and payment above 0 |

Deleting a user removes everything they own. Accounts and categories in use cannot be deleted, only archived.

## Every field

Read from the schema. *Required* means the database refuses an empty value. PK is a primary key and FK a foreign key.

### users

| Field | Type | Required | Key |
|---|---|---|---|
| id | TEXT | Yes | PK |
| display_name | TEXT | Yes |  |
| base_currency | TEXT | Yes |  |
| created_at | TEXT | Yes |  |
| updated_at | TEXT | Yes |  |

### preferences

| Field | Type | Required | Key |
|---|---|---|---|
| user_id | TEXT | Yes | PK; FK to users, on delete cascade |
| key | TEXT | Yes | PK |
| value | TEXT | Yes |  |
| updated_at | TEXT | Yes |  |

The mascot's outfit and background are the keys `wearHead`, `wearEyes`, `wearNeck` and `scene`. Neck items are switched off for now, so `wearNeck` is kept but not used. `said` holds the last insight the mascot gave and a running count, and `saidBalance` does the same for the insight on Accounts.

### exchange_rates

| Field | Type | Required | Key |
|---|---|---|---|
| user_id | TEXT | Yes | PK; FK to users, on delete cascade |
| currency | TEXT | Yes | PK |
| rate_to_base | TEXT | Yes |  |
| updated_at | TEXT | Yes |  |

### accounts

| Field | Type | Required | Key |
|---|---|---|---|
| id | TEXT | Yes | PK |
| user_id | TEXT | Yes | FK to users, on delete cascade |
| name | TEXT | Yes |  |
| type | TEXT | Yes |  |
| currency | TEXT | Yes |  |
| opening_minor | INTEGER | Yes |  |
| credit_limit_minor | INTEGER | No |  |
| due_day | INTEGER | No |  |
| min_balance_minor | INTEGER | No | Maintaining balance, above zero (migration 2) |
| qr_image | TEXT | No | Picture as a data address (migration 2) |
| brand | TEXT | No | The chosen bank or e-wallet from `src/core/brands.ts`. Empty text means none. Null means go by the account's name (migration 3) |
| kind | TEXT | No | `asset`, `stocks` or `crypto`, for an account whose `type` is `investment`. Null for the rest (migration 4) |
| color | INTEGER | Yes | 0 to 7 is a theme color. From 0x1000000 up is a picked one, as 0x1RRGGBB |
| sort_order | INTEGER | Yes |  |
| created_at | TEXT | Yes |  |
| updated_at | TEXT | Yes |  |
| archived_at | TEXT | No |  |

### categories

| Field | Type | Required | Key |
|---|---|---|---|
| id | TEXT | Yes | PK |
| user_id | TEXT | Yes | FK to users, on delete cascade |
| parent_id | TEXT | No | FK to categories, on delete restrict |
| name | TEXT | Yes |  |
| kind | TEXT | Yes |  |
| icon | TEXT | Yes |  |
| color | INTEGER | Yes | 0 to 7 is a theme color. From 0x1000000 up is a picked one, as 0x1RRGGBB |
| sort_order | INTEGER | Yes |  |
| created_at | TEXT | Yes |  |
| updated_at | TEXT | Yes |  |
| archived_at | TEXT | No |  |

### recurring_rules

| Field | Type | Required | Key |
|---|---|---|---|
| id | TEXT | Yes | PK |
| user_id | TEXT | Yes | FK to users, on delete cascade |
| name | TEXT | Yes |  |
| kind | TEXT | Yes |  |
| amount_minor | INTEGER | Yes |  |
| account_id | TEXT | Yes | FK to accounts, on delete restrict |
| category_id | TEXT | No | FK to categories, on delete restrict |
| frequency | TEXT | Yes |  |
| interval | INTEGER | Yes |  |
| anchor_date | TEXT | Yes |  |
| active_from | TEXT | Yes |  |
| end_date | TEXT | No |  |
| auto_post | INTEGER | Yes |  |
| created_at | TEXT | Yes |  |
| updated_at | TEXT | Yes |  |
| archived_at | TEXT | No |  |

### transactions

| Field | Type | Required | Key |
|---|---|---|---|
| id | TEXT | Yes | PK |
| user_id | TEXT | Yes | FK to users, on delete cascade |
| type | TEXT | Yes |  |
| account_id | TEXT | Yes | FK to accounts, on delete restrict |
| to_account_id | TEXT | No | FK to accounts, on delete restrict |
| category_id | TEXT | No | FK to categories, on delete restrict |
| amount_minor | INTEGER | Yes |  |
| to_amount_minor | INTEGER | No |  |
| base_minor | INTEGER | Yes |  |
| fx_rate | TEXT | Yes |  |
| note | TEXT | Yes |  |
| occurred_at | TEXT | Yes |  |
| local_date | TEXT | Yes |  |
| tz_offset_min | INTEGER | Yes |  |
| created_at | TEXT | Yes |  |
| updated_at | TEXT | Yes |  |
| deleted_at | TEXT | No |  |

### recurring_occurrences

| Field | Type | Required | Key |
|---|---|---|---|
| id | TEXT | Yes | PK |
| rule_id | TEXT | Yes | FK to recurring_rules, on delete cascade |
| due_date | TEXT | Yes |  |
| status | TEXT | Yes |  |
| transaction_id | TEXT | No | FK to transactions, on delete set null |
| created_at | TEXT | Yes |  |

### budgets

| Field | Type | Required | Key |
|---|---|---|---|
| id | TEXT | Yes | PK |
| user_id | TEXT | Yes | FK to users, on delete cascade |
| category_id | TEXT | No | FK to categories, on delete restrict |
| period | TEXT | Yes |  |
| limit_minor | INTEGER | Yes |  |
| anchor_date | TEXT | Yes |  |
| rollover | INTEGER | Yes |  |
| created_at | TEXT | Yes |  |
| updated_at | TEXT | Yes |  |
| archived_at | TEXT | No |  |

### budget_periods

| Field | Type | Required | Key |
|---|---|---|---|
| id | TEXT | Yes | PK |
| budget_id | TEXT | Yes | FK to budgets, on delete cascade |
| start_date | TEXT | Yes |  |
| end_date | TEXT | Yes |  |
| limit_minor | INTEGER | Yes |  |
| created_at | TEXT | Yes |  |

### goals

| Field | Type | Required | Key |
|---|---|---|---|
| id | TEXT | Yes | PK |
| user_id | TEXT | Yes | FK to users, on delete cascade |
| name | TEXT | Yes |  |
| target_minor | INTEGER | Yes |  |
| target_date | TEXT | No |  |
| color | INTEGER | Yes | 0 to 7 is a theme color. From 0x1000000 up is a picked one, as 0x1RRGGBB |
| created_at | TEXT | Yes |  |
| updated_at | TEXT | Yes |  |
| archived_at | TEXT | No |  |

### goal_entries

| Field | Type | Required | Key |
|---|---|---|---|
| id | TEXT | Yes | PK |
| goal_id | TEXT | Yes | FK to goals, on delete cascade |
| amount_minor | INTEGER | Yes |  |
| local_date | TEXT | Yes |  |
| created_at | TEXT | Yes |  |

### debts

| Field | Type | Required | Key |
|---|---|---|---|
| id | TEXT | Yes | PK |
| user_id | TEXT | Yes | FK to users, on delete cascade |
| direction | TEXT | Yes |  |
| person | TEXT | Yes |  |
| principal_minor | INTEGER | Yes |  |
| due_date | TEXT | No |  |
| note | TEXT | Yes |  |
| created_at | TEXT | Yes |  |
| updated_at | TEXT | Yes |  |
| archived_at | TEXT | No |  |

### debt_payments

| Field | Type | Required | Key |
|---|---|---|---|
| id | TEXT | Yes | PK |
| debt_id | TEXT | Yes | FK to debts, on delete cascade |
| amount_minor | INTEGER | Yes |  |
| local_date | TEXT | Yes |  |
| transaction_id | TEXT | No | FK to transactions, on delete set null |
| created_at | TEXT | Yes |  |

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
