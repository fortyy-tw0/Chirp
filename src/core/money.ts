/**
 * Money is always an integer count of minor units (centavos, cents, yen).
 * Nothing in the app adds, multiplies or stores a fractional amount.
 * Products and quotients go through BigInt and are rounded once, half away from zero.
 */
export type Currency = { code: string; symbol: string; exponent: number; name: string };

export const CURRENCIES: Currency[] = [
  { code: 'PHP', symbol: '₱', exponent: 2, name: 'Philippine peso' },
  { code: 'USD', symbol: '$', exponent: 2, name: 'US dollar' },
  { code: 'EUR', symbol: '€', exponent: 2, name: 'Euro' },
  { code: 'GBP', symbol: '£', exponent: 2, name: 'British pound' },
  { code: 'JPY', symbol: '¥', exponent: 0, name: 'Japanese yen' },
  { code: 'KRW', symbol: '₩', exponent: 0, name: 'South Korean won' },
  { code: 'SGD', symbol: 'S$', exponent: 2, name: 'Singapore dollar' },
  { code: 'AUD', symbol: 'A$', exponent: 2, name: 'Australian dollar' },
  { code: 'CAD', symbol: 'C$', exponent: 2, name: 'Canadian dollar' },
  { code: 'HKD', symbol: 'HK$', exponent: 2, name: 'Hong Kong dollar' },
  { code: 'AED', symbol: 'AED ', exponent: 2, name: 'UAE dirham' },
  { code: 'INR', symbol: '₹', exponent: 2, name: 'Indian rupee' },
  { code: 'KWD', symbol: 'KD ', exponent: 3, name: 'Kuwaiti dinar' },
];

/** Largest single amount accepted. Leaves room to sum hundreds of them inside 2^53. */
export const MAX_MINOR = 10_000_000_000_000;
export const RATE_DIGITS = 10;
const RATE_SCALE = 10n ** BigInt(RATE_DIGITS);

export class MoneyError extends Error {}

export function currency(code: string): Currency {
  const found = CURRENCIES.find((c) => c.code === code);
  if (!found) throw new MoneyError(`Unknown currency ${code}`);
  return found;
}

export function assertMinor(value: number): number {
  if (!Number.isSafeInteger(value)) throw new MoneyError('Amount is not a whole number of minor units');
  return value;
}

export function sum(values: Iterable<number>): number {
  let total = 0;
  for (const v of values) total = assertMinor(total + assertMinor(v));
  return total;
}

/** Integer division rounded half away from zero. */
export function divRound(num: bigint, den: bigint): bigint {
  if (den === 0n) throw new MoneyError('Cannot divide by zero');
  if (den < 0n) return divRound(-num, -den);
  const neg = num < 0n;
  const n = neg ? -num : num;
  const q = (n * 2n + den) / (den * 2n);
  return neg ? -q : q;
}

/** value × num ÷ den with one rounding step. */
export function mulDiv(value: number, num: number, den: number): number {
  return assertMinor(Number(divRound(BigInt(assertMinor(value)) * BigInt(num), BigInt(den))));
}

/** "1,234.5" to 123450 for exponent 2. Rejects extra decimals instead of silently rounding them. */
export function parseAmount(text: string, exponent: number): number {
  const clean = text.trim().replace(/,/g, '');
  const m = /^(-?)(\d*)(?:\.(\d*))?$/.exec(clean);
  if (!m || (!m[2] && !m[3])) throw new MoneyError('Enter an amount');
  const frac = m[3] ?? '';
  if (frac.length > exponent && /[1-9]/.test(frac.slice(exponent))) {
    throw new MoneyError(exponent === 0 ? 'This currency has no decimals' : `Use at most ${exponent} decimal places`);
  }
  const digits = (m[2] || '0') + frac.slice(0, exponent).padEnd(exponent, '0');
  const value = Number(digits);
  if (!Number.isSafeInteger(value) || value > MAX_MINOR) throw new MoneyError('That amount is too large');
  return m[1] && value !== 0 ? -value : value;
}

