import {
  DEFAULTS,
  PRACTICE_KEY,
  PRACTICE_START_BALANCE,
  SCALE,
  practiceConfig,
} from '../config/chain.js';

const DAY_MS = 86_400_000;

/**
 * Local mirror of BackroomVault. Every cap here exists on-chain; practice is a
 * rehearsal, not a faucet. Arithmetic is BigInt end to end.
 */
export class PracticeLedger {
  /**
   * @param {object} [opts]
   * @param {Storage} [opts.storage]
   * @param {() => number} [opts.now] epoch seconds
   */
  constructor(opts = {}) {
    this.storage = opts.storage || globalThis.localStorage;
    this.now = opts.now || (() => Math.floor(Date.now() / 1000));
    this.config = practiceConfig();
    this.balance = 0n;
    this.pending = 0n;
    this.claimedToday = 0n;
    this.runsToday = 0;
    this.lastRunEnd = 0;
    this.emissionReserve = this.config.emissionReserve;
    this.initialReserve = this.config.initialReserve;
    this.day = this.today();
    this.run = null;
    this.migrated = false;
    this.load();
  }

  today() {
    return Math.floor((this.now() * 1000) / DAY_MS);
  }

  get entryFeeRaw() {
    return this.config.entryFee * SCALE;
  }

  get dailyLeft() {
    const left = this.config.dailyCap * SCALE - this.claimedToday;
    return left > 0n ? left : 0n;
  }

  get cooldownLeft() {
    if (!this.config.cooldown) return 0;
    const until = this.lastRunEnd + this.config.cooldown;
    return Math.max(0, until - this.now());
  }

  load() {
    let s = null;
    try {
      s = JSON.parse(this.storage.getItem(PRACTICE_KEY) || 'null');
    } catch {
      s = null;
    }
    if (!s) s = this.migrateV1();
    if (!s || typeof s.balance !== 'string') {
      this.reset({ silent: true });
      return;
    }
    if (s.day !== this.today()) {
      s.claimedToday = '0';
      s.runsToday = 0;
      s.day = this.today();
    }
    this.balance = BigInt(s.balance || '0');
    this.pending = BigInt(s.pending || '0');
    this.claimedToday = BigInt(s.claimedToday || '0');
    this.runsToday = Number(s.runsToday || 0);
    this.lastRunEnd = Number(s.lastRunEnd || 0);
    this.emissionReserve = BigInt(s.emissionReserve || this.config.emissionReserve);
    this.day = Number(s.day || this.today());
    this.run = s.run
      ? {
          startedAt: Number(s.run.startedAt || 0),
          endsAt: Number(s.run.endsAt || 0),
          stake: BigInt(s.run.stake || '0'),
          settled: !!s.run.settled,
          died: !!s.run.died,
          durationSec: Number(s.run.durationSec || 0),
        }
      : null;
    this.save();
  }

  /** One-time v1 → v3 migration. Preserves wallet values; resets a bad schema. */
  migrateV1() {
    try {
      const raw = JSON.parse(this.storage.getItem('backrooms.practice.v1') || 'null');
      if (!raw || typeof raw.balance !== 'string') return null;
      this.migrated = true;
      return {
        balance: raw.balance,
        pending: raw.pending || '0',
        claimedToday: raw.claimedToday || '0',
        runsToday: raw.runsToday || 0,
        lastRunEnd: raw.lastRunEnd || 0,
        day: raw.day || this.today(),
        emissionReserve: raw.emissionReserve || this.config.emissionReserve.toString(),
      };
    } catch {
      return null;
    }
  }

  save() {
    const data = {
      balance: this.balance.toString(),
      pending: this.pending.toString(),
      claimedToday: this.claimedToday.toString(),
      runsToday: this.runsToday,
      lastRunEnd: this.lastRunEnd,
      day: this.day,
      emissionReserve: this.emissionReserve.toString(),
      run: this.run
        ? {
            startedAt: this.run.startedAt,
            endsAt: this.run.endsAt,
            stake: this.run.stake.toString(),
            settled: this.run.settled,
            died: this.run.died,
            durationSec: this.run.durationSec,
          }
        : null,
    };
    this.storage.setItem(PRACTICE_KEY, JSON.stringify(data));
  }

  reset({ silent = false } = {}) {
    this.balance = PRACTICE_START_BALANCE * SCALE;
    this.pending = 0n;
    this.claimedToday = 0n;
    this.runsToday = 0;
    this.lastRunEnd = 0;
    this.emissionReserve = this.config.emissionReserve;
    this.day = this.today();
    this.run = null;
    this.save();
    if (!silent) this.storage.removeItem('backrooms.practice.v1');
  }

