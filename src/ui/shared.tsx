import { router } from 'expo-router';
import { View } from 'react-native';
import { clockAt, time12 } from '../core/dates';
import { formatMoney } from '../core/money';
import type { Account, AccountType, Budget, Category, Tx } from '../db/types';
import { Badge, Icon, Money, type Option, Progress, Row, T, Tap } from './kit';
import { radius, type Theme, useTheme } from './theme';

export const ACCOUNT_TYPES: Record<AccountType, { label: string; group: string; icon: string }> = {
  cash: { label: 'Cash', group: 'Cash', icon: 'cash' },
  ewallet: { label: 'E-wallet', group: 'E-wallets', icon: 'phone-portrait' },
  bank: { label: 'Bank account', group: 'Bank accounts', icon: 'business' },
  savings: { label: 'Savings', group: 'Savings', icon: 'leaf' },
  credit: { label: 'Credit card', group: 'Credit cards', icon: 'card' },
  loan: { label: 'Loan', group: 'Loans', icon: 'document-text' },
  investment: { label: 'Investment', group: 'Investments', icon: 'trending-up' },
};
export const slot = (t: Theme, i: number | null | undefined) => (i == null || i < 0 ? t.other : t.series[i % 8]);
export const accountOptions = (list: Account[], t: Theme): Option<string>[] => list.map((a) => ({ value: a.id, label: a.name, detail: `${ACCOUNT_TYPES[a.type].label}, ${a.currency}`, icon: ACCOUNT_TYPES[a.type].icon, color: slot(t, a.color) }));
/** Parents first, each followed by its subcategories. */
export function orderCategories(list: Category[]): (Category & { parentName?: string })[] {
  const roots = list.filter((c) => !c.parentId || !list.some((p) => p.id === c.parentId));
  return roots.flatMap((r) => [r, ...list.filter((c) => c.parentId === r.id).map((c) => ({ ...c, parentName: r.name }))]);
}
export const categoryOptions = (list: Category[], t: Theme): Option<string | null>[] => orderCategories(list).map((c) => ({ value: c.id, label: c.name, detail: c.parentName ? `In ${c.parentName}` : undefined, icon: c.icon, color: slot(t, c.color) }));

export function txView(x: Tx, accountId?: string) {
  const incoming = x.type === 'income' || x.type === 'debt_in' || (x.type === 'transfer' && x.toAccountId === accountId);
  const neutral = x.type === 'transfer' && !accountId;
  const showTo = x.type === 'transfer' && x.toAccountId === accountId;
  return {
    amount: (neutral ? 1 : incoming ? 1 : -1) * (showTo ? x.toAmount! : x.amount), code: showTo ? x.toCurrency! : x.currency, incoming, neutral,
    title: x.note || (x.type === 'transfer' ? 'Transfer' : x.categoryName ?? 'Uncategorized'),
    where: x.type === 'transfer' ? `${x.accountName} to ${x.toAccountName}` : x.accountName,
    icon: x.type === 'transfer' ? 'swap-horizontal' : x.type.startsWith('debt') ? 'people' : x.categoryIcon ?? 'help',
  };
}
export function TxRow({ x, first, accountId, hidden }: { x: Tx; first?: boolean; accountId?: string; hidden?: boolean }) {
  const t = useTheme();
  const v = txView(x, accountId);
  const open = () => router.push(x.type.startsWith('debt') ? '/debts' : { pathname: '/entry', params: { id: x.id } });
  return <Row first={first} testID="tx-row" onPress={open} title={v.title} subtitle={[x.note && x.categoryName, v.where, time12(clockAt(x.occurredAt, x.tzOffsetMin))].filter(Boolean).join(', ')}
    left={<Badge icon={v.icon} color={slot(t, x.categoryColor)} />} right={<View style={{ maxWidth: 140 }}><Money value={v.amount} code={v.code} sign={!v.neutral} tone={v.neutral ? 'ink2' : v.incoming ? 'positive' : 'ink'} hidden={hidden} /></View>} />;
}

export function AccountCard({ a, onPress, hidden }: { a: Account; onPress: () => void; hidden?: boolean }) {
  const t = useTheme();
  const meta = ACCOUNT_TYPES[a.type];
  const owes = a.type === 'credit' || a.type === 'loan';
  const used = owes ? Math.max(0, -a.balance) : 0;
  const pct = a.creditLimit ? Number((BigInt(used) * 100n) / BigInt(a.creditLimit)) : 0;
  const white = { color: '#FFFFFF' };
  return (
    <Tap testID="account-card" onPress={onPress} label={`${a.name}, ${meta.label}`} style={{ flexBasis: '47%', flexGrow: 1, minHeight: 116, borderRadius: radius.lg, backgroundColor: t.cards[a.color % 8], padding: 14, justifyContent: 'space-between', gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Icon name={meta.icon} size={20} color="#FFFFFF" />
        <View style={{ flex: 1 }}><T v="label" lines={1} style={white}>{a.name}</T><T v="tiny" lines={1} style={white}>{meta.label}{a.dueDay ? `, due day ${a.dueDay}` : ''}</T></View>
      </View>
      <View style={{ gap: 4 }}>
        {!!a.creditLimit && <><View accessibilityLabel={`${pct}% of limit used`} style={{ height: 6, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.3)' }}><View style={{ height: 6, borderRadius: 6, width: `${Math.min(100, pct)}%`, backgroundColor: '#FFFFFF' }} /></View></>}
        <T v="tiny" style={white}>{owes && a.balance <= 0 ? (a.creditLimit ? `Owed, ${pct}% used` : 'Owed') : 'Balance'}</T>
        <Money value={owes && a.balance <= 0 ? used : a.balance} code={a.currency} v="heading" style={white} hidden={hidden} />
      </View>
    </Tap>
  );
}

/** A budget that starts on the 1st reads as "this month"; one that runs payday to payday does not. */
const periodWord = (b: Budget) => (b.period === 'weekly' ? 'this week' : b.period === 'monthly' && b.range.start.endsWith('-01') ? 'this month' : b.period === 'yearly' && b.range.start.endsWith('-01-01') ? 'this year' : 'this period');
export function BudgetLine({ b, code, hidden }: { b: Budget; code: string; hidden?: boolean }) {
  const t = useTheme();
  const s = b.status;
  const [color, tone, icon] = s.state === 'over' ? [t.negative, 'negative', 'alert-circle'] as const : s.state === 'ok' ? [t.primary, 'ink2', null] as const : [t.scheme === 'dark' ? t.warn : '#C98500', 'warn', 'warning'] as const;
  const m = (v: number) => (hidden ? '••••' : formatMoney(v, code, { trim: true }));
  const text = s.state === 'over' ? `Over by ${m(-s.remaining)}` : s.state === 'reached' ? `Limit reached ${periodWord(b)}` : `${m(s.remaining)} left ${periodWord(b)}${s.perDay > 0 && s.daysLeft > 1 ? `, about ${m(s.perDay)} a day` : ''}`;
  return (
    <View style={{ gap: 7 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name={b.icon} size={18} color={b.categoryId ? slot(t, b.color) : t.primary} />
        <T style={{ flex: 1 }} lines={1}>{b.name}</T>
        <T v="heading" lines={1}>{m(s.spent)}<T v="small" tone="ink3"> of {m(s.allocated)}</T></T>
      </View>
      <Progress percent={s.percent} color={color} label={`${b.name}: ${s.percent}% used`} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>{icon && <Icon name={icon} size={14} color={color} />}<T v="small" tone={tone} style={{ flex: 1 }}>{text}</T></View>
    </View>
  );
}
