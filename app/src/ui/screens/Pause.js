import { el } from '../dom.js';

export function renderPause({ onResume, onSettings, onAbandon, onMenu, mode, abandonNote }) {
  return el('div', { class: 'screen screen--modal screen--pause' },
    el('div', { class: 'panel panel--pause' },
      el('div', { class: 'panel__eyebrow', text: 'RUN SUSPENDED' }),
      el('h2', { class: 'panel__title', text: 'PAUSED' }),
      el('p', { class: 'panel__note', text: 'The building is holding still. The run clock is not.' }),
      el('div', { class: 'pause__actions' },
        el('button', { class: 'btn btn--primary btn--wide', type: 'button', onclick: onResume, text: 'RESUME' }),
        el('button', { class: 'btn btn--wide', type: 'button', onclick: onSettings, text: 'SETTINGS' }),
        el('button', { class: 'btn btn--danger btn--wide', type: 'button', onclick: onAbandon, text: 'ABANDON RUN' }),
        el('button', { class: 'btn btn--ghost btn--wide', type: 'button', onclick: onMenu, text: 'QUIT TO MENU' }),
      ),
      el('p', { class: 'panel__note panel__note--small', text: abandonNote || 'Abandoning ends the run and slashes the stake.' }),
    ),
  );
}
