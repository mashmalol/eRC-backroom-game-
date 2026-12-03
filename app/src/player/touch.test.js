import { describe, expect, it } from 'vitest';
import { stickVector } from './touch.js';

describe('touch stick', () => {
  it('maps a full-thumb offset past the radius to a unit vector', () => {
    const v = stickVector(60, 0, 60);
    expect(v.x).toBeCloseTo(1);
    expect(v.y).toBeCloseTo(0);
    expect(v.active).toBe(true);
  });

  it('flips screen-down into backward movement', () => {
    const v = stickVector(0, 30, 60);
    expect(v.x).toBeCloseTo(0);
    expect(v.y).toBeCloseTo(-0.5);
  });

  it('clamps diagonal input to one unit of speed', () => {
    const v = stickVector(500, -500, 60);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
    expect(v.x).toBeGreaterThan(0);
    expect(v.y).toBeGreaterThan(0);
  });

  it('treats the dead zone as inactive', () => {
    expect(stickVector(1, 1, 60).active).toBe(false);
  });
});
