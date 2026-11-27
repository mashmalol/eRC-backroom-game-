import {
  createPublicClient,
  createWalletClient,
  custom,
  defineChain,
  http,
  isAddress,
  keccak256,
} from 'viem';
import { DEFAULTS, SCALE, DECIMALS } from '../config/chain.js';
import { tokenAbi, vaultAbi } from './abi.js';

function buildChain(cfg) {
  const rpc = cfg.rpcUrl || 'https://cloudflare-eth.com';
  return defineChain({
    id: Number(cfg.chainId || 1),
    name: cfg.chainName || 'Ethereum',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: { default: { http: [rpc] } },
  });
}

const addrOk = (a) => typeof a === 'string' && isAddress(a);

export class LiveVault {
  constructor(cfg, opts = {}) {
    this.cfg = cfg;
    this.storage = opts.storage || globalThis.localStorage;
    this.chain = buildChain(cfg);
    this.account = null;
    this.walletClient = null;
    this.publicClient = createPublicClient({ chain: this.chain, transport: http(cfg.rpcUrl || undefined) });
    this.config = {
      ...DEFAULTS,
      emissionReserve: DEFAULTS.emissionReserve * SCALE,
      initialReserve: DEFAULTS.initialReserve * SCALE,
      reserveFloor: DEFAULTS.reserveFloor * SCALE,
    };
    this.balance = 0n;
    this.pending = 0n;
    this.claimedToday = 0n;
    this.runsToday = 0;
    this.lastRunEnd = 0;
    this.emissionReserve = this.config.emissionReserve;
    this.initialReserve = this.config.initialReserve;
    this.paused = false;
    this.decimalsOK = false;
    this.run = null;
    this.busy = false;
  }

  get configured() {
    return addrOk(this.cfg.vaultAddress) && addrOk(this.cfg.tokenAddress);
  }

  get live() {
    return this.configured && !!this.account;
  }

  get entryFeeRaw() {
    return this.config.entryFee * SCALE;
  }

  get dailyLeft() {
    const left = this.config.dailyCap * SCALE - this.claimedToday;
    return left > 0n ? left : 0n;
  }

  get cooldownLeft() {
    const until = this.lastRunEnd + this.config.cooldown;
    return Math.max(0, until - Math.floor(Date.now() / 1000));
  }

  async connect() {
    if (!globalThis.window?.ethereum) throw new Error('No injected wallet found. Install a browser wallet to play live.');
    if (!this.configured) throw new Error('Set the token and vault addresses first.');
    const transport = custom(window.ethereum);
    this.walletClient = createWalletClient({ chain: this.chain, transport });
    const [account] = await this.walletClient.requestAddresses();
    await this.ensureChain();
    this.account = account;
    return account;
  }

  async ensureChain() {
    const current = await window.ethereum.request({ method: 'eth_chainId' });
    if (Number.parseInt(current, 16) === this.chain.id) return;
    try {
      await this.walletClient.switchChain({ id: this.chain.id });
    } catch {
      throw new Error(`Switch your wallet to ${this.chain.name} (chain ${this.chain.id}).`);
    }
  }

