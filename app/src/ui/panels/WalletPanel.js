import { el } from '../dom.js';
import { fmtBack, shortAddress } from '../../economy/format.js';

export function renderWallet({ economy, onBack, onConnect, onBuy, busy, error }) {
  const account = economy.account && economy.account !== 'practice' ? economy.account : null;
  return el('div', { class: 'screen screen--modal' },
    el('div', { class: 'panel' },
      el('div', { class: 'briefing__head' },
        el('div', {},
          el('div', { class: 'panel__eyebrow', text: 'WALLET' }),
          el('h2', { class: 'panel__title', text: account ? shortAddress(account) : 'NOT CONNECTED' }),
        ),
        el('button', { class: 'btn btn--ghost', type: 'button', onclick: onBack, text: 'BACK' }),
      ),
      el('div', { class: 'kv-list' },
        el('div', { class: 'kv' }, el('span', { text: 'CHAIN' }), el('b', { text: `${economy.chainId}` })),
        el('div', { class: 'kv' }, el('span', { text: 'BACK BALANCE' }), el('b', { text: `${fmtBack(economy.balance || 0n)}` })),
        el('div', { class: 'kv' }, el('span', { text: 'PENDING' }), el('b', { text: `${fmtBack(economy.pending || 0n)}` })),
        el('div', { class: 'kv' }, el('span', { text: 'TOKEN' }), el('b', { text: economy.tokenAddress ? shortAddress(economy.tokenAddress) : '—' })),
        el('div', { class: 'kv' }, el('span', { text: 'VAULT' }), el('b', { text: economy.vaultAddress ? shortAddress(economy.vaultAddress) : '—' })),
      ),
      account
        ? el('button', { class: 'btn btn--primary btn--wide', type: 'button', onclick: onBuy, text: 'BUY BACK' })
        : el('button', { class: 'btn btn--primary btn--wide', type: 'button', disabled: busy, onclick: onConnect, text: busy ? 'CONNECTING…' : 'CONNECT WALLET' }),
      error ? el('div', { class: 'form-error', text: error }) : null,
      el('p', { class: 'panel__note panel__note--small', text: 'Practice mode needs no wallet. Live mode uses your injected wallet; the game never sees or stores a private key.' }),
    ),
  );
}
