import { ENTITY, LEVEL } from '../config/game.js';

/** Deterministic 32-bit PRNG. Same seed → same level in Node and the browser. */
export function mulberry32(a) {
  let s = a >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function isWall(level, cx, cy) {
  if (cx < 0 || cy < 0 || cx >= level.width || cy >= level.height) return true;
  return level.grid[cy * level.width + cx] === 1;
}

export function isWallAt(level, wx, wz) {
  return isWall(level, Math.floor(wx / level.cellSize), Math.floor(wz / level.cellSize));
}

export function cellCenter(level, cx, cy) {
  return { x: (cx + 0.5) * level.cellSize, z: (cy + 0.5) * level.cellSize };
}

export function lightAt(level, wx, wz) {
  const cx = Math.max(0, Math.min(level.width - 1, Math.floor(wx / level.cellSize)));
  const cy = Math.max(0, Math.min(level.height - 1, Math.floor(wz / level.cellSize)));
  return level.lightField[cy * level.width + cx];
}

/** BFS over open cells. Returns -1 for walls/unreachable. */
export function distanceField(level, sources) {
  const { width: w, height: h, grid } = level;
  const dist = new Int32Array(w * h).fill(-1);
  const q = [];
  for (const src of sources) {
    const i = src.y * w + src.x;
    if (grid[i] === 1 || dist[i] === 0) continue;
    dist[i] = 0;
    q.push(i);
  }
  let head = 0;
  while (head < q.length) {
    const i = q[head++];
    const x = i % w;
    const y = (i / w) | 0;
    const d = dist[i] + 1;
    if (x + 1 < w && grid[i + 1] === 0 && dist[i + 1] < 0) { dist[i + 1] = d; q.push(i + 1); }
    if (x - 1 >= 0 && grid[i - 1] === 0 && dist[i - 1] < 0) { dist[i - 1] = d; q.push(i - 1); }
    if (y + 1 < h && grid[i + w] === 0 && dist[i + w] < 0) { dist[i + w] = d; q.push(i + w); }
    if (y - 1 >= 0 && grid[i - w] === 0 && dist[i - w] < 0) { dist[i - w] = d; q.push(i - w); }
  }
  return dist;
}

function firstOpenCell(grid, w, h) {
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (grid[y * w + x] === 0) return { x, y };
    }
  }
  return { x: 1, y: 1 };
}

function pruneUnreachable(level, spawn) {
  const { width: w, height: h, grid } = level;
  const seen = new Uint8Array(w * h);
  const start = spawn.y * w + spawn.x;
  const q = [start];
  seen[start] = 1;
  let head = 0;
  while (head < q.length) {
    const i = q[head++];
    const x = i % w;
    const y = (i / w) | 0;
    if (x + 1 < w && !seen[i + 1] && grid[i + 1] === 0) { seen[i + 1] = 1; q.push(i + 1); }
    if (x - 1 >= 0 && !seen[i - 1] && grid[i - 1] === 0) { seen[i - 1] = 1; q.push(i - 1); }
    if (y + 1 < h && !seen[i + w] && grid[i + w] === 0) { seen[i + w] = 1; q.push(i + w); }
    if (y - 1 >= 0 && !seen[i - w] && grid[i - w] === 0) { seen[i - w] = 1; q.push(i - w); }
  }
  let sealed = 0;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] === 0 && !seen[i]) {
      grid[i] = 1;
      sealed++;
    }
  }
  return sealed;
}

function carveCorridor(level, x0, y0, x1, y1, rnd) {
  const { width: w, height: h, grid } = level;
  let x = x0;
  let y = y0;
  grid[y * w + x] = 0;
  while (x !== x1) {
    x += Math.sign(x1 - x);
    if (x > 0 && x < w - 1) grid[y * w + x] = 0;
  }
  while (y !== y1) {
    y += Math.sign(y1 - y);
    if (y > 0 && y < h - 1) grid[y * w + x] = 0;
  }
  // Rough up the corridor with a short random walk anchored to the path so it
  // never leaves an isolated pocket behind.
  const steps = 2 + Math.floor(rnd() * 4);
  let jx = x0;
  let jy = y0;
  for (let i = 0; i < steps; i++) {
    const dir = Math.floor(rnd() * 4);
    if (dir === 0) jx += 1;
    else if (dir === 1) jx -= 1;
    else if (dir === 2) jy += 1;
    else jy -= 1;
    if (jx > 0 && jy > 0 && jx < w - 1 && jy < h - 1) grid[jy * w + jx] = 0;
  }
}

