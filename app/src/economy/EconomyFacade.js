import { CHAIN, loadRuntimeChainConfig } from '../config/chain.js';
import { PracticeLedger } from './PracticeLedger.js';
import { LiveVault } from './LiveVault.js';
import { describeError } from './errors.js';

/**
 * One interface for practice and live. The game only sees this facade.
 */
export class EconomyFacade {
  constructor(opts = {}) {
    this.cfg = opts.cfg || loadRuntimeChainConfig();
    this.storage = opts.storage || globalThis.localStorage;
    this.practice = new PracticeLedger({ storage: this.storage, now: opts.now });
    this.liveVault = null;
    this.mode = 'practice';
    this.listeners = new Set();
    this.walletListenersBound = false;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.snapshot());
    return () => this.listeners.delete(fn);
  }

  emit() {
    const snap = this.snapshot();
    for (const fn of this.listeners) fn(snap);
  }

  get backend() {
    return this.mode === 'live' && this.liveVault ? this.liveVault : this.practice;
  }

  get liveConfigured() {
    return this.cfg.liveEnabled && !!this.cfg.vaultAddress && !!this.cfg.tokenAddress;
  }

  setMode(mode) {
    this.mode = mode === 'live' ? 'live' : 'practice';
    this.emit();
    return this.mode;
  }

  async init() {
    this.practice.refresh();
    if (this.cfg.liveEnabled && this.cfg.vaultAddress && this.cfg.tokenAddress) {
      this.liveVault = new LiveVault(this.cfg, { storage: this.storage });
    }
    this.emit();
    return this.snapshot();
  }

  async connect() {
    if (!this.liveVault) throw new Error('Live mode is not configured. Set the vault and token addresses.');
    const account = await this.liveVault.connect();
    this.bindWalletEvents();
    await this.liveVault.refresh();
    this.emit();
    return account;
  }

  bindWalletEvents() {
    if (this.walletListenersBound || !globalThis.window?.ethereum) return;
    this.walletListenersBound = true;
    window.ethereum.on?.('accountsChanged', async (accounts) => {
      if (!this.liveVault) return;
      this.liveVault.account = accounts?.[0] || null;
      this.liveVault.run = null;
      try {
        await this.liveVault.refresh();
      } catch {}
      this.emit();
    });
    window.ethereum.on?.('chainChanged', async () => {
      if (!this.liveVault) return;
      try {
        await this.liveVault.refresh();
      } catch {}
      this.emit();
    });
  }

  async refresh() {
    if (this.mode === 'live' && this.liveVault?.live) {
      try {
        await this.liveVault.refresh();
      } catch (err) {
        this.liveVault.lastError = describeError(err);
      }
    } else {
      this.practice.refresh();
    }
    this.emit();
    return this.snapshot();
  }

  async enter(durationSec, seedInfo = {}) {
    if (this.mode === 'live') {
      if (!this.liveVault) throw new Error('Live mode is not configured.');
      const seedBytes = seedInfo.seedBytes;
      const commit = seedInfo.commit;
      if (!seedBytes || !commit) throw new Error('Missing run seed.');
      const result = await this.liveVault.enter(seedBytes, commit, durationSec);
      this.emit();
      return result.run;
    }
    const run = this.practice.enter(durationSec);
    this.emit();
    return run;
  }

  async settle(coins, died) {
    if (this.mode === 'live' && this.liveVault) {
      const result = await this.liveVault.settle(coins, died);
      await this.liveVault.refresh().catch(() => {});
      this.emit();
      return result;
    }
    const result = this.practice.settle(coins, died);
    this.emit();
    return result;
  }

  async claim() {
    if (this.mode === 'live' && this.liveVault) {
      const result = await this.liveVault.claim();
      await this.liveVault.refresh().catch(() => {});
      this.emit();
      return result;
    }
    const amount = this.practice.claim();
    this.emit();
    return amount;
  }

  async abandon() {
    if (this.mode === 'live' && this.liveVault) {
      const result = await this.liveVault.abandon();
      this.emit();
      return result;
    }
    const result = this.practice.abandon();
    this.emit();
    return result;
  }

  async quoteBuy(backAmountRaw) {
    if (!this.liveVault) return { cost: 0n, tax: 0n };
    return this.liveVault.quoteBuy(backAmountRaw);
  }

  async buy(backAmountRaw, ethValue) {
    if (!this.liveVault) throw new Error('Live mode is not configured.');
    const result = await this.liveVault.buy(backAmountRaw, ethValue);
    this.emit();
    return result;
  }

  resetPractice() {
    if (this.mode === 'live') throw new Error('Switch to practice first.');
    this.practice.reset();
    this.emit();
  }

  snapshot() {
    const snap = this.backend.snapshot();
    return {
      ...snap,
      mode: this.mode,
      liveConfigured: this.liveConfigured,
      cfg: this.cfg,
      practiceBalance: this.practice.balance,
      practicePending: this.practice.pending,
      canLive: this.liveConfigured && !!this.liveVault?.account && !!this.liveVault?.decimalsOK,
      wallet: this.liveVault ? this.liveVault.account : null,
      chainId: this.cfg.chainId,
      chainName: this.cfg.chainName || CHAIN.chainName,
      tokenAddress: this.cfg.tokenAddress,
      vaultAddress: this.cfg.vaultAddress,
      error: this.liveVault?.lastError || null,
    };
  }

  get entryFeeRaw() {
    return this.backend.entryFeeRaw;
  }

  get config() {
    return this.backend.config;
  }
}
