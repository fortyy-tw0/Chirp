import { divRound, MAX_MINOR, MoneyError } from './money';

/** Exact calculator for the amount pad. Works in fractions, so 0.1+0.2 is 0.3 and 100÷3×3 is 100. */
type Frac = { n: bigint; d: bigint };
const OPS = '+-×÷';

export function isExpression(text: string): boolean {
  return /[+\-×÷]/.test(text.slice(1));
}

export function evaluate(text: string, exponent: number): number {
  const tokens = text.replace(/\*/g, '×').replace(/\//g, '÷').replace(/[+\-×÷]+$/, '').match(/\d*\.?\d+|\d+\.?|[+\-×÷]/g) ?? [];
  if (tokens.length === 0) return 0;
  const terms: Frac[] = [];
  let pending = '+';
  let expectNumber = true;
  for (const t of tokens) {
    if (OPS.includes(t)) {
      if (expectNumber) throw new MoneyError('Check the calculation');
      pending = t;
      expectNumber = true;
      continue;
    }
    if (!expectNumber) throw new MoneyError('Check the calculation');
    const [w, f = ''] = t.split('.');
    let v: Frac = { n: BigInt((w || '0') + f), d: 10n ** BigInt(f.length) };
    if (pending === '×' || pending === '÷') {
      const last = terms.pop()!;
      if (pending === '÷') {
        if (v.n === 0n) throw new MoneyError('Cannot divide by zero');
        v = { n: v.d, d: v.n };
      }
      terms.push({ n: last.n * v.n, d: last.d * v.d });
    } else {
      terms.push(pending === '-' ? { n: -v.n, d: v.d } : v);
    }
    expectNumber = false;
  }
  const total = terms.reduce((a, b) => ({ n: a.n * b.d + b.n * a.d, d: a.d * b.d }), { n: 0n, d: 1n });
  const minor = divRound(total.n * 10n ** BigInt(exponent), total.d);
  if (minor > BigInt(MAX_MINOR) || minor < -BigInt(MAX_MINOR)) throw new MoneyError('That amount is too large');
  return Number(minor);
}

/** Applies one key press, refusing keys that would make the expression malformed. */
export function pressKey(text: string, key: string, exponent: number): string {
  if (key === 'back') return text.slice(0, -1);
  if (key === 'clear') return '';
  if (OPS.includes(key)) {
    if (!text) return text;
    return /[+\-×÷]$/.test(text) ? text.slice(0, -1) + key : text + key;
  }
  const operand = /[^+\-×÷]*$/.exec(text)![0];
  if (key === '.') {
    if (exponent === 0 || operand.includes('.')) return text;
    return text + (operand ? '.' : '0.');
  }
  const frac = operand.split('.')[1];
  if (frac !== undefined && frac.length + key.length > exponent) return text;
  if (operand.replace('.', '').length + key.length > 12) return text;
  if (operand === '0') return /^0+$/.test(key) ? text : text.slice(0, -1) + key;
  if (!operand && /^0+$/.test(key)) return text + '0';
  return text + key;
}
