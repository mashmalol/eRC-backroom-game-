/**
 * Gameplay tunables. All distances are metres, all times are seconds.
 * Economy values live in `config/chain.js`; do not mix the two.
 */

export const CELL = 2.4;
export const WALL_H = 2.8;
export const EYE_H = 1.65;
export const PLAYER_RADIUS = 0.28;

export const LEVEL = {
  width: 56,
  height: 56,
  cellSize: CELL,
  wallHeight: WALL_H,
  bspDepth: 5,
  loopChance: 0.7,
  coinDensity: 0.055,
  entityCount: 6,
  entityMax: 16,
  exitCount: 3,
};

export const PLAYER = {
  walkSpeed: 2.4,
  sprintSpeed: 4.4,
  crouchSpeed: 1.3,
  staminaMax: 100,
  staminaSprintDrain: 18,
  staminaWalkRecover: 12,
  staminaCrouchRecover: 20,
  staminaExhaustedAt: 10,
  noiseWalk: 0.35,
  noiseSprint: 1,
  noiseCrouch: 0.08,
  noiseStill: 0,
  radius: PLAYER_RADIUS,
  eyeHeight: EYE_H,
  mouseSensitivity: 0.0022,
};

export const TIME = {
  stillScale: 0.02,
  riseRate: 14,
  fallRate: 6,
  exponent: 0.8,
  standoffRadius: 8,
  standoffAlert: 0.5,
};

export const COINS = {
  valueBack: 10n,
  pickupRadius: 0.55,
  magnetRadius: 1.2,
  targetMin: 120,
  targetMax: 160,
  respawnInterval: 0.35,
  maxInstances: 200,
};

export const ENTITY = {
  sightRange: 20,
  sightHalfAngle: Math.PI * 0.36,
  hearingBase: 7,
  hearingPerNoise: 20,
  memory: 12,
  chaseSpeed: 5.2,
  investigateSpeed: 2.6,
  wanderSpeed: 1.0,
  catchRadius: 0.85,
  separation: 0.9,
  spawnMinDistance: 18,
  spawnNearMin: 9,
  spawnNearMax: 16,
  directorMin: 18,
  directorMax: 32,
  despawnDistance: 60,
  despawnAfter: 30,
  addEvery: 90,
  entityMax: 16,
  initialCount: 6,
};

export const EXTRACTION = {
  holdSeconds: 2.5,
  radius: 2.5,
  doorWidth: 0.95,
  doorHeight: 2.1,
};

export const RUN = {
  durations: [300, 900, 1800, 3600],
  defaultDuration: 900,
  practiceEntryBack: 500n,
};

export const QUALITY = {
  high: {
    name: 'high',
    pixelRatio: 1.5,
    maxPixels: 2.3e6,
    shadows: 1024,
    bloom: true,
    post: 'full',
    entities: 16,
    coins: 200,
  },
  medium: {
    name: 'medium',
    pixelRatio: 1.25,
    maxPixels: 1.4e6,
    shadows: 0,
    bloom: true,
    post: 'reduced',
    entities: 12,
    coins: 160,
  },
  low: {
    name: 'low',
    pixelRatio: 1,
    maxPixels: 0.9e6,
    shadows: 0,
    bloom: false,
    post: 'minimal',
    entities: 8,
    coins: 100,
  },
};

export function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function damp(current, target, lambda, dt) {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}