function bakeLight(level) {
  const { width: w, height: h, grid, lights, cellSize } = level;
  const N = w * h;
  const BIG = 1e9;
  const dist = new Float32Array(N).fill(BIG);
  const q = [];
  for (const L of lights) {
    const cx = Math.floor(L.x / cellSize);
    const cy = Math.floor(L.z / cellSize);
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;
    const i = cy * w + cx;
    if (grid[i] === 1 || dist[i] === 0) continue;
    dist[i] = 0;
    q.push(i);
  }
  let head = 0;
  while (head < q.length) {
    const i = q[head++];
    const x = i % w;
    const y = (i / w) | 0;
    const d = dist[i] + 1;
    if (x + 1 < w && grid[i + 1] === 0 && dist[i + 1] > d) { dist[i + 1] = d; q.push(i + 1); }
    if (x - 1 >= 0 && grid[i - 1] === 0 && dist[i - 1] > d) { dist[i - 1] = d; q.push(i - 1); }
    if (y + 1 < h && grid[i + w] === 0 && dist[i + w] > d) { dist[i + w] = d; q.push(i + w); }
    if (y - 1 >= 0 && grid[i - w] === 0 && dist[i - w] > d) { dist[i - w] = d; q.push(i - w); }
  }
  const lightField = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const d = dist[i] === BIG ? 99 : dist[i];
    // Keep a dim floor everywhere so large rooms never go fully black, then
    // fall off gently from the nearest fluorescent fixture.
    lightField[i] = 0.18 + 0.82 / (1 + 0.07 * d * d);
  }
  return { lightField, lightDistance: dist };
}

function chooseSpawn(level) {
  const { width: w, height: h, grid } = level;
  let best = { x: 1, y: 1 };
  let bestScore = -1;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (grid[y * w + x] === 1) continue;
      const score = Math.min(x, y, w - 1 - x, h - 1 - y);
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  return best;
}

function chooseExits(level, spawnDist, count) {
  const { width: w, height: h, grid, cellSize } = level;
  const open = [];
  let maxDist = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (grid[i] === 1 || spawnDist[i] < 0) continue;
      maxDist = Math.max(maxDist, spawnDist[i]);
      open.push({ x, y, d: spawnDist[i] });
    }
  }
  const threshold = Math.max(8, Math.floor(maxDist * 0.6));
  const candidates = open.filter((c) => c.d >= threshold && spawnDist[c.y * w + c.x] >= 0);
  const exits = [];
  const sorted = candidates.sort((a, b) => b.d - a.d);
  for (const c of sorted) {
    if (exits.length >= count) break;
    const farEnough = exits.every((e) => Math.hypot(e.x - c.x, e.y - c.y) * cellSize >= 12);
    if (farEnough) exits.push({ x: c.x, y: c.y });
  }
  if (!exits.length) {
    const fallback = open.sort((a, b) => b.d - a.d)[0];
    if (fallback) exits.push({ x: fallback.x, y: fallback.y });
  }
  return exits;
}

const BIOMES = ['offices', 'hotel', 'service', 'stockroom'];
const PROP_KINDS = ['pillar', 'crate', 'chair', 'pipe', 'sign'];

