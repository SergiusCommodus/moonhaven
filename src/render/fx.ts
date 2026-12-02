/**
 * Little visual flourishes: sparkles, dust puffs, coins, leaves, confetti, smoke.
 * One pool of sprites, drawn above the base. Everything fades out on its own.
 */
import { Container, Sprite, Texture } from 'pixi.js';
import { C } from './palette';

export type ParticleKind = 'dot' | 'star' | 'ring' | 'leaf' | 'square' | 'puff';

interface P {
  s: Sprite;
  vx: number;
  vy: number;
  g: number;
  drag: number;
  life: number;
  age: number;
  spin: number;
  s0: number;
  s1: number;
  a0: number;
  fadeIn: number;
  active: boolean;
  flat: boolean;
}

export interface BurstOpts {
  kind?: ParticleKind;
  count?: number;
  colors?: number[];
  /** Pixels per second. */
  speed?: [number, number];
  /** Radians. Default: all around. */
  angle?: [number, number];
  gravity?: number;
  drag?: number;
  life?: [number, number];
  size?: [number, number];
  endScale?: number;
  spin?: number;
  spread?: number;
  alpha?: number;
}

const MAX = 420;

function makeTex(size: number, paint: (ctx: CanvasRenderingContext2D, s: number) => void) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;
  paint(ctx, size);
  return Texture.from(cv);
}

export class Fx {
  readonly layer = new Container();
  private pool: P[] = [];
  private tex: Record<ParticleKind, Texture>;
  reduced = false;

  constructor() {
    this.tex = {
      dot: makeTex(32, (c, s) => {
        const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.45, 'rgba(255,255,255,0.75)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, s, s);
      }),
      puff: makeTex(64, (c, s) => {
        const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        g.addColorStop(0, 'rgba(255,255,255,0.9)');
        g.addColorStop(0.6, 'rgba(255,255,255,0.45)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, s, s);
      }),
      star: makeTex(48, (c, s) => {
        const m = s / 2;
        c.fillStyle = '#fff';
        c.beginPath();
        c.moveTo(m, 0);
        c.quadraticCurveTo(m, m, s, m);
        c.quadraticCurveTo(m, m, m, s);
        c.quadraticCurveTo(m, m, 0, m);
        c.quadraticCurveTo(m, m, m, 0);
        c.fill();
      }),
      ring: makeTex(48, (c, s) => {
        c.strokeStyle = '#fff';
        c.lineWidth = s * 0.08;
        c.beginPath();
        c.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2);
        c.stroke();
      }),
      leaf: makeTex(32, (c, s) => {
        c.fillStyle = '#fff';
        c.beginPath();
        c.ellipse(s / 2, s / 2, s * 0.22, s * 0.46, 0, 0, Math.PI * 2);
        c.fill();
      }),
      square: makeTex(16, (c, s) => {
        c.fillStyle = '#fff';
        c.fillRect(0, s * 0.2, s, s * 0.6);
      }),
    };
  }

  private get(): P | null {
    for (const p of this.pool) if (!p.active) return p;
    if (this.pool.length >= MAX) return null;
    const s = new Sprite(this.tex.dot);
    s.anchor.set(0.5);
    this.layer.addChild(s);
    const p: P = { s, vx: 0, vy: 0, g: 0, drag: 0, life: 1, age: 0, spin: 0, s0: 1, s1: 1, a0: 1, fadeIn: 0, active: false, flat: false };
    this.pool.push(p);
    return p;
  }

  burst(x: number, y: number, o: BurstOpts = {}) {
    const count = this.reduced ? Math.min(3, o.count ?? 12) : (o.count ?? 12);
    const colors = o.colors ?? [C.cream];
    const [sp0, sp1] = o.speed ?? [60, 160];
    const [a0, a1] = o.angle ?? [0, Math.PI * 2];
    const [l0, l1] = o.life ?? [0.5, 1];
    const [z0, z1] = o.size ?? [6, 12];
    for (let i = 0; i < count; i++) {
      const p = this.get();
      if (!p) return;
      const ang = a0 + Math.random() * (a1 - a0);
      const spd = this.reduced ? 0 : sp0 + Math.random() * (sp1 - sp0);
      const spread = o.spread ?? 0;
      p.s.texture = this.tex[o.kind ?? 'dot'];
      p.s.tint = colors[Math.floor(Math.random() * colors.length)];
      p.s.x = x + (Math.random() - 0.5) * spread;
      p.s.y = y + (Math.random() - 0.5) * spread * 0.5;
      p.s.rotation = Math.random() * Math.PI * 2;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.g = this.reduced ? 0 : (o.gravity ?? 0);
      p.drag = o.drag ?? 1.5;
      p.life = l0 + Math.random() * (l1 - l0);
      p.age = 0;
      p.spin = this.reduced ? 0 : (o.spin ?? 0) * (Math.random() - 0.5) * 2;
      const size = z0 + Math.random() * (z1 - z0);
      p.s0 = size / p.s.texture.width;
      p.s1 = p.s0 * (o.endScale ?? 0.2);
      p.a0 = o.alpha ?? 1;
      p.fadeIn = 0.06;
      p.s.scale.set(p.s0);
      p.s.alpha = 0;
      p.s.visible = true;
      p.active = true;
      p.flat = false;
    }
  }

