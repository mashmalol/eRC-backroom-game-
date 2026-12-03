/**
 * Chain and economy configuration.
 *
 * Unit rule, repeated because it has bitten this project before:
 *   - entryFee, rewardRatePerSecond, maxRunReward, dailyCap are HUMAN BACK.
 *   - emissionReserve, initialReserve, reserveFloor are RAW base units.
 *   - settleRun takes a WHOLE-BACK integer and multiplies by 1e10 on-chain.
 * Never pass a raw amount through Number.
 */

export const SCALE = 10n ** 10n;
export const DECIMALS = 10;
export const MAX_SUPPLY = 666_666_666_666n * SCALE;

export const DEFAULTS = {
  entryFee: 500n,
  minRunDuration: 300,
  maxRunDuration: 3600,
  rewardRatePerSecond: 25n,
  maxRunReward: 90_000n,
  dailyCap: 250_000n,
  cooldown: 120,
  settleWindow: 1800,
  maxRunsPerDay: 8,
  survivalStakeReturnBps: 10_000n,
  emissionReserve: 20_000_000_000n,
  initialReserve: 20_000_000_000n,
  reserveFloor: 2_000_000_000n,
};

export const PRACTICE_START_BALANCE = 25_000n;

const env = import.meta.env || {};

export const CHAIN = {
  chainId: Number(env.VITE_CHAIN_ID || 1),
  chainName: 'Ethereum',
  tokenAddress: env.VITE_TOKEN_ADDRESS || '',
  vaultAddress: env.VITE_VAULT_ADDRESS || '',
  rpcUrl: env.VITE_RPC_URL || '',
  explorer: env.VITE_EXPLORER || 'https://etherscan.io',
  liveEnabled: env.VITE_LIVE_ENABLED === 'true',
};

export const CFG_KEY = 'backroom.cfg.v2';
export const PRACTICE_KEY = 'backroom.practice.v3';
export const RUN_KEY = 'backroom.run.v3';
export const SETTINGS_KEY = 'backroom.settings.v2';

/** Practice reserves are stored in raw base units, like the vault. */
export function practiceConfig() {
  return {
    ...DEFAULTS,
    // Practice is a sandbox: no waiting between runs. Live play still uses the
    // on-chain cooldown from DEFAULTS.
    cooldown: 0,
    emissionReserve: DEFAULTS.emissionReserve * SCALE,
    initialReserve: DEFAULTS.initialReserve * SCALE,
    reserveFloor: DEFAULTS.reserveFloor * SCALE,
  };
}

export function loadRuntimeChainConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return { ...CHAIN };
    return {
      ...CHAIN,
      chainId: Number(raw.chainId || CHAIN.chainId),
      tokenAddress: raw.tokenAddress || CHAIN.tokenAddress,
      vaultAddress: raw.vaultAddress || CHAIN.vaultAddress,
      rpcUrl: raw.rpcUrl || CHAIN.rpcUrl,
      explorer: raw.explorer || CHAIN.explorer,
      liveEnabled: raw.liveEnabled === true || CHAIN.liveEnabled,
    };
  } catch {
    return { ...CHAIN };
  }
}

export function saveRuntimeChainConfig(cfg) {
  const clean = {
    chainId: Number(cfg.chainId || 1),
    tokenAddress: cfg.tokenAddress || '',
    vaultAddress: cfg.vaultAddress || '',
    rpcUrl: cfg.rpcUrl || '',
    explorer: cfg.explorer || 'https://etherscan.io',
    liveEnabled: !!cfg.liveEnabled,
  };
  localStorage.setItem(CFG_KEY, JSON.stringify(clean));
  return clean;
}
