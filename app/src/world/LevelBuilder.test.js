import { describe, expect, it } from 'vitest';
import { buildShell } from './LevelBuilder.js';

function testLevel() {
  const width = 3;
  const height = 3;
  const grid = new Uint8Array(width * height).fill(1);
  grid[1 * width + 1] = 0; // only the centre cell is open
  return {
    width,
    height,
    cellSize: 1,
    wallHeight: 1,
    grid,
    lightField: new Float32Array(width * height),
  };
}

function triangles(geometry) {
  const pos = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const out = [];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    out.push([
      [pos.getX(a), pos.getY(a), pos.getZ(a)],
      [pos.getX(b), pos.getY(b), pos.getZ(b)],
      [pos.getX(c), pos.getY(c), pos.getZ(c)],
    ]);
  }
  return out;
}

function faceNormal([a, b, c]) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [
    u[1] * v[2] - u[2] * v[1],
    u[2] * v[0] - u[0] * v[2],
    u[0] * v[1] - u[1] * v[0],
  ];
  const len = Math.hypot(...n) || 1;
  return n.map((x) => x / len);
}

describe('buildShell wall winding', () => {
  it('faces every wall into the open cell', () => {
    const level = testLevel();
    const shell = buildShell(level);
    const tris = triangles(shell.walls);

    // Four wall quads around a single open cell.
    expect(tris).toHaveLength(8);

    const centre = [1.5, 0.5, 1.5];
    for (const tri of tris) {
      const mid = tri.reduce((acc, p) => acc.map((x, i) => x + p[i] / 3), [0, 0, 0]);
      const n = faceNormal(tri);
      const toRoom = centre.map((x, i) => x - mid[i]);
      const dot = n[0] * toRoom[0] + n[1] * toRoom[1] + n[2] * toRoom[2];
      expect(dot).toBeGreaterThan(0);
    }
  });

  it('does not build walls between two open cells', () => {
    const level = testLevel();
    level.grid[1 * level.width + 2] = 0; // open the east neighbour too
    const shell = buildShell(level);
    // Six remaining wall quads (three per open cell) = twelve triangles.
    expect(triangles(shell.walls)).toHaveLength(12);
  });
});