  // ---------- Ready-made effects ----------

  sparkle(x: number, y: number, colors: number[] = [C.gold, 0xf6d27a, C.cream], count = 14) {
    this.burst(x, y, { kind: 'star', count, colors, speed: [60, 190], gravity: 120, drag: 2.2, life: [0.55, 0.95], size: [8, 18], spin: 6, endScale: 0 });
  }

  dust(x: number, y: number, w: number, count = 10) {
    this.burst(x, y, { kind: 'puff', count, colors: [0xd9c7ef, 0xb9a6dd, 0xeee4fb], speed: [30, 90], angle: [Math.PI * 0.95, Math.PI * 2.05], gravity: -10, drag: 2.5, life: [0.6, 1.1], size: [w * 0.25, w * 0.5], endScale: 1.6, spread: w * 0.6, alpha: 0.7 });
  }

  ring(x: number, y: number, size: number, color: number = C.gold) {
    if (this.reduced) return;
    const p = this.get();
    if (!p) return;
    p.s.texture = this.tex.ring;
    p.s.tint = color;
    p.s.x = x;
    p.s.y = y;
    p.s.rotation = 0;
    p.vx = p.vy = p.g = p.spin = 0;
    p.drag = 0;
    p.life = 0.55;
    p.age = 0;
    p.s0 = (size * 0.3) / 48;
    p.s1 = (size * 1.4) / 48;
    p.a0 = 0.9;
    p.fadeIn = 0;
    p.s.scale.set(p.s0, p.s0 * 0.55);
    p.s.visible = true;
    p.active = true;
    p.flat = true;
  }

  leaves(x: number, y: number, colors: number[]) {
    this.burst(x, y, { kind: 'leaf', count: 10, colors, speed: [80, 200], angle: [-Math.PI * 0.9, -Math.PI * 0.1], gravity: 380, drag: 1, life: [0.7, 1.1], size: [8, 14], spin: 8, endScale: 0.6 });
  }

  confetti(x: number, y: number, count = 40) {
    this.burst(x, y, { kind: 'square', count, colors: [C.gold, C.rose, C.teal, C.purple, C.cream], speed: [160, 420], angle: [-Math.PI * 0.95, -Math.PI * 0.05], gravity: 520, drag: 1.2, life: [1.2, 2], size: [8, 13], spin: 10, endScale: 0.9 });
  }

  smoke(x: number, y: number, size: number, color = 0xf3ecff) {
    this.burst(x, y, { kind: 'puff', count: 1, colors: [color], speed: [8, 20], angle: [-Math.PI * 0.6, -Math.PI * 0.4], gravity: -24, drag: 0.4, life: [1.2, 1.8], size: [size * 0.6, size], endScale: 2.2, alpha: 0.5 });
  }

  spark(x: number, y: number) {
    this.burst(x, y, { kind: 'dot', count: 3, colors: [0xfff1b8, C.gold, 0xffffff], speed: [60, 150], angle: [-Math.PI, 0], gravity: 400, drag: 0.6, life: [0.25, 0.45], size: [3, 6], endScale: 0.3 });
  }

  exhaust(x: number, y: number, size: number) {
    this.burst(x, y, { kind: 'puff', count: 1, colors: [0xffd3a5, 0xf3ecff, 0xd9c7ef], speed: [4, 18], gravity: 0, drag: 1, life: [0.6, 1.1], size: [size * 0.5, size], endScale: 2.4, alpha: 0.55 });
  }

  update(dt: number) {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.active = false;
        p.s.visible = false;
        p.flat = false;
        continue;
      }
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d;
      p.vy = p.vy * d + p.g * dt;
      p.s.x += p.vx * dt;
      p.s.y += p.vy * dt;
      p.s.rotation += p.spin * dt;
      const sc = p.s0 + (p.s1 - p.s0) * (1 - (1 - k) * (1 - k));
      if (p.flat) p.s.scale.set(sc, sc * 0.55);
      else p.s.scale.set(sc);
      const fi = p.fadeIn > 0 ? Math.min(1, p.age / p.fadeIn) : 1;
      p.s.alpha = p.a0 * fi * (k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
    }
  }

  clear() {
    for (const p of this.pool) {
      p.active = false;
      p.s.visible = false;
    }
  }
}

// ---------- Easing ----------

export const ease = {
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inOutSine: (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: (t: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t: number) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
};
