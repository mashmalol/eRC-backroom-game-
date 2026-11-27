import { describe, expect, it } from 'vitest';
import {
  castRay, collides, lineOfSight, moveWithCollision, nearestExit,
} from './Collision.js';

function makeLevel() {
  const width = 12;
  const height = 12;
  const grid = new Uint8Array(width * height).fill(0);
  for (let x = 0; x < width; x++) {
    grid[x] = 1;
    grid[(height - 1) * width + x] = 1;
  }
  for (let y = 0; y < height; y++) {
    grid[y * width] = 1;
    grid[y * width + width - 1] = 1;
  }
  // Interior wall at x = 6 for y = 2..9.
  for (let y = 2; y <= 9; y++) grid[y * width + 6] = 1;
  return {
    width,
    height,
    cellSize: 1,
    grid,
    props: [{ x: 3.5, z: 3.5, w: 0.8, d: 0.8, h: 0.8 }],
    exits: [{ x: 10, y: 10 }],
  };
}

describe('Collision', () => {
  it('detects wall and prop overlap', () => {
    const level = makeLevel();
    expect(collides(level, 5.5, 5.5, 0.28)).toBe(false);
    expect(collides(level, 5.9, 5.5, 0.28)).toBe(true);
    expect(collides(level, 3.5, 3.5, 0.28)).toBe(true);
    expect(collides(level, 3.5, 5.5, 0.28)).toBe(false);
  });

  it('slides along walls without tunnelling', () => {
    const level = makeLevel();
    // Sprint step (4.4 m/s × 0.05 s = 0.22 m) into the interior wall.
    let x = 5.2;
    let z = 5.5;
    for (let i = 0; i < 40; i++) {
      const res = moveWithCollision(level, x, z, 0.22, 0, 0.28);
      x = res.x;
      z = res.z;
    }
    expect(x).toBeLessThan(6 - 0.28 + 1e-6);
    expect(collides(level, x, z, 0.28)).toBe(false);
  });

  it('resolves corner push-out without entering the wall', () => {
    const level = makeLevel();
    const res = moveWithCollision(level, 5.6, 5.6, 0.4, 0.4, 0.28);
    expect(collides(level, res.x, res.z, 0.28)).toBe(false);
  });

  it('casts rays to the first wall and respects max distance', () => {
    const level = makeLevel();
    const hit = castRay(level, 2.5, 5.5, 1, 0, 20);
    expect(hit).not.toBeNull();
    expect(hit.distance).toBeCloseTo(3.5, 5);
    expect(hit.cell).toEqual({ x: 6, y: 5 });
    expect(castRay(level, 2.5, 5.5, 1, 0, 2)).toBeNull();
  });

  it('computes line of sight across open floor', () => {
    const level = makeLevel();
    expect(lineOfSight(level, 2.5, 5.5, 5.5, 5.5)).toBe(true);
    expect(lineOfSight(level, 2.5, 5.5, 8.5, 5.5)).toBe(false);
  });

  it('finds the nearest exit by metric distance', () => {
    const level = makeLevel();
    level.exits = [{ x: 10, y: 10 }, { x: 2, y: 2 }];
    const exit = nearestExit(level, 1.5, 1.5);
    expect(exit.cell).toEqual({ x: 2, y: 2 });
    expect(exit.distance).toBeCloseTo(Math.SQRT2, 5);
  });
});
