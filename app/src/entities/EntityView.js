import * as THREE from 'three';

function material(color, emissive = 0x000000, intensity = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: intensity,
    roughness: 0.92,
    metalness: 0.02,
  });
}

/** A tall, dark silhouette with two faint eyes. No gore, no detail. */
export class EntityView {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'entity';
    this.bodyMat = material(0x141310);
    this.limbMat = material(0x0d0c0a);
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe6a0, toneMapped: false });
    this.bodyMat.emissive.setHex(0x6a1bd6);
    this.bodyMat.emissiveIntensity = 0;
    this.limbMat.emissive.setHex(0x4a10a0);
    this.limbMat.emissiveIntensity = 0;

    this.body = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 1.0, 4, 8), this.bodyMat);
    this.body.position.y = 1.16;
    this.group.add(this.body);

    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), this.bodyMat);
    this.head.position.set(0, 1.89, 0.02);
    this.group.add(this.head);

    const eyeGeo = new THREE.SphereGeometry(0.025, 6, 4);
    this.eyeL = new THREE.Mesh(eyeGeo, this.eyeMat);
    this.eyeR = new THREE.Mesh(eyeGeo, this.eyeMat);
    this.eyeL.position.set(-0.075, 1.92, 0.19);
    this.eyeR.position.set(0.075, 1.92, 0.19);
    this.group.add(this.eyeL, this.eyeR);

    this.armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.72, 3, 6), this.limbMat);
    this.armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.72, 3, 6), this.limbMat);
    this.armL.position.set(-0.34, 1.16, 0);
    this.armR.position.set(0.34, 1.16, 0);
    this.armL.rotation.z = 0.12;
    this.armR.rotation.z = -0.12;
    this.group.add(this.armL, this.armR);

    this.legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.7, 3, 6), this.limbMat);
    this.legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.7, 3, 6), this.limbMat);
    this.legL.position.set(-0.12, 0.44, 0);
    this.legR.position.set(0.12, 0.44, 0);
    this.group.add(this.legL, this.legR);

    // Blob shadow without a shadow-casting light.
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.4, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    this.group.add(shadow);
  }

  update(entity, flowScale = 1) {
    this.group.visible = entity.visible;
    this.group.position.set(entity.x, 0, entity.z);
    this.group.rotation.y = entity.heading;
    const speedFactor = Math.min(1.4, entity.speed / 1.6);
    const swing = Math.sin(entity.animPhase) * 0.45 * speedFactor;
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    this.armL.rotation.x = -swing * 0.7;
    this.armR.rotation.x = swing * 0.7;
    this.body.position.y = 1.16 + Math.abs(Math.sin(entity.animPhase)) * 0.03 * speedFactor;
    this.head.position.y = 1.89 + Math.abs(Math.sin(entity.animPhase * 0.5)) * 0.015;
    this.head.rotation.y = Math.sin(entity.animPhase * 0.37 + entity.seed) * 0.18;

    const alert = entity.alert;
    const chasing = entity.state === 'chase';
    const violet = chasing ? 1 : Math.max(0, (alert - 0.55) / 0.45) * 0.35;
    this.eyeMat.color.setRGB(1 - 0.42 * violet, 0.72 - 0.5 * violet, 0.4 + 0.6 * violet);
    this.eyeMat.opacity = 1;
    this.bodyMat.emissiveIntensity = chasing
      ? 0.3 + Math.sin(entity.animPhase * 2.6) * 0.1
      : violet * 0.16;
    this.limbMat.emissiveIntensity = chasing ? 0.1 : violet * 0.05;
    const glow = 0.9 + alert * 1.5 + (chasing ? 0.5 : 0);
    this.eyeL.scale.setScalar(glow);
    this.eyeR.scale.setScalar(glow);
    if (flowScale > 0.5) this.group.position.y = Math.sin(entity.animPhase * 1.4) * 0.01;
  }

  dispose() {
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }
}
