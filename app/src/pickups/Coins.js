import * as THREE from 'three';
import { COINS } from '../config/game.js';
import { isWall } from '../world/LevelGen.js';

/**
 * Instanced BACK tokens. Visual only: the game decides whether a pickup counts
 * against the vault's per-second ceiling.
 */
export class Coins {
  constructor(level, scene, material, quality, rng) {
    this.level = level;
    this.scene = scene;
    this.rng = rng;
    this.max = quality.coins;
    this.target = Math.min(COINS.targetMin, this.max);
    this.tokens = [];
    this.collectedCount = 0;
    this.respawnTimer = 0;
    this.openCells = [];
    for (let y = 1; y < level.height - 1; y++) {
      for (let x = 1; x < level.width - 1; x++) {
        if (!isWall(level, x, y)) this.openCells.push({ x, y });
      }
    }

    const geo = new THREE.CylinderGeometry(0.12, 0.12, 0.03, 12);
    geo.rotateX(Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(geo, material, this.max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = this.max;
    this.scene.add(this.mesh);
    this.dummy = new THREE.Object3D();

    for (const c of level.coins) {
      if (this.tokens.length >= this.max) break;
      this.tokens.push({ x: c.x, z: c.z, phase: c.phase, taken: false, pop: 0, y: 0.85 });
    }
    this.ensureTarget();
    this.writeMatrices();
  }

  ensureTarget() {
    let guard = 0;
    while (this.activeCount() < this.target && this.tokens.length < this.max && guard++ < 500) {
      this.spawnRandom(null);
    }
  }

  activeCount() {
    let n = 0;
    for (const t of this.tokens) if (!t.taken) n++;
    return n;
  }

  spawnRandom(player, minDist = 12, maxDist = 40) {
    if (this.tokens.length >= this.max && !this.tokens.some((t) => t.taken)) return null;
    for (let tries = 0; tries < 40; tries++) {
      const cell = this.openCells[Math.floor(this.rng() * this.openCells.length)];
      if (!cell) return null;
      const x = (cell.x + 0.5) * this.level.cellSize + (this.rng() - 0.5) * 0.5;
      const z = (cell.y + 0.5) * this.level.cellSize + (this.rng() - 0.5) * 0.5;
      if (player) {
        const d = Math.hypot(x - player.x, z - player.z);
        if (d < minDist || d > maxDist) continue;
      }
      const slot = this.tokens.find((t) => t.taken);
      const t = slot || { x, z, phase: 0, taken: false, pop: 0, y: 0.85 };
      t.x = x;
      t.z = z;
      t.phase = this.rng() * 7;
      t.taken = false;
      t.pop = 0;
      t.y = 0.85;
      if (!slot) this.tokens.push(t);
      return t;
    }
    return null;
  }

  update(realDt, player, onPickup, walletActive) {
    let picked = null;
    for (const t of this.tokens) {
      if (t.taken) continue;
      const dx = player.x - t.x;
      const dz = player.z - t.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < COINS.magnetRadius * COINS.magnetRadius) {
        const d = Math.sqrt(d2) || 1;
        const pull = (1 - d / COINS.magnetRadius) * 4.2 * realDt;
        t.x += (dx / d) * pull;
        t.z += (dz / d) * pull;
      }
      if (!picked && d2 < COINS.pickupRadius * COINS.pickupRadius) {
        t.taken = true;
        t.pop = 1;
        picked = t;
        this.collectedCount++;
        if (walletActive) onPickup?.(t);
      }
      t.phase += realDt * 2.2;
      t.y = 0.85 + Math.sin(t.phase) * 0.06;
    }

    this.respawnTimer -= realDt;
    if (this.respawnTimer <= 0) {
      this.respawnTimer = COINS.respawnInterval;
      if (this.activeCount() < this.target) this.spawnRandom(player);
    }
    this.writeMatrices();
    return picked;
  }

  writeMatrices() {
    const d = this.dummy;
    for (let i = 0; i < this.max; i++) {
      const t = this.tokens[i];
      if (!t || t.taken) {
        d.position.set(0, -100, 0);
        d.scale.setScalar(0.0001);
        d.rotation.set(0, 0, 0);
      } else {
        d.position.set(t.x, t.y, t.z);
        d.rotation.set(0, t.phase * 0.8, 0);
        const pop = 1 + t.pop * 0.5;
        d.scale.setScalar(pop);
      }
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Tokens collected in this run, used by the HUD. */
  get collected() {
    return this.collectedCount;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
  }
}
