import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Palette: weathered coat, dark leather, dull steel, old brass.
const SKIN = 0x9a876c;
const SKIN_LIGHT = 0xa89578;
const SKIN_DARK = 0x74624d;
const HAIR = 0x342619;
const COAT = 0x2f3540;
const COAT_LIGHT = 0x414a58;
const COAT_DARK = 0x1a1d23;
const TROUSER = 0x20232a;
const BOOT = 0x0d0d0f;
const LEATHER = 0x3d2c1e;
const LEATHER_DARK = 0x241a12;
const BLANKET = 0x4c2629;
const SASH = 0x6e2325;
const STEEL = 0x8b8f98;
const STEEL_DARK = 0x555a63;
const TIRE = 0x0b0b0c;
const BRASS = 0xb38a43;
const HAT = 0x121110;
const BONE = 0xd3c6a5;

const _color = new THREE.Color();

/** Bake a flat vertex colour into a geometry so many parts share one material. */
function paint(geo, hex) {
  _color.setHex(hex);
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = _color.r;
    colors[i * 3 + 1] = _color.g;
    colors[i * 3 + 2] = _color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function place(geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const matrix = new THREE.Matrix4();
  matrix.compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
  geo.applyMatrix4(matrix);
  return geo;
}

function box(w, h, d, x, y, z, rx, ry, rz, color) {
  return paint(place(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz), color);
}

function sphere(r, x, y, z, color, sx = 1, sy = 1, sz = 1, ws = 10, hs = 8) {
  return paint(place(new THREE.SphereGeometry(r, ws, hs), x, y, z, 0, 0, 0, sx, sy, sz), color);
}

function cyl(rt, rb, h, seg, x, y, z, rx, ry, rz, color) {
  return paint(place(new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z, rx, ry, rz), color);
}

function torus(r, tube, x, y, z, rx, ry, rz, color, rs = 6, ts = 16) {
  return paint(place(new THREE.TorusGeometry(r, tube, rs, ts), x, y, z, rx, ry, rz), color);
}

function capsule(r, len, x, y, z, rx, ry, rz, color) {
  return paint(place(new THREE.CapsuleGeometry(r, len, 3, 7), x, y, z, rx, ry, rz), color);
}

function cone(r, h, seg, x, y, z, rx, ry, rz, color) {
  return paint(place(new THREE.ConeGeometry(r, h, seg), x, y, z, rx, ry, rz), color);
}

function circle(r, x, y, z, color, seg = 12) {
  return paint(place(new THREE.CircleGeometry(r, seg), x, y, z), color);
}

function tubeBetween(ax, ay, az, bx, by, bz, r, color, seg = 6) {
  const dir = new THREE.Vector3(bx - ax, by - ay, bz - az);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r, r, len, seg);
  geo.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()),
  );
  geo.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return paint(geo, color);
}

function merge(parts) {
  const geo = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!geo) throw new Error('Entity geometry merge failed');
  return geo;
}

/**
 * A gaunt man in a wheelchair, wearing a tricorn pirate hat. Big spoked wheels,
 * an eyepatch, a forked beard and a ponytail make the silhouette readable at a
 * distance. Static parts are merged by material, so a whole entity is about ten
 * draw calls even with all the detail.
 */
export class EntityView {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'entity';

