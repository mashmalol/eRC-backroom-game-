import { el } from '../dom.js';

export function renderContract({ economy, onBack, onSave, error }) {
  const cfg = economy.cfg || {};
  const input = (label, key, value, placeholder) => el('label', { class: 'field' },
    el('span', { class: 'field__label', text: label }),
    el('input', {
      class: 'field__input',
      type: 'text',
      name: key,
      value: value || '',
      placeholder: placeholder || '',
      spellcheck: 'false',
      autocomplete: 'off',
    }),
  );
  const form = el('form', {
    class: 'contract-form',
    onsubmit: (e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      onSave({
        chainId: Number(data.get('chainId') || 1),
        tokenAddress: String(data.get('tokenAddress') || '').trim(),
        vaultAddress: String(data.get('vaultAddress') || '').trim(),
        rpcUrl: String(data.get('rpcUrl') || '').trim(),
        liveEnabled: data.get('liveEnabled') === 'on',
      });
    },
  },
    input('CHAIN ID', 'chainId', cfg.chainId || 1, '1'),
    input('BACK TOKEN ADDRESS', 'tokenAddress', cfg.tokenAddress, '0x…'),
    input('VAULT ADDRESS', 'vaultAddress', cfg.vaultAddress, '0x…'),
    input('RPC URL (OPTIONAL)', 'rpcUrl', cfg.rpcUrl, 'https://…'),
    el('label', { class: 'check' },
      el('input', { type: 'checkbox', name: 'liveEnabled', checked: !!cfg.liveEnabled }),
      el('span', { text: 'ENABLE LIVE MODE' }),
    ),
    error ? el('div', { class: 'form-error', text: error }) : null,
    el('div', { class: 'form-actions' },
      el('button', { class: 'btn btn--primary', type: 'submit', text: 'SAVE & RELOAD' }),
    ),
  );
  return el('div', { class: 'screen screen--modal' },
    el('div', { class: 'panel panel--wide' },
      el('div', { class: 'briefing__head' },
        el('div', {},
          el('div', { class: 'panel__eyebrow', text: 'CONTRACT' }),
          el('h2', { class: 'panel__title', text: 'DEPLOYMENT TARGET' }),
        ),
        el('button', { class: 'btn btn--ghost', type: 'button', onclick: onBack, text: 'BACK' }),
      ),
      el('p', { class: 'panel__note', text: 'Addresses can be pasted here at runtime; no rebuild is required. Live mode stays disabled until both addresses are set and the token reports 10 decimals.' }),
      form,
    ),
  );
}
