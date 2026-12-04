import { ENTITY } from '../config/game.js';
import { isWall } from '../world/LevelGen.js';
import { lineOfSight } from '../world/Collision.js';
import { Entity } from './Entity.js';
import { EntityView } from './EntityView.js';

export class EntityManager {
  constructor(level, scene, quality, rng, player = null) {
    this.level = level;
    this.scene = scene;
    this.quality = quality;
    this.rng = rng;
    this.player = player;
    this.entities = [];
    this.views = [];
    this.cap = Math.min(ENTITY.entityMax, quality.entities);
    this.spawnTimer = 0;
    this.lastSpawnAt = Math.floor(Date.now() / 1000);
    this.awayTimers = new Map();
    this.intro = null;
    this.spawnInitial();
  }

  /**
   * The pack starts near the player so the first encounter happens on foot,
   * not beyond the 30 m render cutoff. One entity is placed in sight, facing
   * away, then the rest fill the closest spawn cells.
   */
  spawnInitial() {
    const n = Math.min(ENTITY.initialCount, this.level.entitySpawns.length, this.cap);
    if (n === 0) return;

    if (this.player) {
      const intro = this.pickIntroSpawn(this.player);
      if (intro) this.intro = this.create(intro.spawn, intro.heading);
    }

    const ranked = [...this.level.entitySpawns].sort(
      (a, b) => this.distanceTo(a, this.player) - this.distanceTo(b, this.player),
    );
    const minDist = this.player ? ENTITY.spawnMinDistance : 0;
    const fill = (respectMinDist) => {
      for (const spawn of ranked) {
        if (this.entities.length >= n) return;
        if (respectMinDist && this.distanceTo(spawn, this.player) < minDist) continue;
        if (this.occupiedCells().has(`${spawn.x},${spawn.y}`)) continue;
        this.create(spawn);
      }
    };
    fill(true);
    if (this.entities.length < n) fill(false);
  }

  /** Nearest open cell with a clear sightline, preferring the player's view. */
  pickIntroSpawn(player) {
    const cell = this.level.cellSize;
    const fx = -Math.sin(player.yaw);
    const fz = -Math.cos(player.yaw);
    let best = null;
    let bestScore = Infinity;
    for (let y = 1; y < this.level.height - 1; y++) {
      for (let x = 1; x < this.level.width - 1; x++) {
        if (isWall(this.level, x, y)) continue;
        const wx = (x + 0.5) * cell;
        const wz = (y + 0.5) * cell;
        const d = Math.hypot(wx - player.x, wz - player.z);
        if (d < ENTITY.spawnNearMin || d > ENTITY.spawnNearMax) continue;
        if (!lineOfSight(this.level, player.x, player.z, wx, wz)) continue;
        const dot = ((wx - player.x) * fx + (wz - player.z) * fz) / (d || 1);
        const score = (1 - dot) * 40 + (ENTITY.spawnNearMax - d);
        if (score < bestScore) {
          bestScore = score;
          best = {
            spawn: { x, y },
            // Face away so the sighting does not turn into an instant catch.
            heading: Math.atan2(wx - player.x, wz - player.z),
          };
        }
      }
    }
    return best;
  }

  distanceTo(spawn, player) {
    if (!player) return 0;
    const cell = this.level.cellSize;
    return Math.hypot(
      (spawn.x + 0.5) * cell - player.x,
      (spawn.y + 0.5) * cell - player.z,
    );
  }

  create(spawn, heading = null) {
    const entity = new Entity(this.level, spawn, this.rng, this.entities.length);
    if (heading !== null) entity.heading = heading;
    const view = new EntityView();
    this.scene.add(view.group);
    this.entities.push(entity);
    this.views.push(view);
    return entity;
  }

  /** Cell keys currently holding an entity, so spawns never stack. */
  occupiedCells() {
    const cell = this.level.cellSize;
    return new Set(
      this.entities.map((e) => `${Math.floor(e.x / cell)},${Math.floor(e.z / cell)}`),
    );
  }

  /** Spawn inside the director band so new pressure can actually be found. */
  spawnAwayFrom(player, minDist = ENTITY.directorMin) {
    if (this.entities.length >= this.cap) return null;
    const cell = this.level.cellSize;
    const occupied = this.occupiedCells();
    const near = [];
    const far = [];
    for (let y = 1; y < this.level.height - 1; y++) {
      for (let x = 1; x < this.level.width - 1; x++) {
        if (isWall(this.level, x, y) || occupied.has(`${x},${y}`)) continue;
        const wx = (x + 0.5) * cell;
        const wz = (y + 0.5) * cell;
        const d = Math.hypot(wx - player.x, wz - player.z);
        if (d < minDist) continue;
        if (d <= ENTITY.directorMax) near.push({ x, y });
        else far.push({ x, y });
      }
    }
    const candidates = near.length ? near : far;
    if (!candidates.length) return null;
    const spawn = candidates[Math.floor(this.rng() * candidates.length)];
    return this.create(spawn);
  }

  update(worldDt, ctx) {
    const now = ctx.nowSec;
    for (const e of this.entities) {
      e.update(worldDt, {
        ...ctx,
        entities: this.entities,
      });
    }
    for (let i = 0; i < this.entities.length; i++) {
      this.views[i].update(this.entities[i], ctx.flowScale ?? 0);
    }

    // Director: add pressure over time, never on top of the player.
    if (now - this.lastSpawnAt > ENTITY.addEvery && this.entities.length < this.cap) {
      const added = this.spawnAwayFrom(ctx.player, 20);
      if (added) this.lastSpawnAt = now;
    }

    // Despawn entities that have been far away for a while.
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      const d = Math.hypot(e.x - ctx.player.x, e.z - ctx.player.z);
      if (d > ENTITY.despawnDistance && e.state !== 'chase') {
        const t = (this.awayTimers.get(e) || 0) + ctx.realDt;
        this.awayTimers.set(e, t);
        if (t > ENTITY.despawnAfter && this.entities.length > 3) {
          this.remove(i);
        }
      } else {
        this.awayTimers.set(e, 0);
      }
    }
  }

  remove(index) {
    const e = this.entities[index];
    this.awayTimers.delete(e);
    this.scene.remove(this.views[index].group);
    this.views[index].dispose();
    this.entities.splice(index, 1);
    this.views.splice(index, 1);
  }

  nearest(player) {
    let best = null;
    let bestD = Infinity;
    for (const e of this.entities) {
      const d = Math.hypot(e.x - player.x, e.z - player.z);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best ? { entity: best, distance: bestD } : null;
  }

  alertCount() {
    return this.entities.reduce((n, e) => n + (e.alert > 0.5 ? 1 : 0), 0);
  }

  dispose() {
    for (const v of this.views) {
      this.scene.remove(v.group);
      v.dispose();
    }
    this.entities = [];
    this.views = [];
  }
}
