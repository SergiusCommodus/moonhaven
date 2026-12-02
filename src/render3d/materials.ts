import * as THREE from 'three';
import { fbm2, noise2, rng } from './noise';

/** Brand colors. */
export const P = {
  night: 0x0b0a1f,
  purple: 0x7c5cff,
  gold: 0xd99a2b,
  teal: 0x1fb8a0,
  rose: 0xd2558e,
  cream: 0xfff4e0,
  peach: 0xffd3a5,
  orange: 0xf2a65a,
};

export function canvasTexture(w: number, h: number, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void, opts: { srgb?: boolean; repeat?: boolean } = {}) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  paint(ctx, w, h);
  const t = new THREE.CanvasTexture(cv);
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  t.anisotropy = 4;
  return t;
}

/** A soft round glow, white in the middle. */
export function glowTexture(hot = false) {
  return canvasTexture(128, 128, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    if (hot) {
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.12, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.28)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
    } else {
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.3, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
    }
    c.fillStyle = g;
    c.fillRect(0, 0, w, w);
  });
}

/** A tiling normal map made from a height pattern. */
export function normalFromHeight(size: number, height: (x: number, y: number) => number, strength = 2) {
  const hgt = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) hgt[y * size + x] = height(x, y);
  return canvasTexture(
    size,
    size,
    (c) => {
      const img = c.createImageData(size, size);
      const at = (x: number, y: number) => hgt[((y + size) % size) * size + ((x + size) % size)];
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
          const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
          const nz = 1 / Math.sqrt(dx * dx + dy * dy + 1);
          const i = (y * size + x) * 4;
          img.data[i] = (-dx * nz * 0.5 + 0.5) * 255;
          img.data[i + 1] = (dy * nz * 0.5 + 0.5) * 255;
          img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
          img.data[i + 3] = 255;
        }
      }
      c.putImageData(img, 0, 0);
    },
    { srgb: false, repeat: true },
  );
}

function std(color: number, roughness: number, metalness: number, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

/** Shared materials. One set for the whole world keeps the draw cost low. */
export class Mats {
  readonly chrome = std(0xf1eef8, 0.16, 1, { envMapIntensity: 1.25 });
  readonly chromeDark = std(0x9d97b8, 0.32, 1, { envMapIntensity: 1.1 });
  readonly steel = std(0x5d5873, 0.45, 0.85);
  readonly cream = std(P.cream, 0.42, 0.15);
  readonly white = std(0xf4f1fa, 0.55, 0.05);
  readonly teal = std(P.teal, 0.38, 0.3);
  readonly rose = std(P.rose, 0.36, 0.3);
  readonly gold = std(P.gold, 0.25, 0.85, { envMapIntensity: 1.3 });
  readonly purple = std(P.purple, 0.4, 0.25);
  readonly dark = std(0x2a2540, 0.6, 0.4);
  readonly rubber = std(0x1f1b2e, 0.85, 0.05);
  readonly concrete = std(0xb7afc6, 0.92, 0);
  readonly soil = std(0x4a3346, 0.95, 0);
  readonly wood = std(0x9a6a4a, 0.8, 0);
  readonly glass = new THREE.MeshPhysicalMaterial({
    color: 0xd8fff8,
    roughness: 0.04,
    metalness: 0,
    transparent: true,
    opacity: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 2.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  /** Windows: dark glass by day, warm light by night. */
  readonly window = std(0x3a2f3a, 0.2, 0.2, { emissive: 0xffc46b, emissiveIntensity: 0.4 });
  readonly windowCool = std(0x223a44, 0.2, 0.2, { emissive: 0x9ff3e4, emissiveIntensity: 0.5 });
  /** Grow lights: a soft pink-violet that pulses. */
  readonly grow = std(0x3d1f3d, 0.4, 0, { emissive: 0xff7ad9, emissiveIntensity: 1.6 });
  readonly lampWarm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd08a).multiplyScalar(2.2) });
  readonly beaconRed = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4d6d).multiplyScalar(2.5) });
  readonly beaconTeal = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x5ff5dc).multiplyScalar(2.2) });
  readonly beaconGold = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc75a).multiplyScalar(2.4) });
  readonly solar: THREE.MeshStandardMaterial;
  readonly visor = std(0xe0a64e, 0.08, 1, { envMapIntensity: 1.6 });
  readonly suit = std(0xf3f0f8, 0.62, 0.02);
  readonly suitGrey = std(0xbab4cc, 0.6, 0.1);
  readonly glow: THREE.Texture;
  readonly glowHot: THREE.Texture;
  readonly hazard: THREE.Texture;

  constructor() {
    this.glow = glowTexture(false);
    this.glowHot = glowTexture(true);
    this.solar = std(0x2c3f9a, 0.22, 0.6, {
      map: canvasTexture(256, 256, (c, w) => {
        c.fillStyle = '#1c2a78';
        c.fillRect(0, 0, w, w);
        const n = 6;
        const cell = w / n;
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            const g = c.createLinearGradient(x * cell, y * cell, (x + 1) * cell, (y + 1) * cell);
            g.addColorStop(0, '#3f5bd6');
            g.addColorStop(1, '#22348f');
            c.fillStyle = g;
            c.fillRect(x * cell + 3, y * cell + 3, cell - 6, cell - 6);
            c.strokeStyle = 'rgba(200,215,255,0.35)';
            c.lineWidth = 1;
            for (let k = 1; k < 4; k++) {
              c.beginPath();
              c.moveTo(x * cell + 3, y * cell + (k * cell) / 4);
              c.lineTo((x + 1) * cell - 3, y * cell + (k * cell) / 4);
              c.stroke();
            }
          }
      }),
      envMapIntensity: 1.4,
    });
    this.hazard = canvasTexture(
      128,
      16,
      (c, w, h) => {
        c.fillStyle = '#f2c14e';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#231d33';
        for (let x = -h; x < w + h; x += 22) {
          c.beginPath();
          c.moveTo(x, h);
          c.lineTo(x + 11, h);
          c.lineTo(x + 11 + h, 0);
          c.lineTo(x + h, 0);
          c.fill();
        }
      },
      { repeat: true },
    );
  }

  /** Night factor 0 (day) .. 1 (night). Windows and grow lights glow more at night. */
  setNight(n: number, t: number) {
    this.window.emissiveIntensity = 0.35 + n * 2.1;
    this.windowCool.emissiveIntensity = 0.4 + n * 1.6;
    this.grow.emissiveIntensity = (1.1 + n * 1.2) * (0.8 + 0.2 * Math.sin(t * 1.7));
  }
}

