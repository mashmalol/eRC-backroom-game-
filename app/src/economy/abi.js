/**
 * Human-readable ABI for BackroomVault and BackroomCoin.
 * Canonical specification: ../../contract.md §8.
 */
export const vaultAbi = [
  'function enterRun(bytes32 commit, uint32 durationSec)',
  'function settleRun(uint256 coins, bool died) returns (uint256 reward)',
  'function claimAll() returns (uint256 amount)',
  'function abandonRun()',
  'function abandonRunFor(address player)',
  'function paused() view returns (bool)',
  'function token() view returns (address)',
  'function entryFee() view returns (uint256)',
  'function minRunDuration() view returns (uint64)',
  'function maxRunDuration() view returns (uint64)',
  'function rewardRatePerSecond() view returns (uint256)',
  'function maxRunReward() view returns (uint256)',
  'function dailyCap() view returns (uint256)',
  'function cooldown() view returns (uint64)',
  'function settleWindow() view returns (uint64)',
  'function maxRunsPerDay() view returns (uint16)',
  'function survivalStakeReturnBps() view returns (uint16)',
  'function emissionReserve() view returns (uint256)',
  'function initialReserve() view returns (uint256)',
  'function reserveFloor() view returns (uint256)',
  'function totalClaimed() view returns (uint256)',
  'function totalSlashed() view returns (uint256)',
  'function pendingPayout(address) view returns (uint256)',
  'function claimedToday(address) view returns (uint256)',
  'function runsToday(address) view returns (uint16)',
  'function lastRunEnd(address) view returns (uint64)',
  'function runs(address) view returns (bytes32 runId, bytes32 commit, uint64 startedAt, uint64 endsAt, uint256 stake, uint256 coins, bool settled, bool dead)',
  'event RunEntered(address indexed player, bytes32 indexed runId, bytes32 commit, uint32 duration, uint256 stake, uint64 endsAt)',
  'event RunSettled(address indexed player, bytes32 indexed runId, uint256 coins, uint256 reward, uint256 stakeReturned, bool survived)',
  'event Claimed(address indexed player, uint256 amount, uint256 balance)',
];

export const tokenAbi = [
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)',
  'function totalSupply() view returns (uint256)',
  'function quoteBuy(uint256 backAmount) view returns (uint256 cost, uint256 tax)',
  'function buy(uint256 backAmount) payable returns (uint256 received)',
];
