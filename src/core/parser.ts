import { addDays, addMonths, type Day, isDay, weekday, WEEKDAYS } from './dates';
import { MoneyError, parseAmount } from './money';

/**
 * Turns "coffee 120 gcash yesterday" into a draft entry. It is a set of plain rules that
 * run on the device, and every result is shown for confirmation before it is saved.
 */
export type ParseContext = {
  today: Day;
  accounts: { id: string; name: string; currency: string; exponent: number }[];
  categories: { id: string; name: string; kind: 'expense' | 'income' }[];
  defaultAccountId: string | null;
  /** Past notes mapped to the category last used for them. */
  history?: Record<string, string>;
};
export type Draft = {
  type: 'expense' | 'income' | 'transfer';
  amount: number; accountId: string | null; toAccountId: string | null;
  categoryId: string | null; note: string; date: Day;
};
export type ParseResult = { ok: true; draft: Draft; text: string } | { ok: false; error: string; text: string };

const INCOME = /\b(salary|sweldo|payday|bonus|received|got paid|income|refund|cashback|interest|allowance|commission|freelance)\b/i;
const TRANSFER = /\b(transfer(?:red)?|moved?|withdr[ae]w|cash ?in|top ?up)\b/i;
const HINTS: [RegExp, string][] = [
  [/\b(grocer\w*|supermarket|palengke|puregold)\b/i, 'Groceries'],
  [/\b(coffee|lunch|dinner|breakfast|snacks?|meal|food|restaurant|milk ?tea|pizza|starbucks|mcdo\w*|jollibee|ulam)\b/i, 'Food'],
  [/\b(bus|jeep\w*|taxi|grab|uber|train|mrt|lrt|fare|gas|fuel|parking|toll)\b/i, 'Transport'],
  [/\b(electric\w*|water bill|internet|wifi|phone bill|postpaid|load|meralco|bills?)\b/i, 'Bills'],
  [/\b(rent|mortgage|condo|dues)\b/i, 'Home'],
  [/\b(movie|cinema|netflix|spotify|games?|concert)\b/i, 'Fun'],
  [/\b(doctor|medicine|pharmacy|dentist|gym|vitamins)\b/i, 'Health'],
  [/\b(shirt|shoes|clothes|shopping|shopee|lazada|amazon)\b/i, 'Shopping'],
  [/\b(salary|sweldo|payday)\b/i, 'Salary'],
  [/\b(freelance|commission|client)\b/i, 'Freelance'],
  [/\binterest\b/i, 'Interest'],
];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function takeDate(text: string, today: Day): { text: string; date: Day } {
  const cut = (re: RegExp, fn: (m: RegExpExecArray) => Day | null) => {
    const m = re.exec(text);
    if (!m) return null;
    const date = fn(m);
    return date ? { text: text.replace(m[0], ' '), date } : null;
  };
  return (
    cut(/\b(\d{4}-\d{2}-\d{2})\b/, (m) => (isDay(m[1]) ? m[1] : null)) ??
    cut(/\btoday\b/i, () => today) ??
    cut(/\b(yesterday|kahapon)\b/i, () => addDays(today, -1)) ??
    cut(/\b(\d{1,3}) days? ago\b/i, (m) => addDays(today, -Number(m[1]))) ??
    cut(/\blast week\b/i, () => addDays(today, -7)) ??
    cut(/\blast month\b/i, () => addMonths(today, -1)) ??
    cut(/\b(?:last|on|this)\s+(sun|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)(?:day)?\b/i, (m) => {
      const target = WEEKDAYS.findIndex((w) => w.toLowerCase().startsWith(m[1].toLowerCase().slice(0, 3)));
      return addDays(today, -((weekday(today) - target + 7) % 7 || 7));
    }) ?? { text, date: today }
  );
}

/** Every match that does not directly follow something in `after`. A regular expression can say this itself, but iPhones before iOS 16.4 cannot read one that does, and would open a blank page. */
function* findAll(text: string, re: RegExp, after: RegExp) {
  for (let from = 0; from <= text.length;) {
    re.lastIndex = from;
    const m = re.exec(text);
    if (!m) return;
    const blocked = after.test(text.slice(0, m.index));
    if (!blocked) yield m;
    from = blocked ? m.index + (text.codePointAt(m.index)! > 0xffff ? 2 : 1) : m.index + Math.max(1, m[0].length);
  }
}
const wholeWord = (text: string, word: string) => findAll(text, new RegExp(`${esc(word)}(?![\\p{L}\\p{N}])`, 'giu'), /[\p{L}\p{N}]$/u).next().value ?? null;

