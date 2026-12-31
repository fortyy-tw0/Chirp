import type { Day } from '../core/dates';
import type { BudgetStatus, Period, Range } from '../core/budget';
import type { Frequency } from '../core/recurrence';

export type User = { id: string; displayName: string; baseCurrency: string; createdAt: string };
export type AccountType = 'cash' | 'ewallet' | 'bank' | 'savings' | 'credit' | 'loan' | 'investment' | 'asset' | 'stocks' | 'crypto';
/** `balance` is negative when money is owed. `baseBalance` is the same value in the main currency. */
export type Account = { id: string; name: string; type: AccountType; currency: string; opening: number; creditLimit: number | null; dueDay: number | null; minBalance: number | null; hasQr: number; color: number; /** The chosen bank or e-wallet, '' for none, or null to go by the name. */ brand: string | null; archivedAt: string | null; balance: number; baseBalance: number };
export type AccountInput = { name: string; type: AccountType; currency: string; opening: number; creditLimit?: number | null; dueDay?: number | null; minBalance?: number | null; color: number; brand?: string | null; rate?: string };
export type Category = { id: string; name: string; kind: 'expense' | 'income'; icon: string; color: number; parentId: string | null; archivedAt: string | null };
export type CategoryInput = { name: string; kind: 'expense' | 'income'; icon: string; color: number; parentId?: string | null };
export type TxType = 'expense' | 'income' | 'transfer' | 'debt_in' | 'debt_out';
export type Tx = {
  id: string; type: TxType; accountId: string; toAccountId: string | null; categoryId: string | null; amount: number; toAmount: number | null; base: number; fxRate: string; note: string;
  occurredAt: string; localDate: Day; tzOffsetMin: number; accountName: string; currency: string; toAccountName: string | null; toCurrency: string | null;
  categoryName: string | null; categoryIcon: string | null; categoryColor: number | null; isDebtPayment: number;
};
export type TxInput = { type: 'expense' | 'income' | 'transfer'; amount: number; accountId: string; toAccountId?: string | null; toAmount?: number | null; categoryId?: string | null; note: string; date: Day; time: string };
export type TxFilter = { from?: Day; to?: Day; type?: 'expense' | 'income' | 'transfer' | 'debt'; accountId?: string; categoryId?: string; search?: string; limit?: number; offset?: number };
export type Budget = { id: string; categoryId: string | null; name: string; icon: string; color: number | null; period: Period; limit: number; anchor: Day; rollover: boolean; range: Range; status: BudgetStatus; history: (Range & { limit: number; spent: number })[] };
export type BudgetInput = { categoryId: string | null; period: Period; limit: number; anchor: Day; rollover: boolean };
export type Rule = { id: string; name: string; kind: 'bill' | 'subscription' | 'income'; amount: number; accountId: string; categoryId: string | null; frequency: Frequency; interval: number; anchor: Day; activeFrom: Day; endDate: Day | null; autoPost: number; accountName: string; currency: string; icon: string | null; color: number | null };
export type RuleInput = { name: string; kind: Rule['kind']; amount: number; accountId: string; categoryId: string | null; frequency: Frequency; interval: number; anchor: Day; endDate: Day | null; autoPost: boolean };
export type DueItem = { rule: Rule; date: Day };
export type Goal = { id: string; name: string; target: number; targetDate: Day | null; color: number; saved: number };
export type GoalInput = { name: string; target: number; targetDate: Day | null; color: number };
export type Debt = { id: string; direction: 'i_owe' | 'owed_to_me'; person: string; principal: number; dueDate: Day | null; note: string; paid: number };
export type DebtInput = { direction: Debt['direction']; person: string; principal: number; dueDate: Day | null; note: string };
