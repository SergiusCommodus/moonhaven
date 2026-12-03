/**
 * Drawing kit for the Astro Colony look test (preview.html). Everything here copies how the
 * Astro app draws things (read only from astro-app): planets from ui.tsx and PlanetStyle.tsx,
 * stars from Starfield.tsx, the orbit from OrbitView.tsx and action tiles from BrandTile.tsx.
 * Colors come only from the kit (src/ui/theme.ts). Plain 2D canvas, no images.
 */
import { PATHS, type IconName } from '../ui/icons';
import { THEMES, TONES, type Tone } from '../ui/theme';

export const N = THEMES.nebula;
export const W = 360;
export const H = 540;
export const TAU = Math.PI * 2;
export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export type C2 = CanvasRenderingContext2D;
export type Scene = (ctx: C2, t: number) => void;

export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** The seeded random numbers Astro's Starfield uses, so every load looks the same. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function rr(ctx: C2, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function disc(ctx: C2, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.01, r), 0, TAU);
}

/** A soft round glow (an ellipse when ry differs), fading out from the middle. */
export function glow(ctx: C2, x: number, y: number, rx: number, ry: number, color: string, a: number, rot = 0, outer?: string) {
  if (a <= 0 || rx <= 0 || ry <= 0) return;
  const img = glowSprite(color, outer);
  const base = ctx.globalAlpha;
  ctx.globalAlpha = base * Math.min(1, a);
  if (rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.drawImage(img, -rx, -ry, rx * 2, ry * 2);
    ctx.restore();
  } else {
    ctx.drawImage(img, x - rx, y - ry, rx * 2, ry * 2);
  }
  ctx.globalAlpha = base;
}

/** Glows are drawn from small pictures made once per color: much quicker than a gradient each time. */
const GLOWS = new Map<string, HTMLCanvasElement>();
function glowSprite(color: string, outer?: string): HTMLCanvasElement {
  const key = color + (outer ?? '');
  let c = GLOWS.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, rgba(color, 1));
  g.addColorStop(0.5, rgba(outer ?? color, outer ? 0.17 : 0.35));
  g.addColorStop(1, rgba(outer ?? color, 0));
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  GLOWS.set(key, c);
  return c;
}

// ---------- stars (Starfield.tsx: three layers, white with a few violet and cyan, a quarter twinkle) ----------
export interface Star { x: number; y: number; s: number; o: number; c: string; tw: number; ph: number; v: number }
const LAYERS = [
  { share: 0.6, size: [0.8, 1.2], alpha: [0.25, 0.55], v: 2 },
  { share: 0.3, size: [1.2, 1.7], alpha: [0.4, 0.75], v: 3.2 },
  { share: 0.1, size: [1.8, 2.4], alpha: [0.65, 0.95], v: 5 },
] as const;

export function makeStars(seed: number, n: number, h: number, w: number = W): Star[] {
  const r = rng(seed);
  return Array.from({ length: n }, () => {
    const p = r();
    const L = p < LAYERS[0].share ? LAYERS[0] : p < LAYERS[0].share + LAYERS[1].share ? LAYERS[1] : LAYERS[2];
    return {
      x: r() * w,
      y: r() * h,
      s: L.size[0] + r() * (L.size[1] - L.size[0]),
      o: L.alpha[0] + r() * (L.alpha[1] - L.alpha[0]),
      c: r() < 0.12 ? N.accent : r() < 0.08 ? N.cyan : '#FFFFFF',
      tw: r() < 0.25 ? 3 + r() * 5 : 0,
      ph: r(),
      v: L.v,
    };
  });
}

