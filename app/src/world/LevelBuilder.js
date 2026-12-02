import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { isWall, lightAt } from './LevelGen.js';
import { createMaterials } from './Materials.js';

class GeoBuilder {
  constructor() {
    this.pos = [];
    this.norm = [];
    this.uv = [];
    this.col = [];
    this.index = [];
    this.count = 0;
  }

  vertex(x, y, z, nx, ny, nz, u, v, c) {
    this.pos.push(x, y, z);
    this.norm.push(nx, ny, nz);
    this.uv.push(u, v);
    this.col.push(c, c, c);
    return this.count++;
  }

  /** Quad a→b→c→d, counter-clockwise when viewed from the normal side. */
  quad(a, b, c, d, n, uvs, light) {
    const base = this.count;
    const col = 0.24 + 0.9 * Math.max(0, Math.min(1, light));
    this.vertex(a[0], a[1], a[2], n[0], n[1], n[2], uvs[0], uvs[1], col);
    this.vertex(b[0], b[1], b[2], n[0], n[1], n[2], uvs[2], uvs[3], col);
    this.vertex(c[0], c[1], c[2], n[0], n[1], n[2], uvs[4], uvs[5], col);
    this.vertex(d[0], d[1], d[2], n[0], n[1], n[2], uvs[6], uvs[7], col);
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    return g;
  }
}

function buildShell(level) {
  const { width: w, height: h, cellSize: cs, wallHeight: H, grid } = level;
  const walls = new GeoBuilder();
  const floors = new GeoBuilder();
  const ceilings = new GeoBuilder();
  const baseboards = new GeoBuilder();

  const L = (cx, cy) => {
    const i = cy * w + cx;
    return level.lightField[i] || 0;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y * w + x] === 1) continue;
      const x0 = x * cs;
      const x1 = x0 + cs;
      const z0 = y * cs;
      const z1 = z0 + cs;
      const light = L(x, y);
      const u0 = x0 / cs;
      const u1 = x1 / cs;
      const v0 = z0 / cs;
      const v1 = z1 / cs;

      floors.quad(
        [x0, 0, z0], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0],
        [0, 1, 0], [u0, v0, u0, v1, u1, v1, u1, v0], light,
      );
      ceilings.quad(
        [x0, H, z0], [x1, H, z0], [x1, H, z1], [x0, H, z1],
        [0, -1, 0], [u0, v0, u1, v0, u1, v1, u0, v1], light * 0.86,
      );

      const wall = (nx, ny, ax, az, bx, bz, n, along) => {
        const lu = along / cs;
        const lv = 0;
        const lv1 = 1;
        walls.quad(
          [ax, 0, az], [bx, 0, bz], [bx, H, bz], [ax, H, az],
          n, [lu, lv, lu + 1, lv, lu + 1, lv1, lu, lv1], light,
        );
        // Baseboard strip, 0.14 m tall, slightly proud of the wall.
        const push = 0.006;
        baseboards.quad(
          [ax + n[0] * push, 0, az + n[2] * push],
          [bx + n[0] * push, 0, bz + n[2] * push],
          [bx + n[0] * push, 0.14, bz + n[2] * push],
          [ax + n[0] * push, 0.14, az + n[2] * push],
          n, [0, 0, 1, 0, 1, 1, 0, 1], Math.max(0.12, light * 0.7),
        );
      };

      // Wind each wall so its front face points into the room. The normal must
      // match that winding or the wall renders but is lit from inside the wall.
      if (isWall(level, x, y - 1)) wall(0, 0, x0, z0, x1, z0, [0, 0, 1], x * cs);
      if (isWall(level, x, y + 1)) wall(0, 0, x1, z1, x0, z1, [0, 0, -1], x * cs);
      if (isWall(level, x - 1, y)) wall(0, 0, x0, z1, x0, z0, [1, 0, 0], y * cs);
      if (isWall(level, x + 1, y)) wall(0, 0, x1, z0, x1, z1, [-1, 0, 0], y * cs);
    }
  }

  return {
    walls: walls.build(),
    floors: floors.build(),
    ceilings: ceilings.build(),
    baseboards: baseboards.build(),
  };
}