    this.matteMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.04,
      emissive: 0x4a10a0,
      emissiveIntensity: 0,
    });
    this.metalMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.55,
      emissive: 0x3a0a66,
      emissiveIntensity: 0,
    });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xffc978, toneMapped: false });

    this.metalParts = [];
    this.matteParts = [];

    this.buildChair();
    this.buildRider();
    this.finishStatic();
    this.buildHead();
    this.buildShadow();

    this.spin = 0;
    this.lastX = null;
    this.lastZ = null;
  }

  finishStatic() {
    this.metal = new THREE.Mesh(merge(this.metalParts), this.metalMat);
    this.group.add(this.metal);
    this.matte = new THREE.Mesh(merge(this.matteParts), this.matteMat);
    this.group.add(this.matte);
    this.metalParts = [];
    this.matteParts = [];
  }

  buildChair() {
    const m = this.metalParts;
    const s = this.matteParts;

    // Rear axle and tubular frame.
    m.push(cyl(0.026, 0.026, 1.14, 8, 0, 0.5, -0.12, 0, 0, Math.PI / 2, STEEL_DARK));
    m.push(cyl(0.022, 0.022, 0.5, 6, -0.34, 0.62, -0.12, Math.PI / 2, 0, 0, STEEL));
    m.push(cyl(0.022, 0.022, 0.5, 6, 0.34, 0.62, -0.12, Math.PI / 2, 0, 0, STEEL));
    m.push(cyl(0.02, 0.02, 0.7, 6, 0, 0.62, 0.14, 0, 0, Math.PI / 2, STEEL));
    m.push(cyl(0.02, 0.02, 0.7, 6, 0, 1.28, -0.4, 0, 0, Math.PI / 2, STEEL));
    m.push(cyl(0.024, 0.024, 0.7, 6, -0.34, 0.95, -0.4, 0, 0, 0, STEEL));
    m.push(cyl(0.024, 0.024, 0.7, 6, 0.34, 0.95, -0.4, 0, 0, 0, STEEL));
    m.push(cyl(0.022, 0.022, 0.46, 6, -0.34, 0.4, 0.38, 0, 0, 0, STEEL));
    m.push(cyl(0.022, 0.022, 0.46, 6, 0.34, 0.4, 0.38, 0, 0, 0, STEEL));

    // Armrests and push handles.
    m.push(cyl(0.02, 0.02, 0.44, 6, -0.34, 0.88, 0.02, Math.PI / 2, 0, 0, STEEL));
    m.push(cyl(0.02, 0.02, 0.44, 6, 0.34, 0.88, 0.02, Math.PI / 2, 0, 0, STEEL));
    m.push(cyl(0.018, 0.018, 0.24, 6, -0.34, 0.76, 0.18, 0, 0, 0, STEEL));
    m.push(cyl(0.018, 0.018, 0.24, 6, 0.34, 0.76, 0.18, 0, 0, 0, STEEL));
    m.push(tubeBetween(-0.34, 1.3, -0.4, -0.34, 1.5, -0.58, 0.022, STEEL));
    m.push(tubeBetween(0.34, 1.3, -0.4, 0.34, 1.5, -0.58, 0.022, STEEL));
    m.push(tubeBetween(-0.34, 1.42, -0.51, -0.34, 1.5, -0.58, 0.038, LEATHER_DARK));
    m.push(tubeBetween(0.34, 1.42, -0.51, 0.34, 1.5, -0.58, 0.038, LEATHER_DARK));

    // Footrests and caster forks.
    m.push(tubeBetween(-0.32, 0.62, 0.38, -0.28, 0.2, 0.58, 0.022, STEEL));
    m.push(tubeBetween(0.32, 0.62, 0.38, 0.28, 0.2, 0.58, 0.022, STEEL));
    m.push(box(0.2, 0.03, 0.32, -0.16, 0.16, 0.62, 0, 0, 0, STEEL));
    m.push(box(0.2, 0.03, 0.32, 0.16, 0.16, 0.62, 0, 0, 0, STEEL));
    m.push(tubeBetween(-0.32, 0.56, 0.42, -0.32, 0.13, 0.55, 0.018, STEEL_DARK));
    m.push(tubeBetween(0.32, 0.56, 0.42, 0.32, 0.13, 0.55, 0.018, STEEL_DARK));
    m.push(cyl(0.015, 0.015, 0.5, 6, 0, 0.17, 0.78, 0, 0, Math.PI / 2, STEEL));

    // Cross braces under the seat.
    m.push(tubeBetween(-0.3, 0.5, 0.08, 0.3, 0.5, -0.26, 0.014, STEEL_DARK));
    m.push(tubeBetween(0.3, 0.5, 0.08, -0.3, 0.5, -0.26, 0.014, STEEL_DARK));

    // Slings, cushions and armrest pads.
    s.push(box(0.62, 0.05, 0.48, 0, 0.66, -0.14, 0, 0, 0, LEATHER_DARK));
    s.push(box(0.58, 0.06, 0.44, 0, 0.7, -0.14, 0, 0, 0, LEATHER));
    s.push(box(0.58, 0.6, 0.06, 0, 1.0, -0.4, -0.08, 0, 0, LEATHER_DARK));
    s.push(box(0.54, 0.5, 0.05, 0, 1.0, -0.36, -0.08, 0, 0, LEATHER));
    s.push(box(0.09, 0.035, 0.4, -0.34, 0.9, 0.02, 0, 0, 0, LEATHER_DARK));
    s.push(box(0.09, 0.035, 0.4, 0.34, 0.9, 0.02, 0, 0, 0, LEATHER_DARK));

    this.buildWheels();
  }

  buildWheels() {
    const wheels = [];
    for (const side of [-1, 1]) {
      const x = side * 0.56;
      wheels.push(torus(0.445, 0.055, x, 0, 0, 0, Math.PI / 2, 0, TIRE, 6, 20));
      for (let i = 0; i < 4; i++) {
        wheels.push(cyl(0.012, 0.012, 0.86, 5, x, 0, 0, (i * Math.PI) / 4, 0, 0, STEEL));
      }
      wheels.push(cyl(0.05, 0.05, 0.12, 8, x, 0, 0, 0, 0, Math.PI / 2, STEEL_DARK));
      wheels.push(torus(0.37, 0.02, x + side * 0.05, 0, 0, 0, Math.PI / 2, 0, BRASS, 4, 18));
    }
    this.wheels = new THREE.Mesh(merge(wheels), this.metalMat);
    this.wheels.position.set(0, 0.5, -0.12);
    this.group.add(this.wheels);

    const casters = [];
    for (const side of [-1, 1]) {
      const x = side * 0.32;
      casters.push(torus(0.1, 0.03, x, 0, 0, 0, Math.PI / 2, 0, TIRE, 4, 12));
      casters.push(cyl(0.01, 0.01, 0.18, 4, x, 0, 0, 0, 0, 0, STEEL));
      casters.push(cyl(0.01, 0.01, 0.18, 4, x, 0, 0, Math.PI / 2, 0, 0, STEEL));
      casters.push(cyl(0.02, 0.02, 0.06, 6, x, 0, 0, 0, 0, Math.PI / 2, STEEL_DARK));
    }
    this.casters = new THREE.Mesh(merge(casters), this.metalMat);
    this.casters.position.set(0, 0.13, 0.55);
    this.group.add(this.casters);
  }

  buildRider() {
    const s = this.matteParts;
    const m = this.metalParts;

    // Seated torso under a heavy coat.
    s.push(sphere(0.18, 0, 0.8, -0.05, TROUSER, 1.25, 0.85, 1.0));
    s.push(sphere(0.24, 0, 1.1, 0.0, COAT, 1.0, 1.25, 0.78));
    s.push(sphere(0.2, 0, 0.92, 0.02, COAT, 1.05, 0.9, 0.85));
    s.push(sphere(0.12, -0.23, 1.22, 0.0, COAT));
    s.push(sphere(0.12, 0.23, 1.22, 0.0, COAT));

    // Lapels, coat opening and collar.
    s.push(box(0.1, 0.34, 0.03, -0.1, 1.12, 0.19, 0, 0, -0.35, COAT_LIGHT));
    s.push(box(0.1, 0.34, 0.03, 0.1, 1.12, 0.19, 0, 0, 0.35, COAT_LIGHT));
    s.push(box(0.07, 0.42, 0.02, 0, 1.02, 0.2, 0, 0, 0, COAT_DARK));
    s.push(box(0.12, 0.16, 0.04, -0.14, 1.32, 0.02, 0, 0, -0.5, COAT_LIGHT));
    s.push(box(0.12, 0.16, 0.04, 0.14, 1.32, 0.02, 0, 0, 0.5, COAT_LIGHT));
    s.push(box(0.34, 0.1, 0.06, 0, 1.33, -0.1, 0, 0, 0, COAT));
    s.push(box(0.2, 0.55, 0.04, -0.18, 0.62, -0.49, -0.18, 0, 0.05, COAT));
    s.push(box(0.2, 0.55, 0.04, 0.18, 0.62, -0.49, -0.18, 0, -0.05, COAT));

    // Crimson sash and hanging tails.
    s.push(box(0.11, 0.5, 0.03, 0, 1.06, 0.2, 0, 0, 0.65, SASH));
    s.push(box(0.46, 0.1, 0.34, 0, 0.86, -0.02, 0, 0, 0, SASH));
    s.push(sphere(0.055, 0.19, 0.84, 0.15, SASH));
    s.push(box(0.07, 0.26, 0.02, 0.21, 0.7, 0.14, 0, 0, -0.12, SASH));
    s.push(box(0.07, 0.22, 0.02, 0.16, 0.71, 0.15, 0, 0, 0.18, SASH));

    // Belt, buckle, buttons and epaulettes.
    s.push(box(0.44, 0.06, 0.34, 0, 0.8, -0.02, 0, 0, 0, LEATHER_DARK));
    m.push(box(0.08, 0.06, 0.02, 0, 0.8, 0.16, 0, 0, 0, BRASS));
    for (let i = 0; i < 3; i++) {
      m.push(sphere(0.018, 0.055, 1.16 - i * 0.1, 0.2, BRASS, 1, 1, 1, 6, 5));
    }
    m.push(box(0.15, 0.035, 0.1, -0.25, 1.3, 0.0, 0, 0, -0.12, BRASS));
    m.push(box(0.15, 0.035, 0.1, 0.25, 1.3, 0.0, 0, 0, 0.12, BRASS));

    // Neck and legs.
    s.push(cyl(0.075, 0.085, 0.16, 8, 0, 1.4, 0.0, 0, 0, 0, SKIN_DARK));
    s.push(capsule(0.09, 0.22, -0.15, 0.72, 0.2, Math.PI / 2, 0, 0, TROUSER));
    s.push(capsule(0.09, 0.22, 0.15, 0.72, 0.2, Math.PI / 2, 0, 0, TROUSER));
    s.push(sphere(0.09, -0.16, 0.7, 0.4, TROUSER));
    s.push(sphere(0.09, 0.16, 0.7, 0.4, TROUSER));
    s.push(capsule(0.07, 0.3, -0.16, 0.46, 0.5, 0.15, 0, 0, TROUSER));
    s.push(capsule(0.07, 0.3, 0.16, 0.46, 0.5, 0.15, 0, 0, TROUSER));
    s.push(box(0.15, 0.12, 0.28, -0.16, 0.22, 0.6, 0, 0, 0, BOOT));
    s.push(box(0.15, 0.12, 0.28, 0.16, 0.22, 0.6, 0, 0, 0, BOOT));
    s.push(box(0.13, 0.08, 0.1, -0.16, 0.18, 0.74, 0, 0, 0, BOOT));
    s.push(box(0.13, 0.08, 0.1, 0.16, 0.18, 0.74, 0, 0, 0, BOOT));

    // Blanket over the lap, with a short fringe.
    s.push(box(0.62, 0.05, 0.5, 0, 0.8, 0.18, 0.04, 0, 0, BLANKET));
    s.push(box(0.06, 0.26, 0.44, -0.31, 0.68, 0.18, 0, 0, 0.06, BLANKET));
    s.push(box(0.06, 0.26, 0.44, 0.31, 0.68, 0.18, 0, 0, -0.06, BLANKET));
    s.push(box(0.58, 0.18, 0.04, 0, 0.7, 0.43, -0.15, 0, 0, BLANKET));
    for (let i = 0; i < 6; i++) {
      s.push(box(0.03, 0.06, 0.02, -0.25 + i * 0.1, 0.61, 0.45, 0, 0, 0, 0x8a7a58));
    }

    this.armL = this.makeArm(-1);
    this.armR = this.makeArm(1);
  }

  makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.3, 1.24, 0.02);
    pivot.rotation.z = side * 0.55;
    this.group.add(pivot);

    const arm = new THREE.Group();
    pivot.add(arm);

    const parts = [];
    parts.push(sphere(0.1, 0, 0, 0, COAT));
    parts.push(capsule(0.065, 0.36, 0, -0.25, 0, 0, 0, 0, COAT));
    parts.push(cyl(0.075, 0.08, 0.07, 8, 0, -0.46, 0, 0, 0, 0, COAT_LIGHT));
    parts.push(sphere(0.058, 0, -0.55, 0.015, SKIN, 1, 1.1, 0.9));
    parts.push(box(0.06, 0.035, 0.07, 0, -0.59, 0.04, 0, 0, 0, SKIN));
    parts.push(box(0.12, 0.035, 0.1, 0, 0.01, 0, 0, 0, 0, BRASS));

    const mesh = new THREE.Mesh(merge(parts), this.matteMat);
    arm.add(mesh);
    return arm;
  }

  /** A thin upturned brim panel, yawed around the hat. */
  hatFlap(phi, color, height = 0.18, thickness = 0.035, yOffset = 0) {
    const geo = new THREE.BoxGeometry(0.56, height, thickness);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0) pos.setX(i, pos.getX(i) * 0.82);
    }
    pos.needsUpdate = true;
    geo.applyMatrix4(new THREE.Matrix4().makeTranslation(0, yOffset, 0));
    geo.applyMatrix4(new THREE.Matrix4().makeRotationX(0.55));
    geo.applyMatrix4(new THREE.Matrix4().makeRotationY(phi));
    geo.applyMatrix4(new THREE.Matrix4().makeTranslation(
      Math.sin(phi) * 0.31, 0.23, Math.cos(phi) * 0.31,
    ));
    return paint(geo, color);
  }

  buildHead() {
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.55, 0.08);
    this.group.add(this.headGroup);

    const s = [];
    const m = [];

    // Gaunt skull, cheeks and chin.
    s.push(sphere(0.19, 0, 0, 0, SKIN, 0.95, 1.05, 1.0));
    s.push(sphere(0.14, 0, -0.12, 0.03, SKIN, 0.9, 0.9, 0.85));
    s.push(sphere(0.06, 0, -0.19, 0.12, SKIN, 1, 0.9, 0.9));
    s.push(sphere(0.06, -0.11, -0.02, 0.13, SKIN_LIGHT, 1, 0.7, 0.8));
    s.push(sphere(0.06, 0.11, -0.02, 0.13, SKIN_LIGHT, 1, 0.7, 0.8));
    s.push(box(0.24, 0.05, 0.06, 0, 0.07, 0.16, -0.15, 0, 0, SKIN_DARK));
    s.push(sphere(0.045, -0.19, 0, 0, SKIN, 0.7, 1, 0.8));
    s.push(sphere(0.045, 0.19, 0, 0, SKIN, 0.7, 1, 0.8));

    // Hooked nose, grim mouth, moustache and forked beard.
    s.push(box(0.045, 0.1, 0.04, 0, -0.01, 0.185, 0, 0, 0, SKIN));
    s.push(sphere(0.04, 0, -0.06, 0.21, SKIN_LIGHT, 0.9, 0.8, 1.1));
    s.push(box(0.1, 0.018, 0.02, 0, -0.115, 0.185, 0.1, 0, 0, 0x1b120e));
    s.push(box(0.08, 0.022, 0.03, -0.045, -0.085, 0.19, 0, 0, -0.28, HAIR));
    s.push(box(0.08, 0.022, 0.03, 0.045, -0.085, 0.19, 0, 0, 0.28, HAIR));
    s.push(cone(0.145, 0.28, 8, 0, -0.25, 0.08, Math.PI, 0, 0, HAIR));
    s.push(cone(0.055, 0.16, 6, -0.045, -0.35, 0.11, Math.PI, 0, 0.1, HAIR));
    s.push(cone(0.055, 0.16, 6, 0.045, -0.35, 0.11, Math.PI, 0, -0.1, HAIR));

    // Sideburns, hair and a tied ponytail.
    s.push(box(0.04, 0.14, 0.05, -0.165, -0.03, 0.04, 0, 0, 0, HAIR));
    s.push(box(0.04, 0.14, 0.05, 0.165, -0.03, 0.04, 0, 0, 0, HAIR));
    s.push(box(0.26, 0.05, 0.05, 0, 0.125, 0.15, -0.1, 0, 0, HAIR));
    s.push(sphere(0.185, 0, 0.02, -0.07, HAIR, 1.02, 1.0, 0.75));
    s.push(capsule(0.04, 0.16, 0, -0.12, -0.18, -0.5, 0, 0, HAIR));
    s.push(capsule(0.03, 0.14, 0, -0.24, -0.24, -0.3, 0, 0, HAIR));
    s.push(capsule(0.02, 0.1, 0, -0.34, -0.26, -0.15, 0, 0, HAIR));
    s.push(box(0.08, 0.02, 0.03, 0.075, 0.075, 0.175, 0, 0, -0.15, HAIR));

    // Sunken sockets, one glowing eye, eyepatch and strap.
    s.push(circle(0.05, -0.075, 0.015, 0.176, 0x17110d));
    s.push(circle(0.05, 0.075, 0.015, 0.176, 0x17110d));
    s.push(circle(0.078, -0.075, 0.02, 0.184, LEATHER_DARK));
    s.push(circle(0.07, -0.075, 0.02, 0.186, 0x0a0908));
    s.push(torus(0.195, 0.012, 0, 0.03, 0, Math.PI / 2, 0, 0.22, 0x0a0908, 4, 20));

    // Wide tricorn brim with three upturned sides.
    s.push(cyl(0.4, 0.4, 0.03, 24, 0, 0.16, 0, 0, 0, 0, HAT));
    for (const phi of [Math.PI / 3, Math.PI, (5 * Math.PI) / 3]) {
      s.push(this.hatFlap(phi, HAT));
      m.push(this.hatFlap(phi, BRASS, 0.03, 0.045, 0.095));
    }
    s.push(cyl(0.15, 0.19, 0.24, 12, 0, 0.31, 0, 0, 0, 0, HAT));
    m.push(cyl(0.198, 0.202, 0.035, 12, 0, 0.215, 0, 0, 0, 0, BRASS));
    m.push(torus(0.028, 0.007, 0.205, -0.055, 0.03, 0, 0, 0, BRASS, 4, 10));
    m.push(cyl(0.048, 0.052, 0.035, 8, 0, -0.15, -0.22, -0.5, 0, 0, BRASS));

    // Skull-and-crossbones badge on the crown.
    s.push(sphere(0.05, 0, 0.32, 0.19, BONE, 1, 1.1, 0.35));
    s.push(sphere(0.012, -0.017, 0.325, 0.207, 0x17110d, 1, 1, 0.4));
    s.push(sphere(0.012, 0.017, 0.325, 0.207, 0x17110d, 1, 1, 0.4));
    s.push(box(0.13, 0.016, 0.012, 0, 0.275, 0.195, 0, 0, 0.65, BONE));
    s.push(box(0.13, 0.016, 0.012, 0, 0.275, 0.195, 0, 0, -0.65, BONE));

    this.headMatte = new THREE.Mesh(merge(s), this.matteMat);
    this.headGroup.add(this.headMatte);
    this.headMetal = new THREE.Mesh(merge(m), this.metalMat);
    this.headGroup.add(this.headMetal);

    this.eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), this.eyeMat);
    this.eye.position.set(0.075, 0.015, 0.19);
    this.headGroup.add(this.eye);
  }

  buildShadow() {
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 20),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1, 1.35, 1);
    shadow.position.y = 0.012;
    this.group.add(shadow);
  }

  update(entity, flowScale = 1) {
    this.group.visible = entity.visible;
    this.group.position.set(entity.x, 0, entity.z);
    this.group.rotation.y = entity.heading;

    // Wheels roll by distance travelled, not by animation time.
    if (this.lastX === null) {
      this.lastX = entity.x;
      this.lastZ = entity.z;
    }
    const dist = Math.hypot(entity.x - this.lastX, entity.z - this.lastZ);
    if (dist < 0.5) this.spin += dist / 0.445;
    else this.spin = 0;
    this.lastX = entity.x;
    this.lastZ = entity.z;
    this.wheels.rotation.x = this.spin;
    this.casters.rotation.x = this.spin * 4.45;

    const chasing = entity.state === 'chase';
    const speedFactor = Math.min(1.6, entity.speed / 1.6);
    const push = Math.sin(this.spin + entity.seed) * 0.4 * Math.max(0.2, speedFactor);
    this.armL.rotation.x = 0.28 + push;
    this.armR.rotation.x = 0.28 - push;

    const bob = Math.abs(Math.sin(this.spin)) * 0.012 * speedFactor;
    this.headGroup.position.y = 1.55 + bob;
    this.headGroup.rotation.y = chasing
      ? Math.sin(this.spin * 0.5) * 0.04
      : Math.sin(entity.animPhase * 0.5 + entity.seed) * 0.14;
    this.headGroup.rotation.z = Math.sin(entity.animPhase * 0.8) * 0.02;
    this.headGroup.rotation.x = chasing ? -0.1 : 0.02;

    // The single eye burns amber, then violet as the hunt closes in.
    const alert = entity.alert;
    const violet = chasing ? 1 : Math.max(0, (alert - 0.55) / 0.45) * 0.35;
    this.eyeMat.color.setRGB(1 - 0.35 * violet, 0.78 - 0.48 * violet, 0.42 + 0.58 * violet);
    this.matteMat.emissiveIntensity = chasing
      ? 0.22 + Math.sin(entity.animPhase * 2.6) * 0.06
      : violet * 0.12;
    this.metalMat.emissiveIntensity = chasing ? 0.16 : violet * 0.08;
    this.eye.scale.setScalar(1 + alert * 0.8 + (chasing ? 0.5 : 0));
    const scale = Number.isFinite(flowScale) ? flowScale : 0;
    this.group.position.y = Math.sin(entity.animPhase * 1.4) * 0.008 * (0.4 + scale);
  }

  dispose() {
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }
}
