import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { clockAt, type Day, diffDays, monthName, relativeDay, shortDate, time12, WEEKDAYS, weekday } from '../core/dates';
import { formatMoney, percentOf } from '../core/money';
import type { Account, AccountType, Budget, Category, Tx } from '../db/types';
import { useApp, useSubmit } from '../state/app';
import { Badge, Card, Icon, IconButton, Money, type Option, Progress, Row, Sheet, T, Tap } from './kit';
import { hexOf, isPicked, visibleOn } from '../core/colors';
import { BrandMark, CardFill, cardLook } from './BrandMark';
import { big, font, radius, type Theme, useTheme } from './theme';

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
const openEntry = (x: Tx) => router.push(x.type.startsWith('debt') ? '/debts' : { pathname: '/entry', params: { id: x.id } });
/** One entry on its own card, under its time, with a dot on the line that runs down the list. */
export function EntryCard({ x, accountId, hidden, day, onMenu, picked, onPick }: { /** Set while entries are being selected. */ picked?: boolean; onPick?: () => void; x: Tx; /** The account whose page this is. */ accountId?: string; hidden?: boolean; /** For a list that is not grouped by day. */ day?: string; onMenu: () => void }) {
  const t = useTheme();
  const v = txView(x, accountId);
  const moved = x.type === 'transfer';
  const where = moved && accountId ? (x.toAccountId === accountId ? `From ${x.accountName}` : `To ${x.toAccountName}`) : v.where;
  const kind = moved ? 'Transfer' : x.type.startsWith('debt') ? 'Debt payment' : x.type === 'income' ? 'Income' : 'Expense';
  const title = moved ? kind : x.categoryName ?? kind;
  const about = x.note || (title === kind ? '' : kind);
  const time = time12(clockAt(x.occurredAt, x.tzOffsetMin));
  return (
    <View style={{ gap: 6 }}>
      <T v="tiny" tone="ink3" style={{ marginLeft: 16 }}>{day ? `${day}, ${time}` : time}</T>
      <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
        <View style={{ width: 16, justifyContent: 'center' }}>
          <View style={{ position: 'absolute', left: 3.5, top: 8, bottom: 8, width: 1, backgroundColor: t.line }} />
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: v.neutral ? t.mark : v.incoming ? t.positive : t.negative }} />
        </View>
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', backgroundColor: t.surface, borderRadius: radius.lg }}>
          <Tap testID="tx-row" role={onPick ? 'checkbox' : 'button'} selected={onPick ? !!picked : undefined} onPress={onPick ?? (() => openEntry(x))} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingVertical: 13 }}>
            <Badge icon={v.icon} color={slot(t, x.categoryColor)} size={40} />
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}><T lines={2} style={font.bold}>{title}</T>{!!about && <T v="small" tone="ink3" lines={2}>{about}</T>}</View>
            <View style={{ alignItems: 'flex-end', gap: 5, maxWidth: '52%' }}>
              <Money value={v.amount} code={v.code} sign={!v.neutral} tone={v.neutral ? 'ink2' : v.incoming ? 'positive' : 'ink'} hidden={hidden} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: t.line, backgroundColor: t.bg }}><Icon name={moved ? 'swap-horizontal' : 'wallet'} size={11} color={t.ink3} /><T v="tiny" tone="ink2" lines={1} style={{ flexShrink: 1 }}>{where}</T></View>
            </View>
          </Tap>
          {onPick ? <View style={{ width: 44, alignItems: 'center' }}><Icon name={picked ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={picked ? t.mark : t.ink3} /></View>
            : <IconButton icon="ellipsis-vertical" color={t.ink3} label={`Options for ${v.title}`} onPress={onMenu} />}
        </View>
      </View>
    </View>
  );
}
/** A day in a list of entries, with what went out and came in. Tap it to fold the day away. */
export function DayHead({ day, today, out, into, code, shut, onToggle, hidden }: { day: Day; today: Day; out: number; into: number; code: string; shut: boolean; onToggle: () => void; hidden?: boolean }) {
  const t = useTheme();
  const near = diffDays(day, today);
  const name = near === 0 || near === 1 ? relativeDay(day, today) : WEEKDAYS[weekday(day)];
  const pill = (value: number, up: boolean) => <View style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9, backgroundColor: up ? t.positiveSoft : t.negativeSoft }}><Money value={value} code={code} sign v="tiny" tone={up ? 'positive' : 'negative'} hidden={hidden} /></View>;
  return (
    <Tap label={`${name}, ${shortDate(day)}, ${shut ? 'show' : 'hide'} entries`} onPress={onToggle} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: t.line }}>
      <View style={{ width: 14, alignSelf: 'flex-start', paddingTop: 4 }}><Icon name={shut ? 'caret-forward' : 'caret-down'} size={13} color={t.ink3} /></View>
      <View style={{ flex: 1, minWidth: 0 }}><T v="title" accessibilityRole="header">{name}</T><T v="tiny" tone="ink3">{monthName(day)} {Number(day.slice(8))}, {day.slice(0, 4)}</T></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6, maxWidth: '64%' }}>{out > 0 && pill(-out, false)}{into > 0 && pill(into, true)}</View>
    </Tap>
  );
}
/** The edit and delete menu that entry cards share. Put `sheet` on the page once. */
export function useEntryMenu(accountId?: string) {
  const { repo, toast } = useApp();
  const t = useTheme();
  const { submit, busy } = useSubmit();
  const [x, open] = useState<Tx | null>(null);
  const close = () => open(null);
  return { open, sheet: (
    <Sheet open={!!x} onClose={close} title={x ? txView(x, accountId).title : ''}>
      {x && <Card pad={false}>
        <Row first title={x.type.startsWith('debt') ? 'Open debts' : 'Edit'} left={<Icon name="create-outline" />} onPress={() => { close(); openEntry(x); }} />
        <Row title="Delete" left={<Icon name="trash-outline" color={t.negative} />} onPress={busy ? undefined : () => { close(); void submit(() => repo.deleteTx(x.id).catch((e: Error) => { throw new Error(e.message); }), () => toast({ message: 'Entry deleted', undo: () => repo.restoreTx(x.id) })); }} />
      </Card>}
    </Sheet>
  ) };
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
          <T v="heading" lines={2} accessibilityRole={header ? 'header' : undefined} style={[ink, { flex: 1, ...font.black }]}>{a.name}</T>
          <T v="label" style={ink}>{ACCOUNT_TYPES[a.type].label}</T>
        </View>
        <View><T v="caps" style={ink}>{owes ? 'Owed' : 'Balance'}</T><Money value={owes ? -a.balance : a.balance} code={a.currency} v="display" style={ink} hidden={hidden} /></View>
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
  const tiny = [ink, { fontSize: 8.5, lineHeight: 12, letterSpacing: 0.2 }];
  const above = [...tiny, !owes && { textTransform: 'uppercase' as const, letterSpacing: 0.8 }];
  const kind = <T v="tiny" lines={1} style={tiny}>{meta.label} • {a.currency}</T>;
  const amount = <Money value={owes ? used : a.balance} code={a.currency} v="heading" style={[ink, { ...big(font.black), ...(small && Math.abs(a.balance) >= 1e8 ? { fontSize: 13.5, lineHeight: 20 } : { fontSize: 17, lineHeight: 22 }) }]} hidden={hidden} />;
  return (
    <Tap testID="account-card" onPress={onPress} onLongPress={onHold} onPressOut={onLetGo} label={`${a.name}, ${meta.label}`} hint="Hold to rearrange"
      style={[{ flex: 1, borderRadius: radius.lg, padding: 13, overflow: 'hidden' }, list ? { flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 46 } : { justifyContent: 'space-between' }]}>
      {list ? <>{face}<View style={{ flex: 1 }}><T v="label" lines={1} style={[ink, { ...font.black, fontSize: 13.5, lineHeight: 18 }]}>{a.name}</T>{kind}</View><View style={{ maxWidth: '48%', alignItems: 'flex-end' }}>{amount}{owes && <T v="tiny" style={tiny}>Owed</T>}</View></> : (
        <>
          <View style={{ gap: 4 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: small ? 26 : 28, minHeight: 26 }}>{face}<T lines={2} v="small" style={[ink, { flex: 1, ...font.black, fontSize: small ? 11.5 : 13.5, lineHeight: 16 }]}>{a.name}</T></View>{kind}</View>
          <View style={{ gap: 1 }}>
            <T v="tiny" lines={1} style={above}>{owes ? `Owed${a.creditLimit ? `, ${pct}% of limit` : a.dueDay ? `, due day ${a.dueDay}` : ''}` : 'Balance'}</T>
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
        <T style={{ flex: 1 }} lines={2}>{b.name}</T>
        <T v="heading" lines={1}>{m(s.spent)}<T v="small" tone="ink3"> of {m(s.allocated)}</T></T>
      </View>
      <Progress percent={s.percent} color={color} label={`${b.name}: ${s.percent}% used`} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>{icon && <Icon name={icon} size={14} color={color} />}<T v="small" tone={tone} style={{ flex: 1 }}>{text}</T></View>
    </View>
  );
}
