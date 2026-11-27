import { describe, expect, it } from 'vitest';
import { TIME } from '../config/game.js';
import { TimeSystem } from './TimeSystem.js';

describe('TimeSystem', () => {
  it('starts nearly frozen', () => {
    const t = new TimeSystem();
    expect(t.scale).toBe(TIME.stillScale);
    expect(t.flow).toBe(0);
  });

  it('stays at the still scale when the player is idle', () => {
    const t = new TimeSystem();
    for (let i = 0; i < 200; i++) t.update(0.016, 0);
    expect(t.scale).toBeCloseTo(TIME.stillScale, 4);
    expect(t.flow).toBeCloseTo(0, 4);
  });

  it('rises toward real time while sprinting and falls when idle', () => {
    const t = new TimeSystem();
    for (let i = 0; i < 300; i++) t.update(0.016, 1);
    expect(t.scale).toBeGreaterThan(0.95);
    expect(t.flow).toBeGreaterThan(0.9);

    const high = t.scale;
    for (let i = 0; i < 120; i++) t.update(0.016, 0);
    expect(t.scale).toBeLessThan(high);
    expect(t.scale).toBeGreaterThan(TIME.stillScale);
  });

  it('smooths monotonically toward the target', () => {
    const t = new TimeSystem();
    let prev = t.scale;
    for (let i = 0; i < 60; i++) {
      t.update(0.016, 0.6);
      expect(t.scale).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = t.scale;
    }
  });

  it('keeps a frozen standoff from fully stopping', () => {
    const t = new TimeSystem();
    for (let i = 0; i < 400; i++) t.update(0.016, 0, true);
    expect(t.scale).toBeGreaterThanOrEqual(0.06 - 1e-6);
  });

  it('returns worldDt scaled by the current factor', () => {
    const t = new TimeSystem();
    for (let i = 0; i < 300; i++) t.update(0.016, 1);
    const worldDt = t.update(0.02, 1);
    expect(worldDt).toBeCloseTo(0.02 * t.scale, 8);
  });
});
