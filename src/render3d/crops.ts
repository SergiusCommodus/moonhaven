import * as THREE from 'three';
import { G, Kit } from './kit';
import { rng } from './noise';

/** Crop materials, shared by every plant. */
export class CropMats {
  readonly leaf = new THREE.MeshStandardMaterial({ color: 0x5ccf7a, roughness: 0.6, emissive: 0x1a5a2a, emissiveIntensity: 0.25 });
  readonly leafDark = new THREE.MeshStandardMaterial({ color: 0x2f9a58, roughness: 0.65, emissive: 0x0e3a1c, emissiveIntensity: 0.2 });
  readonly lettuce = new THREE.MeshStandardMaterial({ color: 0x8ee07a, roughness: 0.55, emissive: 0x2a6a20, emissiveIntensity: 0.25, side: THREE.DoubleSide });
  readonly potato = new THREE.MeshStandardMaterial({ color: 0xc9955a, roughness: 0.85 });
  readonly berry = new THREE.MeshStandardMaterial({ color: 0xe8475f, roughness: 0.3, metalness: 0.05, emissive: 0x5a0a18, emissiveIntensity: 0.3 });
  readonly seed = new THREE.MeshStandardMaterial({ color: 0xfff4e0, roughness: 0.4 });
  readonly pumpkin = new THREE.MeshStandardMaterial({ color: 0xf08a24, roughness: 0.5, emissive: 0x5a2400, emissiveIntensity: 0.25 });
  readonly stem = new THREE.MeshStandardMaterial({ color: 0x6b8f3a, roughness: 0.8 });
  readonly flower = new THREE.MeshStandardMaterial({ color: 0xfff4e0, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.2 });

  /** Leaves glow a little under the grow lights. */
  setGlow(k: number) {
    this.leaf.emissiveIntensity = 0.2 + k * 0.25;
    this.lettuce.emissiveIntensity = 0.2 + k * 0.3;
  }
}

const TAU = Math.PI * 2;

function leafGeo() {
  // A pointed leaf: a flattened, stretched sphere.
  const g = new THREE.SphereGeometry(0.05, 10, 6);
  g.scale(0.55, 0.12, 1.25);
  g.translate(0, 0, 0.05);
  return g;
}
let LEAF: THREE.BufferGeometry | null = null;

function rosette(k: Kit, mat: THREE.Material, n: number, size: number, lift: number, y: number, r: () => number, twist = 0) {
  LEAF ??= leafGeo();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + twist + r() * 0.3;
    k.add(LEAF, mat, 0, y, 0, -lift - r() * 0.2, a, 0, size, size, size);
  }
}

/**
 * A plant at a stage of growth. `progress` is 0..1, `ready` adds the crop itself.
 * Stages: seed mound, sprout, young plant, full plant, ready to pick.
 */
export function cropModel(cm: CropMats, crop: string, progress: number, ready: boolean, seed: number): THREE.Group {
  const r = rng(seed);
  const k = new Kit();
  const p = ready ? 1 : Math.max(0, Math.min(1, progress));
  if (p < 0.12 && !ready) {
    // Seed mound with a tiny sprout
    k.add(G.sphere(0.06, 10, 6), cm.seed, 0, 0, 0, 0, 0, 0, 1, 0.3, 1);
    k.add(G.cyl(0.006, 0.008, 0.05, 5), cm.stem, 0, 0.025, 0);
    rosette(k, cm.leaf, 2, 0.5, 0.6, 0.05, r);
    return k.build(false);
  }
  const g = 0.35 + 0.65 * p;
  switch (crop) {
    case 'potato': {
      rosette(k, cm.leaf, 6, 1.2 * g, 0.7, 0.03, r);
      rosette(k, cm.leafDark, 5, 0.95 * g, 1.0, 0.07 * g, r, 0.6);
      if (p > 0.6) rosette(k, cm.leaf, 4, 0.7 * g, 1.3, 0.12 * g, r, 1.2);
      if (ready) {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU + 0.4;
          k.add(G.sphere(0.045, 10, 8), cm.potato, Math.cos(a) * 0.1, 0.01, Math.sin(a) * 0.1, r(), r(), 0, 1.2, 0.85, 1);
        }
        for (let i = 0; i < 3; i++) k.add(G.sphere(0.014, 6, 4), cm.flower, (r() - 0.5) * 0.14, 0.16, (r() - 0.5) * 0.14);
      }
      break;
    }
    case 'lettuce': {
      const layers = 2 + Math.round(p * 3);
      for (let l = 0; l < layers; l++) rosette(k, l % 2 ? cm.lettuce : cm.leaf, 6, (1.5 - l * 0.22) * g, 0.25 + l * 0.35, 0.01 + l * 0.025 * g, r, l * 0.5);
      if (ready) k.add(G.sphere(0.06, 12, 8), cm.lettuce, 0, 0.07, 0, 0, 0, 0, 1, 0.8, 1);
      break;
    }
    case 'strawberry': {
      rosette(k, cm.leafDark, 5, 1.1 * g, 0.5, 0.03, r);
      rosette(k, cm.leaf, 4, 0.85 * g, 0.9, 0.08 * g, r, 0.7);
      if (p > 0.5) for (let i = 0; i < 3; i++) k.add(G.sphere(0.013, 6, 4), cm.flower, (r() - 0.5) * 0.16, 0.13 * g, (r() - 0.5) * 0.16);
      if (ready) {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU;
          const x = Math.cos(a) * 0.12;
          const z = Math.sin(a) * 0.12;
          k.add(G.cone(0.032, 0.06, 10), cm.berry, x, 0.04, z, Math.PI, 0, 0);
          k.add(G.cyl(0.02, 0.005, 0.01, 6), cm.leafDark, x, 0.075, z);
        }
      }
      break;
    }
    case 'pumpkin': {
      rosette(k, cm.leafDark, 5, 1.3 * g, 0.4, 0.03, r);
      rosette(k, cm.leaf, 4, 1.0 * g, 0.8, 0.06 * g, r, 0.9);
      const ps = ready ? 1 : p > 0.55 ? (p - 0.55) * 1.4 : 0;
      if (ps > 0) {
        // Ribbed pumpkin
        const pg = new THREE.SphereGeometry(0.09, 16, 10);
        const pos = pg.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const a = Math.atan2(z, x);
          const s = 1 + Math.cos(a * 8) * 0.07;
          pos.setXYZ(i, x * s, pos.getY(i) * 0.78, z * s);
        }
        pg.computeVertexNormals();
        k.add(pg, cm.pumpkin, 0.03, 0.06 * ps, 0.02, 0, 0, 0, ps, ps, ps);
        k.add(G.cyl(0.01, 0.014, 0.05, 6), cm.stem, 0.03, 0.13 * ps, 0.02, 0.3, 0, 0, ps, ps, ps);
      }
      break;
    }
    default:
      rosette(k, cm.leaf, 6, g, 0.7, 0.03, r);
  }
  const out = k.build(true);
  out.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = false;
  });
  return out;
}