export function drawStars(ctx: C2, stars: Star[], t: number, h: number) {
  for (const s of stars) {
    const y = (((s.y - t * s.v) % h) + h) % h;
    let o = s.o;
    if (s.tw) o *= 0.25 + 0.75 * (0.5 + 0.5 * Math.cos(TAU * (t / s.tw + s.ph)));
    if (s.s > 1.8) glow(ctx, s.x, y, s.s * 2.4, s.s * 2.4, s.c, o * 0.35);
    ctx.globalAlpha = o;
    ctx.fillStyle = s.c;
    disc(ctx, s.x, y, s.s / 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- planets (ui.tsx BasePlanet + TurnLayer, PlanetStyle.tsx ring, moons and aura) ----------
export type Look = 'bands' | 'craters' | 'swirl' | 'glow' | 'ring';
export interface PlanetStyle {
  look: Look;
  ring?: 'saturn' | 'neon' | 'dust';
  ringColor?: string;
  moons?: number;
  moonColor?: string;
  aura?: boolean;
  turn?: boolean;
}
const BANDS = new Path2D('M0 15c10 4 30 4 40 0M0 25c10 5 30 5 40 0');
const SWIRL = new Path2D('M6 30C14 18 26 22 34 8');
const RING_TILT = (-16 * Math.PI) / 180;

function marks(ctx: C2, look: Look) {
  if (look === 'bands') {
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.lineWidth = 3;
    ctx.stroke(BANDS);
  } else if (look === 'swirl') {
    ctx.strokeStyle = 'rgba(255,255,255,.2)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke(SWIRL);
  } else if (look === 'craters') {
    for (const [x, y, r, a] of [[13, 14, 3.6, 0.2], [27, 25, 5, 0.18], [25, 10, 2, 0.2]]) {
      ctx.fillStyle = `rgba(0,0,0,${a})`;
      disc(ctx, x, y, r);
      ctx.fill();
    }
  }
}

/** The planet itself: one color lit from the top left, one mark, and a dark edge. */
export function planetBody(ctx: C2, x: number, y: number, r: number, color: string, look: Look, t: number, turn = false) {
  ctx.save();
  ctx.translate(x - r, y - r);
  ctx.scale(r / 20, r / 20);
  const g = ctx.createRadialGradient(12.8, 11.2, 0, 12.8, 11.2, 32);
  g.addColorStop(0, `rgba(255,255,255,${look === 'glow' ? 0.8 : 0.55})`);
  g.addColorStop(0.22, color);
  g.addColorStop(0.85, color);
  g.addColorStop(1, '#05060F');
  ctx.fillStyle = g;
  disc(ctx, 20, 20, 20);
  ctx.fill();
  if (look === 'bands' || look === 'craters' || look === 'swirl') {
    ctx.save();
    disc(ctx, 20, 20, 20);
    ctx.clip();
    // Turning: the marks slide across, twice side by side, one lap every 14 seconds.
    const off = turn ? -((t / 14) % 1) * 40 : 0;
    for (const dx of turn ? [off, off + 40] : [0]) {
      ctx.save();
      ctx.translate(dx, 0);
      marks(ctx, look);
      ctx.restore();
    }
    if (turn) {
      const sh = ctx.createRadialGradient(18, 16, 0, 18, 16, 24.8);
      sh.addColorStop(0.55, 'rgba(5,6,15,0)');
      sh.addColorStop(1, 'rgba(5,6,15,.55)');
      ctx.fillStyle = sh;
      ctx.fillRect(0, 0, 40, 40);
    }
    ctx.restore();
  }
  if (look === 'ring') {
    ctx.beginPath();
    ctx.ellipse(20, 22, 17, 4.5, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(255,255,255,.28)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (look === 'glow') {
    disc(ctx, 20, 20, 19);
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

/** A planet with its Astro Plus style: aura, a ring passing behind and in front, moons on a tilted path. */
export function planet(ctx: C2, x: number, y: number, r: number, color: string, st: PlanetStyle, t: number) {
  const s = r * 2;
  if (st.aura) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0.38, rgba(color, 0.5));
    g.addColorStop(0.7, rgba(color, 0.12));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    disc(ctx, x, y, s * 0.86);
    ctx.fill();
  }
  const ring = (back: boolean) => {
    if (!st.ring) return;
    const c = st.ringColor ?? '#E8E0C8';
    const a0 = back ? Math.PI : 0;
    const base = ctx.globalAlpha;
    ctx.globalAlpha = base * (back ? 0.55 : 1);
    const arc = (w: number, col: string) => {
      ctx.beginPath();
      ctx.ellipse(x, y, 0.98 * s, 0.27 * s, RING_TILT, a0, a0 + Math.PI);
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.stroke();
    };
    if (st.ring === 'saturn') {
      arc(s * 0.11, rgba(c, 0.35));
      arc(s * 0.035, rgba(c, 0.9));
    } else if (st.ring === 'neon') {
      arc(s * 0.16, rgba(c, 0.18));
      arc(s * 0.07, rgba(c, 0.4));
      arc(s * 0.022, '#FFFFFF');
    } else {
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI + a0;
        const j = ((i * 37) % 11) / 11;
        const ex = Math.cos(a) * 0.98 * s * (0.9 + j * 0.15);
        const ey = Math.sin(a) * 0.27 * s * (0.9 + j * 0.15);
        ctx.fillStyle = c;
        disc(ctx, x + ex * Math.cos(RING_TILT) - ey * Math.sin(RING_TILT), y + ex * Math.sin(RING_TILT) + ey * Math.cos(RING_TILT), s * (0.012 + j * 0.014));
        ctx.fill();
      }
    }
    ctx.globalAlpha = base;
  };
  const moons = (front: boolean) => {
    const n = Math.min(3, st.moons ?? 0);
    for (let i = 0; i < n; i++) {
      const ro = s * (0.66 + i * 0.12);
      const rad = s * (0.07 + (i % 2) * 0.025);
      const a = (t / 9) * TAU * (i % 2 ? -1 : 1) + (i / n) * TAU + i * 0.7;
      if (Math.sin(a) > 0 !== front) continue;
      const x0 = Math.cos(a) * ro;
      const y0 = Math.sin(a) * ro * 0.3;
      ctx.fillStyle = st.moonColor ?? '#C9CEEE';
      disc(ctx, x + x0 * Math.cos(RING_TILT) - y0 * Math.sin(RING_TILT), y + x0 * Math.sin(RING_TILT) + y0 * Math.cos(RING_TILT), rad);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.6)';
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }
  };
  ring(true);
  moons(false);
  planetBody(ctx, x, y, r, color, st.look, t, st.turn);
  ring(false);
  moons(true);
}

// ---------- icons and action tiles (Icon.tsx two tone set, BrandTile.tsx) ----------
const ICONS = new Map<string, Path2D>();
export function drawIcon(ctx: C2, name: IconName, x: number, y: number, size: number, color = '#FFFFFF', fill = 0.22, lw = 1.9) {
  let p = ICONS.get(name);
  if (!p) {
    p = new Path2D(PATHS[name]);
    ICONS.set(name, p);
  }
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 24, size / 24);
  const base = ctx.globalAlpha;
  ctx.globalAlpha = base * fill;
  ctx.fillStyle = color;
  ctx.fill(p);
  ctx.globalAlpha = base;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(p);
  ctx.restore();
}

export function toneGrad(ctx: C2, tone: Tone, x0: number, y0: number, x1: number, y1: number) {
  const [a, b] = TONES[tone];
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

/** Fill the current path the way an action tile is lit: tone gradient, night side, light rim. */
export function litFill(ctx: C2, tone: Tone, x0: number, y0: number, x1: number, y1: number, rim = 1) {
  ctx.fillStyle = toneGrad(ctx, tone, x0, y0, x1, y1);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.22)';
  ctx.lineWidth = rim;
  ctx.stroke();
}

/** The one star in the top right corner of every Astro tile. */
export function tileStar(ctx: C2, x: number, y: number, k: number) {
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  disc(ctx, x, y, 1.3 * k);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.6)';
  disc(ctx, x - 4.5 * k, y - 3 * k, 0.6 * k);
  ctx.fill();
}

/** An Astro action tile, centered on x, y. */
export function tile(ctx: C2, x: number, y: number, size: number, tone: Tone, icon: IconName) {
  const k = size / 44;
  const x0 = x - size / 2;
  const y0 = y - size / 2;
  rr(ctx, x0, y0, size, size, 14 * k);
  ctx.fillStyle = toneGrad(ctx, tone, x0, y0, x0 + size, y0 + size);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.12)';
  ctx.fill();
  rr(ctx, x0 + k, y0 + k, size - 2 * k, size - 2 * k, 13 * k);
  ctx.strokeStyle = 'rgba(255,255,255,.22)';
  ctx.lineWidth = k;
  ctx.stroke();
  tileStar(ctx, x0 + 35.5 * k, y0 + 8.5 * k, k);
  drawIcon(ctx, icon, x, y, size * 0.52);
}

