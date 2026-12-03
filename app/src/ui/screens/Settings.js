import { el } from '../dom.js';
import { fmtBack } from '../../economy/format.js';

export function renderSettings({
  settings, onBack, onChange, onResetPractice, onWallet, onVault, onContract, economy,
}) {
  const row = (label, control, hint) => el('label', { class: 'setting' },
    el('div', { class: 'setting__label' },
      el('span', { text: label }),
      hint ? el('small', { text: hint }) : null,
    ),
    control,
  );
  return el('div', { class: 'screen screen--modal' },
    el('div', { class: 'panel panel--wide' },
      el('div', { class: 'briefing__head' },
        el('div', {},
          el('div', { class: 'panel__eyebrow', text: 'CONFIGURATION' }),
          el('h2', { class: 'panel__title', text: 'SETTINGS' }),
        ),
        el('button', { class: 'btn btn--ghost', type: 'button', onclick: onBack, text: 'BACK' }),
      ),
      el('div', { class: 'settings__grid' },
        row('MOUSE SENSITIVITY', el('input', {
          type: 'range', min: '0.0008', max: '0.005', step: '0.0002',
          value: settings.sensitivity,
          oninput: (e) => onChange({ sensitivity: Number(e.target.value) }),
        }), 'lower is steadier'),
        row('INVERT Y', el('button', {
          class: `toggle${settings.invertY ? ' is-on' : ''}`,
          type: 'button',
          onclick: () => onChange({ invertY: !settings.invertY }),
          text: settings.invertY ? 'ON' : 'OFF',
        })),
        row('MUTE AUDIO', el('button', {
          class: `toggle${settings.muted ? ' is-on' : ''}`,
          type: 'button',
          onclick: () => onChange({ muted: !settings.muted }),
          text: settings.muted ? 'ON' : 'OFF',
        })),
        row('REDUCED MOTION', el('button', {
          class: `toggle${settings.reducedMotion ? ' is-on' : ''}`,
          type: 'button',
          onclick: () => onChange({ reducedMotion: !settings.reducedMotion }),
          text: settings.reducedMotion ? 'ON' : 'OFF',
        }), 'disables shake, bob, scanlines'),
        row('TOUCH CONTROLS', el('button', {
          class: `toggle${settings.touchControls ? ' is-on' : ''}`,
          type: 'button',
          onclick: () => onChange({ touchControls: !settings.touchControls }),
          text: settings.touchControls ? 'ON' : 'OFF',
        }), 'virtual stick, drag look, action buttons'),
      ),
      el('div', { class: 'settings__links' },
        el('button', { class: 'btn', type: 'button', onclick: onWallet, text: 'WALLET' }),
        el('button', { class: 'btn', type: 'button', onclick: onVault, text: 'VAULT STATUS' }),
        el('button', { class: 'btn', type: 'button', onclick: onContract, text: 'CONTRACT CONFIG' }),
      ),
      el('div', { class: 'settings__footer' },
        el('div', { class: 'panel__note panel__note--small' },
          el('span', { text: `Practice balance ${fmtBack(economy.balance || 0n)} BACK · ` }),
          el('button', { class: 'link', type: 'button', onclick: onResetPractice, text: 'RESET PRACTICE LEDGER' }),
        ),
      ),
    ),
  );
}
