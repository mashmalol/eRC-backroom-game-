import { el } from '../dom.js';
import { fmtBack } from '../../economy/format.js';

export function renderBuy({ economy, onBack, onBuy, busy, error }) {
  if (!economy.liveConfigured) {
    return el('div', { class: 'screen screen--modal' },
      el('div', { class: 'panel' },
        el('div', { class: 'briefing__head' },
          el('div', {},
            el('div', { class: 'panel__eyebrow', text: 'TOKEN' }),
            el('h2', { class: 'panel__title', text: 'BUY BACK' }),
          ),
          el('button', { class: 'btn btn--ghost', type: 'button', onclick: onBack, text: 'BACK' }),
        ),
        el('p', { class: 'panel__note', text: 'Live mode is not configured. Practice BACK is free and local — no purchase is needed.' }),
      ),
    );
  }
  return el('div', { class: 'screen screen--modal' },
    el('div', { class: 'panel' },
      el('div', { class: 'briefing__head' },
        el('div', {},
          el('div', { class: 'panel__eyebrow', text: 'TOKEN' }),
          el('h2', { class: 'panel__title', text: 'BUY BACK' }),
        ),
        el('button', { class: 'btn btn--ghost', type: 'button', onclick: onBack, text: 'BACK' }),
      ),
      el('form', {
        class: 'contract-form',
        onsubmit: (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          onBuy(String(data.get('amount') || ''));
        },
      },
        el('label', { class: 'field' },
          el('span', { class: 'field__label', text: 'BACK AMOUNT' }),
          el('input', { class: 'field__input', name: 'amount', type: 'text', placeholder: '10000', inputmode: 'decimal' }),
        ),
        el('div', { class: 'kv' }, el('span', { text: 'WALLET BALANCE' }), el('b', { text: fmtBack(economy.balance || 0n) })),
        error ? el('div', { class: 'form-error', text: error }) : null,
        el('div', { class: 'form-actions' },
          el('button', { class: 'btn btn--primary', type: 'submit', disabled: busy, text: busy ? 'BUYING…' : 'QUOTE & BUY' }),
        ),
      ),
      el('p', { class: 'panel__note panel__note--small', text: 'The token quotes cost and tax before the transaction. You will see the ETH value in your wallet before signing.' }),
    ),
  );
}