  async refresh() {
    if (!this.live) {
      this.config = {
        ...DEFAULTS,
        emissionReserve: DEFAULTS.emissionReserve * SCALE,
        initialReserve: DEFAULTS.initialReserve * SCALE,
        reserveFloor: DEFAULTS.reserveFloor * SCALE,
      };
      return this.snapshot();
    }
    const V = this.cfg.vaultAddress;
    const T = this.cfg.tokenAddress;
    const me = this.account;
    const readV = (fn, args) => this.publicClient.readContract({ address: V, abi: vaultAbi, functionName: fn, args });
    const readT = (fn, args) => this.publicClient.readContract({ address: T, abi: tokenAbi, functionName: fn, args });

    const [
      fee, min, max, rate, maxR, cap, cd, sw, mrd, ssr,
      emis, init, floor, bal, pend, ctd, rt, lre, paused,
    ] = await Promise.all([
      readV('entryFee'), readV('minRunDuration'), readV('maxRunDuration'),
      readV('rewardRatePerSecond'), readV('maxRunReward'), readV('dailyCap'),
      readV('cooldown'), readV('settleWindow'), readV('maxRunsPerDay'),
      readV('survivalStakeReturnBps'), readV('emissionReserve'),
      readV('initialReserve'), readV('reserveFloor'),
      readT('balanceOf', [me]), readV('pendingPayout', [me]), readV('claimedToday', [me]),
      readV('runsToday', [me]), readV('lastRunEnd', [me]), readV('paused'),
    ]);

    this.config = {
      entryFee: fee / SCALE,
      minRunDuration: Number(min),
      maxRunDuration: Number(max),
      rewardRatePerSecond: rate / SCALE,
      maxRunReward: maxR / SCALE,
      dailyCap: cap / SCALE,
      cooldown: Number(cd),
      settleWindow: Number(sw),
      maxRunsPerDay: Number(mrd),
      survivalStakeReturnBps: ssr,
      emissionReserve: emis,
      initialReserve: init,
      reserveFloor: floor,
    };
    this.balance = bal;
    this.pending = pend;
    this.claimedToday = ctd;
    this.runsToday = Number(rt);
    this.lastRunEnd = Number(lre);
    this.emissionReserve = emis;
    this.initialReserve = init;
    this.paused = paused;

    const dec = await readT('decimals');
    this.decimalsOK = dec === BigInt(DECIMALS);
    if (!this.decimalsOK) {
      throw new Error(`Token reports ${dec} decimals, expected ${DECIMALS}. This is probably not the BACK token.`);
    }
    return this.snapshot();
  }

  async allowance() {
    if (!this.live) return 0n;
    return this.publicClient.readContract({
      address: this.cfg.tokenAddress,
      abi: tokenAbi,
      functionName: 'allowance',
      args: [this.account, this.cfg.vaultAddress],
    });
  }

  async ensureAllowance(amount) {
    const current = await this.allowance();
    if (current >= amount) return;
    const hash = await this.walletClient.writeContract({
      address: this.cfg.tokenAddress,
      abi: tokenAbi,
      functionName: 'approve',
      args: [this.cfg.vaultAddress, amount],
      account: this.account,
    });
    await this.publicClient.waitForTransactionReceipt({ hash });
  }

  async enter(seedBytes, commit, durationSec) {
    if (!this.live) throw new Error('Configure a contract and connect a wallet first.');
    if (this.paused) throw new Error('Vault is paused.');
    if (!Number.isFinite(durationSec)
      || durationSec < this.config.minRunDuration
      || durationSec > this.config.maxRunDuration) {
      throw new Error(`Run duration must be ${this.config.minRunDuration}–${this.config.maxRunDuration}s.`);
    }
    if (this.run && !this.run.settled) throw new Error('A live run is already open.');
    if (this.emissionReserve <= this.config.reserveFloor) {
      throw new Error('Emission reserve exhausted — no new runs until the vault is refunded.');
    }
    if (this.balance < this.entryFeeRaw) {
      throw new Error('Not enough BACK for the entry fee. Buy BACK first.');
    }
    if (this.runsToday >= this.config.maxRunsPerDay) {
      throw new Error(`Daily run limit reached (${this.config.maxRunsPerDay}). Resets 00:00 UTC.`);
    }
    const now = Math.floor(Date.now() / 1000);
    if (this.lastRunEnd && now < this.lastRunEnd + this.config.cooldown) {
      throw new Error(`Cooldown — ${this.lastRunEnd + this.config.cooldown - now}s remaining.`);
    }
    await this.ensureAllowance(this.entryFeeRaw);
    const hash = await this.walletClient.writeContract({
      address: this.cfg.vaultAddress,
      abi: vaultAbi,
      functionName: 'enterRun',
      args: [commit, durationSec],
      account: this.account,
    });
    const receipt = await this.publicClient.waitForTransactionReceipt({ hash });
    this.balance -= this.entryFeeRaw;
    this.run = {
      startedAt: now,
      endsAt: now + durationSec,
      stake: this.entryFeeRaw,
      settled: false,
      died: false,
      durationSec,
      seed: typeof seedBytes === 'string' ? seedBytes : undefined,
      commit,
      hash,
      block: Number(receipt.blockNumber),
    };
    this.saveRun();
    return { hash, receipt, run: this.run };
  }

