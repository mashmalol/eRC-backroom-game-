import { isWall, isWallAt } from './LevelGen.js';

/** Circle vs walls (4 corners + centre, legacy behaviour). */
export function collidesWalls(level, x, z, r) {
  return (
    isWallAt(level, x - r, z - r) ||
    isWallAt(level, x + r, z - r) ||
    isWallAt(level, x - r, z + r) ||
    isWallAt(level, x + r, z + r) ||
    isWallAt(level, x, z)
  );
}

/** Circle vs prop AABB. Props are near-axis-aligned boxes. */
export function collidesProps(level, x, z, r) {
  for (const p of level.props) {
    const hw = p.w / 2;
    const hd = p.d / 2;
    const dx = Math.abs(x - p.x) - hw;
    const dz = Math.abs(z - p.z) - hd;
    if (dx > r || dz > r) continue;
    if (dx < 0 && dz < 0) return true;
    const cx = Math.max(0, dx);
    const cz = Math.max(0, dz);
    if (cx * cx + cz * cz < r * r) return true;
  }
  return false;
}

export function collides(level, x, z, r) {
  return collidesWalls(level, x, z, r) || collidesProps(level, x, z, r);
}

/**
 * Axis-separated movement with substeps so 4.4 m/s cannot tunnel through a
 * 2.4 m cell wall. Returns the resolved position and which axes were blocked.
 */
export function moveWithCollision(level, x, z, dx, dz, r, substep = 0.2) {
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / substep));
  const sx = dx / steps;
  const sz = dz / steps;
  let hitX = false;
  let hitZ = false;
  for (let i = 0; i < steps; i++) {
    if (sx !== 0) {
      const nx = x + sx;
      if (!collides(level, nx, z, r)) x = nx;
      else hitX = true;
    }
    if (sz !== 0) {
      const nz = z + sz;
      if (!collides(level, x, nz, r)) z = nz;
      else hitZ = true;
    }
  }
  return { x, z, hitX, hitZ };
}

/**
 * Grid DDA. Returns the first wall hit or null.
 * Direction need not be normalised; distance is in metres.
 */
export function castRay(level, ax, az, dx, dz, maxDist = 64) {
  const len = Math.hypot(dx, dz);
  if (len < 1e-8) return null;
  const rdx = dx / len;
  const rdz = dz / len;
  const cell = level.cellSize;
  let mapX = Math.floor(ax / cell);
  let mapY = Math.floor(az / cell);
  const deltaX = Math.abs(1 / (rdx || 1e-12)) * cell;
  const deltaY = Math.abs(1 / (rdz || 1e-12)) * cell;
  const stepX = rdx < 0 ? -1 : 1;
  const stepY = rdz < 0 ? -1 : 1;
  const nextX = rdx < 0 ? (ax - mapX * cell) : ((mapX + 1) * cell - ax);
  const nextY = rdz < 0 ? (az - mapY * cell) : ((mapY + 1) * cell - az);
  let sideX = rdx !== 0 ? Math.abs(nextX / rdx) : Infinity;
  let sideY = rdz !== 0 ? Math.abs(nextY / rdz) : Infinity;
  let travelled = 0;
  let normal = { x: 0, z: 0 };

  if (isWall(level, mapX, mapY)) {
    return { distance: 0, cell: { x: mapX, y: mapY }, normal, x: ax, z: az };
  }

  for (let guard = 0; guard < 4096; guard++) {
    if (sideX < sideY) {
      travelled = sideX;
      sideX += deltaX;
      mapX += stepX;
      normal = { x: -stepX, z: 0 };
    } else {
      travelled = sideY;
      sideY += deltaY;
      mapY += stepY;
      normal = { x: 0, z: -stepY };
    }
    if (travelled > maxDist) return null;
    if (isWall(level, mapX, mapY)) {
      return {
        distance: travelled,
        cell: { x: mapX, y: mapY },
        normal,
        x: ax + rdx * travelled,
        z: az + rdz * travelled,
      };
    }
  }
  return null;
}

export function lineOfSight(level, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-6) return true;
  const hit = castRay(level, ax, az, dx, dz, dist);
  return !hit || hit.distance >= dist - 0.05;
}

export function nearestExit(level, x, z) {
  let best = null;
  let bestD = Infinity;
  for (const e of level.exits) {
    const c = { x: (e.x + 0.5) * level.cellSize, z: (e.y + 0.5) * level.cellSize };
    const d = Math.hypot(c.x - x, c.z - z);
    if (d < bestD) { bestD = d; best = { ...c, cell: e, distance: d }; }
  }
  return best;
}
