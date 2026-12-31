import { router } from 'expo-router';
import { View } from 'react-native';
import { clockAt, time12 } from '../core/dates';
import { formatMoney, percentOf } from '../core/money';
import type { Account, AccountType, Budget, Category, Tx } from '../db/types';
import { Badge, Icon, Money, type Option, Progress, Row, T, Tap } from './kit';
import { hexOf, isPicked, visibleOn } from '../core/colors';
import { BrandMark, CardFill, cardLook } from './BrandMark';
import { font, radius, type Theme, useTheme } from './theme';

/** Listed in this order when choosing one. */
export const ACCOUNT_TYPES: Record<AccountType, { label: string; icon: string; about: string }> = {
  cash: { label: 'Cash', icon: 'cash', about: 'Money on hand' },
  bank: { label: 'Bank account', icon: 'business', about: 'Money you use every day' },
  ewallet: { label: 'E-wallet', icon: 'phone-portrait', about: 'Money on your phone' },
  savings: { label: 'Savings', icon: 'leaf', about: 'Money you set aside' },
  credit: { label: 'Credit card', icon: 'card', about: 'Money you owe' },
  loan: { label: 'Loan', icon: 'document-text', about: 'A debt you pay down' },
  asset: { label: 'Asset', icon: 'home', about: 'What a thing you own is worth' },
  stocks: { label: 'Stocks', icon: 'stats-chart', about: 'Shares and funds' },
  crypto: { label: 'Crypto', icon: 'logo-bitcoin', about: 'Digital coins' },
  investment: { label: 'Investment', icon: 'trending-up', about: 'Other money you put to work' },
};
export const slot = (t: Theme, i: number | null | undefined) => (i == null || i < 0 ? t.other : isPicked(i) ? visibleOn(hexOf(i, t.series), t.surface) : t.series[i % 8]);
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
export function TxRow({ x, first, accountId, hidden, day }: { /** For a list that is not grouped by day. */ day?: string; x: Tx; first?: boolean; accountId?: string; hidden?: boolean }) {
  const t = useTheme();
  const v = txView(x, accountId);
  const open = () => router.push(x.type.startsWith('debt') ? '/debts' : { pathname: '/entry', params: { id: x.id } });
  return <Row first={first} testID="tx-row" onPress={open} title={v.title} subtitle={[!day && x.note && x.categoryName, v.where, day ?? time12(clockAt(x.occurredAt, x.tzOffsetMin))].filter(Boolean).join(', ')}
    left={<Badge icon={v.icon} color={slot(t, x.categoryColor)} />} right={<View style={{ maxWidth: 140 }}><Money value={v.amount} code={v.code} sign={!v.neutral} tone={v.neutral ? 'ink2' : v.incoming ? 'positive' : 'ink'} hidden={hidden} /></View>} />;
}