/** Seeded tiling textures for the Moon ground. */
export function regolithTextures(size = 512) {
  const P0 = 8;
  const r = rng(99);
  // Stamp little craters into a wrapping height field once.
  const field = new Float32Array(size * size);
  for (let i = 0; i < 70; i++) {
    const cx = r() * size;
    const cy = r() * size;
    const cr = 2 + Math.pow(r(), 3) * 26;
    const R = Math.ceil(cr * 1.4);
    for (let y = -R; y <= R; y++)
      for (let x = -R; x <= R; x++) {
        const d = Math.hypot(x, y) / cr;
        if (d >= 1.4) continue;
        const px = (((Math.round(cx) + x) % size) + size) % size;
        const py = (((Math.round(cy) + y) % size) + size) % size;
        field[py * size + px] += d < 1 ? -(1 - d * d) * 0.9 : Math.exp(-((d - 1) * (d - 1)) / 0.04) * 0.35;
      }
  }
  const craterH = (x: number, y: number) => field[(y | 0) * size + (x | 0)];
  const height = (x: number, y: number) => {
    const u = (x / size) * P0;
    const v = (y / size) * P0;
    return fbm2(u, v, 4, 5, P0) * 2.2 + noise2(u * 8, v * 8, 9, P0 * 8) * 0.35 + craterH(x, y) * 1.2;
  };
  const normal = normalFromHeight(size, height, 1.8);
  const map = canvasTexture(
    size,
    size,
    (c) => {
      const img = c.createImageData(size, size);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const u = (x / size) * P0;
          const v = (y / size) * P0;
          const n = fbm2(u * 0.5, v * 0.5, 3, 21, P0 * 0.5);
          const g = noise2(u * 16, v * 16, 33, P0 * 16);
          const ch = craterH(x, y);
          let l = 0.78 + (n - 0.5) * 0.28 + (g - 0.5) * 0.12 + ch * 0.05;
          l = Math.max(0.35, Math.min(1.05, l));
          const i = (y * size + x) * 4;
          img.data[i] = 172 * l;
          img.data[i + 1] = 162 * l;
          img.data[i + 2] = 186 * l;
          img.data[i + 3] = 255;
        }
      }
      c.putImageData(img, 0, 0);
      // Pebbles
      for (let i = 0; i < 900; i++) {
        const x = r() * size;
        const y = r() * size;
        const rr = 0.4 + r() * 1.3;
        c.fillStyle = r() < 0.5 ? 'rgba(60,50,80,0.35)' : 'rgba(235,228,245,0.35)';
        c.beginPath();
        c.arc(x, y, rr, 0, Math.PI * 2);
        c.fill();
      }
    },
    { repeat: true },
  );
  return { map, normal };
}
