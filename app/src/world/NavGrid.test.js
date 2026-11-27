import { describe, expect, it } from 'vitest';
import { generateLevel } from './LevelGen.js';
import { FlowField } from './NavGrid.js';

describe('NavGrid', () => {
  it('reaches every open cell from the player cell', () => {
    for (let seed = 0; seed < 10; seed++) {
      const level = generateLevel(seed + 900);
      const flow = new FlowField(level);
      flow.build(level.spawn);
      for (let i = 0; i < level.grid.length; i++) {
        if (level.grid[i] === 0) {
          expect(flow.dist[i], `seed ${seed} cell ${i}`).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('does not cut diagonal corners', () => {
    const width = 3;
    const height = 3;
    const grid = new Uint8Array(width * height).fill(0);
    // Wall at (1,1). A diagonal-only search would reach (2,2) in one step.
    grid[1 * width + 1] = 1;
    const level = { width, height, cellSize: 1, grid, props: [], exits: [] };
    const flow = new FlowField(level);
    flow.build({ x: 0, y: 0 });
    expect(flow.dist[2 * width + 2]).toBe(4);
  });

  it('rebuilds when the target changes and throttles repeat builds', () => {
    const level = generateLevel(77);
    const flow = new FlowField(level);
    flow.update(level.spawn, 1000);
    const first = flow.builds;
    flow.update(level.spawn, 1050);
    expect(flow.builds).toBe(first);
    flow.update({ x: level.spawn.x + 1, y: level.spawn.y }, 1060);
    expect(flow.builds).toBe(first + 1);
  });

  it('clamps cells outside the map', () => {
    const level = generateLevel(88);
    const flow = new FlowField(level);
    expect(flow.cellOf(-100, -100)).toEqual({ x: 0, y: 0 });
    expect(flow.cellOf(1e9, 1e9)).toEqual({ x: level.width - 1, y: level.height - 1 });
  });
});
