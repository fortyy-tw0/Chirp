import type { Db } from './driver';
import { transaction } from './driver';

/** Append only. Never edit a migration that has shipped. */
export const MIGRATIONS: string[] = [
  `
CREATE TABLE users (
  id TEXT PRIMARY KEY, display_name TEXT NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 40),
  base_currency TEXT NOT NULL CHECK (length(base_currency) = 3),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE preferences (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, key)
);
CREATE TABLE exchange_rates (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  rate_to_base TEXT NOT NULL, updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, currency)
);
CREATE TABLE accounts (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 40),
  type TEXT NOT NULL CHECK (type IN ('cash','ewallet','bank','savings','credit','loan','investment')),
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  opening_minor INTEGER NOT NULL DEFAULT 0,
  credit_limit_minor INTEGER CHECK (credit_limit_minor IS NULL OR credit_limit_minor > 0),
  due_day INTEGER CHECK (due_day IS NULL OR due_day BETWEEN 1 AND 31),
  color INTEGER NOT NULL DEFAULT 0, sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, archived_at TEXT
);
CREATE INDEX idx_accounts_user ON accounts(user_id, archived_at, sort_order);
CREATE TABLE categories (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 30),
  kind TEXT NOT NULL CHECK (kind IN ('expense','income')),
  icon TEXT NOT NULL, color INTEGER NOT NULL DEFAULT 0, sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, archived_at TEXT,
  CHECK (parent_id IS NULL OR parent_id <> id)
);
CREATE UNIQUE INDEX idx_categories_name ON categories(user_id, kind, lower(name)) WHERE archived_at IS NULL;
CREATE INDEX idx_categories_parent ON categories(parent_id);
CREATE TABLE recurring_rules (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  kind TEXT NOT NULL CHECK (kind IN ('bill','subscription','income')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  category_id TEXT REFERENCES categories(id) ON DELETE RESTRICT,
  frequency TEXT NOT NULL CHECK (frequency IN ('daily','weekly','monthly','yearly')),
  interval INTEGER NOT NULL DEFAULT 1 CHECK (interval BETWEEN 1 AND 99),
  anchor_date TEXT NOT NULL, active_from TEXT NOT NULL, end_date TEXT,
  auto_post INTEGER NOT NULL DEFAULT 0 CHECK (auto_post IN (0,1)),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, archived_at TEXT,
  CHECK (end_date IS NULL OR end_date >= anchor_date)
);
CREATE INDEX idx_rules_user ON recurring_rules(user_id, archived_at);
CREATE TABLE transactions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('expense','income','transfer','debt_in','debt_out')),
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  to_account_id TEXT REFERENCES accounts(id) ON DELETE RESTRICT,
  category_id TEXT REFERENCES categories(id) ON DELETE RESTRICT,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  to_amount_minor INTEGER CHECK (to_amount_minor IS NULL OR to_amount_minor > 0),
  base_minor INTEGER NOT NULL CHECK (base_minor >= 0), fx_rate TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 200),
  occurred_at TEXT NOT NULL, local_date TEXT NOT NULL, tz_offset_min INTEGER NOT NULL,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT,
  CHECK ((type = 'transfer' AND to_account_id IS NOT NULL AND to_amount_minor IS NOT NULL AND to_account_id <> account_id AND category_id IS NULL)
      OR (type <> 'transfer' AND to_account_id IS NULL AND to_amount_minor IS NULL))
);
CREATE INDEX idx_tx_date ON transactions(user_id, local_date DESC, occurred_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_tx_account ON transactions(account_id, local_date) WHERE deleted_at IS NULL;
CREATE INDEX idx_tx_to_account ON transactions(to_account_id, local_date) WHERE deleted_at IS NULL AND to_account_id IS NOT NULL;
CREATE INDEX idx_tx_category ON transactions(category_id, local_date) WHERE deleted_at IS NULL;
CREATE TABLE recurring_occurrences (
  id TEXT PRIMARY KEY, rule_id TEXT NOT NULL REFERENCES recurring_rules(id) ON DELETE CASCADE,
  due_date TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('posted','skipped')),
  transaction_id TEXT REFERENCES transactions(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  UNIQUE (rule_id, due_date)
);
CREATE INDEX idx_occ_tx ON recurring_occurrences(transaction_id);
CREATE TABLE budgets (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id TEXT REFERENCES categories(id) ON DELETE RESTRICT,
  period TEXT NOT NULL CHECK (period IN ('weekly','biweekly','monthly','yearly')),
  limit_minor INTEGER NOT NULL CHECK (limit_minor > 0),
  anchor_date TEXT NOT NULL, rollover INTEGER NOT NULL DEFAULT 0 CHECK (rollover IN (0,1)),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, archived_at TEXT
);
CREATE UNIQUE INDEX idx_budgets_category ON budgets(user_id, ifnull(category_id, '*')) WHERE archived_at IS NULL;
CREATE TABLE budget_periods (
  id TEXT PRIMARY KEY, budget_id TEXT NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
  start_date TEXT NOT NULL, end_date TEXT NOT NULL,
  limit_minor INTEGER NOT NULL CHECK (limit_minor > 0),
  created_at TEXT NOT NULL,
  UNIQUE (budget_id, start_date), CHECK (end_date >= start_date)
);
CREATE TABLE goals (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 40),
  target_minor INTEGER NOT NULL CHECK (target_minor > 0), target_date TEXT,
  color INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, archived_at TEXT
);
CREATE TABLE goal_entries (
  id TEXT PRIMARY KEY, goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  amount_minor INTEGER NOT NULL CHECK (amount_minor <> 0), local_date TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX idx_goal_entries ON goal_entries(goal_id, local_date);
CREATE TABLE debts (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('i_owe','owed_to_me')),
  person TEXT NOT NULL CHECK (length(trim(person)) BETWEEN 1 AND 40),
  principal_minor INTEGER NOT NULL CHECK (principal_minor > 0),
  due_date TEXT, note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, archived_at TEXT
);
CREATE TABLE debt_payments (
  id TEXT PRIMARY KEY, debt_id TEXT NOT NULL REFERENCES debts(id) ON DELETE CASCADE,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0), local_date TEXT NOT NULL,
  transaction_id TEXT REFERENCES transactions(id) ON DELETE SET NULL, created_at TEXT NOT NULL
);
CREATE INDEX idx_debt_payments ON debt_payments(debt_id, local_date);
CREATE INDEX idx_debt_payments_tx ON debt_payments(transaction_id);
`,
  `
ALTER TABLE accounts ADD COLUMN min_balance_minor INTEGER CHECK (min_balance_minor IS NULL OR min_balance_minor > 0);
ALTER TABLE accounts ADD COLUMN qr_image TEXT;
`,
  `
ALTER TABLE accounts ADD COLUMN brand TEXT;
`,
  `
ALTER TABLE accounts ADD COLUMN kind TEXT CHECK (kind IS NULL OR kind IN ('asset','stocks','crypto'));
`,
];

export async function migrate(db: Db): Promise<void> {
  await db.exec('PRAGMA foreign_keys = ON');
  const { user_version: v } = (await db.get<{ user_version: number }>('PRAGMA user_version'))!;
  if (v > MIGRATIONS.length) throw new Error('This data was saved by a newer version of Chirp. Update the app to open it.');
  for (let i = v; i < MIGRATIONS.length; i++) {
    await transaction(db, async () => {
      await db.exec(MIGRATIONS[i]);
      await db.exec(`PRAGMA user_version = ${i + 1}`);
    });
  }
}
