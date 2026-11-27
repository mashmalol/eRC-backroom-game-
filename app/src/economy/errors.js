const MESSAGES = {
  EmissionDrained: 'The emission reserve is exhausted. No new runs until the vault is funded.',
  RunAlreadyLive: 'You already have an open run.',
  NoRun: 'No run to settle.',
  AlreadySettled: 'This run is already settled.',
  TooEarly: 'This run cannot be settled yet — the vault time lock is still running.',
  SettleWindowClosed: 'The settle window closed. Recover your stake with Abandon.',
  AboveRate: 'That payout exceeds the per-second cap for this run.',
  AboveMaxRunReward: 'That payout exceeds the per-run cap.',
  DailyCapExceeded: 'Daily cap reached. Resets at 00:00 UTC.',
  DailyRunLimit: 'Daily run limit reached (8).',
  CooldownActive: 'Cooldown — wait before entering again.',
  NotEOA: 'This wallet is a contract. Use an EOA.',
  Paused: 'The vault is paused.',
  InsufficientBalance: 'Not enough BACK. Buy BACK first.',
  InsufficientAllowance: 'Approve BACK spending first.',
  TransferFromFailed: 'The vault could not move your BACK. Check balance and allowance.',
  ReserveFloor: 'The reserve floor was reached. Entry is paused until the vault is funded.',
};

function extractName(err) {
  const candidates = [
    err?.name,
    err?.cause?.data?.errorName,
    err?.cause?.cause?.data?.errorName,
    err?.data?.errorName,
    err?.details,
    err?.shortMessage,
    err?.message,
  ];
  for (const c of candidates) {
    if (typeof c !== 'string') continue;
    for (const key of Object.keys(MESSAGES)) {
      if (c === key || c.includes(key)) return key;
    }
  }
  return null;
}

/** Map a viem/wallet error to a player-facing sentence. */
export function describeError(err) {
  if (!err) return 'Something went wrong.';
  const msg = String(err.shortMessage || err.message || err);
  if (/user rejected|denied transaction|rejected the request/i.test(msg)) return 'Transaction cancelled.';
  if (/insufficient funds/i.test(msg)) return 'Not enough ETH for gas.';
  if (/chain|network/i.test(msg) && /switch/i.test(msg)) return 'Switch your wallet to the configured chain.';
  const name = extractName(err);
  if (name) return MESSAGES[name];
  return msg.length > 180 ? `${msg.slice(0, 177)}…` : msg;
}

export { MESSAGES };