/** An account's bank logo, or its kind on its own color. */
export function AccountIcon({ a, size = 40 }: { a: Account; size?: number }) {
  const look = cardLook(useTheme(), a);
  if (look.brand) return <BrandMark brand={look.brand} size={size} />;
  return <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: look.fill, alignItems: 'center', justifyContent: 'center' }}><Icon name={ACCOUNT_TYPES[a.type].icon} size={size * 0.5} color={look.ink} /></View>;
}
/** The large card, on an account's page and while making one. */
export function BigCard({ a, hidden, header }: { a: Account; hidden?: boolean; /** Names the page. */ header?: boolean }) {
  const look = cardLook(useTheme(), a);
  const ink = { color: look.ink };
  const owes = a.type === 'credit' || a.type === 'loan';
  return (
    <>
      <CardFill color={look.fill} radius={radius.xl} />
      <View style={{ flex: 1, padding: 18, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {look.brand ? <BrandMark brand={look.brand} size={44} /> : <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.24)', alignItems: 'center', justifyContent: 'center' }}><Icon name={ACCOUNT_TYPES[a.type].icon} size={23} color={ink.color} /></View>}
          <T v="heading" lines={2} accessibilityRole={header ? 'header' : undefined} style={[ink, { flex: 1 }]}>{a.name}</T>
          <T v="label" style={ink}>{ACCOUNT_TYPES[a.type].label}</T>
        </View>
        <View><T v="label" style={ink}>{owes ? 'Owed' : 'Balance'}</T><Money value={owes ? -a.balance : a.balance} code={a.currency} v="display" style={ink} hidden={hidden} /></View>
      </View>
    </>
  );
}
/** What an account card says. The grid sets its size and draws the color behind and the options button on top. */
export function AccountCard({ a, small, list, onPress, onHold, onLetGo, hidden }: { a: Account; small?: boolean; list?: boolean; onPress: () => void; onHold?: () => void; onLetGo?: () => void; hidden?: boolean }) {
  const meta = ACCOUNT_TYPES[a.type];
  const owes = (a.type === 'credit' || a.type === 'loan') && a.balance <= 0;
  const used = Math.max(0, -a.balance);
  const pct = a.creditLimit ? percentOf(used, a.creditLimit) : 0;
  const look = cardLook(useTheme(), a);
  const ink = { color: look.ink };
  const tile = small ? 22 : 26;
  const face = look.brand ? <BrandMark brand={look.brand} size={tile} /> : <View style={{ width: tile, height: tile, borderRadius: tile * 0.3, backgroundColor: 'rgba(255,255,255,0.24)', alignItems: 'center', justifyContent: 'center' }}><Icon name={meta.icon} size={small ? 13 : 15} color={ink.color} /></View>;
  const tiny = [ink, { fontSize: 9.5, lineHeight: 13 }];
  const kind = <T v="tiny" lines={1} style={tiny}>{meta.label} • {a.currency}</T>;
  const amount = <Money value={owes ? used : a.balance} code={a.currency} v="heading" style={[ink, { fontSize: 14, lineHeight: 19 }]} hidden={hidden} />;
  return (
    <Tap testID="account-card" onPress={onPress} onLongPress={onHold} onPressOut={onLetGo} label={`${a.name}, ${meta.label}`} hint="Hold to rearrange"
      style={[{ flex: 1, borderRadius: radius.lg, padding: 13, overflow: 'hidden' }, list ? { flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 46 } : { justifyContent: 'space-between' }]}>
      {list ? <>{face}<View style={{ flex: 1 }}><T v="label" lines={1} style={[ink, font.bold]}>{a.name}</T>{kind}</View><View style={{ maxWidth: '48%', alignItems: 'flex-end' }}>{amount}{owes && <T v="tiny" style={tiny}>Owed</T>}</View></> : (
        <>
          <View style={{ gap: 4 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: small ? 26 : 28, minHeight: 26 }}>{face}<T lines={2} v="small" style={[ink, { flex: 1, ...font.bold, lineHeight: 15 }]}>{a.name}</T></View>{kind}</View>
          <View style={{ gap: 1 }}>
            <T v="tiny" lines={1} style={tiny}>{owes ? `Owed${a.creditLimit ? `, ${pct}% of limit` : a.dueDay ? `, due day ${a.dueDay}` : ''}` : 'Balance'}</T>
            {amount}
            {!owes && !!a.minBalance && !hidden && <T v="tiny" lines={1} style={tiny}>Keep at least {formatMoney(a.minBalance, a.currency, { trim: true })}</T>}
            {!!a.creditLimit && <View style={{ height: 4, borderRadius: 4, marginTop: 3, backgroundColor: 'rgba(128,128,128,0.35)' }}><View style={{ height: 4, borderRadius: 4, width: `${Math.min(100, pct)}%`, backgroundColor: ink.color }} /></View>}
          </View>
        </>
      )}
    </Tap>
  );
}

/** A budget that starts on the 1st reads as "this month"; one that runs payday to payday does not. */
const periodWord = (b: Budget) => (b.period === 'weekly' ? 'this week' : b.period === 'monthly' && b.range.start.endsWith('-01') ? 'this month' : b.period === 'yearly' && b.range.start.endsWith('-01-01') ? 'this year' : 'this period');
export function BudgetLine({ b, code, hidden }: { b: Budget; code: string; hidden?: boolean }) {
  const t = useTheme();
  const s = b.status;
  const [color, tone, icon] = s.state === 'over' ? [t.negative, 'negative', 'alert-circle'] as const : s.state === 'ok' ? [t.positive, 'ink2', null] as const : [t.warn, 'warn', 'warning'] as const;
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