/** Longest name wins, so "BPI Savings" is not mistaken for "BPI". */
function findAccounts(text: string, accounts: ParseContext['accounts']) {
  const hits: { id: string; index: number; length: number }[] = [];
  const keys = accounts.flatMap((a) => {
    const first = a.name.split(/\s+/)[0];
    const unique = first.length >= 3 && accounts.filter((b) => b.name.toLowerCase().startsWith(first.toLowerCase())).length === 1;
    return [{ id: a.id, key: a.name }, ...(unique && first !== a.name ? [{ id: a.id, key: first }] : [])];
  }).sort((a, b) => b.key.length - a.key.length);
  for (const { id, key } of keys) {
    const m = wholeWord(text, key);
    if (!m || hits.some((h) => h.id === id || (m.index < h.index + h.length && h.index < m.index + key.length))) continue;
    hits.push({ id, index: m.index, length: key.length });
  }
  return hits.sort((a, b) => a.index - b.index);
}

export function parseLine(line: string, ctx: ParseContext): ParseResult {
  const text = line.trim();
  const fail = (error: string): ParseResult => ({ ok: false, error, text });
  if (!text) return fail('Type something like "coffee 120"');
  let { text: rest, date } = takeDate(text, ctx.today);

  const hits = findAccounts(rest, ctx.accounts);
  let masked = rest;
  for (const h of hits) masked = masked.slice(0, h.index) + ' '.repeat(h.length) + masked.slice(h.index + h.length);
  const amounts = [...findAll(masked, /(?:₱|\$|€|£|¥|php\s?|p(?=\d))?(\d[\d,]*(?:\.\d+)?)\s?(k|m)?(?![\p{L}\p{N}])/giu, /[\p{L}\p{N}.]$/u)];
  if (amounts.length === 0) return fail('Add an amount, for example "lunch 250"');
  if (amounts.length > 1) return fail('Found more than one amount. Put each entry on its own line');

  const isTransfer = hits.length >= 2 && (TRANSFER.test(masked) || /\bto\b/i.test(masked));
  if (TRANSFER.test(masked) && !isTransfer) return fail('Name both accounts, for example "transfer 500 Bank to Cash"');
  const type: Draft['type'] = isTransfer ? 'transfer' : INCOME.test(masked) ? 'income' : 'expense';

  // Read "to X from Y" as well as "X to Y".
  let from: string | null = hits[0]?.id ?? null;
  let to: string | null = isTransfer ? hits[1].id : null;
  if (isTransfer && /\bto\s*$/i.test(rest.slice(0, hits[0].index))) [from, to] = [to, from];
  const accountId = from ?? ctx.defaultAccountId;
  const exponent = ctx.accounts.find((a) => a.id === accountId)?.exponent ?? 2;

  let amount: number;
  try {
    const m = amounts[0];
    const shift = m[2]?.toLowerCase() === 'k' ? 3 : m[2]?.toLowerCase() === 'm' ? 6 : 0;
    const [w, f = ''] = m[1].replace(/,/g, '').split('.');
    const padded = f.padEnd(shift, '0');
    amount = parseAmount(`${w}${padded.slice(0, shift)}.${padded.slice(shift) || '0'}`, exponent);
  } catch (e) {
    return fail(e instanceof MoneyError ? e.message : 'Could not read the amount');
  }
  if (amount <= 0) return fail('Amount must be more than zero');

  let note = masked.replace(amounts[0][0], ' ');
  if (isTransfer) note = note.replace(TRANSFER, ' ');
  note = note.replace(/^\s*(spent|paid|bought|received|got)\b/i, ' ')
    .replace(/\b(from|to|via|using|with|into|on|for|my|in|account)\b(?=\s*(?:$|\b(?:from|to|via|using|with|into|on|for|my|in|account)\b))/gi, ' ')
    .replace(/^\s*(on|for|at|from|to|my)\b/i, ' ').replace(/\s+/g, ' ').trim();
  // One more pass for a connector left dangling by the pass above.
  note = note.replace(/\s+(from|to|via|using|with|into|on|for|my|in)$/i, '').replace(/^(from|to|on|for|at)\b\s*/i, '');

  let categoryId: string | null = null;
  if (type !== 'transfer') {
    const pool = ctx.categories.filter((c) => c.kind === type);
    const named = [...pool].sort((a, b) => b.name.length - a.name.length)
      .find((c) => wholeWord(masked, c.name));
    const past = ctx.history?.[note.toLowerCase()];
    const hint = HINTS.filter(([re]) => re.test(masked)).map(([, n]) => pool.find((c) => c.name === n)).find(Boolean);
    categoryId = (past && pool.some((c) => c.id === past) ? past : null) ?? named?.id ?? hint?.id ?? null;
  }
  return { ok: true, text, draft: { type, amount, accountId, toAccountId: to, categoryId, note: note.slice(0, 200), date } };
}

export const parseEntries = (text: string, ctx: ParseContext): ParseResult[] =>
  text.split(/\n|;/).filter((l) => l.trim()).map((l) => parseLine(l, ctx));
