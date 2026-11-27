import { el } from '../dom.js';
import { fmtBack, fmtHuman } from '../../economy/format.js';

export function renderVault({ economy, onBack }) {
  const cfg = economy.config;
  const pct = cfg.initialReserve > 0n
    ? Number((cfg.emissionReserve * 10_000n) / cfg.initialReserve) / 100
    : 0;
  return el('div', { class: 'screen screen--modal' },
    el('div', { class: 'panel' },
      el('div', { class: 'briefing__head' },
        el('div', {},
          el('div', { class: 'panel__eyebrow', text: 'EMISSION VAULT' }),
          el('h2', { class: 'panel__title', text: economy.paused ? 'PAUSED' : 'OPEN' }),
        ),
        el('button', { class: 'btn btn--ghost', type: 'button', onclick: onBack, text: 'BACK' }),
      ),
      el('div', { class: 'reserve' },
        el('div', { class: 'reserve__label', text: 'EMISSION RESERVE' }),
        el('div', { class: 'reserve__value', text: fmtBack(cfg.emissionReserve, { compact: true }) }),
        el('div', { class: 'reserve__bar' }, el('i', { style: { width: `${Math.max(0, Math.min(100, pct))}%` } })),
        el('div', { class: 'reserve__meta', text: `${pct.toFixed(1)}% of initial · floor ${fmtBack(cfg.reserveFloor, { compact: true })}` }),
      ),
      el('div', { class: 'kv-list' },
        el('div', { class: 'kv' }, el('span', { text: 'ENTRY FEE' }), el('b', { text: `${fmtHuman(cfg.entryFee)} BACK` })),
        el('div', { class: 'kv' }, el('span', { text: 'RATE' }), el('b', { text: `${fmtHuman(cfg.rewardRatePerSecond)}/s` })),
        el('div', { class: 'kv' }, el('span', { text: 'MAX RUN' }), el('b', { text: `${fmtHuman(cfg.maxRunReward)}` })),
        el('div', { class: 'kv' }, el('span', { text: 'DAILY LEFT' }), el('b', { text: `${fmtBack(economy.dailyLeft || 0n)}` })),
        el('div', { class: 'kv' }, el('span', { text: 'RUNS TODAY' }), el('b', { text: `${economy.runsToday} / ${cfg.maxRunsPerDay}` })),
        el('div', { class: 'kv' }, el('span', { text: 'COOLDOWN' }), el('b', { text: economy.cooldownLeft ? `${economy.cooldownLeft}s` : 'READY' })),
      ),
      el('p', { class: 'panel__note panel__note--small', text: 'The vault pays from a pre-funded reserve. Payouts are bounded by the per-second rate, per-run cap, daily cap, and remaining reserve.' }),
    ),
  );
}