  /** Refresh caps and roll the UTC day. Never touches the ledger totals. */
  refresh() {
    this.config = practiceConfig();
    if (this.day !== this.today()) {
      this.claimedToday = 0n;
      this.runsToday = 0;
      this.day = this.today();
      this.save();
    }
    // A run left open past its settle window can never be settled; release it
    // so the player is not trapped behind "a run is already open".
    if (this.run && !this.run.settled && this.now() > this.run.endsAt + this.config.settleWindow) {
      this.run.settled = true;
      this.run.died = true;
      this.lastRunEnd = this.now();
      this.save();
    }
    return this.snapshot();
  }

  enter(durationSec) {
    const c = this.config;
    const now = this.now();
    if (!Number.isFinite(durationSec) || durationSec < c.minRunDuration || durationSec > c.maxRunDuration) {
      throw new Error(`Run duration must be ${c.minRunDuration}–${c.maxRunDuration}s.`);
    }
    if (this.emissionReserve <= c.reserveFloor) {
      throw new Error('Practice emission reserve exhausted. Reset practice to continue.');
    }
    if (this.balance < this.entryFeeRaw) {
      throw new Error('Not enough practice BACK for the entry fee.');
    }
    if (this.runsToday >= c.maxRunsPerDay) {
      throw new Error('Daily run limit reached.');
    }
    if (this.run && !this.run.settled) {
      throw new Error('A practice run is already open.');
    }
    if (this.lastRunEnd && now < this.lastRunEnd + c.cooldown) {
      throw new Error(`Cooldown — ${this.lastRunEnd + c.cooldown - now}s remaining.`);
    }
    this.balance -= this.entryFeeRaw;
    this.runsToday += 1;
    // Provisional; settle rewrites it to the real settlement time.
    this.lastRunEnd = now + durationSec;
    this.run = {
      startedAt: now,
      endsAt: now + durationSec,
      stake: this.entryFeeRaw,
      settled: false,
      died: false,
      durationSec,
    };
    this.save();
    return { startedAt: this.run.startedAt, endsAt: this.run.endsAt, stake: this.run.stake };
  }

  /**
   * @param {number|bigint} coinsWholeBack whole BACK, not raw
   * @param {boolean} died
   */
  settle(coinsWholeBack, died) {
    const c = this.config;
    const now = this.now();
    const coins = typeof coinsWholeBack === 'bigint'
      ? (coinsWholeBack > 0n ? coinsWholeBack : 0n)
      : BigInt(Math.max(0, Math.floor(Number(coinsWholeBack))));
    if (!this.run) throw new Error('No run is open. Enter a run first.');
    if (this.run.settled) throw new Error('This run is already settled.');

    const elapsed = Math.max(1, now - this.run.startedAt);
    const minReady = this.run.startedAt + c.minRunDuration;
    if (now < minReady) throw new Error(`Too early — ${minReady - now}s until settle.`);
    if (now > this.run.endsAt + c.settleWindow) throw new Error('Settle window closed.');
    if (coins > c.maxRunReward) throw new Error('Above maxRunReward.');
    if (coins > c.rewardRatePerSecond * BigInt(elapsed)) {
      throw new Error('Above rate × elapsed for this run.');
    }
    const reward = coins * SCALE;
    if (this.claimedToday + reward > c.dailyCap * SCALE) throw new Error('Daily cap reached.');
    if (this.emissionReserve < reward) throw new Error('Emission reserve is short.');

    const returned = died ? 0n : (this.run.stake * c.survivalStakeReturnBps) / 10_000n;
    this.emissionReserve -= reward;
    this.claimedToday += reward;
    this.pending += reward + returned;
    // Cooldown starts at settlement, not at the scheduled end.
    this.lastRunEnd = now;
    this.run.settled = true;
    this.run.died = !!died;
    this.save();
    return { reward, returned, pending: this.pending };
  }

  claim() {
    if (this.pending <= 0n) throw new Error('Nothing claimable.');
    const amount = this.pending;
    this.balance += amount;
    this.pending = 0n;
    this.save();
    return amount;
  }

  /** Clear a run whose settle window has closed, releasing nothing locally. */
  abandon() {
    if (!this.run || this.run.settled) throw new Error('No open run.');
    this.lastRunEnd = this.now();
    this.run.settled = true;
    this.run.died = true;
    this.save();
    return { slashed: this.run.stake };
  }

  snapshot() {
    return {
      mode: 'practice',
      config: this.config,
      balance: this.balance,
      pending: this.pending,
      claimedToday: this.claimedToday,
      dailyLeft: this.dailyLeft,
      runsToday: this.runsToday,
      lastRunEnd: this.lastRunEnd,
      cooldownLeft: this.cooldownLeft,
      emissionReserve: this.emissionReserve,
      initialReserve: this.initialReserve,
      reserveFloor: this.config.reserveFloor,
      paused: false,
      run: this.run ? { ...this.run } : null,
      account: 'practice',
      live: false,
      migrated: this.migrated,
    };
  }
}

export { DEFAULTS };
