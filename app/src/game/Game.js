import * as THREE from 'three';
import { keccak256 } from 'viem';
import {
  COINS, EYE_H, EXTRACTION, PLAYER, RUN, TIME, clamp,
} from '../config/game.js';
import { fmtBack, fmtHuman } from '../economy/format.js';
import { describeError } from '../economy/errors.js';
import { generateLevel } from '../world/LevelGen.js';
import { buildLevel } from '../world/LevelBuilder.js';
import { nearestExit } from '../world/Collision.js';
import { FlowField } from '../world/NavGrid.js';
import { Player } from '../player/Player.js';
import { CameraRig } from '../player/CameraRig.js';
import { Input } from '../player/Input.js';
import { TimeSystem } from './TimeSystem.js';
import { EntityManager } from '../entities/EntityManager.js';
import { Coins } from '../pickups/Coins.js';
import { Effects } from '../fx/Effects.js';
import { Renderer } from '../render/Renderer.js';
import { QualityController, detectQuality } from '../render/Quality.js';
import { AudioSystem } from '../audio/Audio.js';
import { mulberry32 } from '../world/LevelGen.js';

function randomSeed() {
  const b = new Uint32Array(1);
  crypto.getRandomValues(b);
  return b[0];
}

export class Game {
  constructor({ canvas, economy, bridge }) {
    this.canvas = canvas;
    this.economy = economy;
    this.bridge = bridge;
    this.quality = detectQuality();
    this.qualityController = new QualityController(this.quality);
    this.renderer = new Renderer(canvas, this.quality);
    this.scene = this.renderer.scene;
    this.cameraRig = new CameraRig(1);
    this.renderer.setCamera(this.cameraRig.camera);
    this.scene.add(this.cameraRig.camera);
    this.input = new Input(canvas);
    this.audio = new AudioSystem();
    this.timeSystem = new TimeSystem();
    this.state = 'boot';
    this.world = null;
    this.run = null;
    this.runResult = null;
    this.menuAngle = Math.random() * Math.PI * 2;
    this.fps = 60;
    this.frames = 0;
    this.fpsTime = 0;
    this.lastTime = 0;
    this.raf = 0;
    this.muted = false;
    this.flashlightOn = true;
    this.screamSeq = 0;
    this.lastScreamAt = -Infinity;
    this.stats = { calls: 0, triangles: 0 };
    this.bindResize();
    this.setupLights();
    this.prepareMenu();
    this.state = 'menu';
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  bindResize() {
    this.onResize = () => {
      this.renderer.resize(window.innerWidth, window.innerHeight);
      this.cameraRig.resize(window.innerWidth / window.innerHeight);
    };
    window.addEventListener('resize', this.onResize);
    this.onResize();
  }

  setupLights() {
    this.ambient = new THREE.AmbientLight(0x8a7a52, 0.62);
    this.scene.add(this.ambient);
    this.hemi = new THREE.HemisphereLight(0xb9a870, 0x211a0d, 0.75);
    this.scene.add(this.hemi);

    this.flashlight = new THREE.SpotLight(0xfff1c9, 5.5, 26, 0.58, 0.62, 1.4);
    this.flashlight.position.set(0, 0, 0);
    this.flashlight.target.position.set(0, 0, -1);
    this.cameraRig.camera.add(this.flashlight);
    this.cameraRig.camera.add(this.flashlight.target);

    this.fixtureLights = [];
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight(0xffefc4, 0, 15, 1.8);
      this.scene.add(l);
      this.fixtureLights.push(l);
    }
  }

  prepareMenu() {
    this.disposeWorld();
    const seed = randomSeed();
    const level = generateLevel(seed);
    const builder = buildLevel(level, this.renderer.renderer, this.quality);
    this.scene.add(builder.group);
    this.world = {
      level,
      builder,
      seed,
      coins: null,
      entities: null,
      effects: null,
      flow: null,
      player: null,
    };
    const spawn = level.spawn;
    const x = (spawn.x + 0.5) * level.cellSize;
    const z = (spawn.y + 0.5) * level.cellSize;
    this.cameraRig.camera.position.set(x, EYE_H, z);
    this.menuAngle = Math.random() * Math.PI * 2;
    this.cameraRig.camera.rotation.set(0.01, this.menuAngle, 0);
    this.applyFixtureLights(x, z);
  }

