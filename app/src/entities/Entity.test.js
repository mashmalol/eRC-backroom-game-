import { describe, expect, it } from 'vitest';
import { ENTITY, PLAYER } from '../config/game.js';
import { Entity } from './Entity.js';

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
});
