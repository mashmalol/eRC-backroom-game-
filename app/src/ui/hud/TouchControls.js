import { el } from '../dom.js';
import { stickVector } from '../../player/touch.js';

/**
 * On-screen controls for phones and tablets:
 * a left virtual stick, drag-to-look anywhere on the right, and action buttons.
 * Pointer events are used so the same overlay also works with a mouse.
 */
export class TouchControls {
  constructor({ input, onPause }) {
    this.input = input;
    this.onPause = onPause;
    this.visible = false;
    this.activeStick = null;
    this.activeLook = null;
    this.sprintOn = false;
    this.crouchOn = false;
    this.build();
  }

  build() {
    this.knob = el('div', { class: 'touch__knob' });
    this.stick = el('div', { class: 'touch__stick' }, this.knob);
    this.look = el('div', { class: 'touch__look' });

    this.btnLight = this.button('LIGHT');
    this.btnPause = this.button('PAUSE');
    this.btnCrouch = this.button('DUCK');
    this.btnUse = this.button('USE');
    this.btnSprint = this.button('SPRINT', 'touch__btn--wide');

    this.root = el('div', { class: 'touch', 'aria-hidden': 'true' },
      this.look,
      this.stick,
      el('div', { class: 'touch__buttons' },
        this.btnLight,
        this.btnPause,
        this.btnCrouch,
        this.btnUse,
        this.btnSprint,
      ),
    );
    this.bind();
  }

  button(label, extra = '') {
    return el('button', {
      class: `touch__btn ${extra}`.trim(),
      type: 'button',
      'aria-label': label.toLowerCase(),
      text: label,
    });
  }

  bind() {
    this.stick.addEventListener('pointerdown', (e) => {
      if (!this.visible) return;
      e.preventDefault();
      this.activeStick = e.pointerId;
      this.capture(this.stick, e.pointerId);
      this.stick.classList.add('is-dragging');
      this.moveStick(e);
    });
    this.stick.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activeStick) return;
      e.preventDefault();
      this.moveStick(e);
    });
    const endStick = (e) => {
      if (e.pointerId !== this.activeStick) return;
      this.activeStick = null;
      this.stick.classList.remove('is-dragging');
      this.knob.style.transform = '';
      this.input.setTouchMove(0, 0, false);
    };
    this.stick.addEventListener('pointerup', endStick);
    this.stick.addEventListener('pointercancel', endStick);
    this.stick.addEventListener('lostpointercapture', endStick);

    this.look.addEventListener('pointerdown', (e) => {
      if (!this.visible) return;
      e.preventDefault();
      this.activeLook = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.capture(this.look, e.pointerId);
    });
    this.look.addEventListener('pointermove', (e) => {
      if (!this.activeLook || e.pointerId !== this.activeLook.id) return;
      e.preventDefault();
      const dx = e.clientX - this.activeLook.x;
      const dy = e.clientY - this.activeLook.y;
      this.activeLook.x = e.clientX;
      this.activeLook.y = e.clientY;
      this.input.addLook(dx, dy);
    });
    const endLook = (e) => {
      if (this.activeLook && e.pointerId === this.activeLook.id) this.activeLook = null;
    };
    this.look.addEventListener('pointerup', endLook);
    this.look.addEventListener('pointercancel', endLook);
    this.look.addEventListener('lostpointercapture', endLook);
    this.look.addEventListener('contextmenu', (e) => e.preventDefault());

    this.tap(this.btnSprint, () => {
      this.sprintOn = !this.sprintOn;
      this.input.setTouchSprint(this.sprintOn);
      this.btnSprint.classList.toggle('is-on', this.sprintOn);
      this.btnSprint.setAttribute('aria-pressed', String(this.sprintOn));
    });
    this.tap(this.btnCrouch, () => {
      this.crouchOn = !this.crouchOn;
      this.input.setTouchCrouch(this.crouchOn);
      this.btnCrouch.classList.toggle('is-on', this.crouchOn);
      this.btnCrouch.setAttribute('aria-pressed', String(this.crouchOn));
    });
    this.tap(this.btnLight, () => this.input.queueFlashlight());
    this.tap(this.btnPause, () => this.onPause?.());

    const useOn = (e) => {
      if (!this.visible) return;
      e.preventDefault();
      this.capture(this.btnUse, e.pointerId);
      this.btnUse.classList.add('is-on');
      this.input.setTouchInteract(true);
    };
    const useOff = () => {
      this.btnUse.classList.remove('is-on');
      this.input.setTouchInteract(false);
    };
    this.btnUse.addEventListener('pointerdown', useOn);
    this.btnUse.addEventListener('pointerup', useOff);
    this.btnUse.addEventListener('pointercancel', useOff);
    this.btnUse.addEventListener('lostpointercapture', useOff);
    this.btnUse.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  tap(button, fn) {
    button.addEventListener('pointerdown', (e) => {
      if (!this.visible) return;
      e.preventDefault();
      fn();
    });
  }

  /** Capture is best-effort; a cancelled pointer must not break the handler. */
  capture(node, pointerId) {
    try {
      node.setPointerCapture?.(pointerId);
    } catch {
      // The pointer may have been released before capture.
    }
  }

  moveStick(e) {
    const rect = this.stick.getBoundingClientRect();
    const radius = rect.width * 0.33;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const v = stickVector(dx, dy, radius);
    this.input.setTouchMove(v.x, v.y, true);
    const len = Math.hypot(dx, dy);
    const k = len > radius ? radius / len : 1;
    this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
  }

  setVisible(on) {
    const next = !!on;
    if (next === this.visible) return;
    this.visible = next;
    this.root.classList.toggle('is-on', next);
    this.root.setAttribute('aria-hidden', next ? 'false' : 'true');
    this.reset();
  }

  /** Drop every held state so hiding the pad never leaves the player running. */
  reset() {
    this.activeStick = null;
    this.activeLook = null;
    this.sprintOn = false;
    this.crouchOn = false;
    this.stick.classList.remove('is-dragging');
    this.knob.style.transform = '';
    for (const btn of [this.btnSprint, this.btnCrouch, this.btnUse]) {
      btn.classList.remove('is-on');
      btn.setAttribute('aria-pressed', 'false');
    }
    this.input.resetTouch();
  }
}
