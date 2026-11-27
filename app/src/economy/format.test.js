import { describe, expect, it } from 'vitest';
import {
  DECIMALS, MAX_SUPPLY, SCALE, practiceConfig,
} from '../config/chain.js';
import {
  clampBack, fmtBack, fmtDuration, fmtHuman, minBig, shortAddress, toHuman, toRaw,
} from './format.js';

describe('format', () => {
  it('keeps MAX_SUPPLY exact', () => {
    expect(MAX_SUPPLY).toBe(666_666_666_666n * 10n ** 10n);
    expect(SCALE).toBe(10n ** BigInt(DECIMALS));
  });

  it('parses human BACK with commas and decimals', () => {
    expect(toRaw('500')).toBe(500n * SCALE);
    expect(toRaw('1,000')).toBe(1000n * SCALE);
    expect(toRaw('0.5')).toBe(SCALE / 2n);
    expect(toRaw('0.0000000001')).toBe(1n);
    expect(toRaw('12.3456789012')).toBe(123_456_789_012n);
    expect(toRaw(500n)).toBe(500n * SCALE);
  });

  it('rejects malformed amounts', () => {
    for (const bad of ['', '.', 'abc', '1.2.3', '-5', '1e6']) {
      expect(() => toRaw(bad)).toThrow();
    }
  });

  it('round-trips raw and human values', () => {
    for (const raw of [0n, 1n, SCALE, 500n * SCALE, 90_000n * SCALE, MAX_SUPPLY]) {
      expect(toRaw(toHuman(raw))).toBe(raw);
    }
  });

  it('formats BACK with separators and trims zero fractions', () => {
    expect(fmtBack(500n * SCALE)).toBe('500');
    expect(fmtBack(90_000n * SCALE)).toBe('90,000');
    expect(fmtBack(SCALE / 2n)).toBe('0.5');
    expect(fmtBack(1n)).toBe('0');
    expect(fmtBack(1_500_000n * SCALE, { compact: true })).toBe('1.5M');
    expect(fmtBack(20_000_000_000n * SCALE, { compact: true })).toBe('20.0B');
    expect(fmtBack(2_000_000_000n * SCALE, { compact: true })).toBe('2.0B');
  });

  it('formats durations and addresses', () => {
    expect(fmtDuration(0)).toBe('0:00');
    expect(fmtDuration(59)).toBe('0:59');
    expect(fmtDuration(3600)).toBe('1:00:00');
    expect(shortAddress('0x1234567890abcdef1234567890abcdef12345678')).toBe('0x1234…5678');
    expect(shortAddress(null)).toBe('—');
  });

  it('provides small numeric helpers', () => {
    expect(fmtHuman(90_000n)).toBe('90,000');
    expect(clampBack(5n, 1n, 3n)).toBe(3n);
    expect(minBig(4n, 2n, 8n)).toBe(2n);
  });

  it('keeps practice reserves in raw base units', () => {
    const cfg = practiceConfig();
    expect(cfg.emissionReserve).toBe(20_000_000_000n * SCALE);
    expect(cfg.reserveFloor).toBe(2_000_000_000n * SCALE);
    expect(cfg.entryFee).toBe(500n);
    expect(cfg.maxRunReward).toBe(90_000n);
  });
});
