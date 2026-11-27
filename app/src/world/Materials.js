import * as THREE from 'three';
import { mulberry32 } from '../world/LevelGen.js';

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function finish(canvas, renderer) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 4);
  tex.needsUpdate = true;
  return tex;
}

function grain(ctx, size, rnd, amount, alpha) {
  for (let i = 0; i < amount; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const v = Math.floor(rnd() * 60);
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    ctx.fillRect(x, y, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

const WALL_TINTS = {
  offices: ['#a8955f', '#9c8a57', '#b3a06a'],
  hotel: ['#94835f', '#a08d66', '#8a7a58'],
  service: ['#8c8a78', '#969383', '#807e6d'],
  stockroom: ['#9a8b64', '#8f805b', '#a5966f'],
};

export function wallpaperTexture(biome = 'offices', renderer) {
  const size = 512;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const rnd = mulberry32(0x51ee + biome.length * 97);
  const tint = WALL_TINTS[biome] || WALL_TINTS.offices;
  ctx.fillStyle = tint[0];
  ctx.fillRect(0, 0, size, size);

  // Vertical stripe / damask suggestion. Deliberately soft, not vector-crisp.
  for (let x = 0; x < size; x += 32) {
    ctx.fillStyle = tint[1];
    ctx.globalAlpha = 0.35 + rnd() * 0.2;
    ctx.fillRect(x, 0, 14, size);
    ctx.globalAlpha = 1;
  }
  for (let y = 0; y < size; y += 64) {
    ctx.fillStyle = 'rgba(60,50,25,0.10)';
    ctx.fillRect(0, y, size, 2);
  }
  grain(ctx, size, rnd, 7000, 0.06);

  // Water damage rising from the baseboard.
  for (let i = 0; i < 7; i++) {
    const x = rnd() * size;
    const h = 30 + rnd() * 130;
    const g = ctx.createLinearGradient(0, size - h, 0, size);
    g.addColorStop(0, 'rgba(70,52,22,0)');
    g.addColorStop(1, `rgba(58,44,20,${0.18 + rnd() * 0.24})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, size, 22 + rnd() * 46, h, 0, Math.PI, 0);
    ctx.fill();
  }
  return finish(c, renderer);
}

export function carpetTexture(renderer) {
  const size = 512;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const rnd = mulberry32(0xca4b);
  ctx.fillStyle = '#5f5342';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 16000; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const v = 55 + Math.floor(rnd() * 45);
    ctx.fillStyle = `rgba(${v},${v - 8},${v - 18},${0.10 + rnd() * 0.2})`;
    ctx.fillRect(x, y, 1 + rnd() * 3, 1);
  }
  // Wear paths and damp patches.
  for (let i = 0; i < 9; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 20 + rnd() * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(38,34,26,${0.18 + rnd() * 0.18})`);
    g.addColorStop(1, 'rgba(38,34,26,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  grain(ctx, size, rnd, 4000, 0.05);
  return finish(c, renderer);
}

export function ceilingTexture(renderer) {
  const size = 512;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const rnd = mulberry32(0xce11);
  ctx.fillStyle = '#b3aa93';
  ctx.fillRect(0, 0, size, size);
  const tile = size / 2;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      ctx.fillStyle = `rgba(${168 + Math.floor(rnd() * 14)},${160 + Math.floor(rnd() * 12)},${136 + Math.floor(rnd() * 10)},1)`;
      ctx.fillRect(x * tile + 3, y * tile + 3, tile - 6, tile - 6);
    }
  }
  ctx.strokeStyle = 'rgba(70,66,54,0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(i * tile, 0); ctx.lineTo(i * tile, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * tile); ctx.lineTo(size, i * tile); ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 10 + rnd() * 44;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(120,104,62,0.24)');
    g.addColorStop(1, 'rgba(120,104,62,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  grain(ctx, size, rnd, 2600, 0.03);
  return finish(c, renderer);
}

export function lightTexture(renderer) {
  const size = 128;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#fdfbe6');
  g.addColorStop(0.5, '#fffdf0');
  g.addColorStop(1, '#e9e6c8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = finish(c, renderer);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterials(level, renderer) {
  const wallMap = wallpaperTexture(level.biome, renderer);
  const floorMap = carpetTexture(renderer);
  const ceilMap = ceilingTexture(renderer);

  const wall = new THREE.MeshStandardMaterial({
    map: wallMap,
    roughness: 0.92,
    metalness: 0,
    vertexColors: true,
    side: THREE.FrontSide,
  });
  const floor = new THREE.MeshStandardMaterial({
    map: floorMap,
    roughness: 0.98,
    metalness: 0,
    vertexColors: true,
  });
  const ceiling = new THREE.MeshStandardMaterial({
    map: ceilMap,
    roughness: 0.95,
    metalness: 0,
    vertexColors: true,
  });
  const trim = new THREE.MeshStandardMaterial({ color: 0x3d382c, roughness: 0.9, metalness: 0 });
  const fixture = new THREE.MeshStandardMaterial({
    color: 0xfff8d8,
    emissive: 0xfff3c4,
    emissiveIntensity: 2.2,
    roughness: 0.5,
  });
  const door = new THREE.MeshStandardMaterial({ color: 0x35402f, roughness: 0.8, metalness: 0.05 });
  const coin = new THREE.MeshStandardMaterial({
    color: 0xe8c35a,
    emissive: 0xb8892a,
    emissiveIntensity: 1.4,
    metalness: 0.6,
    roughness: 0.35,
  });
  const propMats = {
    pillar: new THREE.MeshStandardMaterial({ color: 0x8a8371, roughness: 0.95 }),
    crate: new THREE.MeshStandardMaterial({ color: 0x5a4a30, roughness: 0.9 }),
    chair: new THREE.MeshStandardMaterial({ color: 0x3f3a30, roughness: 0.85 }),
    pipe: new THREE.MeshStandardMaterial({ color: 0x6b6658, roughness: 0.7, metalness: 0.3 }),
    sign: new THREE.MeshStandardMaterial({ color: 0xd8c047, roughness: 0.7 }),
  };

  return {
    wall, floor, ceiling, trim, fixture, door, coin, propMats,
    textures: [wallMap, floorMap, ceilMap],
    dispose() {
      for (const t of this.textures) t.dispose();
      for (const m of [wall, floor, ceiling, trim, fixture, door, coin, ...Object.values(propMats)]) m.dispose();
    },
  };
}
