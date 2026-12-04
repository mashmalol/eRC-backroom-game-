import { describe, expect, it } from 'vitest';
import { ENTITY, PLAYER } from '../config/game.js';
import { Entity } from './Entity.js';
import { EntityManager } from './EntityManager.js';

function openLevel(size = 40) {
  return {
    width: size,
    height: size,
    cellSize: 1,
    wallHeight: 1,
    grid: new Uint8Array(size * size),
    lightField: new Float32Array(size * size),
    props: [],
    exits: [],
  };
}

function makeEntity(level, heading = Math.PI / 2) {
  const entity = new Entity(level, { x: 2, y: 2 }, () => 0.5, 0);
  entity.heading = heading; // face +x
  return entity;
}

describe('Entity aggression', () => {
  it('chases faster than the player can sprint', () => {
    expect(ENTITY.chaseSpeed).toBeGreaterThan(PLAYER.sprintSpeed);
  });

  it('sees a target beyond the old 14 m sight range', () => {
    const level = openLevel();
    const entity = makeEntity(level);
    expect(entity.canSee({ x: 19.5, z: 2.5 })).toBe(true);
  });

  it('loses sight when a wall blocks the line', () => {
    const level = openLevel();
    level.grid[2 * level.width + 10] = 1;
    const entity = makeEntity(level);
    expect(entity.canSee({ x: 19.5, z: 2.5 })).toBe(false);
  });

  it('hears a loud target across the room', () => {
    const level = openLevel();
    const entity = makeEntity(level);
    expect(entity.hear({ x: 26.5, z: 2.5, noise: 1 })).toBe(true);
    expect(entity.hear({ x: 26.5, z: 2.5, noise: 0 })).toBe(false);
  });

  it('starts a pack of monsters on the map', () => {
    const level = openLevel();
    level.entitySpawns = Array.from({ length: 12 }, (_, i) => ({ x: 4 + i, y: 4 }));
    const scene = { add() {}, remove() {} };
    const manager = new EntityManager(level, scene, { entities: 16 }, () => 0.25);
    expect(manager.entities.length).toBe(ENTITY.initialCount);
    expect(ENTITY.initialCount).toBeGreaterThanOrEqual(6);
    const cells = new Set(manager.entities.map((e) => `${e.x},${e.z}`));
    expect(cells.size).toBe(manager.entities.length);
    manager.dispose();
  });

  it('starts the pack inside the render radius, facing the first one away', () => {
    const level = openLevel(60);
    level.cellSize = 1;
    level.entitySpawns = Array.from({ length: 20 }, (_, i) => ({ x: 6 + i, y: 30 }));
    const player = { x: 30.5, z: 30.5, yaw: 0 };
    const scene = { add() {}, remove() {} };
    const manager = new EntityManager(level, scene, { entities: 16 }, () => 0.25, player);
    expect(manager.entities.length).toBe(ENTITY.initialCount);

    const intro = manager.entities[0];
    const dx = intro.x - player.x;
    const dz = intro.z - player.z;
    const dist = Math.hypot(dx, dz);
    expect(dist).toBeGreaterThanOrEqual(ENTITY.spawnNearMin - 1);
    expect(dist).toBeLessThanOrEqual(ENTITY.spawnNearMax + 1);
    const dot = (dx * Math.sin(intro.heading) + dz * Math.cos(intro.heading)) / dist;
    expect(dot).toBeGreaterThan(0.9);

    const nearest = Math.min(...manager.entities.map(
      (e) => Math.hypot(e.x - player.x, e.z - player.z),
    ));
    expect(nearest).toBeLessThanOrEqual(30);
    manager.dispose();
  });

  it('keeps view transforms finite while the flow field is active', () => {
    const level = openLevel();
    level.entitySpawns = Array.from({ length: 12 }, (_, i) => ({ x: 4 + i, y: 4 }));
    const scene = { add() {}, remove() {} };
    const manager = new EntityManager(level, scene, { entities: 16 }, () => 0.25);
    const player = { x: 2.5, z: 2.5, noise: 0, activity: 0 };
    manager.update(0.016, {
      player,
      flow: {},
      flowScale: 0.5,
      realDt: 0.016,
      nowSec: 0,
      standoff: false,
    });
    for (const view of manager.views) {
      expect(Number.isFinite(view.group.position.x)).toBe(true);
      expect(Number.isFinite(view.group.position.y)).toBe(true);
      expect(Number.isFinite(view.group.position.z)).toBe(true);
    }
    manager.dispose();
  });
});
