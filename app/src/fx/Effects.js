import * as THREE from 'three';

/** Dust motes plus a small reusable pickup burst. */
export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.count = 260;
    const positions = new Float32Array(this.count * 3);
    for (let i = 0; i < this.count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 24;
      positions[i * 3 + 1] = Math.random() * 2.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xd8c99a,
      size: 0.018,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.dust = new THREE.Points(geo, mat);
    this.dust.frustumCulled = false;
    scene.add(this.dust);
    this.positions = positions;

    // Burst particles: one pool, one draw call.
    this.burstCount = 48;
    this.burstGeo = new THREE.BufferGeometry();
    this.burstPos = new Float32Array(this.burstCount * 3);
    this.burstVel = new Float32Array(this.burstCount * 3);
    this.burstLife = new Float32Array(this.burstCount);
    for (let i = 0; i < this.burstCount; i++) this.burstPos[i * 3 + 1] = -100;
    this.burstGeo.setAttribute('position', new THREE.BufferAttribute(this.burstPos, 3));
    this.burstMat = new THREE.PointsMaterial({
      color: 0xffdc7a,
      size: 0.05,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.burst = new THREE.Points(this.burstGeo, this.burstMat);
    this.burst.frustumCulled = false;
    scene.add(this.burst);
    this.burstCursor = 0;
    this.time = 0;
  }

  burstAt(x, y, z) {
    for (let k = 0; k < 7; k++) {
      const i = this.burstCursor++ % this.burstCount;
      this.burstPos[i * 3] = x;
      this.burstPos[i * 3 + 1] = y;
      this.burstPos[i * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2;
      const s = 0.6 + Math.random() * 1.2;
      this.burstVel[i * 3] = Math.cos(a) * s * 0.35;
      this.burstVel[i * 3 + 1] = 0.7 + Math.random() * 1.1;
      this.burstVel[i * 3 + 2] = Math.sin(a) * s * 0.35;
      this.burstLife[i] = 0.5 + Math.random() * 0.35;
    }
  }

  update(worldDt, player) {
    this.time += worldDt;
    const p = this.positions;
    for (let i = 0; i < this.count; i++) {
      p[i * 3] += Math.sin(this.time * 0.4 + i) * 0.004;
      p[i * 3 + 1] += Math.sin(this.time * 0.7 + i * 0.7) * 0.002;
      // Wrap around the player so the dust is always local.
      const dx = p[i * 3] - player.x;
      const dz = p[i * 3 + 2] - player.z;
      if (dx > 12) p[i * 3] -= 24;
      if (dx < -12) p[i * 3] += 24;
      if (dz > 12) p[i * 3 + 2] -= 24;
      if (dz < -12) p[i * 3 + 2] += 24;
      if (p[i * 3 + 1] > 2.8) p[i * 3 + 1] = 0.05;
    }
    this.dust.geometry.attributes.position.needsUpdate = true;

    const bp = this.burstPos;
    for (let i = 0; i < this.burstCount; i++) {
      if (this.burstLife[i] <= 0) continue;
      this.burstLife[i] -= worldDt;
      if (this.burstLife[i] <= 0) {
        bp[i * 3 + 1] = -100;
        continue;
      }
      bp[i * 3] += this.burstVel[i * 3] * worldDt;
      bp[i * 3 + 1] += this.burstVel[i * 3 + 1] * worldDt;
      bp[i * 3 + 2] += this.burstVel[i * 3 + 2] * worldDt;
      this.burstVel[i * 3 + 1] -= 2.4 * worldDt;
    }
    this.burstGeo.attributes.position.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.dust, this.burst);
    this.dust.geometry.dispose();
    this.dust.material.dispose();
    this.burstGeo.dispose();
    this.burstMat.dispose();
  }
}
