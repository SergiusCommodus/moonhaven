/**
 * The sky over Astro Colony, drawn like Astro's Star System: a near black sky with soft violet
 * glows, drifting twinkling stars, and Earth in the middle of tilted orbit rings with planets
 * riding them. Sky sights (config/sky.ts) join as the colony grows. Looks only.
 */
import { stationPieces } from '../core/zones';
import { N, TAU, disc, drawStars, glow, litFill, makeStars, planet, rgba, rr, type C2, type PlanetStyle, type Star } from './kit';

export interface SkyView {
  w: number;
  /** Top of the open sky (under the HUD) and the horizon, in screen pixels. */
  top: number;
  horizon: number;
  /** Sideways shift from panning (a little parallax). */
  shift: number;
  t: number;
  reduced: boolean;
  level: number;
  sights: Set<string>;
  /** Real time, for Earth's phase. */
  wall: number;
}

interface Rider {
  r: number;
  speed: number;
  start: number;
  size: number;
  color: string;
  st: PlanetStyle;
  sight?: string;
}

const SLANT = (-12 * Math.PI) / 180;
const RIDERS: Rider[] = [
  { r: 1, speed: 4, start: 20, size: 0.11, color: '#9B7CFF', st: { look: 'bands', ring: 'saturn', moons: 1 } },
  { r: 0.62, speed: -7, start: 230, size: 0.075, color: '#FF9B85', st: { look: 'craters' } },
  { r: 1, speed: 4, start: 200, size: 0.08, color: '#F4C468', st: { look: 'glow', aura: true } },
  { r: 1, speed: 4, start: 110, size: 0.07, color: '#F0735A', st: { look: 'craters', aura: true }, sight: 'mars' },
];

export class Sky {
  private stars: Star[] = [];
  private h = 0;
  private shoot: { x: number; y: number; vx: number; vy: number; age: number } | null = null;
  private nextShoot = 5;
  /** Where Earth was drawn, for taps and the rocket's path. */
  earth = { x: 0, y: 0, r: 20 };

  resize(w: number, h: number) {
    this.h = h;
    this.stars = makeStars(7 + Math.round(w), Math.round(150 * Math.max(0.7, Math.min(2.4, (w * h) / (390 * 844)))), h, w);
  }

  draw(ctx: C2, v: SkyView, dt: number) {
    const { w } = v;
    const horizon = Math.max(v.top + 40, v.horizon);
    ctx.fillStyle = N.bg;
    ctx.fillRect(0, 0, w, this.h);
    if (v.sights.has('observatory')) {
      glow(ctx, w * 0.2 + v.shift * 0.4, v.top + 40, w * 0.5, 120, '#F07FB0', 0.16);
      glow(ctx, w * 0.32 + v.shift * 0.4, v.top + 70, w * 0.45, 110, N.violet, 0.24, 0.3);
      glow(ctx, w * 0.12 + v.shift * 0.4, v.top + 110, w * 0.3, 70, N.cyan, 0.1);
    }
    glow(ctx, w * 0.15 + v.shift * 0.3, v.top + 30, w * 0.55, 140, N.violet, 0.18);
    glow(ctx, w * 0.9 + v.shift * 0.3, horizon - 40, w * 0.45, 110, N.violetDeep, 0.15);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, horizon + 4);
    ctx.clip();
    drawStars(ctx, this.stars, v.reduced ? 0 : v.t, this.h);
    ctx.restore();

    if (v.sights.has('satellites') && !v.reduced) this.satellites(ctx, v);
    if (v.sights.has('comet')) this.comet(ctx, v);
    if (v.sights.has('station')) this.station(ctx, v);
    this.system(ctx, v, horizon);
    if (v.sights.has('shooting') && !v.reduced) this.shooting(ctx, v, dt);