  async settle(coinsWholeBack, died) {
    if (!this.run) throw new Error('No run to settle.');
    const coins = BigInt(Math.max(0, Math.floor(Number(coinsWholeBack))));
    const now = Math.floor(Date.now() / 1000);
    const c = this.config;
    const minReady = this.run.startedAt + c.minRunDuration;
    if (now < minReady) throw new Error(`Too early — ${minReady - now}s until settle.`);
    if (now > this.run.endsAt + c.settleWindow) throw new Error('Settle window closed.');
    if (coins > c.maxRunReward) throw new Error('Above maxRunReward.');
    if (coins > c.rewardRatePerSecond * BigInt(Math.max(1, now - this.run.startedAt))) {
      throw new Error('Above rate × elapsed for this run.');
    }
    if (this.claimedToday + coins * SCALE > c.dailyCap * SCALE) throw new Error('Daily cap reached.');

    const hash = await this.walletClient.writeContract({
      address: this.cfg.vaultAddress,
      abi: vaultAbi,
      functionName: 'settleRun',
      args: [coins, !!died],
      account: this.account,
    });
    await this.publicClient.waitForTransactionReceipt({ hash });
    this.run.settled = true;
    this.run.died = !!died;
    this.saveRun();
    this.clearRun();
    return { hash };
  }

  async claim() {
    if (!this.live) throw new Error('Wallet not connected.');
    const hash = await this.walletClient.writeContract({
      address: this.cfg.vaultAddress,
      abi: vaultAbi,
      functionName: 'claimAll',
      account: this.account,
    });
    await this.publicClient.waitForTransactionReceipt({ hash });
    return { hash };
  }

  async abandon() {
    if (!this.live) throw new Error('Wallet not connected.');
    const hash = await this.walletClient.writeContract({
      address: this.cfg.vaultAddress,
      abi: vaultAbi,
      functionName: 'abandonRun',
      account: this.account,
    });
    await this.publicClient.waitForTransactionReceipt({ hash });
    this.clearRun();
    return { hash };
  }

  async quoteBuy(backAmountRaw) {
    if (!this.live) return { cost: 0n, tax: 0n };
    const [cost, tax] = await this.publicClient.readContract({
      address: this.cfg.tokenAddress,
      abi: tokenAbi,
      functionName: 'quoteBuy',
      args: [backAmountRaw],
    });
    return { cost, tax };
  }

  async buy(backAmountRaw, ethValue) {
    if (!this.live) throw new Error('Configure a contract and connect a wallet first.');
    if (backAmountRaw <= 0n) throw new Error('Enter an amount.');
    const hash = await this.walletClient.writeContract({
      address: this.cfg.tokenAddress,
      abi: tokenAbi,
      functionName: 'buy',
      args: [backAmountRaw],
      value: BigInt(ethValue || 0n),
      account: this.account,
    });
    await this.publicClient.waitForTransactionReceipt({ hash });
    return { hash };
  }

  saveRun() {
    if (!this.run) return;
    try {
      this.storage.setItem('backroom.run.v3', JSON.stringify({
        mode: 'live',
        account: this.account,
        startedAt: this.run.startedAt,
        endsAt: this.run.endsAt,
        stake: this.run.stake.toString(),
        settled: this.run.settled,
        died: this.run.died,
        durationSec: this.run.durationSec,
        commit: this.run.commit,
        seed: this.run.seed,
      }));
    } catch {}
  }

  loadRun() {
    try {
      const r = JSON.parse(this.storage.getItem('backroom.run.v3') || 'null');
      if (!r || r.mode !== 'live' || r.account !== this.account) return null;
      this.run = {
        startedAt: Number(r.startedAt),
        endsAt: Number(r.endsAt),
        stake: BigInt(r.stake || '0'),
        settled: !!r.settled,
        died: !!r.died,
        durationSec: Number(r.durationSec),
        commit: r.commit,
        seed: r.seed,
      };
      return this.run;
    } catch {
      return null;
    }
  }

  clearRun() {
    this.run = null;
    try {
      this.storage.removeItem('backroom.run.v3');
    } catch {}
  }

  /** Hash a random seed without revealing it. */
  static commit(seedBytes) {
    return keccak256(seedBytes);
  }

  snapshot() {
    return {
      mode: 'live',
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
      paused: this.paused,
      run: this.run ? { ...this.run } : null,
      account: this.account,
      live: this.live,
      configured: this.configured,
      decimalsOK: this.decimalsOK,
    };
  }
}