export function generateLevel(seed, opts = {}) {
  const o = { ...LEVEL, ...opts };
  const width = Math.max(15, Math.floor(o.width));
  const height = Math.max(15, Math.floor(o.height));
  const rnd = mulberry32(seed >>> 0);
  const grid = new Uint8Array(width * height).fill(1);

  const leaves = [];
  const split = (x, y, w, h, d) => {
    const canH = h >= 10;
    const canW = w >= 10;
    // Always split the root and any oversized leaf: a single leaf spanning the
    // whole map becomes one empty warehouse instead of a maze of rooms.
    const oversized = Math.max(w, h) >= 16;
    const randomStop = d < o.bspDepth && !oversized && rnd() < 0.18;
    if (d <= 0 || (!canH && !canW) || randomStop) {
      leaves.push({ x, y, w, h });
      return;
    }
    const horiz = canH && (!canW || h >= w);
    if (horiz) {
      const cut = 5 + Math.floor(rnd() * (h - 10));
      split(x, y, w, cut, d - 1);
      split(x, y + cut, w, h - cut, d - 1);
    } else {
      const cut = 5 + Math.floor(rnd() * (w - 10));
      split(x, y, cut, h, d - 1);
      split(x + cut, y, w - cut, h, d - 1);
    }
  };
  split(1, 1, width - 2, height - 2, o.bspDepth);

  const rooms = [];
  for (const L of leaves) {
    const rw = Math.max(3, Math.floor(L.w * (0.55 + rnd() * 0.3)));
    const rh = Math.max(3, Math.floor(L.h * (0.55 + rnd() * 0.3)));
    const rx = L.x + Math.floor(rnd() * Math.max(1, L.w - rw));
    const ry = L.y + Math.floor(rnd() * Math.max(1, L.h - rh));
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) {
        if (x > 0 && y > 0 && x < width - 1 && y < height - 1) grid[y * width + x] = 0;
      }
    }
    rooms.push({ x: rx, y: ry, w: rw, h: rh, cx: Math.floor(rx + rw / 2), cy: Math.floor(ry + rh / 2) });
  }

  if (rooms.length) {
    const carveTarget = levelFrom(grid, width, height);
    const linked = [0];
    const rest = rooms.map((_, i) => i).slice(1);
    while (rest.length) {
      let bi = 0;
      let bj = 1;
      let bd = Infinity;
      for (const a of linked) {
        for (const b of rest) {
          const dx = rooms[a].cx - rooms[b].cx;
          const dy = rooms[a].cy - rooms[b].cy;
          const d = dx * dx + dy * dy;
          if (d < bd) { bd = d; bi = a; bj = b; }
        }
      }
      carveCorridor(carveTarget, rooms[bi].cx, rooms[bi].cy, rooms[bj].cx, rooms[bj].cy, rnd);
      linked.push(bj);
      rest.splice(rest.indexOf(bj), 1);
    }
    const extra = Math.floor(rooms.length * o.loopChance);
    for (let k = 0; k < extra; k++) {
      const a = rooms[Math.floor(rnd() * rooms.length)];
      const b = rooms[Math.floor(rnd() * rooms.length)];
      carveCorridor(carveTarget, a.cx, a.cy, b.cx, b.cy, rnd);
    }
  }

  const level = {
    seed: seed >>> 0,
    width,
    height,
    cellSize: o.cellSize,
    wallHeight: o.wallHeight,
    grid,
    biome: BIOMES[Math.floor(rnd() * BIOMES.length)],
    spawn: { x: 1, y: 1 },
    exits: [],
    coins: [],
    lights: [],
    props: [],
    entitySpawns: [],
    lightField: new Float32Array(width * height),
    spawnDistance: new Int32Array(width * height).fill(-1),
    exitDistance: new Int32Array(width * height).fill(-1),
    sealedCells: 0,
    rooms,
  };

  // Prefer a spawn with room around it; fall back to the first open floor cell.
  let spawn = chooseSpawn(level);
  if (grid[spawn.y * width + spawn.x] === 1) spawn = firstOpenCell(grid, width, height);
  level.spawn = spawn;
  level.sealedCells = pruneUnreachable(level, spawn);

  const spawnDistance = distanceField(level, [spawn]);
  level.spawnDistance = spawnDistance;
  level.exits = chooseExits(level, spawnDistance, o.exitCount);
  level.exitDistance = distanceField(level, level.exits);

  // Ceiling fixtures on a jittered 5×5 lattice over open floor.
  for (let y = 3; y < height - 3; y += 5) {
    for (let x = 3; x < width - 3; x += 5) {
      const jx = x + Math.floor((rnd() - 0.5) * 2);
      const jy = y + Math.floor((rnd() - 0.5) * 2);
      if (isWall(level, jx, jy)) continue;
      const c = cellCenter(level, jx, jy);
      level.lights.push({
        x: c.x,
        z: c.z,
        cx: jx,
        cy: jy,
        radius: 6.5,
        power: 0.82 + rnd() * 0.18,
        flicker: rnd() < 0.06 ? 0.4 + rnd() * 1.6 : 0,
      });
    }
  }
  Object.assign(level, bakeLight(level));

  // Coins, kept away from spawn and exits so the first second is quiet.
  const spawnCells = 4;
  const exitSet = new Set(level.exits.map((e) => e.y * width + e.x));
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (grid[i] === 1 || spawnDistance[i] < 0) continue;
      if (Math.hypot(x - spawn.x, y - spawn.y) < spawnCells) continue;
      if (exitSet.has(i)) continue;
      if (rnd() >= o.coinDensity) continue;
      const c = cellCenter(level, x, y);
      level.coins.push({
        cx: x,
        cy: y,
        x: c.x + (rnd() - 0.5) * 0.5,
        z: c.z + (rnd() - 0.5) * 0.5,
        phase: rnd() * 7,
        taken: false,
      });
    }
  }

  // Static props hug walls and register an AABB.
  const exitKeys = new Set(level.exits.map((e) => e.y * width + e.x));
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (grid[i] === 1 || spawnDistance[i] < 0) continue;
      if (exitKeys.has(i) || (x === spawn.x && y === spawn.y)) continue;
      if (Math.hypot(x - spawn.x, y - spawn.y) < 5) continue;
      const nearWall = isWall(level, x + 1, y) || isWall(level, x - 1, y)
        || isWall(level, x, y + 1) || isWall(level, x, y - 1);
      if (!nearWall || rnd() > 0.035) continue;
      const kind = PROP_KINDS[Math.floor(rnd() * PROP_KINDS.length)];
      const c = cellCenter(level, x, y);
      const size = kind === 'pillar' ? 0.55 : kind === 'crate' ? 0.75 : kind === 'chair' ? 0.5 : 0.35;
      level.props.push({
        kind,
        cx: x,
        cy: y,
        x: c.x + (rnd() - 0.5) * 0.3,
        z: c.z + (rnd() - 0.5) * 0.3,
        yaw: rnd() * Math.PI * 2,
        w: size,
        d: size,
        h: kind === 'pillar' ? 2.8 : kind === 'pipe' ? 2.8 : size,
      });
    }
  }

  const farCells = [];
  const midCells = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (grid[i] === 1 || spawnDistance[i] < 0) continue;
      const d = spawnDistance[i] * level.cellSize;
      if (d >= (o.spawnMinDistance ?? ENTITY.spawnMinDistance)) farCells.push({ x, y });
      if (d >= 10) midCells.push({ x, y });
    }
  }
  const spawnPool = farCells.length ? farCells : midCells.length ? midCells : [spawn];
  const entityCount = Math.min(spawnPool.length, 14);
  for (let i = 0; i < entityCount; i++) {
    const cell = spawnPool[Math.floor(rnd() * spawnPool.length)];
    level.entitySpawns.push({ ...cell, phase: rnd() * 7 });
  }

  level.validation = validateLevel(level);
  return level;
}

function levelFrom(grid, width, height) {
  return { grid, width, height };
}

export function validateLevel(level) {
  const errors = [];
  const { width, height, grid, spawn, exits, coins } = level;
  const idx = (x, y) => y * width + x;
  if (grid.length !== width * height) errors.push('grid size mismatch');
  if (isWall(level, spawn.x, spawn.y)) errors.push('spawn is a wall');
  if (!exits.length) errors.push('no exits');
  for (const e of exits) if (isWall(level, e.x, e.y)) errors.push('exit is a wall');
  const dist = distanceField(level, [spawn]);
  let reachable = 0;
  for (let i = 0; i < grid.length; i++) if (grid[i] === 0) reachable++;
  let reached = 0;
  for (let i = 0; i < dist.length; i++) if (dist[i] >= 0) reached++;
  if (reached !== reachable) errors.push(`${reachable - reached} unreachable open cells`);
  for (const c of coins) {
    if (isWall(level, c.cx, c.cy)) errors.push('coin in wall');
    else if (dist[idx(c.cx, c.cy)] < 0) errors.push('coin unreachable');
  }
  for (const e of exits) if (dist[idx(e.x, e.y)] < 0) errors.push('exit unreachable');
  return { ok: errors.length === 0, errors, reachable, reached };
}
