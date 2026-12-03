import { ENTITY } from '../config/game.js';
import { isWall } from '../world/LevelGen.js';
import { Entity } from './Entity.js';
import { EntityView } from './EntityView.js';

export class EntityManager {
  constructor(level, scene, quality, rng) {
    this.level = level;
    this.scene = scene;
    this.quality = quality;
    this.rng = rng;
    this.entities = [];
    this.views = [];
    this.cap = Math.min(ENTITY.entityMax, quality.entities);
    this.spawnTimer = 0;
    this.lastSpawnAt = Math.floor(Date.now() / 1000);
    this.awayTimers = new Map();
    this.spawnInitial();
  }

  spawnInitial() {
    const n = Math.min(ENTITY.initialCount, this.level.entitySpawns.length, this.cap);
    for (let i = 0; i < n; i++) this.spawnOne();
  }

  spawnOne() {
    if (this.entities.length >= this.cap) return null;
    const occupied = this.occupiedCells();
    const spawns = this.level.entitySpawns.filter((s) => !occupied.has(`${s.x},${s.y}`));
    if (!spawns.length) return null;
    const spawn = spawns[Math.floor(this.rng() * spawns.length)];
    const entity = new Entity(this.level, spawn, this.rng, this.entities.length);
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

  /** Spawn at least `minDist` from the player, outside their view if possible. */
  spawnAwayFrom(player, minDist = 22) {
    if (this.entities.length >= this.cap) return null;
    const cell = this.level.cellSize;
    const occupied = this.occupiedCells();
    const candidates = [];
    for (let y = 1; y < this.level.height - 1; y++) {
      for (let x = 1; x < this.level.width - 1; x++) {
        if (isWall(this.level, x, y) || occupied.has(`${x},${y}`)) continue;
        const wx = (x + 0.5) * cell;
        const wz = (y + 0.5) * cell;
        if (Math.hypot(wx - player.x, wz - player.z) >= minDist) candidates.push({ x, y });
      }
    }
    if (!candidates.length) return null;
    const spawn = candidates[Math.floor(this.rng() * candidates.length)];
    const entity = new Entity(this.level, spawn, this.rng, this.entities.length);
    const view = new EntityView();
    this.scene.add(view.group);
    this.entities.push(entity);
    this.views.push(view);
    return entity;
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
      this.views[i].update(this.entities[i], ctx.flow);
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
