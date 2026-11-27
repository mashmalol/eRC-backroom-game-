import { DECIMALS, SCALE } from '../config/chain.js';

/** Raw base units → human BACK, without Number. */
export function toHuman(raw) {
  const v = BigInt(raw);
  const whole = v / SCALE;
  const frac = v % SCALE;
  if (frac === 0n) return whole;
  return `${whole}.${frac.toString().padStart(DECIMALS, '0').replace(/0+$/, '')}`;
}

/** Human BACK → raw base units. Accepts strings with commas and a decimal point. */
export function toRaw(human) {
  if (typeof human === 'bigint') return human * SCALE;
  const s = String(human).replace(/,/g, '').trim();
  if (!/^\d*\.?\d*$/.test(s) || s === '' || s === '.') throw new Error(`Not an amount: ${human}`);
  const [whole = '0', frac = ''] = s.split('.');
  const padded = (frac + '0'.repeat(DECIMALS)).slice(0, DECIMALS);
  return BigInt(whole || '0') * SCALE + BigInt(padded || '0');
}

/** Format raw base units with thousands separators and up to 2 decimals. */
export function fmtBack(raw, { compact = false } = {}) {
  const v = BigInt(raw);
  const neg = v < 0n;
  const abs = neg ? -v : v;
  const whole = abs / SCALE;
  const frac = abs % SCALE;
  const wholeStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (compact && whole >= 1_000_000n) {
    const units = [
      [1_000_000_000_000n, 'T'],
      [1_000_000_000n, 'B'],
      [1_000_000n, 'M'],
    ];
    for (const [div, suffix] of units) {
      if (whole < div) continue;
      const base = Number(whole / div);
      const rem = Number((whole % div) * 1000n / div) / 1000;
      const value = base + rem;
      const digits = value >= 100 ? 0 : 1;
      return `${neg ? '-' : ''}${value.toFixed(digits)}${suffix}`;
    }
  }
  if (frac === 0n) return `${neg ? '-' : ''}${wholeStr}`;
  const fracStr = (frac / 10n ** BigInt(DECIMALS - 2)).toString().padStart(2, '0').replace(/0+$/, '');
  return `${neg ? '-' : ''}${wholeStr}${fracStr ? `.${fracStr}` : ''}`;
}

/** Human BACK count with separators, e.g. 90000n → "90,000". */
export function fmtHuman(v) {
  return BigInt(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function shortAddress(a) {
  return a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '—';
}

export function fmtDuration(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function fmtClock(sec) {
  return fmtDuration(sec);
}

export function clampBack(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function minBig(...values) {
  return values.reduce((a, b) => (b < a ? b : a));
}
