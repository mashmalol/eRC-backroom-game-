import { detectTouch } from './touch.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.pointerLocked = false;
    this.touchMove = { x: 0, y: 0, active: false };
    this.touchSprint = false;
    this.touchCrouch = false;
    this.touchInteract = false;
    this.touchCapable = detectTouch();
    this.actions = { interact: false, flashlight: false, scanner: false, mute: false };
    this.enabled = false;
    this.bind();
  }

  bind() {
    this.onKeyDown = (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (this.enabled) e.preventDefault();
      }
      if (e.code === 'KeyM') this.actions.mute = true;
      if (e.code === 'Tab') this.actions.scanner = true;
      if (e.code === 'KeyF') this.actions.flashlight = true;
    };
    this.onKeyUp = (e) => this.keys.delete(e.code);

    // A window that loses focus can swallow the keyup. Never leave a key held.
    this.onBlur = () => {
      this.keys.clear();
      this.dragging = false;
      this.resetTouch();
    };
    this.onVisibility = () => {
      if (document.hidden) {
        this.keys.clear();
        this.resetTouch();
      }
    };
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibility);

    this.onMouseMove = (e) => {
      if (!this.pointerLocked) return;
      this.lookX += e.movementX || 0;
      this.lookY += e.movementY || 0;
    };

    this.onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    };

    this.onCanvasClick = () => {
      if (!this.enabled || this.pointerLocked || this.touchCapable) return;
      if (new URLSearchParams(location.search).has('nolock')) return;
      try {
        const lock = this.canvas.requestPointerLock?.();
        if (lock?.catch) lock.catch(() => {});
      } catch {}
    };

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.addEventListener('click', this.onCanvasClick);

    // Keyboard look fallback if pointer lock is unavailable (e.g. iframe tests).
    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.pointerLocked) {
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    });
    window.addEventListener('mouseup', () => { this.dragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (!this.dragging || this.pointerLocked) return;
      this.lookX += e.clientX - this.lastX;
      this.lookY += e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
  }

  setEnabled(on) {
    this.enabled = on;
    if (!on) {
      this.keys.clear();
      this.resetTouch();
    }
    if (!on && this.pointerLocked) document.exitPointerLock?.();
  }

  isDown(code) {
    return this.keys.has(code);
  }

  /** Movement axes in local space: x = right, y = forward. */
  axes() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.touchMove.active) {
      x += this.touchMove.x;
      y += this.touchMove.y;
    }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y, moving: len > 0.05 };
  }

  sprint() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
  }

  crouch() {
    return this.keys.has('ControlLeft') || this.keys.has('ControlRight')
      || this.keys.has('KeyC') || this.touchCrouch;
  }

  interact() {
    return this.keys.has('KeyE') || this.touchInteract;
  }

  flashlightToggle() {
    const on = this.actions.flashlight;
    this.actions.flashlight = false;
    return on;
  }

  consumeLook() {
    const out = { x: this.lookX, y: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return out;
  }

  consumeActions() {
    const out = { ...this.actions };
    this.actions.mute = false;
    this.actions.scanner = false;
    this.actions.interact = false;
    this.actions.flashlight = false;
    return out;
  }

  setTouchMove(x, y, active) {
    this.touchMove.x = x;
    this.touchMove.y = y;
    this.touchMove.active = active;
  }

  /** Touch look drag. Deltas are in screen pixels, same as pointer lock. */
  addLook(dx, dy) {
    this.lookX += dx;
    this.lookY += dy;
  }

  setTouchSprint(on) {
    this.touchSprint = !!on;
  }

  setTouchCrouch(on) {
    this.touchCrouch = !!on;
  }

  setTouchInteract(on) {
    this.touchInteract = !!on;
  }

  queueFlashlight() {
    this.actions.flashlight = true;
  }

  resetTouch() {
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchMove.active = false;
    this.touchSprint = false;
    this.touchCrouch = false;
    this.touchInteract = false;
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas.removeEventListener('click', this.onCanvasClick);
  }
}
