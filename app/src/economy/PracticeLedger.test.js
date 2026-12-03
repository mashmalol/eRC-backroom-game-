import { describe, expect, it } from 'vitest';
import { PRACTICE_KEY, SCALE } from '../config/chain.js';
import { PracticeLedger } from './PracticeLedger.js';

class MemoryStorage {
  constructor(seed = {}) {
    this.map = new Map(Object.entries(seed));
  }

  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }

  setItem(key, value) {
    this.map.set(key, String(value));
  }

  removeItem(key) {
    this.map.delete(key);
  }
}

const START = 1_700_000_000;
const START_BALANCE = 25_000n * SCALE;
const FEE = 500n * SCALE;

function makeLedger(overrides = {}) {
  let now = START;
  const storage = overrides.storage || new MemoryStorage();
  const ledger = new PracticeLedger({
    storage,
    now: () => (overrides.now ? overrides.now(now) : now),
  });
  return {
    ledger,
    storage,
    setNow: (v) => { now = v; },
    advance: (v) => { now += v; },
    getNow: () => now,
  };
}

describe('PracticeLedger', () => {
  it('starts with the documented practice balance and reserve', () => {
    const { ledger } = makeLedger();
    expect(ledger.balance).toBe(START_BALANCE);
    expect(ledger.pending).toBe(0n);
    expect(ledger.emissionReserve).toBe(20_000_000_000n * SCALE);
    expect(ledger.runsToday).toBe(0);
  });

  it('takes the stake on entry and returns it on survival', () => {
    const { ledger, advance } = makeLedger();
    const run = ledger.enter(900);
    expect(run.stake).toBe(FEE);
    expect(ledger.balance).toBe(START_BALANCE - FEE);
    expect(ledger.runsToday).toBe(1);

    advance(900);
    const result = ledger.settle(1000, false);
    expect(result.reward).toBe(1000n * SCALE);
    expect(result.returned).toBe(FEE);
    expect(result.pending).toBe(1500n * SCALE);
    expect(ledger.balance).toBe(START_BALANCE - FEE);

    const claimed = ledger.claim();
    expect(claimed).toBe(1500n * SCALE);
    expect(ledger.balance).toBe(START_BALANCE + 1000n * SCALE);
    expect(ledger.pending).toBe(0n);
  });

  it('slashes the stake on death', () => {
    const { ledger, advance } = makeLedger();
    ledger.enter(900);
    advance(900);
    const result = ledger.settle(100, true);
    expect(result.returned).toBe(0n);
    expect(result.pending).toBe(100n * SCALE);
    ledger.claim();
    expect(ledger.balance).toBe(START_BALANCE - FEE + 100n * SCALE);
  });

  it('rejects settlement before the minimum run duration', () => {
    const { ledger, advance } = makeLedger();
    ledger.enter(900);
    advance(299);
    expect(() => ledger.settle(10, false)).toThrow(/Too early/);
  });

  it('rejects settlement after the settle window', () => {
    const { ledger, advance } = makeLedger();
    ledger.enter(900);
    advance(900 + 1801);
    expect(() => ledger.settle(10, false)).toThrow(/window closed/);
  });

  it('enforces the per-run cap and rate × elapsed', () => {
    const { ledger, advance } = makeLedger();
    ledger.enter(900);
    advance(900);
    expect(() => ledger.settle(90_001, false)).toThrow(/maxRunReward/);

    ledger.reset({ silent: true });
    ledger.enter(900);
    advance(900);
    // 25 BACK/s × 900 s = 22,500 BACK.
    expect(() => ledger.settle(22_501, false)).toThrow(/rate/);
  });

  it('enforces the daily cap and the reserve floor', () => {
    const { ledger, advance } = makeLedger();
    ledger.enter(900);
    ledger.claimedToday = ledger.config.dailyCap * SCALE - 1n;
    advance(900);
    expect(() => ledger.settle(10, false)).toThrow(/Daily cap/);

    ledger.reset({ silent: true });
    ledger.emissionReserve = ledger.config.reserveFloor;
    expect(() => ledger.enter(900)).toThrow(/reserve/);
  });

  it('enforces the daily run limit and allows immediate practice re-entry', () => {
    const { ledger, advance } = makeLedger();
    ledger.runsToday = ledger.config.maxRunsPerDay;
    expect(() => ledger.enter(900)).toThrow(/Daily run limit/);

    ledger.reset({ silent: true });
    ledger.enter(900);
    advance(900);
    ledger.settle(0, false);
    expect(ledger.config.cooldown).toBe(0);
    expect(ledger.cooldownLeft).toBe(0);
    expect(() => ledger.enter(900)).not.toThrow();
  });

  it('rejects a second open run and a double settle', () => {
    const { ledger, advance } = makeLedger();
    ledger.enter(900);
    expect(() => ledger.enter(900)).toThrow(/already open/);
    advance(900);
    ledger.settle(10, false);
    expect(() => ledger.settle(10, false)).toThrow(/already settled/);
  });

  it('rejects durations outside the contract range', () => {
    const { ledger } = makeLedger();
    expect(() => ledger.enter(60)).toThrow(/duration/);
    expect(() => ledger.enter(4000)).toThrow(/duration/);
  });

  it('abandons an open run without imposing a practice cooldown', () => {
    const { ledger } = makeLedger();
    ledger.enter(900);
    const result = ledger.abandon();
    expect(result.slashed).toBe(FEE);
    expect(ledger.run.settled).toBe(true);
    expect(ledger.run.died).toBe(true);
    expect(ledger.pending).toBe(0n);
    expect(ledger.cooldownLeft).toBe(0);
  });

  it('persists balance, pending, caps, and the open run', () => {
    const { ledger, storage, advance } = makeLedger();
    ledger.enter(900);
    advance(900);
    ledger.settle(1000, false);
    ledger.claim();

    const restored = new PracticeLedger({ storage, now: () => START + 900 });
    expect(restored.balance).toBe(ledger.balance);
    expect(restored.pending).toBe(ledger.pending);
    expect(restored.claimedToday).toBe(ledger.claimedToday);
    expect(restored.emissionReserve).toBe(ledger.emissionReserve);
    expect(restored.run.settled).toBe(true);
  });

  it('rolls the UTC day on refresh', () => {
    const { ledger, setNow } = makeLedger();
    ledger.claimedToday = 5000n * SCALE;
    ledger.runsToday = 4;
    setNow(START + 86_400);
    ledger.refresh();
    expect(ledger.claimedToday).toBe(0n);
    expect(ledger.runsToday).toBe(0);
  });

  it('releases a run left open past the settle window', () => {
    const { ledger, setNow } = makeLedger();
    ledger.enter(900);
    setNow(START + 900 + 1801);
    ledger.refresh();
    expect(ledger.run.settled).toBe(true);
    expect(ledger.run.died).toBe(true);
    expect(ledger.pending).toBe(0n);
  });

  it('migrates the v1 ledger key', () => {
    const storage = new MemoryStorage({
      'backrooms.practice.v1': JSON.stringify({
        balance: (123n * SCALE).toString(),
        pending: (7n * SCALE).toString(),
        claimedToday: '0',
        runsToday: 2,
        lastRunEnd: 0,
      }),
    });
    const ledger = new PracticeLedger({ storage, now: () => START });
    expect(ledger.balance).toBe(123n * SCALE);
    expect(ledger.pending).toBe(7n * SCALE);
    expect(ledger.runsToday).toBe(2);
    expect(storage.getItem(PRACTICE_KEY)).not.toBeNull();
  });

  it('resets to the documented starting state', () => {
    const { ledger, advance } = makeLedger();
    ledger.enter(900);
    advance(900);
    ledger.settle(1000, false);
    ledger.reset();
    expect(ledger.balance).toBe(START_BALANCE);
    expect(ledger.pending).toBe(0n);
    expect(ledger.claimedToday).toBe(0n);
    expect(ledger.runsToday).toBe(0);
    expect(ledger.run).toBeNull();
    expect(ledger.emissionReserve).toBe(20_000_000_000n * SCALE);
  });
});
