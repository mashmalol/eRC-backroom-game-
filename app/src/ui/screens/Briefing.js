import { el } from '../dom.js';
import { fmtBack, fmtHuman } from '../../economy/format.js';

export function renderBriefing({ mode, economy, duration, durationChoices, onDuration, onStart, onBack, error, busy }) {
  const cfg = economy.config;
  const isLive = mode === 'live';
  const stake = isLive ? cfg.entryFee : cfg.entryFee;
  const maxRun = fmtHuman(cfg.maxRunReward);
  return el('div', { class: 'screen screen--modal' },
    el('div', { class: 'panel panel--briefing' },
      el('div', { class: 'briefing__head' },
        el('div', {},
          el('div', { class: 'panel__eyebrow', text: isLive ? 'LIVE CONTRACT RUN' : 'PRACTICE RUN' }),
          el('h2', { class: 'panel__title', text: 'ENTER LEVEL 0' }),
        ),
        el('button', { class: 'btn btn--ghost', type: 'button', onclick: onBack, text: 'BACK' }),
      ),
      el('div', { class: 'duration-grid' },
        durationChoices.map((sec) => el('button', {
          class: `duration${sec === duration ? ' is-active' : ''}`,
          type: 'button',
          onclick: () => onDuration(sec),
        },
          el('span', { class: 'duration__time', text: `${sec / 60} MIN` }),
          el('span', { class: 'duration__sub', text: sec === 300 ? 'short rehearsal' : sec === 3600 ? 'full hour' : 'standard' }),
        )),
      ),
      el('div', { class: 'briefing__grid' },
        el('div', { class: 'kv' }, el('span', { text: 'STAKE' }), el('b', { text: `${fmtHuman(stake)} BACK` })),
        el('div', { class: 'kv' }, el('span', { text: 'RATE CAP' }), el('b', { text: `${fmtHuman(cfg.rewardRatePerSecond)} BACK/s` })),
        el('div', { class: 'kv' }, el('span', { text: 'RUN CAP' }), el('b', { text: `${maxRun} BACK` })),
        el('div', { class: 'kv' }, el('span', { text: 'DAILY CAP' }), el('b', { text: `${fmtHuman(cfg.dailyCap)} BACK` })),
        el('div', { class: 'kv' }, el('span', { text: 'SETTLE WINDOW' }), el('b', { text: `${cfg.settleWindow / 60} MIN` })),
        el('div', { class: 'kv' }, el('span', { text: 'STAKE RETURN' }), el('b', { text: '100% ON SURVIVAL' })),
      ),
      el('p', { class: 'briefing__note', text: isLive
        ? 'Entry is signed in your wallet. Settlement is signed after the run. The vault time-locks settlement for the minimum run duration.'
        : 'Practice uses the same caps and stake as the vault, with no cooldown. It is a full rehearsal, not a faucet.' }),
      el('div', { class: 'briefing__foot' },
        el('div', { class: 'briefing__balance' },
          el('span', { class: 'hud__label', text: isLive ? 'WALLET BALANCE' : 'PRACTICE BALANCE' }),
          el('b', { text: `${fmtBack(economy.balance || 0n)} BACK` }),
        ),
        el('button', {
          class: 'btn btn--primary',
          type: 'button',
          disabled: busy || (economy.balance || 0n) < stake * 10n ** 10n,
          onclick: onStart,
          text: busy ? 'ENTERING…' : isLive ? 'SIGN & ENTER' : 'ENTER RUN',
        }),
      ),
      error ? el('div', { class: 'form-error', text: error }) : null,
    ),
  );
}
