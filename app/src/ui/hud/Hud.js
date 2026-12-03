import { el, setText } from '../dom.js';
import { fmtBack, fmtDuration } from '../../economy/format.js';
import { Radar } from './Radar.js';

export class Hud {
  constructor(root) {
    this.root = root;
    this.root.innerHTML = '';
    this.root.className = 'hud';
    this.el = {};
    this.build();
    this.radar = new Radar(this.el.radarCanvas);
    this.lastScreamSeq = 0;
    this.el.scream.addEventListener('animationend', () => {
      this.el.scream.classList.remove('is-on');
    });
  }

  build() {
    const stat = (label, extraClass = '') => {
      const value = el('span', { class: 'hud__value' });
      const node = el('div', { class: `hud__stat ${extraClass}` },
        el('span', { class: 'hud__label', text: label }), value);
      return { node, value };
    };
    const time = stat('RUN');
    const back = stat('BACK', 'hud__stat--gold');
    const rate = stat('RATE');
    const daily = stat('DAILY');
    this.el.time = time.value;
    this.el.back = back.value;
    this.el.rate = rate.value;
    this.el.daily = daily.value;

    this.el.flowFill = el('i', { class: 'bar__fill' });
    this.el.flowLabel = el('span', { class: 'hud__flow-label', text: 'WORLD 0.02×' });
    this.el.alert = el('div', { class: 'hud__alert', text: 'IT SEES YOU' });
    this.el.vignette = el('div', { class: 'hud__vignette' });
    this.el.scream = el('div', { class: 'hud__scream' });

    this.el.radarCanvas = el('canvas', { class: 'radar__canvas' });
    this.el.threat = el('div', { class: 'hud__threat' });

    this.el.staminaFill = el('i', { class: 'bar__fill' });
    this.el.noiseFill = el('i', { class: 'bar__fill bar__fill--noise' });
    this.el.prompt = el('div', { class: 'hud__prompt' });
    this.el.extractFill = el('i', { class: 'hud__extract-fill' });
    this.el.extract = el('div', { class: 'hud__extract' }, this.el.extractFill);
    this.el.toastSlot = el('div', { class: 'hud__toasts' });
    this.el.debug = el('div', { class: 'hud__debug' });

    this.root.append(
      this.el.vignette,
      this.el.scream,
      el('div', { class: 'hud__top' },
        time.node, back.node, rate.node, daily.node,
      ),
      el('div', { class: 'hud__flowbar' },
        this.el.flowLabel,
        el('div', { class: 'bar bar--flow' }, this.el.flowFill),
      ),
      el('div', { class: 'hud__radar' },
        this.el.radarCanvas,
        el('div', { class: 'radar__label', text: 'SCAN 12m' }),
        this.el.threat,
      ),
      el('div', { class: 'hud__crosshair' }),
      this.el.alert,
      el('div', { class: 'hud__bottom' },
        el('div', { class: 'hud__bars' },
          el('div', { class: 'bar-row' },
            el('span', { class: 'hud__label', text: 'STAMINA' }),
            el('div', { class: 'bar' }, this.el.staminaFill),
          ),
          el('div', { class: 'bar-row' },
            el('span', { class: 'hud__label', text: 'NOISE' }),
            el('div', { class: 'bar' }, this.el.noiseFill),
          ),
        ),
        el('div', { class: 'hud__center' },
          this.el.prompt,
          this.el.extract,
        ),
        el('div', { class: 'hud__hint', text: 'TAB SCAN · F LIGHT · M MUTE · ESC PAUSE' }),
      ),
      this.el.debug,
    );
    this.setVisible(false);
  }

  setVisible(on) {
    this.root.classList.toggle('hud--on', !!on);
  }

  update(snap) {
    if (!snap) return;
    const on = snap.state === 'playing' || snap.state === 'paused';
    this.setVisible(on);
    if (!on) return;

    setText(this.el.time, fmtDuration(snap.timeLeft));
    setText(this.el.back, snap.backEarned);
    setText(this.el.rate, `${snap.rateCap}/s`);
    const econ = snap.economy || {};
    setText(this.el.daily, `${fmtBack(econ.dailyLeft || 0n, { compact: true })}`);
    this.el.time.classList.toggle('is-low', snap.timeLeft < 60);
    this.el.rate.classList.toggle('is-capped', !!snap.rateCapped);

    const flow = Math.max(0, Math.min(1, snap.flow));
    this.el.flowFill.style.width = `${(2 + flow * 98).toFixed(1)}%`;
    setText(this.el.flowLabel, `WORLD ${snap.worldScale.toFixed(2)}×`);

    this.el.staminaFill.style.width = `${Math.max(0, Math.min(100, snap.stamina))}%`;
    this.el.staminaFill.classList.toggle('is-low', snap.stamina < 25);
    this.el.noiseFill.style.width = `${Math.round(snap.noise * 100)}%`;

    const alert = snap.alert || 0;
    if ((snap.screamSeq || 0) !== this.lastScreamSeq) {
      this.lastScreamSeq = snap.screamSeq || 0;
      this.el.scream.classList.remove('is-on');
      void this.el.scream.offsetWidth;
      this.el.scream.classList.add('is-on');
    }
    this.el.scream.classList.toggle('is-chasing', !!snap.chasing);
    this.el.alert.classList.toggle('is-on', alert > 0.5);
    this.el.vignette.style.opacity = (alert * 0.8).toFixed(2);
    this.el.radarCanvas.parentElement.classList.toggle('is-alert', alert > 0.5);
    setText(this.el.threat, snap.threatDistance != null
      ? `${snap.alertCount} ACTIVE · ${snap.threatDistance.toFixed(0)}m`
      : 'NO SIGNAL');

    if (snap.prompt) {
      this.el.prompt.textContent = snap.prompt;
      this.el.prompt.classList.add('is-on');
    } else {
      this.el.prompt.classList.remove('is-on');
    }
    this.el.extract.classList.toggle('is-on', snap.extraction > 0);
    this.el.extractFill.style.width = `${(snap.extraction / snap.extractionMax) * 100}%`;

    this.radar.update(snap.radar);
    setText(this.el.debug,
      `${snap.quality.toUpperCase()} · ${snap.fps} FPS · ${snap.drawCalls} CALLS · ${(snap.triangles / 1000).toFixed(0)}K TRI`);
  }
}
