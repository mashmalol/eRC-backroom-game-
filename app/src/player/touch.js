/**
 * Touch helpers shared by the input layer, the game, and the settings screen.
 * Kept DOM-free (except the guarded feature check) so they stay testable.
 */

/** True on phones, tablets, and other coarse-pointer devices. */
export function detectTouch() {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches;
  const points = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  return !!coarse || points > 0;
}

/**
 * Map a thumb offset in pixels to a clamped movement vector.
 * Screen-down becomes backward, so the Y axis is flipped.
 */
export function stickVector(dx, dy, radius) {
  const r = Math.max(1, radius);
  let x = dx / r;
  let y = -dy / r;
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x, y, active: Math.hypot(x, y) > 0.06 };
}
