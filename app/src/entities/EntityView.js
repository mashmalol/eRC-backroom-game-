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
    this.eyeMat.color.setRGB(1, 0.72 + alert * 0.28, 0.4 + alert * 0.25);
    this.eyeMat.opacity = 1;
    const glow = 0.9 + alert * 1.5;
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
