import { isWall } from './LevelGen.js';

/**
 * Cell-resolution flow field. One field serves every entity; rebuild when the
 * focus cell changes or at most every 150 ms.
 */
export class FlowField {
  constructor(level) {
    this.level = level;
    this.dist = new Int32Array(level.width * level.height).fill(-1);
    this.target = null;
    this.lastBuild = 0;
    this.builds = 0;
  }

  update(targetCell, nowMs) {
    const same = this.target && this.target.x === targetCell.x && this.target.y === targetCell.y;
    if (same && nowMs - this.lastBuild < 150) return;
    this.target = { ...targetCell };
    this.lastBuild = nowMs;
    this.builds++;
    this.build(targetCell);
  }

  build(target) {
    const { width: w, height: h, grid } = this.level;
    const dist = this.dist;
    dist.fill(-1);
    const start = target.y * w + target.x;
    if (grid[start] === 1) return;
    const q = [start];
    dist[start] = 0;
    let head = 0;
    while (head < q.length) {
      const i = q[head++];
      const x = i % w;
      const y = (i / w) | 0;
      const d = dist[i] + 1;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (!ox && !oy) continue;
          const nx = x + ox;
          const ny = y + oy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const ni = ny * w + nx;
          if (grid[ni] === 1 || dist[ni] >= 0) continue;
          if (ox && oy) {
            if (isWall(this.level, x + ox, y) || isWall(this.level, x, y + oy)) continue;
          }
          dist[ni] = d;
          q.push(ni);
        }
      }
    }
  }

  cellOf(x, z) {
    return {
      x: Math.max(0, Math.min(this.level.width - 1, Math.floor(x / this.level.cellSize))),
      y: Math.max(0, Math.min(this.level.height - 1, Math.floor(z / this.level.cellSize))),
    };
  }

  /** Unit vector toward the target, or null when the cell is unreachable. */
  direction(x, z) {
    const { width: w, cellSize: cs } = this.level;
    const cx = Math.floor(x / cs);
    const cy = Math.floor(z / cs);
    if (cx < 0 || cy < 0 || cx >= w || cy >= this.level.height) return null;
    const i = cy * w + cx;
    const d = this.dist[i];
    if (d < 0) return null;
    if (d === 0) {
      // Same cell as the target: steer at its centre.
      const tx = (cx + 0.5) * cs;
      const tz = (cy + 0.5) * cs;
      const vx = tx - x;
      const vz = tz - z;
      const len = Math.hypot(vx, vz);
      return len > 0.05 ? { x: vx / len, z: vz / len } : null;
    }
    let best = null;
    let bestD = d;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue;
        const nx = cx + ox;
        const ny = cy + oy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= this.level.height) continue;
        const ni = ny * w + nx;
        const nd = this.dist[ni];
        if (nd < 0 || nd >= bestD) continue;
        if (ox && oy) {
          if (isWall(this.level, cx + ox, cy) || isWall(this.level, cx, cy + oy)) continue;
        }
        bestD = nd;
        best = { nx, ny };
      }
    }
    if (!best) return null;
    const tx = (best.nx + 0.5) * cs;
    const tz = (best.ny + 0.5) * cs;
    const vx = tx - x;
    const vz = tz - z;
    const len = Math.hypot(vx, vz) || 1;
    return { x: vx / len, z: vz / len };
  }
}
