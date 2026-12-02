import * as THREE from 'three';
import type { Quality } from '../render/quality';
import { canvasTexture, regolithTextures, type Mats } from './materials';
import { fbm2, rng, smoothstep } from './noise';

/** One grid tile is this many world units wide. */
export const TILE = 2;
/** Half the width of the flat plaza the base sits on. */
export const PLAZA = 5.5;
/** How sharply the Moon curves away past the base (smaller = rounder little planet). */
const CURVE_R = 21;

interface Crater {
  x: number;
  z: number;
  r: number;
  d: number;
}

const craters: Crater[] = (() => {
  const r = rng(4242);
  const out: Crater[] = [];
  let tries = 0;
  while (out.length < 26 && tries++ < 400) {
    const a = r() * Math.PI * 2;
    const dist = 9 + Math.pow(r(), 0.8) * 40;
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    const rad = 0.9 + Math.pow(r(), 2) * 4.5;
    if (Math.max(Math.abs(x), Math.abs(z)) - rad < PLAZA + 2.2) continue;
    out.push({ x, z, r: rad, d: rad * (0.16 + r() * 0.08) });
  }
  // Two cozy craters close enough to see well.
  out.push({ x: -8.6, z: 2.5, r: 2.2, d: 0.42 }, { x: 8.4, z: 4.8, r: 1.6, d: 0.3 });
  return out;
})();

function boxDist(x: number, z: number, half: number) {
  const dx = Math.max(Math.abs(x) - half, 0);
  const dz = Math.max(Math.abs(z) - half, 0);
  return Math.hypot(dx, dz);
}

/** Ground height at a spot. The plaza is flat at 0. */
export function groundHeight(x: number, z: number): number {
  const d = boxDist(x, z, PLAZA);
  if (d <= 0) return -0.03;
  const blend = smoothstep(0, 2.6, d);
  const r = Math.hypot(x, z);
  let h = -Math.pow(Math.max(0, r - 7), 2) / (2 * CURVE_R);
  h += (fbm2(x * 0.05 + 40, z * 0.05 + 40, 4, 3) - 0.45) * 5.5 * smoothstep(2, 22, d);
  h += (fbm2(x * 0.35, z * 0.35, 3, 8) - 0.5) * 0.35 * blend;
  for (const c of craters) {
    const dd = Math.hypot(x - c.x, z - c.z) / c.r;
    if (dd < 1) h -= c.d * (1 - dd * dd);
    if (dd < 2) h += c.d * 0.55 * Math.exp(-((dd - 1) * (dd - 1)) / 0.05);
  }
  return h * blend - 0.03;
}

/** Ground shade: darker "seas", lighter highlands. */
function groundShade(x: number, z: number) {
  const n = fbm2(x * 0.03 + 7, z * 0.03 - 3, 3, 12);
  let s = 0.82 + (n - 0.5) * 0.5;
  for (const c of craters) {
    const dd = Math.hypot(x - c.x, z - c.z) / c.r;
    if (dd < 1) s -= 0.1 * (1 - dd);
    else if (dd < 1.6) s += 0.08 * (1.6 - dd);
  }
  return Math.max(0.45, Math.min(1.1, s));
}

export interface Terrain {
  group: THREE.Group;
  /** Glowing tiles shown while placing a new building. */
  placeTiles: THREE.Mesh[];
  placeMat: THREE.MeshBasicMaterial;
}

