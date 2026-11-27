import { QUALITY } from '../config/game.js';

export function detectQuality() {
  const mem = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 8;
  const coarse = matchMedia?.('(pointer: coarse)')?.matches;
  if (coarse && (mem <= 4 || cores <= 4)) return QUALITY.low;
  if (coarse) return QUALITY.medium;
  if (mem <= 4 || cores <= 4) return QUALITY.medium;
  return QUALITY.high;
}

export class QualityController {
  constructor(initial = detectQuality()) {
    this.current = initial;
    this.samples = [];
    this.locked = false;
    this.downgrades = 0;
  }

  set(tier) {
    this.current = tier;
    this.samples.length = 0;
  }

  /** Never auto-upgrade during a run. Returns true if the tier changed. */
  sample(dt) {
    if (this.locked || dt <= 0) return false;
    this.samples.push(1 / dt);
    if (this.samples.length < 90) return false;
    const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    this.samples.length = 0;
    if (avg < 50 && this.current !== QUALITY.low) {
      const next = this.current === QUALITY.high ? QUALITY.medium : QUALITY.low;
      this.current = next;
      this.downgrades++;
      return true;
    }
    return false;
  }
}