// ---------- motion shared by all three looks ----------
/** The rocket's day: sits on the pad, lifts off, is away, comes back down with dust. 26 seconds. */
export interface RocketState { h: number; flame: number; shake: number; dust: number; age: number; gone: boolean }
export function rocketAt(t: number): RocketState {
  const p = t % 26;
  if (p < 12) return { h: 0, flame: 0, shake: 0, dust: 0, age: 0, gone: false };
  if (p < 13.5) {
    const q = (p - 12) / 1.5;
    return { h: 0, flame: q, shake: q, dust: q, age: q * 0.35, gone: false };
  }
  if (p < 17.5) {
    const q = (p - 13.5) / 4;
    return { h: 640 * q * q, flame: 1, shake: 0.4 * (1 - q), dust: Math.max(0, 1 - q * 2.5), age: 0.35 + q * 0.65, gone: false };
  }
  if (p < 19.5) return { h: 9999, flame: 0, shake: 0, dust: 0, age: 0, gone: true };
  if (p < 24) {
    const q = (p - 19.5) / 4.5;
    const h = 640 * (1 - q) * (1 - q);
    const near = Math.max(0, 1 - h / 70);
    return { h, flame: 0.85, shake: 0, dust: near, age: near * 0.35, gone: false };
  }
  const q = (p - 24) / 2;
  return { h: 0, flame: Math.max(0, 0.85 - q * 3), shake: 0, dust: 1 - q, age: 0.35 + q * 0.65, gone: false };
}

