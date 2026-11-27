import { describe, expect, it } from 'vitest';
import { generateLevel, mulberry32, validateLevel } from './LevelGen.js';

describe('LevelGen', () => {
  it('is deterministic for a seed', () => {
    const a = generateLevel(12345);
    const b = generateLevel(12345);
    expect(a.grid).toEqual(b.grid);
    expect(a.spawn).toEqual(b.spawn);
    expect(a.exits).toEqual(b.exits);
    expect(a.coins).toEqual(b.coins);
    expect(a.biome).toBe(b.biome);
  });

  it('produces a connected, valid level across seeds', () => {
    for (let seed = 0; seed < 25; seed++) {
      const level = generateLevel(seed * 7919 + 1);
      const report = validateLevel(level);
      expect(report.errors, `seed ${seed}: ${report.errors.join(', ')}`).toEqual([]);
      expect(report.ok).toBe(true);
      expect(report.reached).toBe(report.reachable);
    }
  });

  it('places spawn on open floor and exits far away', () => {
    for (let seed = 0; seed < 10; seed++) {
      const level = generateLevel(seed + 100);
      expect(level.grid[level.spawn.y * level.width + level.spawn.x]).toBe(0);
      expect(level.exits.length).toBeGreaterThan(0);
      for (const exit of level.exits) {
        const d = Math.hypot(exit.x - level.spawn.x, exit.y - level.spawn.y) * level.cellSize;
        expect(d).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it('seeds every coin and prop on reachable floor', () => {
    for (let seed = 0; seed < 10; seed++) {
      const level = generateLevel(seed + 500);
      for (const coin of level.coins) {
        expect(level.grid[coin.cy * level.width + coin.cx]).toBe(0);
        expect(level.spawnDistance[coin.cy * level.width + coin.cx]).toBeGreaterThanOrEqual(0);
      }
      for (const prop of level.props) {
        expect(level.grid[prop.cy * level.width + prop.cx]).toBe(0);
      }
    }
  });

  it('has a stable mulberry32 stream', () => {
    const rnd = mulberry32(42);
    expect([rnd(), rnd(), rnd()]).toEqual([rnd0(), rnd1(), rnd2()]);
    function rnd0() { return 0.6011037519201636; }
    function rnd1() { return 0.44829055899754167; }
    function rnd2() { return 0.8524657934904099; }
  });
});