function buildFixtures(level, materials) {
  const geo = new THREE.PlaneGeometry(1.15, 0.28);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, materials.fixture, Math.max(1, level.lights.length));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3(1, 1, 1);
  level.lights.forEach((l, i) => {
    const jitter = l.flicker ? (Math.sin(i * 12.9898) * 0.08) : 0;
    m.compose(
      new THREE.Vector3(l.x, level.wallHeight - 0.04, l.z + jitter),
      q,
      s,
    );
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
}

function buildProps(level, materials) {
  const groups = new Map();
  for (const p of level.props) {
    if (!groups.has(p.kind)) groups.set(p.kind, []);
    let geo;
    if (p.kind === 'pillar') geo = new THREE.BoxGeometry(0.55, 2.8, 0.55);
    else if (p.kind === 'crate') geo = new THREE.BoxGeometry(0.75, 0.75, 0.75);
    else if (p.kind === 'chair') {
      geo = mergeGeometries([
        new THREE.BoxGeometry(0.46, 0.08, 0.46),
        new THREE.BoxGeometry(0.46, 0.55, 0.06).translate(0, 0.28, -0.2),
      ]);
    } else if (p.kind === 'pipe') geo = new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8);
    else geo = new THREE.BoxGeometry(0.34, 0.62, 0.34);
    const mesh = new THREE.Mesh(geo, materials.propMats[p.kind]);
    const baseY = p.kind === 'chair' ? 0.24 : 0;
    mesh.position.set(p.x, p.kind === 'pipe' ? 1.4 : baseY + (p.kind === 'crate' ? 0.375 : 0), p.z);
    mesh.rotation.y = p.yaw;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    groups.get(p.kind).push(mesh);
  }
  const group = new THREE.Group();
  group.name = 'props';
  for (const meshes of groups.values()) for (const m of meshes) group.add(m);
  return group;
}

function buildExits(level, materials) {
  const group = new THREE.Group();
  group.name = 'exits';
  const doors = [];
  for (const e of level.exits) {
    const cell = level.cellSize;
    const cx = (e.x + 0.5) * cell;
    const cz = (e.y + 0.5) * cell;
    // Put the door against the first adjacent wall.
    const dirs = [
      { dx: 0, dy: -1, rot: 0, nx: 0, nz: -1 },
      { dx: 0, dy: 1, rot: Math.PI, nx: 0, nz: 1 },
      { dx: -1, dy: 0, rot: Math.PI / 2, nx: -1, nz: 0 },
      { dx: 1, dy: 0, rot: -Math.PI / 2, nx: 1, nz: 0 },
    ];
    const wallDir = dirs.find((d) => isWall(level, e.x + d.dx, e.y + d.dy)) || dirs[0];
    const px = cx + wallDir.nx * (cell / 2 - 0.07);
    const pz = cz + wallDir.nz * (cell / 2 - 0.07);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.1, 0.1), materials.door);
    door.position.set(px, 1.05, pz);
    door.rotation.y = wallDir.rot;
    group.add(door);

    const signGeo = new THREE.PlaneGeometry(0.62, 0.22);
    const signMat = new THREE.MeshBasicMaterial({ color: 0xb9ffc0, toneMapped: false });
    const sign = new THREE.Mesh(signGeo, signMat);
    sign.position.set(px, 2.32, pz);
    sign.rotation.y = wallDir.rot;
    sign.position.x += wallDir.nx * 0.06;
    sign.position.z += wallDir.nz * 0.06;
    group.add(sign);

    const light = new THREE.PointLight(0x9dffb0, 2.2, 5, 2);
    light.position.set(px, 2.2, pz);
    group.add(light);

    doors.push({ cell: e, x: cx, z: cz, doorX: px, doorZ: pz });
  }
  return { group, doors };
}

export function buildLevel(level, renderer, quality) {
  const materials = createMaterials(level, renderer);
  const shell = buildShell(level);
  const group = new THREE.Group();
  group.name = 'level';

  const floor = new THREE.Mesh(shell.floors, materials.floor);
  floor.receiveShadow = !!quality.shadows;
  group.add(floor);

  const ceiling = new THREE.Mesh(shell.ceilings, materials.ceiling);
  group.add(ceiling);

  const walls = new THREE.Mesh(shell.walls, materials.wall);
  walls.receiveShadow = !!quality.shadows;
  group.add(walls);

  const baseboards = new THREE.Mesh(shell.baseboards, materials.trim);
  group.add(baseboards);

  group.add(buildFixtures(level, materials));
  group.add(buildProps(level, materials));

  const exits = buildExits(level, materials);
  group.add(exits.group);

  return {
    group,
    materials,
    exits: exits.doors,
    drawCalls: 6,
    dispose() {
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material && o.material !== materials.coin) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else if (!Object.values(materials).includes(o.material)) o.material.dispose();
        }
      });
      materials.dispose();
    },
  };
}

export { GeoBuilder, buildShell };
