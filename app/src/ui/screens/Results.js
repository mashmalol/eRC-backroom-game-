import { el } from '../dom.js';
import { fmtDuration } from '../../economy/format.js';

export function renderResults({ snap, busy, onSettle, onClaim, onAbandon, onMenu }) {
  const r = snap.result;
  if (!r) return el('div');
  const survived = !r.died;
  const settled = r.settled;
  const pending = Number(String(r.pending || '0').replace(/,/g, ''));
  return el('div', { class: 'screen screen--modal screen--results' },
    el('div', { class: `panel panel--results${survived ? ' is-survived' : ' is-dead'}` },
      el('div', { class: 'results__head' },
        el('div', { class: 'panel__eyebrow', text: r.mode === 'live' ? 'LIVE RUN COMPLETE' : 'PRACTICE RUN COMPLETE' }),
        el('h2', { class: 'panel__title', text: survived ? 'EXTRACTED' : 'DISASSEMBLED' }),
        el('p', { class: 'panel__note', text: survived
          ? r.reason === 'timeout' ? 'The clock ran out. The building let you leave.' : 'You found the way out.'
          : 'The walls took you somewhere else.' }),
      ),
      el('div', { class: 'results__grid' },
        el('div', { class: 'result-stat' }, el('span', { text: 'BACK EARNED' }), el('b', { text: r.backEarned })),
        el('div', { class: 'result-stat' }, el('span', { text: 'TOKENS' }), el('b', { text: r.tokens })),
        el('div', { class: 'result-stat' }, el('span', { text: 'TIME' }), el('b', { text: fmtDuration(r.elapsed) })),
        el('div', { class: 'result-stat' }, el('span', { text: 'STAKE' }), el('b', { text: `${r.stake} BACK` })),
      ),
      r.rateCapped ? el('p', { class: 'panel__note panel__note--small', text: 'Some pickups exceeded the vault per-second cap and were not counted.' }) : null,
      settled && pending > 0 ? el('p', { class: 'panel__note', text: `PENDING ${r.pending} BACK — claim it to move it into your balance.` }) : null,
      el('div', { class: 'results__actions' },
        !settled ? el('button', {
          class: 'btn btn--primary',
          type: 'button',
          disabled: busy,
          onclick: onSettle,
          text: busy ? 'SETTLING…' : 'SETTLE RUN',
        }) : null,
        settled && pending > 0 ? el('button', {
          class: 'btn btn--primary',
          type: 'button',
          disabled: busy,
          onclick: onClaim,
          text: busy ? 'CLAIMING…' : 'CLAIM ALL',
        }) : null,
        r.mode === 'live' ? el('button', {
          class: 'btn btn--danger',
          type: 'button',
          disabled: busy,
          onclick: onAbandon,
          text: 'ABANDON STAKE',
        }) : null,
        el('button', { class: 'btn btn--ghost', type: 'button', onclick: onMenu, text: 'MENU' }),
      ),
      r.error ? el('div', { class: 'form-error', text: r.error }) : null,
      !settled ? el('p', { class: 'panel__note panel__note--small', text: 'Settlement is time-locked for the minimum run duration (5 minutes from entry). If it is too early, wait and try again.' }) : null,
      settled && pending === 0 ? el('p', { class: 'panel__note panel__note--small', text: 'Settled. Nothing is pending to claim.' }) : null,
    ),
  );
}