export function buildTerrain(q: Quality, mats: Mats): Terrain {
  const group = new THREE.Group();

  // ---- Moon ground: a big disc, dense in the middle, curving away ----
  const rings = q.terrainRings;
  const segs = Math.round(rings * 1.6);
  const maxR = 95;
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  pos.push(0, groundHeight(0, 0), 0);
  col.push(1, 1, 1);
  uv.push(0, 0);
  for (let i = 1; i <= rings; i++) {
    const rr = maxR * Math.pow(i / rings, 1.9);
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      pos.push(x, groundHeight(x, z), z);
      const s = groundShade(x, z);
      col.push(s, s * 0.98, s * 1.02);
      uv.push(x / 6, z / 6);
    }
  }
  for (let j = 0; j < segs; j++) idx.push(0, 1 + ((j + 1) % segs), 1 + j);
  for (let i = 1; i < rings; i++) {
    const a0 = 1 + (i - 1) * segs;
    const a1 = 1 + i * segs;
    for (let j = 0; j < segs; j++) {
      const j1 = (j + 1) % segs;
      idx.push(a0 + j, a0 + j1, a1 + j);
      idx.push(a0 + j1, a1 + j1, a1 + j);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const tex = regolithTextures(q.level === 'low' ? 256 : 512);
  const groundMat = new THREE.MeshStandardMaterial({
    map: tex.map,
    normalMap: tex.normal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    vertexColors: true,
    roughness: 0.97,
    metalness: 0,
    color: 0xffffff,
  });
  const ground = new THREE.Mesh(geo, groundMat);
  ground.receiveShadow = true;
  ground.name = 'ground';
  group.add(ground);

  // ---- The plaza: a smooth poured slab with walkways between the tiles ----
  const half = PLAZA - 0.1;
  const shape = new THREE.Shape();
  const rad = 0.9;
  shape.moveTo(-half + rad, -half);
  shape.lineTo(half - rad, -half);
  shape.quadraticCurveTo(half, -half, half, -half + rad);
  shape.lineTo(half, half - rad);
  shape.quadraticCurveTo(half, half, half - rad, half);
  shape.lineTo(-half + rad, half);
  shape.quadraticCurveTo(-half, half, -half, half - rad);
  shape.lineTo(-half, -half + rad);
  shape.quadraticCurveTo(-half, -half, -half + rad, -half);
  const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 10 });
  slabGeo.rotateX(-Math.PI / 2);
  slabGeo.translate(0, -0.12, 0);
  const S = 1024;
  const slabTex = canvasTexture(S, S, (c) => {
    const k = S / (half * 2);
    c.fillStyle = '#958aa6';
    c.fillRect(0, 0, S, S);
    // Poured texture (painted small, then stretched: soft and cheap)
    const N = 256;
    const nc = document.createElement('canvas');
    nc.width = nc.height = N;
    const nx = nc.getContext('2d')!;
    const img = nx.createImageData(N, N);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const n = fbm2(x / 22, y / 22, 3, 44) * 0.6 + fbm2(x / 2.5, y / 2.5, 2, 45) * 0.4;
        const i = (y * N + x) * 4;
        const l = (0.86 + (n - 0.5) * 0.24) * 255;
        img.data[i] = l;
        img.data[i + 1] = l;
        img.data[i + 2] = l;
        img.data[i + 3] = 255;
      }
    }
    nx.putImageData(img, 0, 0);
    c.globalCompositeOperation = 'multiply';
    c.drawImage(nc, 0, 0, S, S);
    c.globalCompositeOperation = 'source-over';
    // Walkways along tile edges (where the crew stroll)
    const toPx = (v: number) => (v + half) * k;
    c.lineCap = 'round';
    for (let i = 0; i <= 5; i++) {
      const v = toPx((i - 2.5) * TILE);
      c.strokeStyle = 'rgba(246,232,210,0.5)';
      c.lineWidth = 0.26 * k;
      c.beginPath();
      c.moveTo(v, toPx(-5));
      c.lineTo(v, toPx(5));
      c.moveTo(toPx(-5), v);
      c.lineTo(toPx(5), v);
      c.stroke();
    }
    // Panel seams
    c.strokeStyle = 'rgba(70,58,96,0.28)';
    c.lineWidth = 2;
    for (let i = -10; i <= 10; i++) {
      const v = toPx(i * 0.5 * TILE);
      c.beginPath();
      c.moveTo(v, 0);
      c.lineTo(v, S);
      c.moveTo(0, v);
      c.lineTo(S, v);
      c.stroke();
    }
    // Survey marks where walkways cross
    c.fillStyle = 'rgba(217,154,43,0.75)';
    for (let i = 1; i < 5; i++)
      for (let j = 1; j < 5; j++) {
        const x = toPx((i - 2.5) * TILE);
        const y = toPx((j - 2.5) * TILE);
        c.beginPath();
        c.arc(x, y, 0.09 * k, 0, Math.PI * 2);
        c.fill();
      }
    // Gold trim around the edge
    c.strokeStyle = 'rgba(217,154,43,0.8)';
    c.lineWidth = 0.08 * k;
    c.strokeRect(0.25 * k, 0.25 * k, S - 0.5 * k, S - 0.5 * k);
    // Dust blown onto the edges
    const g = c.createRadialGradient(S / 2, S / 2, S * 0.38, S / 2, S / 2, S * 0.72);
    g.addColorStop(0, 'rgba(160,150,180,0)');
    g.addColorStop(1, 'rgba(150,140,170,0.5)');
    c.fillStyle = g;
    c.fillRect(0, 0, S, S);
  });
  slabTex.repeat.set(1 / (half * 2), 1 / (half * 2));
  slabTex.offset.set(0.5, 0.5);
  const slabMat = new THREE.MeshStandardMaterial({ map: slabTex, roughness: 0.82, metalness: 0.05 });
  const slab = new THREE.Mesh(slabGeo, slabMat);
  slab.receiveShadow = true;
  slab.name = 'plaza';
  group.add(slab);

  // ---- Rocks scattered off the plaza ----
  const rockGeos: THREE.BufferGeometry[] = [];
  const rr = rng(777);
  for (let k = 0; k < 4; k++) {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      const n = 0.75 + fbm2(v.x * 1.3 + k * 9, v.y * 1.3 + v.z * 0.7, 2, 60 + k) * 0.55;
      v.multiplyScalar(n);
      v.y *= 0.62;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    rockGeos.push(g);
  }
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x9a90ab, roughness: 0.95, metalness: 0, flatShading: true });
  for (let k = 0; k < rockGeos.length; k++) {
    const count = Math.ceil(q.rocks / rockGeos.length);
    const inst = new THREE.InstancedMesh(rockGeos[k], rockMat, count);
    const m = new THREE.Matrix4();
    let placed = 0;
    let tries = 0;
    while (placed < count && tries++ < count * 20) {
      const a = rr() * Math.PI * 2;
      const dist = 6.8 + Math.pow(rr(), 1.5) * 30;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      if (boxDist(x, z, PLAZA) < 0.9) continue;
      const s = (0.12 + Math.pow(rr(), 3) * 0.9) * (dist < 12 ? 0.7 : 1.2);
      const y = groundHeight(x, z) + s * 0.15;
      m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr() * 0.4, rr() * 6.28, rr() * 0.4)), new THREE.Vector3(s, s * (0.7 + rr() * 0.6), s));
      inst.setMatrixAt(placed++, m);
    }
    inst.count = placed;
    inst.castShadow = q.shadows;
    inst.receiveShadow = true;
    group.add(inst);
  }

  // ---- Tiles that glow while placing a building ----
  const placeTex = canvasTexture(128, 128, (c, w) => {
    c.clearRect(0, 0, w, w);
    c.fillStyle = 'rgba(31,184,160,0.35)';
    c.strokeStyle = 'rgba(191,245,234,1)';
    c.lineWidth = 7;
    c.beginPath();
    c.roundRect(10, 10, w - 20, w - 20, 22);
    c.fill();
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.lineWidth = 8;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(w / 2 - 16, w / 2);
    c.lineTo(w / 2 + 16, w / 2);
    c.moveTo(w / 2, w / 2 - 16);
    c.lineTo(w / 2, w / 2 + 16);
    c.stroke();
  });
  const placeMat = new THREE.MeshBasicMaterial({ map: placeTex, transparent: true, depthWrite: false, color: new THREE.Color(1.4, 1.4, 1.4) });
  const placeGeo = new THREE.PlaneGeometry(TILE * 0.92, TILE * 0.92);
  placeGeo.rotateX(-Math.PI / 2);
  const placeTiles: THREE.Mesh[] = [];
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 5; c++) {
      const m = new THREE.Mesh(placeGeo, placeMat);
      m.position.set((c - 2) * TILE, 0.075, (r - 2) * TILE);
      m.visible = false;
      m.renderOrder = 2;
      m.userData = { col: c, row: r };
      group.add(m);
      placeTiles.push(m);
    }
  void mats;
  return { group, placeTiles, placeMat };
}