  disposeWorld() {
    if (!this.world) return;
    this.scene.remove(this.world.builder.group);
    this.world.builder.dispose();
    this.world.entities?.dispose();
    this.world.coins?.dispose();
    this.world.effects?.dispose();
    this.world = null;
  }

  applyFixtureLights(px, pz) {
    const level = this.world?.level;
    if (!level) return;
    const lights = level.lights
      .map((l) => ({ l, d: Math.hypot(l.x - px, l.z - pz) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, this.fixtureLights.length);
    this.fixtureLights.forEach((light, i) => {
      const item = lights[i];
      if (!item || item.d > 20) {
        light.intensity = 0;
        return;
      }
      light.position.set(item.l.x, level.wallHeight - 0.12, item.l.z);
      const flick = item.l.flicker ? 0.55 + 0.45 * Math.sin(performance.now() * 0.006 * item.l.flicker + i) : 1;
      light.intensity = 4.0 * item.l.power * flick;
    });
  }

  async startRun(mode, durationSec) {
    try {
      this.economy.setMode(mode);
      await this.economy.refresh();
      const seed = randomSeed();
      let run;
      if (mode === 'live') {
        const seedBytes = crypto.getRandomValues(new Uint8Array(32));
        const commit = keccak256(seedBytes);
        run = await this.economy.enter(durationSec, { seedBytes, commit });
      } else {
        run = await this.economy.enter(durationSec);
      }
      this.beginRun({ mode, durationSec, run, seed });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: describeError(err) };
    }
  }

  beginRun({ mode, durationSec, run, seed }) {
    this.disposeWorld();
    const level = generateLevel(seed);
    const builder = buildLevel(level, this.renderer.renderer, this.quality);
    this.scene.add(builder.group);

    const player = new Player(level);
    player.yaw = Math.random() * Math.PI * 2;
    const entities = new EntityManager(level, this.scene, this.quality, mulberry32(seed ^ 0x9e3779b9), player);
    // Open on the first sighting so the player knows what is in the level.
    if (entities.intro) {
      player.yaw = Math.atan2(-(entities.intro.x - player.x), -(entities.intro.z - player.z));
    }
    const coins = new Coins(level, this.scene, builder.materials.coin, this.quality, mulberry32(seed ^ 0x85ebca6b));
    const effects = new Effects(this.scene);
    const flow = new FlowField(level);

    this.world = { level, builder, seed, player, entities, coins, effects, flow, exits: builder.exits };
    this.run = {
      mode,
      startedAt: run.startedAt,
      endsAt: run.endsAt,
      durationSec,
      stake: run.stake,
      backEarned: 0n,
      tokens: 0,
      pickups: 0,
      died: false,
      settled: false,
      rateCapped: false,
      extraction: 0,
      combo: 0,
      comboT: 0,
      alerted: false,
    };
    this.runResult = null;
    this.state = 'playing';
    this.timeSystem = new TimeSystem();
    this.flashlightOn = true;
    this.flashlight.visible = true;
    this.input.setEnabled(true);
    this.input.keys.clear();
    this.cameraRig.camera.position.set(player.x, player.eyeHeight(), player.z);
    this.cameraRig.camera.rotation.set(player.pitch, player.yaw, 0);
    this.applyFixtureLights(player.x, player.z);
    this.audio.start();
    if (!this.input.touchCapable && !new URLSearchParams(location.search).has('nolock')) {
      try {
        const lock = this.canvas.requestPointerLock?.();
        if (lock?.catch) lock.catch(() => {});
      } catch {}
    }
    this.publish(true);
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.setEnabled(false);
    this.audio.stopChaseScream();
    this.publish(true);
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.input.setEnabled(true);
    this.publish(true);
  }

  quitToMenu() {
    this.audio.stopChaseScream();
    this.disposeWorld();
    this.run = null;
    this.runResult = null;
    this.state = 'menu';
    this.input.setEnabled(false);
    this.prepareMenu();
    this.publish(true);
  }

  /** Purple scream cue; throttled so alerting packs do not stack. */
  triggerScream() {
    const now = performance.now();
    if (now - this.lastScreamAt < 1200) return;
    this.lastScreamAt = now;
    this.audio.scream();
    this.audio.startChaseScream();
    this.screamSeq += 1;
  }

  onPickup() {
    if (!this.run) return;
    this.run.pickups += 1;
    const now = Math.floor(Date.now() / 1000);
    const elapsed = Math.max(1, now - this.run.startedAt);
    const cfg = this.economy.config;
    const allowed = cfg.rewardRatePerSecond * BigInt(elapsed);
    const next = this.run.backEarned + COINS.valueBack;
    if (next <= allowed && next <= cfg.maxRunReward) {
      this.run.backEarned = next;
      this.run.tokens += 1;
      this.run.combo = Math.min(12, this.run.combo + 1);
      this.run.comboT = 1.6;
      this.audio.pickup(this.run.combo);
      const p = this.world.player;
      this.world.effects.burstAt(p.x, 0.9, p.z);
    } else {
      this.run.rateCapped = true;
    }
  }

  updatePlaying(dt, nowSec) {
    const w = this.world;
    if (!w || !this.run) return;
    const actions = this.input.consumeActions();
    if (actions.mute) {
      this.muted = !this.muted;
      this.audio.setMuted(this.muted);
    }
    if (actions.flashlight || this.input.flashlightToggle()) {
      this.flashlightOn = !this.flashlightOn;
      this.flashlight.visible = this.flashlightOn;
    }

    const step = w.player.update(dt, this.input);
    if (step.step) this.audio.step(step.sprint);

    const nearest = w.entities.nearest(w.player);
    const standoff = !!nearest && nearest.distance < TIME.standoffRadius
      && nearest.entity.alert > TIME.standoffAlert && w.player.activity < 0.04;
    this.timeSystem.update(dt, w.player.activity, standoff);
    const worldDt = this.timeSystem.worldDt;

    const pc = w.flow.cellOf(w.player.x, w.player.z);
    w.flow.update(pc, performance.now());

    w.entities.update(worldDt, {
      player: w.player,
      flow: w.flow,
      flowScale: this.timeSystem.scale,
      realDt: dt,
      nowSec,
      standoff,
      onAlert: () => this.triggerScream(),
      onCatch: () => this.endRun(true, 'caught'),
    });

    // Keep the scream running for as long as the chase lasts.
    const chasing = w.entities.entities.some((e) => e.state === 'chase');
    if (chasing) this.audio.startChaseScream();
    else this.audio.stopChaseScream();

    w.coins.update(dt, w.player, () => this.onPickup(), true);
    w.effects.update(worldDt, w.player);

    if (this.run.comboT > 0) {
      this.run.comboT -= dt;
      if (this.run.comboT <= 0) this.run.combo = 0;
    }

    this.cameraRig.update(w.player, dt, { sprint: step.sprint && !w.player.crouch });

    // Extraction: hold E near a door.
    const exit = nearestExit(w.level, w.player.x, w.player.z);
    if (exit && exit.distance <= EXTRACTION.radius && this.input.interact()) {
      this.run.extraction = Math.min(EXTRACTION.holdSeconds, this.run.extraction + dt);
      if (this.run.extraction >= EXTRACTION.holdSeconds) {
        this.endRun(false, 'extracted');
        return;
      }
    } else {
      this.run.extraction = Math.max(0, this.run.extraction - dt * 2.5);
    }

    this.applyFixtureLights(w.player.x, w.player.z);

    const remaining = this.run.endsAt - nowSec;
    if (remaining <= 0) {
      this.endRun(false, 'timeout');
      return;
    }

    const alert = nearest ? nearest.entity.alert : 0;
    this.renderer.render(dt, {
      time: performance.now() / 1000,
      flow: this.timeSystem.flow,
      alert,
      vignette: 0.5 + alert * 0.12,
    });
    this.stats = this.renderer.info;
  }

  endRun(died, reason) {
    if (this.state !== 'playing' || !this.run) return;
    this.state = 'results';
    this.audio.stopChaseScream();
    this.input.setEnabled(false);
    if (document.pointerLockElement) document.exitPointerLock();
    this.run.died = !!died;
    const now = Math.floor(Date.now() / 1000);
    this.runResult = {
      died: !!died,
      reason,
      backEarned: this.run.backEarned,
      tokens: this.run.tokens,
      pickups: this.run.pickups,
      elapsed: Math.max(0, now - this.run.startedAt),
      durationSec: this.run.durationSec,
      stake: this.run.stake,
      settled: false,
      pending: 0n,
      error: null,
      hash: null,
      rateCapped: this.run.rateCapped,
      mode: this.run.mode,
    };
    if (died) this.audio.death();
    else this.audio.extract();
    this.publish(true);
  }

  async settleRun() {
    if (!this.runResult || this.runResult.settled) return { ok: false, error: 'Nothing to settle.' };
    try {
      const result = await this.economy.settle(this.runResult.backEarned, this.runResult.died);
      this.runResult.settled = true;
      this.runResult.error = null;
      this.runResult.hash = result?.hash || null;
      const snap = this.economy.snapshot();
      this.runResult.pending = snap.pending;
      this.audio.settled();
      this.publish(true);
      return { ok: true, result };
    } catch (err) {
      this.runResult.error = describeError(err);
      this.audio.error();
      this.publish(true);
      return { ok: false, error: this.runResult.error };
    }
  }

  async claim() {
    try {
      const result = await this.economy.claim();
      this.audio.claimed();
      if (this.runResult) {
        this.runResult.pending = 0n;
        this.runResult.error = null;
      }
      this.publish(true);
      return { ok: true, result };
    } catch (err) {
      const error = describeError(err);
      this.audio.error();
      if (this.runResult) this.runResult.error = error;
      this.publish(true);
      return { ok: false, error };
    }
  }

  async abandonRun() {
    try {
      await this.economy.abandon();
      this.publish(true);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: describeError(err) };
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    this.publish(true);
  }

  publish(force = false) {
    this.bridge.publish(this.snapshot(), { force });
  }

  snapshot() {
    const w = this.world;
    const run = this.run;
    const cfg = this.economy.config;
    const now = Math.floor(Date.now() / 1000);
    const remaining = run ? Math.max(0, run.endsAt - now) : 0;
    const elapsed = run ? Math.max(1, now - run.startedAt) : 0;
    const allowed = run ? cfg.rewardRatePerSecond * BigInt(elapsed) : 0n;
    const nearest = w?.entities && w?.player ? w.entities.nearest(w.player) : null;
    const alert = nearest ? nearest.entity.alert : 0;
    const exit = w?.level && w?.player ? nearestExit(w.level, w.player.x, w.player.z) : null;
    const nearExit = !!exit && exit.distance <= EXTRACTION.radius;

    let radar = null;
    if (w?.level && w?.player) {
      radar = this.buildRadar(w.level, w.player, w.coins, w.entities, exit);
    }

    return {
      state: this.state,
      mode: run?.mode || this.economy.mode,
      running: this.state === 'playing',
      timeLeft: remaining,
      timeTotal: run?.durationSec || 0,
      elapsed,
      backEarned: run ? fmtHuman(run.backEarned) : '0',
      backEarnedRaw: run ? run.backEarned.toString() : '0',
      tokens: run?.tokens || 0,
      pickups: run?.pickups || 0,
      rateCap: fmtHuman(allowed),
      rateCapped: !!run?.rateCapped,
      stamina: w?.player?.stamina ?? PLAYER.staminaMax,
      noise: w?.player?.noise ?? 0,
      flow: this.timeSystem.flow,
      worldScale: this.timeSystem.scale,
      alert,
      alertCount: w?.entities?.alertCount?.() || 0,
      chasing: !!w?.entities?.entities?.some((e) => e.state === 'chase'),
      screamSeq: this.screamSeq,
      threatDistance: nearest ? nearest.distance : null,
      prompt: nearExit
        ? (this.run?.extraction > 0 ? 'KEEP HOLDING E' : 'HOLD E TO EXTRACT')
        : '',
      extraction: this.run?.extraction || 0,
      extractionMax: EXTRACTION.holdSeconds,
      nearExit,
      exitDistance: exit?.distance ?? null,
      radar,
      quality: this.quality.name,
      fps: Math.round(this.fps),
      drawCalls: this.stats.calls,
      triangles: this.stats.triangles,
      muted: this.muted,
      flashlight: this.flashlightOn,
      paused: this.state === 'paused',
      seed: w?.seed || null,
      biome: w?.level?.biome || null,
      result: this.runResult ? {
        ...this.runResult,
        backEarned: fmtHuman(this.runResult.backEarned),
        stake: fmtHuman(this.runResult.stake / 10n ** 10n),
        pending: fmtBack(this.runResult.pending),
      } : null,
      economy: this.economy.snapshot(),
    };
  }

  buildRadar(level, player, coins, entities, exit) {
    const cs = level.cellSize;
    const radius = 6;
    const px = Math.floor(player.x / cs);
    const py = Math.floor(player.z / cs);
    const cells = [];
    for (let y = py - radius; y <= py + radius; y++) {
      for (let x = px - radius; x <= px + radius; x++) {
        if (x < 0 || y < 0 || x >= level.width || y >= level.height) continue;
        if (level.grid[y * level.width + x] !== 1) continue;
        cells.push({
          x: (x + 0.5) * cs - player.x,
          z: (y + 0.5) * cs - player.z,
        });
      }
    }
    const tokens = [];
    if (coins) {
      for (const t of coins.tokens) {
        if (t.taken) continue;
        const dx = t.x - player.x;
        const dz = t.z - player.z;
        if (Math.abs(dx) <= radius * cs && Math.abs(dz) <= radius * cs) tokens.push({ x: dx, z: dz });
      }
    }
    const blips = [];
    if (entities) {
      for (const e of entities.entities) {
        const dx = e.x - player.x;
        const dz = e.z - player.z;
        if (Math.abs(dx) <= radius * cs * 1.6 && Math.abs(dz) <= radius * cs * 1.6) {
          blips.push({ x: dx, z: dz, alert: e.alert });
        }
      }
    }
    return {
      radius: radius * cs,
      cells,
      tokens,
      entities: blips,
      exit: exit ? { x: exit.x - player.x, z: exit.z - player.z, distance: exit.distance } : null,
      playerYaw: player.yaw,
    };
  }

  loop(nowMs) {
    this.raf = requestAnimationFrame(this.loop);
    const dt = this.lastTime ? Math.min(0.05, (nowMs - this.lastTime) / 1000) : 0.016;
    this.lastTime = nowMs;
    this.frames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.fps = this.frames / this.fpsTime;
      this.frames = 0;
      this.fpsTime = 0;
      if (this.qualityController.sample(dt)) {
        this.quality = this.qualityController.current;
        this.renderer.quality = this.quality;
        this.onResize();
      }
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (this.state === 'playing') {
      this.updatePlaying(dt, nowSec);
    } else if (this.state === 'menu') {
      this.menuAngle += dt * 0.035;
      const w = this.world;
      if (w?.level) {
        const spawn = w.level.spawn;
        const x = (spawn.x + 0.5) * w.level.cellSize;
        const z = (spawn.y + 0.5) * w.level.cellSize;
        this.cameraRig.camera.position.set(x, EYE_H, z);
        this.cameraRig.camera.rotation.set(0.01, this.menuAngle, 0);
        this.applyFixtureLights(x, z);
      }
      this.renderer.render(dt, {
        time: nowMs / 1000,
        flow: 0.18,
        alert: 0,
        vignette: 0.62,
      });
      this.stats = this.renderer.info;
    } else {
      this.renderer.render(dt, {
        time: nowMs / 1000,
        flow: this.timeSystem.flow,
        alert: this.snapshot().alert,
        vignette: 0.62,
      });
      this.stats = this.renderer.info;
    }

    this.publish(false);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.input.dispose();
    this.disposeWorld();
    this.renderer.dispose();
  }
}

export { RUN, clamp };