export function dust(ctx: C2, x: number, y: number, k: number, st: RocketState, color: string) {
  if (st.dust <= 0) return;
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    const j = ((i * 37) % 11) / 11;
    const spread = (8 + st.age * 50 * (0.5 + j)) * k;
    ctx.globalAlpha = st.dust * (1 - st.age * 0.6) * 0.4;
    ctx.fillStyle = color;
    disc(ctx, x + side * spread, y - (2 + j * 7 * st.age) * k, (3 + st.age * 8 * (0.6 + j)) * k);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function flame(ctx: C2, x: number, y: number, w: number, len: number, f: number, inner: string, outer: string, t: number) {
  if (f <= 0) return;
  const fl = len * f * (0.85 + 0.15 * Math.sin(t * 40));
  glow(ctx, x, y + fl * 0.35, w * 2.4, w * 2.4, inner, 0.35 * f);
  const g = ctx.createLinearGradient(x, y, x, y + fl);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.3, inner);
  g.addColorStop(1, rgba(outer, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x - w * 0.45, y + fl * 0.6, x, y + fl);
  ctx.quadraticCurveTo(x + w * 0.45, y + fl * 0.6, x + w / 2, y);
  ctx.closePath();
  ctx.fill();
}

// ---------- the same small base in every look: places on the ground (x across, d from back to front) ----------
export type Spot = 'solar' | 'tower' | 'pad' | 'habitat' | 'greenhouse' | 'pantry' | 'greenhouse2';
export const BASE: { id: Spot; x: number; d: number }[] = [
  { id: 'tower', x: 0.46, d: 0.02 },
  { id: 'solar', x: 0.15, d: 0.12 },
  { id: 'pad', x: 0.8, d: 0.12 },
  { id: 'habitat', x: 0.48, d: 0.36 },
  { id: 'greenhouse', x: 0.17, d: 0.55 },
  { id: 'pantry', x: 0.82, d: 0.55 },
  { id: 'greenhouse2', x: 0.5, d: 0.84 },
];

/** The crew's walking loop: out of the habitat, past both greenhouses and the pantry, and home. */
export const LOOP: [number, number][] = [[0.5, 0.47], [0.27, 0.66], [0.28, 0.95], [0.7, 0.98], [0.8, 0.68], [0.64, 0.46]];
const SEG = LOOP.map((p, i) => {
  const q = LOOP[(i + 1) % LOOP.length];
  return Math.hypot(q[0] - p[0], (q[1] - p[1]) * 0.8);
});
const LOOP_LEN = SEG.reduce((a, b) => a + b, 0);

export const CREW = [
  { color: '#9B7CFF', letter: 'J', look: 'swirl' as Look },
  { color: '#5CC2F2', letter: 'M', look: 'bands' as Look },
  { color: '#F07FB0', letter: 'S', look: 'craters' as Look },
  { color: '#3FD99A', letter: 'D', look: 'swirl' as Look },
];

/** Where crew member i is on the loop at time t, which way they face, and their step. */
export function walker(i: number, t: number) {
  let u = (((i / CREW.length + (t * 0.026) / LOOP_LEN) % 1) + 1) % 1;
  let dist = u * LOOP_LEN;
  let k = 0;
  while (dist > SEG[k]) {
    dist -= SEG[k];
    k++;
  }
  const a = LOOP[k];
  const b = LOOP[(k + 1) % LOOP.length];
  const f = dist / SEG[k];
  return { x: a[0] + (b[0] - a[0]) * f, d: a[1] + (b[1] - a[1]) * f, dir: b[0] >= a[0] ? 1 : -1, step: Math.sin(t * 7 + i * 1.7) };
}

/** The walking loop as a closed, gently rounded path through projected points. */
export function loopPath(ctx: C2, proj: (x: number, d: number) => { X: number; Y: number }) {
  const pts = LOOP.map(([x, d]) => proj(x, d));
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const mx = (p.X + q.X) / 2;
    const my = (p.Y + q.Y) / 2;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.quadraticCurveTo(p.X, p.Y, mx, my);
  }
  const p0 = pts[0];
  const q0 = pts[1];
  ctx.quadraticCurveTo(p0.X, p0.Y, (p0.X + q0.X) / 2, (p0.Y + q0.Y) / 2);
  ctx.closePath();
}

export interface Crater { x: number; d: number; r: number }
export function makeCraters(seed: number, n: number): Crater[] {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({ x: r() * 1.3 - 0.15, d: r() * 1.05, r: 5 + r() * 16 }));
}