/** Plain decimal string with no grouping, for inputs and CSV. */
export function toDecimal(minor: number, exponent: number): string {
  const neg = minor < 0;
  const s = String(Math.abs(assertMinor(minor))).padStart(exponent + 1, '0');
  const whole = s.slice(0, s.length - exponent);
  return (neg ? '-' : '') + whole + (exponent ? '.' + s.slice(s.length - exponent) : '');
}

export function formatMoney(minor: number, code: string, opts: { sign?: boolean; trim?: boolean } = {}): string {
  const c = currency(code);
  let [whole, frac] = toDecimal(Math.abs(minor), c.exponent).split('.');
  whole = whole.replace(/\B(?=(\d{3})+$)/g, ',');
  if (opts.trim && frac && /^0+$/.test(frac)) frac = '';
  const sign = minor < 0 ? '−' : opts.sign && minor > 0 ? '+' : '';
  return `${sign}${c.symbol}${whole}${frac ? '.' + frac : ''}`;
}

/** Compact axis label. Display only. */
export function formatCompact(minor: number, code: string): string {
  const c = currency(code);
  const units = Number(divRound(BigInt(Math.abs(minor)), 10n ** BigInt(c.exponent)));
  const sign = minor < 0 ? '−' : '';
  const short = (n: number, d: number, s: string) => `${String(Math.round((n / d) * 10) / 10)}${s}`;
  const body = units >= 1e6 ? short(units, 1e6, 'M') : units >= 1e3 ? short(units, 1e3, 'k') : String(units);
  return `${sign}${c.symbol}${body}`;
}

/** Validates an exchange rate and returns its canonical decimal text. */
export function normalizeRate(text: string): string {
  const m = /^(\d{1,9})?(?:\.(\d{1,10}))?$/.exec(text.trim().replace(/,/g, ''));
  if (!m || (!m[1] && !m[2])) throw new MoneyError('Enter a rate such as 56.25');
  const frac = (m[2] ?? '').replace(/0+$/, '');
  const whole = String(Number(m[1] ?? '0'));
  if (whole === '0' && !frac) throw new MoneyError('Rate must be greater than zero');
  return frac ? `${whole}.${frac}` : whole;
}

function rateToScaled(rate: string): bigint {
  const [w, f = ''] = normalizeRate(rate).split('.');
  return BigInt(w) * RATE_SCALE + BigInt(f.padEnd(RATE_DIGITS, '0'));
}

/** Converts using "1 unit of `from` = rate units of `to`". */
export function convert(minor: number, from: string, to: string, rate: string): number {
  if (from === to) return assertMinor(minor);
  const num = BigInt(assertMinor(minor)) * rateToScaled(rate) * 10n ** BigInt(currency(to).exponent);
  const den = RATE_SCALE * 10n ** BigInt(currency(from).exponent);
  return assertMinor(Number(divRound(num, den)));
}

/** Whole percentage, rounded down so 99.9% never reads as 100% and 100% means the limit was reached. */
export function percentOf(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Number((BigInt(assertMinor(part)) * 100n) / BigInt(assertMinor(whole)));
}

/** Whole percentages that always add up to 100 (largest remainder method). */
export function shares(values: number[]): number[] {
  const total = sum(values);
  if (total <= 0) return values.map(() => 0);
  const T = BigInt(total);
  const parts = values.map((v, i) => ({ i, q: Number((BigInt(v) * 100n) / T), r: (BigInt(v) * 100n) % T }));
  let left = 100 - parts.reduce((a, p) => a + p.q, 0);
  for (const p of [...parts].sort((a, b) => (a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1))) {
    if (left <= 0) break;
    p.q += 1;
    left -= 1;
  }
  return parts.map((p) => p.q);
}
