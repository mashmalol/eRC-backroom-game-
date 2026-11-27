import { PLAYER, clamp, damp } from '../config/game.js';
import { moveWithCollision } from '../world/Collision.js';

export class Player {
  constructor(level) {
    this.level = level;
    const spawn = level.spawn;
    this.x = (spawn.x + 0.5) * level.cellSize;
    this.z = (spawn.y + 0.5) * level.cellSize;
    this.yaw = 0;
    this.pitch = 0;
    this.stamina = PLAYER.staminaMax;
    this.crouch = false;
    this.speed = 0;
    this.noise = 0;
    this.activity = 0;
    this.bobPhase = 0;
    this.bob = 0;
    this.stepEvent = false;
    this.blocked = false;
    this.sensitivity = PLAYER.mouseSensitivity;
    this.invertY = false;
  }

  update(realDt, input) {
    const look = input.consumeLook();
    this.yaw -= look.x * this.sensitivity;
    this.pitch += (this.invertY ? look.y : -look.y) * this.sensitivity;
    this.pitch = clamp(this.pitch, -1.45, 1.45);

    const axes = input.axes();
    const wantsCrouch = input.crouch();
    this.crouch = wantsCrouch;
    const canSprint = input.sprint() && !this.crouch && this.stamina > PLAYER.staminaExhaustedAt;
    const targetSpeed = axes.moving
      ? this.crouch ? PLAYER.crouchSpeed : canSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed
      : 0;

    this.speed = damp(this.speed, targetSpeed, axes.moving ? 12 : 18, realDt);
    if (this.speed < 0.02) this.speed = 0;

    if (canSprint && axes.moving) {
      this.stamina = Math.max(0, this.stamina - PLAYER.staminaSprintDrain * realDt);
    } else if (axes.moving) {
      this.stamina = Math.min(PLAYER.staminaMax, this.stamina + PLAYER.staminaWalkRecover * realDt);
    } else {
      this.stamina = Math.min(PLAYER.staminaMax, this.stamina + PLAYER.staminaCrouchRecover * realDt);
    }

    const targetNoise = axes.moving
      ? this.crouch ? PLAYER.noiseCrouch : canSprint ? PLAYER.noiseSprint : PLAYER.noiseWalk
      : PLAYER.noiseStill;
    this.noise = damp(this.noise, targetNoise, 8, realDt);

    this.activity = axes.moving ? clamp(this.speed / PLAYER.sprintSpeed, 0, 1) : 0;

    this.stepEvent = false;
    this.blocked = false;
    if (axes.moving && this.speed > 0.1) {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      // yaw 0 looks toward -Z; right is +X.
      const fx = -sin;
      const fz = -cos;
      const rx = cos;
      const rz = -sin;
      const vx = (rx * axes.x + fx * axes.y) * this.speed;
      const vz = (rz * axes.x + fz * axes.y) * this.speed;
      const res = moveWithCollision(this.level, this.x, this.z, vx * realDt, vz * realDt, PLAYER.radius);
      this.x = res.x;
      this.z = res.z;
      this.blocked = res.hitX || res.hitZ;

      const prev = this.bobPhase;
      this.bobPhase += realDt * (this.crouch ? 5.2 : canSprint ? 11 : 7.4);
      if (Math.floor(prev / Math.PI) !== Math.floor(this.bobPhase / Math.PI)) this.stepEvent = true;
      const amp = this.crouch ? 0.018 : canSprint ? 0.05 : 0.035;
      this.bob = Math.abs(Math.sin(this.bobPhase)) * amp;
    } else {
      this.bob = damp(this.bob, 0, 10, realDt);
    }

    return { step: this.stepEvent, sprint: canSprint, moving: axes.moving };
  }

  eyeHeight() {
    return (this.crouch ? 1.15 : PLAYER.eyeHeight) + this.bob;
  }
}
