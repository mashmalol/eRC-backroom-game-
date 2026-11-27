import * as THREE from 'three';
import { damp } from '../config/game.js';

export class CameraRig {
  constructor(aspect) {
    this.camera = new THREE.PerspectiveCamera(72, aspect, 0.05, 90);
    this.camera.rotation.order = 'YXZ';
    this.baseFov = 72;
    this.shake = 0;
    this.time = 0;
  }

  addShake(v) {
    this.shake = Math.min(1, this.shake + v);
  }

  update(player, realDt, opts = {}) {
    this.time += realDt;
    const eye = player.eyeHeight();
    const breathe = player.stamina < 25 ? Math.sin(this.time * 7) * 0.012 : 0;
    this.camera.position.set(player.x, eye + breathe, player.z);
    this.camera.rotation.y = player.yaw;
    this.camera.rotation.x = player.pitch;
    this.camera.rotation.z = opts.roll || 0;

    const targetFov = this.baseFov + (opts.sprint ? 4 : 0) - (player.crouch ? 3 : 0);
    this.camera.fov = damp(this.camera.fov, targetFov, 6, realDt);
    this.camera.updateProjectionMatrix();

    if (this.shake > 0.001) {
      const s = this.shake;
      this.camera.position.x += (Math.random() - 0.5) * 0.06 * s;
      this.camera.position.y += (Math.random() - 0.5) * 0.05 * s;
      this.camera.rotation.z += (Math.random() - 0.5) * 0.02 * s;
      this.shake = Math.max(0, this.shake - realDt * 1.8);
    }
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
}
