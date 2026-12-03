import { ENTITY, clamp, damp } from '../config/game.js';
import { collides, lineOfSight } from '../world/Collision.js';

const IDLE = 'idle';
const WANDER = 'wander';
const INVESTIGATE = 'investigate';
const CHASE = 'chase';
const SEARCH = 'search';

export class Entity {
  constructor(level, spawn, rng, index) {
    this.level = level;
    this.x = (spawn.x + 0.5) * level.cellSize;
    this.z = (spawn.y + 0.5) * level.cellSize;
    this.heading = rng() * Math.PI * 2;
    this.state = WANDER;
    this.alert = 0;
    this.memory = 0;
    this.searchTimer = 0;
    this.wanderTimer = 0;
    this.speed = ENTITY.wanderSpeed;
    this.phase = spawn.phase || rng() * 7;
    this.seed = Math.floor(rng() * 1e9);
    this.rng = rng;
    this.index = index;
    this.lastKnown = null;
    this.caught = false;
    this.visible = false;
    this.animPhase = rng() * 7;
    this.alertedOnce = false;
  }

  canSee(player) {
    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist > ENTITY.sightRange) return false;
    if (!lineOfSight(this.level, this.x, this.z, player.x, player.z)) return false;
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const dot = (dx * fx + dz * fz) / (dist || 1);
    if (dot < Math.cos(ENTITY.sightHalfAngle) && dist > 2.5) return false;
    return true;
  }

  hear(player) {
    if (player.noise < 0.12) return false;
    const range = ENTITY.hearingBase + ENTITY.hearingPerNoise * player.noise;
    return Math.hypot(player.x - this.x, player.z - this.z) < range;
  }

  moveToward(tx, tz, dt, speed) {
    const dx = tx - this.x;
    const dz = tz - this.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return true;
    const nx = this.x + (dx / len) * speed * dt;
    const nz = this.z + (dz / len) * speed * dt;
    if (!collides(this.level, nx, this.z, 0.24)) this.x = nx;
    if (!collides(this.level, this.x, nz, 0.24)) this.z = nz;
    this.heading = Math.atan2(dx, dz);
    return len < 0.4;
  }

  moveFlow(flow, dt, speed) {
    const dir = flow.direction(this.x, this.z);
    if (!dir) {
      this.heading += (this.rng() - 0.5) * dt * 3;
      return;
    }
    const nx = this.x + dir.x * speed * dt;
    const nz = this.z + dir.z * speed * dt;
    if (!collides(this.level, nx, this.z, 0.24)) this.x = nx;
    if (!collides(this.level, this.x, nz, 0.24)) this.z = nz;
    this.heading = Math.atan2(dir.x, dir.z);
  }

  update(worldDt, ctx) {
    if (worldDt <= 0) return;
    const player = ctx.player;
    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const dist = Math.hypot(dx, dz);
    const sees = this.canSee(player);
    const hears = this.hear(player);

    if (sees) {
      if (!this.alertedOnce) {
        this.alertedOnce = true;
        ctx.onAlert?.(this);
      }
      this.alert = Math.min(1, this.alert + worldDt * 2.6);
      this.memory = ENTITY.memory;
      this.lastKnown = { x: player.x, z: player.z };
      this.state = CHASE;
    } else if (hears && this.state !== CHASE) {
      this.alert = Math.max(this.alert, 0.45);
      this.lastKnown = { x: player.x, z: player.z };
      this.state = INVESTIGATE;
      this.memory = Math.max(this.memory, 6);
    } else {
      const decay = ctx.standoff ? 0 : 0.25;
      this.alert = Math.max(0, this.alert - worldDt * decay);
      this.memory = Math.max(0, this.memory - worldDt);
      // Re-arm the scream cue once the entity has fully lost the player.
      if (this.alert <= 0) this.alertedOnce = false;
    }

    if (this.state === CHASE) {
      if (this.memory <= 0 || !this.lastKnown) {
        this.state = SEARCH;
        this.searchTimer = 6;
      } else {
        this.speed = damp(this.speed, ENTITY.chaseSpeed, 8, worldDt);
        this.moveFlow(ctx.flow, worldDt, this.speed);
        this.lastKnown = { x: player.x, z: player.z };
      }
    } else if (this.state === INVESTIGATE) {
      this.speed = damp(this.speed, ENTITY.investigateSpeed, 4, worldDt);
      if (this.lastKnown) {
        const arrived = this.moveToward(this.lastKnown.x, this.lastKnown.z, worldDt, this.speed);
        if (arrived) {
          this.state = SEARCH;
          this.searchTimer = 6;
        }
      } else {
        this.state = WANDER;
      }
      if (this.memory <= 0) this.state = SEARCH;
    } else if (this.state === SEARCH) {
      this.speed = damp(this.speed, ENTITY.wanderSpeed * 1.2, 4, worldDt);
      this.searchTimer -= worldDt;
      this.wanderTimer -= worldDt;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = 1.2 + this.rng() * 1.6;
        this.heading += (this.rng() - 0.5) * 3.2;
      }
      const nx = this.x + Math.sin(this.heading) * this.speed * worldDt;
      const nz = this.z + Math.cos(this.heading) * this.speed * worldDt;
      if (collides(this.level, nx, this.z, 0.24)) this.heading += 2.1;
      else this.x = nx;
      if (collides(this.level, this.x, nz, 0.24)) this.heading += 2.1;
      else this.z = nz;
      if (this.searchTimer <= 0) this.state = WANDER;
    } else {
      this.speed = damp(this.speed, ENTITY.wanderSpeed, 3, worldDt);
      this.wanderTimer -= worldDt;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = 2 + this.rng() * 3;
        this.heading += (this.rng() - 0.5) * 2.4;
      }
      const nx = this.x + Math.sin(this.heading) * this.speed * worldDt;
      const nz = this.z + Math.cos(this.heading) * this.speed * worldDt;
      if (collides(this.level, nx, this.z, 0.24)) this.heading += 2.1;
      else this.x = nx;
      if (collides(this.level, this.x, nz, 0.24)) this.heading += 2.1;
      else this.z = nz;
    }

    // Soft separation so a group does not stack into one silhouette.
    for (const other of ctx.entities) {
      if (other === this) continue;
      const ox = this.x - other.x;
      const oz = this.z - other.z;
      const d = Math.hypot(ox, oz);
      if (d > 0.001 && d < ENTITY.separation) {
        const push = (ENTITY.separation - d) * 0.5;
        this.x += (ox / d) * push;
        this.z += (oz / d) * push;
      }
    }

    this.animPhase += worldDt * (1 + this.speed * 1.4);
    this.visible = dist < 30;

    if (dist < ENTITY.catchRadius && !this.caught) {
      this.caught = true;
      ctx.onCatch?.(this);
    }
  }
}