    // The air glow just above the horizon.
    const lift = ctx.createLinearGradient(0, horizon - 60, 0, horizon + 2);
    lift.addColorStop(0, rgba(N.violet, 0));
    lift.addColorStop(1, rgba(N.violet, 0.3));
    ctx.fillStyle = lift;
    ctx.fillRect(0, horizon - 60, w, 62);
  }

  /** Earth in the middle of the orbit rings, planets riding them (OrbitView.tsx). */
  private system(ctx: C2, v: SkyView, horizon: number) {
    const space = horizon - v.top;
    const R = Math.max(60, Math.min(v.w * 0.36, space * 0.78, 260));
    const cx = v.w * 0.5 + v.shift * 0.5;
    const cy = v.top + space * 0.5;
    const t = v.reduced ? 0 : v.t;
    glow(ctx, cx, cy, R * 1.1, R * 0.72, N.violet, 0.3, SLANT, N.cyan);
    const ring = (r: number, solid: boolean) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * 0.5, SLANT, 0, TAU);
      ctx.setLineDash(solid ? [] : [3, 6]);
      ctx.strokeStyle = solid ? 'rgba(63,217,154,.45)' : N.line2;
      ctx.lineWidth = solid ? 1.2 : 1;
      ctx.stroke();
      ctx.setLineDash([]);
    };
    ring(R, false);
    ring(R * 0.62, true);
    const at = (p: Rider) => {
      const a = ((p.start + p.speed * t) * Math.PI) / 180;
      const x0 = Math.cos(a) * R * p.r;
      const y0 = Math.sin(a) * R * p.r * 0.5;
      const k = (Math.sin(a) + 1) / 2;
      return { x: cx + x0 * Math.cos(SLANT) - y0 * Math.sin(SLANT), y: cy + x0 * Math.sin(SLANT) + y0 * Math.cos(SLANT), s: 0.62 + 0.38 * k, o: 0.72 + 0.28 * k, front: Math.sin(a) > 0 };
    };
    const riders = RIDERS.filter((p) => !p.sight || v.sights.has(p.sight)).map((p) => ({ p, q: at(p) }));
    const ride = (front: boolean) => {
      for (const { p, q } of riders) {
        if (q.front !== front) continue;
        ctx.globalAlpha = q.o;
        planet(ctx, q.x, q.y, Math.max(5, R * p.size * q.s), p.color, p.st, t);
        ctx.globalAlpha = 1;
      }
    };
    ride(false);
    const er = Math.max(18, Math.min(48, R * 0.24));
    planet(ctx, cx, cy, er, '#5CC2F2', { look: 'swirl', aura: true, turn: !v.reduced }, t);
    if (v.sights.has('phases')) this.phase(ctx, cx, cy, er, v.wall);
    this.earth = { x: cx, y: cy, r: er };
    ride(true);
  }

  /** Earth's phase from the Moon: the opposite of the Moon's phase seen from Earth. */
  private phase(ctx: C2, x: number, y: number, r: number, wall: number) {
    const days = wall / 86400000 - 10957.75; // days since the new Moon of 2000-01-06
    const p = (((days / 29.530588 + 0.5) % 1) + 1) % 1;
    const c = Math.cos(p * TAU);
    const waxing = p < 0.5;
    ctx.beginPath();
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const yy = -r + (2 * r * i) / steps;
      const half = Math.sqrt(Math.max(0, r * r - yy * yy));
      ctx.lineTo(x + (waxing ? -half : half), y + yy);
    }
    for (let i = steps; i >= 0; i--) {
      const yy = -r + (2 * r * i) / steps;
      const half = Math.sqrt(Math.max(0, r * r - yy * yy));
      ctx.lineTo(x + (waxing ? c * half : -c * half), y + yy);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(5,6,15,.72)';
    ctx.fill();
  }

  private shooting(ctx: C2, v: SkyView, dt: number) {
    if (!this.shoot) {
      this.nextShoot -= dt;
      if (this.nextShoot > 0) return;
      this.nextShoot = 6 + Math.random() * 10;
      const left = Math.random() < 0.5;
      const sp = v.w * (0.9 + Math.random() * 0.5);
      this.shoot = { x: left ? v.w * (0.05 + Math.random() * 0.4) : v.w * (0.55 + Math.random() * 0.4), y: v.top + Math.random() * Math.max(30, (v.horizon - v.top) * 0.4), vx: (left ? 1 : -1) * sp, vy: sp * 0.32, age: 0 };
    }
    const s = this.shoot;
    s.age += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const k = s.age / 0.7;
    if (k >= 1) {
      this.shoot = null;
      return;
    }
    const a = Math.sin(k * Math.PI);
    const g = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 0.12, s.y - s.vy * 0.12);
    g.addColorStop(0, rgba('#FFFFFF', a));
    g.addColorStop(1, rgba(N.accent, 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.12, s.y - s.vy * 0.12);
    ctx.stroke();
    glow(ctx, s.x, s.y, 6, 6, '#FFFFFF', a);
  }

  /** A neat line of satellites crossing every 45 seconds. */
  private satellites(ctx: C2, v: SkyView) {
    const p = (v.t % 45) / 22;
    if (p > 1) return;
    const y0 = v.top + 18;
    for (let i = 0; i < 9; i++) {
      const u = p - i * 0.025;
      if (u < 0 || u > 1) continue;
      const x = -20 + (v.w + 40) * u;
      const y = y0 + (v.horizon - v.top) * 0.35 * u;
      const a = Math.sin(u * Math.PI) * 0.9;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#FFFFFF';
      disc(ctx, x, y, 1.1);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  /** A slow comet crossing every two minutes, its tail pointing away from Earth. */
  private comet(ctx: C2, v: SkyView) {
    const p = ((v.reduced ? 20 : v.t) % 120) / 60;
    if (p > 1) return;
    const x = v.w * (1.05 - 1.1 * p) + v.shift * 0.2;
    const y = v.top + 26 + Math.sin(p * Math.PI) * 30;
    const dx = x - this.earth.x;
    const dy = y - this.earth.y;
    const d = Math.hypot(dx, dy) || 1;
    const len = 80;
    const a = Math.sin(p * Math.PI);
    const tx = x + (dx / d) * len;
    const ty = y + (dy / d) * len;
    const g = ctx.createLinearGradient(x, y, tx, ty);
    g.addColorStop(0, rgba(N.cyan, 0.7 * a));
    g.addColorStop(1, rgba(N.violet, 0));
    ctx.strokeStyle = g;
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba('#FFFFFF', 0.6 * a);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (dx / d) * len * 0.5, y + (dy / d) * len * 0.5);
    ctx.stroke();
    glow(ctx, x, y, 12, 12, N.cyan, a);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#FFFFFF';
    disc(ctx, x, y, 2.4);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /** The space station: one more piece for every colony level from 6 to 11. */
  private station(ctx: C2, v: SkyView) {
    const n = Math.max(1, stationPieces(v.level));
    const x = v.w * 0.16 + v.shift * 0.35;
    const y = v.top + Math.max(26, (v.horizon - v.top) * 0.22) + (v.reduced ? 0 : Math.sin(v.t * 0.3) * 3);
    const k = Math.max(0.7, Math.min(1.2, v.w / 420));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.rotate(v.reduced ? 0 : Math.sin(v.t * 0.1) * 0.08);
    glow(ctx, 0, 0, 34, 20, N.accent, 0.18);
    // 1: core module
    rr(ctx, -9, -4, 18, 8, 3);
    litFill(ctx, 'copy', -9, -4, 9, 4, 0.8);
    // 2: solar wings
    if (n >= 2)
      for (const sd of [-1, 1]) {
        rr(ctx, sd > 0 ? 11 : -23, -6, 12, 12, 2);
        litFill(ctx, 'people', sd > 0 ? 11 : -23, -6, sd > 0 ? 23 : -11, 6, 0.6);
      }
    // 3: a ring
    if (n >= 3) {
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 5, -0.2, 0, TAU);
      ctx.strokeStyle = rgba(N.violet, 0.9);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    // 4: a dock with a tiny ship
    if (n >= 4) {
      rr(ctx, -3, 4, 6, 7, 2);
      litFill(ctx, 'add', -3, 4, 3, 11, 0.6);
    }
    // 5: an antenna with a blinking light
    if (n >= 5) {
      ctx.strokeStyle = N.muted;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(0, -13);
      ctx.stroke();
      glow(ctx, 0, -14, 5, 5, N.cyan, 0.5 + 0.5 * Math.sin(v.t * 3));
    }
    // 6: a second set of wings
    if (n >= 6)
      for (const sd of [-1, 1]) {
        rr(ctx, sd > 0 ? 25 : -35, -4, 10, 8, 2);
        litFill(ctx, 'people', sd > 0 ? 25 : -35, -4, sd > 0 ? 35 : -25, 4, 0.6);
      }
    ctx.restore();
  }
}
