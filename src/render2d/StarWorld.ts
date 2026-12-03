/**
 * Astro Colony's world, in 2D: the Star System look. A violet sky with Earth in the middle of
 * Astro orbit rings, the Moon's curved horizon, and the base on a gently tilted grid of tiles.
 * Zones around the base start misty and open with a ribbon. The camera pans and zooms; the home
 * button brings it back. Everything is drawn on one Canvas 2D each frame.
 */
import { BALANCE } from '../config/balance';
import { CREW } from '../config/crew';
import { ZONES, zoneDef } from '../config/zones';
import { upgradePrice } from '../core/economy';
import { isBusy, readyCount, solarCap } from '../core/rules';
import type { GameState, ModuleState } from '../core/state';
import { skyOpen, tileOpen, zoneNeeds, zoneOpen } from '../core/zones';
import type { IconName } from '../ui/icons';
import type { ScreenPos, Snapshot, WorldHandlers, WorldView } from '../render/view';
import * as art from './art';
import { Fx } from './fx';
import { FONT, N, TAU, drawIcon, glow, rgba, rng, rr, type C2 } from './kit';
import { Sky } from './sky';
import { SKY_SIGHTS } from '../config/sky';

/** How flat the ground looks: rows are this much shorter than columns. */
const TILT = 0.62;
/** The world row where the Moon's horizon sits. */
const HORIZON = -3.2;
const DROP_FALL_MS = 6000;
const JOB_COLOR: Record<string, string> = { botanist: '#3FD99A', engineer: '#F4C468', pilot: '#5CC2F2' };

const ease = {
  outBack: (k: number) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2,
  outElastic: (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : 2 ** (-10 * k) * Math.sin(((k * 10 - 0.75) * TAU) / 3) + 1),
  inOutSine: (k: number) => -(Math.cos(Math.PI * k) - 1) / 2,
  outCubic: (k: number) => 1 - (1 - k) ** 3,
};

interface Cam {
  x: number;
  y: number;
  z: number;
}

interface ModView {
  building: boolean | null;
  level: number;
  appearAt: number;
  appearKind: 'drop' | 'done' | 'level' | null;
  bubbleKey: string;
  bubbleAt: number;
  steamT: number;
}

interface Walker {
  id: string;
  color: string;
  i: number;
  x: number;
  y: number;
  path: { x: number; y: number }[];
  wait: number;
  step: number;
  face: number;
  waveT: number;
  hopT: number;
  dustT: number;
  leg: number;
  sx: number;
  sy: number;
  shown: boolean;
}

interface Rover {
  zone: string;
  t: number;
  x: number;
  y: number;
  face: number;
}

export class StarWorld implements WorldView {
  readonly canvas: HTMLCanvasElement;
  private ctx: C2;
  private dpr = 1;
  private w = 1;
  private h = 1;
  private topUI = 62;
  private bottomUI = 84;
  private reduced: boolean;
  private handlers: WorldHandlers;
  private fx = new Fx();
  private sky = new Sky();
  private cam: Cam = { x: 2.5, y: 1, z: 60 };
  private goal: Cam = { x: 2.5, y: 1, z: 60 };
  private homeCam: Cam = { x: 2.5, y: 1, z: 60 };
  private beforeFocus: Cam | null = null;
  private time = 0;
  private state: GameState | null = null;
  private now = 0;
  private placing = false;
  private mods = new Map<string, ModView>();
  private pops = new Map<string, number>();
  private jobLengths = new Map<string, number>();
  private walkers: Walker[] = [];
  private rovers: Rover[] = [];
  private rocketStatus: string | null = null;
  private landedAt = -10;
  private liftAt = -10;
  private exhaustT = 0;
  private rocketAt: { x: number; y: number; s: number } | null = null;
  private pods = new Map<string, { landed: boolean | null; landedAt: number }>();
  private zoneOpenedAt = new Map<string, number>();
  private craters: { x: number; y: number; r: number }[] = [];
  private pointers = new Map<number, { x: number; y: number }>();
  private drag: { x: number; y: number; moved: boolean; cam: Cam } | null = null;
  private pinch: { d: number; z: number } | null = null;
  private thumbs = new Map<string, string>();

  constructor(container: HTMLElement, reduced: boolean, handlers: WorldHandlers) {
    this.reduced = reduced;
    this.fx.reduced = reduced;
    this.handlers = handlers;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Your Moon colony under a violet sky, with Earth among the orbit rings');
    container.append(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;
    this.makeCraters();
    CREW.forEach((c, i) => this.walkers.push({ id: c.id, color: art.CREW_COLORS[i % art.CREW_COLORS.length], i, x: 0, y: 0, path: [], wait: 1 + i, step: 0, face: 1, waveT: 0, hopT: 0, dustT: 0, leg: i % 3, sx: 0, sy: 0, shown: false }));
    this.listen();
  }

  // ---------- size and camera ----------

  setReducedMotion(r: boolean) {
    this.reduced = r;
    this.fx.reduced = r;
  }

  resizeCanvas(w: number, h: number) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }

  resize(w: number, h: number, safeTop: number, safeBottom: number) {
    const first = this.w <= 1;
    const wasHome = this.atHome();
    this.w = w;
    this.h = h;
    this.topUI = 62 + safeTop;
    this.bottomUI = 84 + safeBottom;
    if (this.canvas.width !== Math.round(w * this.dpr)) this.resizeCanvas(w, h);
    const stage = h - this.topUI - this.bottomUI;
    const portrait = h >= w;
    const skyPart = portrait ? 0.3 : 0.26;
    // Fit the 5 x 5 core plus a little room, with sky above for Earth and the orbit rings.
    const z = Math.max(30, Math.min((w - 24) / 5.6, ((1 - skyPart - 0.06) * stage) / ((5 - HORIZON) * TILT), 150));
    const cy = this.topUI + stage / 2;
    const yh = this.topUI + skyPart * stage;
    this.homeCam = { x: 2.5, y: HORIZON - (yh - cy) / (z * TILT), z };
    if (first || wasHome) {
      this.cam = { ...this.homeCam };
      this.goal = { ...this.homeCam };
    } else {
      this.goal = this.clamp({ ...this.goal });
      this.cam = { ...this.goal };
    }
    this.sky.resize(w, h);
    this.fx.clear();
  }

  private get cx() {
    return this.w / 2;
  }
  private get cy() {
    return this.topUI + (this.h - this.topUI - this.bottomUI) / 2;
  }

  /** World spot (col, row) to screen pixels. */
  private P(x: number, y: number, c: Cam = this.cam) {
    return { X: this.cx + (x - c.x) * c.z, Y: this.cy + (y - c.y) * c.z * TILT };
  }

  private unP(X: number, Y: number, c: Cam = this.cam) {
    return { x: c.x + (X - this.cx) / c.z, y: c.y + (Y - this.cy) / (c.z * TILT) };
  }

  private clamp(c: Cam): Cam {
    const z0 = this.homeCam.z;
    c.z = Math.max(z0 * 0.55, Math.min(z0 * 2.2, c.z));
    c.x = Math.max(-3.5, Math.min(8.5, c.x));
    c.y = Math.max(this.homeCam.y - 1.5, Math.min(7.5, c.y));
    return c;
  }

  /** Back to the whole base. */
  home() {
    this.beforeFocus = null;
    this.goal = { ...this.homeCam };
  }

  atHome() {
    const a = this.goal;
    const b = this.homeCam;
    return Math.abs(a.x - b.x) < 0.25 && Math.abs(a.y - b.y) < 0.25 && Math.abs(a.z / b.z - 1) < 0.08;
  }

  focus(moduleId: string | null) {
    if (!moduleId) {
      if (this.beforeFocus) this.goal = { ...this.beforeFocus };
      this.beforeFocus = null;
      return;
    }
    const m = this.state?.modules.find((x) => x.id === moduleId);
    if (!m) return;
    if (!this.beforeFocus) this.beforeFocus = { ...this.goal };
    const z = Math.max(this.goal.z, this.homeCam.z * 1.25);
    // Put the building in the upper third, above the open panel.
    const want = this.topUI + (this.h - this.topUI) * 0.16;
    const x = m.col + m.width / 2;
    const y = m.row + 0.5 - (want - this.cy) / (z * TILT);
    this.goal = this.clamp({ x, y, z });
  }

  private zoomAt(X: number, Y: number, z: number) {
    const w = this.unP(X, Y);
    const c = { x: 0, y: 0, z };
    this.clamp(c);
    c.x = w.x - (X - this.cx) / c.z;
    c.y = w.y - (Y - this.cy) / (c.z * TILT);
    this.goal = this.clamp(c);
    this.cam = { ...this.goal };
    this.beforeFocus = null;
  }

  // ---------- input ----------

  private listen() {
    const cv = this.canvas;
    const pos = (e: PointerEvent | WheelEvent) => {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    cv.addEventListener('pointerdown', (e) => {
      const p = pos(e);
      this.pointers.set(e.pointerId, p);
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {
        /* not needed */
      }
      if (this.pointers.size === 1) this.drag = { ...p, moved: false, cam: { ...this.cam } };
      else if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: this.cam.z };
        if (this.drag) this.drag.moved = true;
      }
    });
    cv.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      const p = pos(e);
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size >= 2 && this.pinch) {
        const [a, b] = [...this.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        this.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, (this.pinch.z * d) / this.pinch.d);
        return;
      }
      const d = this.drag;
      if (!d) return;
      if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) > 8) d.moved = true;
      if (d.moved && !this.placing) {
        const c = { x: d.cam.x - (p.x - d.x) / this.cam.z, y: d.cam.y - (p.y - d.y) / (this.cam.z * TILT), z: this.cam.z };
        this.goal = this.clamp(c);
        this.cam = { ...this.goal };
        this.beforeFocus = null;
      }
    });
    const up = (e: PointerEvent) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.pinch = null;
      const d = this.drag;
      if (this.pointers.size === 0) {
        this.drag = null;
        if (d && !d.moved && e.type === 'pointerup') {
          const p = pos(e);
          this.tap(p.x, p.y);
        }
      } else if (d) d.moved = true;
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const p = pos(e);
        this.zoomAt(p.x, p.y, this.cam.z * Math.exp(-e.deltaY * 0.0015));
      },
      { passive: false },
    );
  }

  private tap(X: number, Y: number) {
    const st = this.state;
    if (!st) return;
    const s = this.cam.z;
    if (this.placing) {
      const w = this.unP(X, Y);
      this.handlers.onPlace(Math.floor(w.x), Math.floor(w.y));
      return;
    }
    const r = this.rocketAt;
    if (st.rocket.status === 'flying' && r && Math.hypot(X - r.x, Y - (r.y - r.s * 0.4)) < Math.max(28, r.s * 0.7)) {
      this.handlers.onRocketInFlight();
      return;
    }
    const e = this.sky.earth;
    if (Y < this.horizonY() && Math.hypot(X - e.x, Y - e.y) < e.r * 1.4 + 8) {
      this.handlers.onEarth();
      return;
    }
    // The pad, a landed rocket and supply pods
    const pad = BALANCE.grid.pad;
    const pp = this.P(pad.col + 0.5, pad.row + 0.5);
    if (Math.abs(X - (pp.X - s * 0.2)) < s * 0.75 && Y > pp.Y - s * 1.6 && Y < pp.Y + s * TILT * 0.6) {
      this.handlers.onPad();
      return;
    }
    // Crew: a generous touch target
    let best: Walker | null = null;
    let bestD = Math.max(18, s * 0.3);
    for (const c of this.walkers) {
      if (!c.shown) continue;
      const d = Math.hypot(X - c.sx, Y - (c.sy - s * 0.2));
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (best) {
      this.handlers.onCrew(best.id);
      return;
    }
    // Buildings: front rows first; each covers its footprint and the space above it
    const mods = [...st.modules].sort((a, b) => b.row - a.row);
    for (const m of mods) {
      const a = this.P(m.col, m.row + 1);
      const b = this.P(m.col + m.width, m.row);
      if (X > a.X && X < b.X && Y < a.Y && Y > b.Y - s * 0.85) {
        this.pop(m.id);
        this.handlers.onModule(m.id);
        return;
      }
    }
    const w = this.unP(X, Y);
    const col = Math.floor(w.x);
    const row = Math.floor(w.y);
    for (const z of ZONES) {
      const t = z.tiles;
      if (col >= t.col && col < t.col + t.w && row >= t.row && row < t.row + t.h) {
        if (!zoneOpen(st, z.id)) {
          this.handlers.onZone(z.id);
          return;
        }
      }
    }
    if (tileOpen(st, col, row)) this.handlers.onEmptyTile(col, row);
  }

  // ---------- the frame ----------

  update(state: GameState, now: number, dtMs: number) {
    const dt = Math.min(0.1, dtMs / 1000);
    this.state = state;
    this.now = now;
    this.time += dt;
    // Glide the camera toward where it wants to be.
    const k = this.reduced ? 1 : 1 - Math.exp(-dt * 7);
    this.cam.x += (this.goal.x - this.cam.x) * k;
    this.cam.y += (this.goal.y - this.cam.y) * k;
    this.cam.z += (this.goal.z - this.cam.z) * k;
    this.fx.update(dt);
    this.draw(state, now, dt, false);
  }

  private night() {
    const d = new Date(this.now || Date.now());
    const hr = d.getHours() + d.getMinutes() / 60;
    if (hr >= 19 || hr < 6) return 1;
    if (hr >= 17) return (hr - 17) / 2;
    if (hr < 8) return 1 - (hr - 6) / 2;
    return 0;
  }

  private horizonY() {
    return this.P(0, HORIZON).Y;
  }

  private draw(state: GameState, now: number, dt: number, photo: boolean) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const L: art.Light = { night: this.night(), t: this.reduced ? 0 : this.time };
    const hy = this.horizonY();
    const sights = new Set(SKY_SIGHTS.filter((x) => skyOpen(state, x.id)).map((x) => x.id));
    this.sky.draw(ctx, { w: this.w, top: this.topUI * 0.6, horizon: hy, shift: (this.homeCam.x - this.cam.x) * 6, t: this.time, reduced: this.reduced, level: state.level, sights, wall: now }, photo ? 0 : dt);
    this.ground(ctx, hy, L);
    this.zones(ctx, state);
    this.paths(ctx, state);
    if (this.placing) this.placingMarks(ctx, state);
    this.objects(ctx, state, now, dt, L);
    this.fx.draw(ctx, (x, y) => this.P(x, y), this.cam.z);
    this.lockChips(ctx, state);
  }

  // ---------- ground, craters and tiles ----------

  private makeCraters() {
    const r = rng(41);
    for (let i = 0; i < 70; i++) {
      const x = -7 + r() * 19;
      const y = HORIZON + 0.4 + r() * 13;
      const rad = 0.12 + r() * r() * 0.6;
      const inCore = x > -0.4 && x < 5.4 && y > -0.4 && y < 5.4;
      const inZone = ZONES.some((z) => x > z.tiles.col - 0.3 && x < z.tiles.col + z.tiles.w + 0.3 && y > z.tiles.row - 0.3 && y < z.tiles.row + z.tiles.h + 0.3);
      if (!inCore && !inZone) this.craters.push({ x, y, r: rad });
    }
  }

  private ground(ctx: C2, hy: number, L: art.Light) {
    const w = this.w;
    const bend = Math.min(26, w * 0.04);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-10, hy + bend);
    ctx.quadraticCurveTo(w / 2, hy - bend, w + 10, hy + bend);
    ctx.lineTo(w + 10, this.h + 10);
    ctx.lineTo(-10, this.h + 10);
    ctx.closePath();
    const top = Math.max(-200, hy - bend);
    const g = ctx.createLinearGradient(0, top, 0, Math.max(top + 1, this.h));
    g.addColorStop(0, N.surface2);
    g.addColorStop(0.25, N.surface);
    g.addColorStop(0.7, N.panel);
    g.addColorStop(1, N.app);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    glow(ctx, w * 0.2, hy + 30, w * 0.6, 80, '#FFFFFF', 0.05 * (1 - L.night * 0.6));
    glow(ctx, w * 0.8, hy + 60, w * 0.5, 90, N.violet, 0.1);
    // Craters
    const z = this.cam.z;
    for (const c of this.craters) {
      const p = this.P(c.x, c.y);
      const rx = c.r * z;
      if (p.X < -rx || p.X > w + rx || p.Y < hy - rx || p.Y > this.h + rx) continue;
      ctx.beginPath();
      ctx.ellipse(p.X, p.Y, rx, rx * TILT, 0, 0, TAU);
      ctx.fillStyle = rgba(N.bg, 0.25);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(p.X, p.Y, rx, rx * TILT, 0, Math.PI * 0.05, Math.PI * 0.95);
      ctx.strokeStyle = rgba(N.accent, 0.16);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
    // The lit rim of the Moon
    ctx.beginPath();
    ctx.moveTo(-10, hy + bend);
    ctx.quadraticCurveTo(w / 2, hy - bend, w + 10, hy + bend);
    ctx.strokeStyle = rgba(N.accent, 0.55);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  private tileRect(col: number, row: number, inset = 0.06) {
    const a = this.P(col + inset, row + inset);
    const b = this.P(col + 1 - inset, row + 1 - inset);
    return { x: a.X, y: a.Y, w: b.X - a.X, h: b.Y - a.Y };
  }

  private tileFloor(ctx: C2, col: number, row: number, a: number) {
    const r = this.tileRect(col, row);
    if (r.x > this.w || r.x + r.w < 0 || r.y > this.h || r.y + r.h < 0) return;
    rr(ctx, r.x, r.y, r.w, r.h, Math.min(8, r.w * 0.14));
    ctx.fillStyle = rgba(N.surface2, 0.45 * a);
    ctx.fill();
    ctx.strokeStyle = rgba(N.accent, 0.13 * a);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  private zoneRect(id: string) {
    const t = zoneDef(id)!.tiles;
    const a = this.P(t.col, t.row);
    const b = this.P(t.col + t.w, t.row + t.h);
    return { x: a.X, y: a.Y, w: b.X - a.X, h: b.Y - a.Y };
  }

  private zones(ctx: C2, state: GameState) {
    // The core 5 x 5
    for (let r = 0; r < BALANCE.grid.rows; r++) for (let c = 0; c < BALANCE.grid.cols; c++) this.tileFloor(ctx, c, r, 1);
    for (const z of ZONES) {
      const open = zoneOpen(state, z.id);
      const R = this.zoneRect(z.id);
      if (R.x > this.w || R.x + R.w < 0 || R.y > this.h || R.y + R.h < 0) continue;
      const since = this.time - (this.zoneOpenedAt.get(z.id) ?? -10);
      const mist = open ? Math.max(0, 1 - since / 1.6) : 1;
      if (open) {
        for (let r = 0; r < z.tiles.h; r++) for (let c = 0; c < z.tiles.w; c++) this.tileFloor(ctx, z.tiles.col + c, z.tiles.row + r, 1 - mist);
      }
      // The zone's edge, dashed like an orbit ring
      rr(ctx, R.x - 3, R.y - 3, R.w + 6, R.h + 6, 12);
      ctx.setLineDash([4, 7]);
      ctx.strokeStyle = open ? rgba(N.free, 0.3) : rgba(N.accent, 0.35);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.setLineDash([]);
      if (mist > 0) {
        ctx.save();
        rr(ctx, R.x - 3, R.y - 3, R.w + 6, R.h + 6, 12);
        ctx.clip();
        ctx.globalAlpha = mist;
        ctx.fillStyle = rgba(N.surface2, 0.35);
        ctx.fillRect(R.x - 3, R.y - 3, R.w + 6, R.h + 6);
        const drift = this.reduced ? 0 : this.time * 0.15;
        for (let i = 0; i < 5; i++) {
          const u = (i * 0.23 + drift * (0.4 + i * 0.07)) % 1;
          glow(ctx, R.x + R.w * u, R.y + R.h * (0.2 + 0.6 * ((i * 0.37) % 1)), R.w * 0.32, R.h * 0.4, i % 2 ? '#FFFFFF' : N.violet, 0.12);
        }
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      // A small sign on open zones
      if (open && mist < 0.5) {
        const s = Math.max(10, Math.min(13, this.cam.z * 0.17));
        ctx.font = `600 ${s}px ${FONT}`;
        const tw = ctx.measureText(z.name).width;
        const x = R.x + 6;
        const y = R.y + 6;
        rr(ctx, x, y, tw + s * 2.4, s + 8, (s + 8) / 2);
        ctx.fillStyle = rgba(N.panel, 0.8);
        ctx.fill();
        ctx.strokeStyle = rgba(N.free, 0.4);
        ctx.lineWidth = 1;
        ctx.stroke();
        drawIcon(ctx, z.icon as IconName, x + s * 0.95, y + (s + 8) / 2, s * 1.1, N.free, 0.2, 1.6);
        ctx.fillStyle = N.ink;
        ctx.textBaseline = 'middle';
        ctx.fillText(z.name, x + s * 1.9, y + (s + 8) / 2 + 0.5);
      }
    }
  }

  /** Lock chips on misty zones: what each one needs. Drawn on top. */
  private lockChips(ctx: C2, state: GameState) {
    for (const z of ZONES) {
      if (zoneOpen(state, z.id)) continue;
      const R = this.zoneRect(z.id);
      const x = R.x + R.w / 2;
      const y = R.y + R.h / 2;
      if (x < -80 || x > this.w + 80 || y < this.horizonY() || y > this.h - this.bottomUI + 30) continue;
      const ready = zoneNeeds(state, z.id) === null;
      const fs = Math.max(10, Math.min(13, this.cam.z * 0.18));
      const line1 = z.name;
      const line2 = ready ? 'Ready to open' : `Level ${z.level} · ${z.credits} credits`;
      ctx.font = `700 ${fs}px ${FONT}`;
      const w1 = ctx.measureText(line1).width;
      ctx.font = `500 ${fs * 0.9}px ${FONT}`;
      const w2 = ctx.measureText(line2).width;
      const bw = Math.max(w1, w2) + fs * 3.4;
      const bh = fs * 3;
      const bx = x - bw / 2;
      const by = y - bh / 2;
      if (ready) glow(ctx, x, y, bw * 0.8, bh * 1.4, N.free, 0.3 + (this.reduced ? 0 : 0.12 * Math.sin(this.time * 3)));
      rr(ctx, bx, by, bw, bh, bh / 2);
      ctx.fillStyle = rgba(N.panel, 0.9);
      ctx.fill();
      ctx.strokeStyle = ready ? N.free : rgba(N.accent, 0.5);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      drawIcon(ctx, ready ? (z.icon as IconName) : 'lock', bx + fs * 1.5, y, fs * 1.4, ready ? N.free : N.accent, 0.2, 1.7);
      ctx.textBaseline = 'middle';
      ctx.fillStyle = N.ink;
      ctx.font = `700 ${fs}px ${FONT}`;
      ctx.fillText(line1, bx + fs * 2.7, y - fs * 0.55);
      ctx.fillStyle = ready ? N.free : N.muted;
      ctx.font = `500 ${fs * 0.9}px ${FONT}`;
      ctx.fillText(line2, bx + fs * 2.7, y + fs * 0.65);
    }
  }

  /** Dashed walking paths from the habitat to each crew member's workplace. */
  private paths(ctx: C2, state: GameState) {
    const hab = state.modules.find((m) => m.kind === 'habitat');
    if (!hab) return;
    const h0 = { x: hab.col + hab.width / 2, y: hab.row + 0.97 };
    const done = new Set<string>();
    ctx.setLineDash([3, 6]);
    ctx.strokeStyle = rgba(N.accent, 0.32);
    ctx.lineWidth = 1.3;
    for (const c of state.crew) {
      if (!c.assigned || done.has(c.assigned)) continue;
      const m = state.modules.find((x) => x.id === c.assigned);
      if (!m || m.id === hab.id) continue;
      done.add(m.id);
      const t = { x: m.col + m.width / 2, y: m.row + 0.97 };
      const a = this.P(h0.x, h0.y);
      const b = this.P(t.x, h0.y);
      const e = this.P(t.x, t.y);
      ctx.beginPath();
      ctx.moveTo(a.X, a.Y);
      ctx.lineTo(b.X, b.Y);
      ctx.lineTo(e.X, e.Y);
      ctx.stroke();
    }
    // Roads to open zones, for the rovers
    for (const id of state.zones) {
      const z = zoneDef(id);
      if (!z) continue;
      const a = this.P(2.5, 2.5);
      const t = this.zoneMid(id);
      const b = this.P(t.x, t.y);
      ctx.strokeStyle = rgba(N.free, 0.22);
      ctx.beginPath();
      ctx.moveTo(a.X, a.Y);
      ctx.lineTo(b.X, b.Y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  private zoneMid(id: string) {
    const t = zoneDef(id)!.tiles;
    return { x: t.col + t.w / 2, y: t.row + t.h / 2 };
  }

  private placingMarks(ctx: C2, state: GameState) {
    const pulse = this.reduced ? 0.7 : 0.55 + 0.3 * Math.sin(this.time * 4);
    for (let r = -3; r < 8; r++) {
      for (let c = -4; c < 9; c++) {
        if (!tileOpen(state, c, r)) continue;
        const pad = BALANCE.grid.pad;
        if (c === pad.col && r === pad.row) continue;
        if (state.modules.some((m) => r === m.row && c >= m.col && c < m.col + m.width)) continue;
        const t = this.tileRect(c, r, 0.1);
        rr(ctx, t.x, t.y, t.w, t.h, Math.min(8, t.w * 0.14));
        ctx.fillStyle = rgba(N.free, 0.12 * pulse);
        ctx.fill();
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = rgba(N.free, 0.8 * pulse);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  // ---------- buildings, crew, rovers, rocket ----------

  private objects(ctx: C2, state: GameState, now: number, dt: number, L: art.Light) {
    type Item = { y: number; draw: () => void };
    const items: Item[] = [];
    const s = this.cam.z;
    const cap = solarCap(state);

    // Path lamps around the core and at the open zones
    const lamps: [number, number][] = [[-0.15, -0.15], [5.15, -0.15], [-0.15, 5.15], [5.15, 5.15], [2.5, 5.15], [-0.15, 2.5], [5.15, 2.5]];
    for (const id of state.zones) {
      const t = zoneDef(id)?.tiles;
      if (t) lamps.push([t.col - 0.1, t.row + t.h + 0.1], [t.col + t.w + 0.1, t.row + t.h + 0.1]);
    }
    for (const [x, y] of lamps) {
      const p = this.P(x, y);
      if (p.X < -40 || p.X > this.w + 40 || p.Y < -40 || p.Y > this.h + 60) continue;
      items.push({ y, draw: () => art.pathLamp(ctx, p.X, p.Y, s, L) });
    }

    if (skyOpen(state, 'observatory')) {
      const p = this.P(-1.4, -0.4);
      items.push({ y: -0.4, draw: () => art.observatory(ctx, p.X, p.Y, s, L) });
    }

    for (const m of state.modules) items.push({ y: m.row + 0.5, draw: () => this.module(ctx, m, state, now, dt, cap, L) });
    for (const [id] of this.mods) if (!state.modules.some((m) => m.id === id)) this.mods.delete(id);

    // Pad and parked rocket
    const pad = BALANCE.grid.pad;
    items.push({ y: pad.row + 0.5, draw: () => this.padAndRocket(ctx, state, now, L, false) });
    this.podItems(ctx, state, now, items);
    this.crewItems(ctx, state, dt, L, items);
    this.roverItems(ctx, state, now, dt, L, items);

    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    // The rocket in the sky goes over everything.
    this.padAndRocket(ctx, state, now, L, true);
  }

  private module(ctx: C2, m: ModuleState, state: GameState, now: number, dt: number, cap: number, L: art.Light) {
    const s = this.cam.z;
    const p = this.P(m.col + m.width / 2, m.row + 0.62);
    if (p.X < -s * 2 || p.X > this.w + s * 2 || p.Y < -s || p.Y > this.h + s * 1.5) return;
    let v = this.mods.get(m.id);
    if (!v) {
      v = { building: null, level: m.level, appearAt: -10, appearKind: null, bubbleKey: '', bubbleAt: -10, steamT: 0 };
      this.mods.set(m.id, v);
    }
    const building = m.buildingUntil !== null && now < m.buildingUntil;
    const wx = m.col + m.width / 2;
    const wy = m.row + 0.62;
    if (v.building === null) {
      if (building && this.time > 1) this.appear(v, 'drop');
    } else if (v.building && !building) {
      this.appear(v, 'done');
      this.fx.dust(wx, wy, 14, 0.8);
      this.fx.sparkle(wx, wy, 0.5, 18);
      this.fx.ring(wx, wy, 1.4, N.amber);
    }
    if (!building && v.level !== m.level && v.building !== null) {
      this.appear(v, 'level');
      this.fx.sparkle(wx, wy, 0.6, 22, [N.amber, N.cyan, '#FFFFFF', '#F07FB0']);
      this.fx.ring(wx, wy, 1.5, N.cyan);
    }
    v.building = building;
    v.level = m.level;

    // Bounces
    let sx = 1;
    let sy = 1;
    const age = this.time - v.appearAt;
    if (v.appearKind && age < 0.7) {
      const k = Math.min(1, age / (v.appearKind === 'drop' ? 0.5 : 0.6));
      if (v.appearKind === 'drop') {
        sy = ease.outBack(k);
        sx = 0.7 + 0.3 * ease.outBack(k);
      } else if (v.appearKind === 'done') {
        const e = ease.outElastic(k);
        sx = 0.75 + 0.25 * e;
        sy = 0.6 + 0.4 * e;
      } else {
        const sq = Math.sin(k * Math.PI * 2) * 0.12 * (1 - k);
        sx = 1 + sq;
        sy = 1 - sq;
      }
    } else v.appearKind = null;
    const pop = this.pops.get(m.id);
    if (pop !== undefined) {
      const k = Math.min(1, (this.time - pop) / 0.4);
      const sq = Math.sin(k * Math.PI * 2) * 0.09 * (1 - k);
      sx *= 1 + sq;
      sy *= 1 - sq;
      if (k >= 1) this.pops.delete(m.id);
    }
    if (!this.reduced) sy *= 1 + Math.sin(this.time * 1.6 + m.col + m.row * 2) * 0.006;

    ctx.save();
    ctx.translate(p.X, p.Y);
    ctx.scale(sx, Math.max(0.01, sy));
    ctx.translate(-p.X, -p.Y);
    const tier = Math.max(1, Math.min(3, m.level));
    if (building) art.construction(ctx, p.X, p.Y, s, m.width, L.t);
    else if (m.kind === 'habitat') art.habitat(ctx, p.X, p.Y, s, tier, L);
    else if (m.kind === 'greenhouse')
      art.greenhouse(ctx, p.X, p.Y, s, m.width, tier, m.plots.map((q) => ({ crop: q.crop, progress: plotProgress(q, now), ready: q.crop !== null && now >= q.readyAt })), L);
    else if (m.kind === 'solar') art.solar(ctx, p.X, p.Y, s, m.width, tier, cap > 0 ? state.solarBank / cap : 0, L);
    else if (m.kind === 'galley') art.galley(ctx, p.X, p.Y, s, tier, !!m.cooking && now < m.cooking.readyAt, L);
    ctx.restore();

    // Steam from a cooking galley
    if (m.kind === 'galley' && m.cooking && now < m.cooking.readyAt && !this.reduced) {
      v.steamT -= dt;
      if (v.steamT <= 0) {
        v.steamT = 0.5;
        this.fx.steam(wx + 0.18, wy - 0.05, 0.75);
      }
    }

    if (isBusy(m, now)) {
      const until = (building ? m.buildingUntil : m.upgradingUntil)!;
      const total = this.busyTotal(state, m, building);
      art.progress(ctx, p.X, p.Y + s * 0.12, s, total > 0 ? 1 - (until - now) / total : 1);
    }

    const b = bubbleFor(m, now, state, cap);
    const key = b ? b.icon : '';
    if (key !== v.bubbleKey) {
      v.bubbleKey = key;
      v.bubbleAt = this.time;
    }
    if (b) {
      const k = Math.min(1, (this.time - v.bubbleAt) / 0.45);
      const sc = this.reduced ? 1 : Math.max(0.01, ease.outBack(k));
      const by = p.Y - s * 1.05 + this.bob(m.col + m.row);
      ctx.save();
      ctx.translate(p.X, by);
      ctx.scale(sc, sc);
      art.bubble(ctx, 0, 0, s, b.icon, b.color, L.t);
      ctx.restore();
    }
  }

  private appear(v: ModView, kind: 'drop' | 'done' | 'level') {
    if (this.reduced) return;
    v.appearAt = this.time;
    v.appearKind = kind;
  }

  private bob(phase = 0) {
    return this.reduced ? 0 : Math.sin(this.time * 3 + phase) * 3;
  }

  private busyTotal(state: GameState, m: ModuleState, building: boolean): number {
    const until = (building ? m.buildingUntil : m.upgradingUntil)!;
    const id = `${m.id}:${building ? 'b' : 'u'}:${until}`;
    let t = this.jobLengths.get(id);
    if (t === undefined) {
      if (building) {
        const n = state.modules.filter((x) => x.kind === m.kind).indexOf(m);
        const secs = BALANCE.modules[m.kind].buildSeconds;
        t = secs[Math.min(Math.max(0, n), secs.length - 1)] * 1000;
      } else t = (upgradePrice(m.level)?.seconds ?? 60) * 1000;
      t = Math.max(t, until - this.now);
      this.jobLengths.set(id, t);
    }
    return t;
  }

  private padAndRocket(ctx: C2, state: GameState, now: number, L: art.Light, sky: boolean) {
    const s = this.cam.z;
    const pad = BALANCE.grid.pad;
    const pp = this.P(pad.col + 0.5, pad.row + 0.55);
    const r = state.rocket;
    if (!sky) {
      if (this.rocketStatus === 'flying' && r.status === 'landed') {
        this.landedAt = this.time;
        this.fx.dust(pad.col + 0.5, pad.row + 0.55, 18, 1);
        this.fx.ring(pad.col + 0.5, pad.row + 0.55, 1.5, N.cyan);
      }
      this.rocketStatus = r.status;
      const glowK = Math.max(0, 1 - (this.time - this.landedAt) / 1.5);
      art.pad(ctx, pp.X, pp.Y, s, L, r.status === 'flying' ? 0.5 : glowK);
      if (glowK > 0) glow(ctx, pp.X, pp.Y, s * 1.2, s * 0.5, N.cyan, glowK * 0.6);
      // Lift-off after unloading
      const la = this.time - this.liftAt;
      if (la < 3.2 && !this.reduced) {
        const k = la / 3.2;
        const rise = k * k * s * 9;
        ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
        art.rocket(ctx, pp.X, pp.Y - rise, s, 1, L.t);
        ctx.globalAlpha = 1;
        if (Math.random() < 0.5) this.fx.dust(pad.col + 0.5, pad.row + 0.55, 2, 0.9);
        this.rocketAt = null;
        return;
      }
      if (r.status === 'landed' || r.status === 'loading') {
        const k = Math.min(1, (this.time - this.landedAt) / 0.5);
        const sq = this.reduced ? 0 : Math.sin(k * Math.PI) * 0.12 * (1 - k);
        ctx.save();
        ctx.translate(pp.X, pp.Y);
        ctx.scale(1 + sq, 1 - sq);
        art.rocket(ctx, 0, 0, s, 0, L.t);
        ctx.restore();
        this.rocketAt = { x: pp.X, y: pp.Y, s };
        if (r.status === 'landed') {
          const bk = Math.min(1, Math.max(0, (this.time - this.landedAt - 0.4) / 0.45));
          const sc = this.reduced ? 1 : Math.max(0.01, ease.outBack(bk));
          ctx.save();
          ctx.translate(pp.X, pp.Y - s * 1.35 + this.bob(2));
          ctx.scale(sc, sc);
          art.bubble(ctx, 0, 0, s, 'box', N.cyan, L.t);
          ctx.restore();
        }
      }
      return;
    }
    if (r.status !== 'flying') return;
    const total = Math.max(1, r.arrivesAt - r.launchedAt);
    const t = Math.max(0, Math.min(1, (now - r.launchedAt) / total));
    const f = this.flight(t, pp);
    let rot = 0;
    if (!f.descending) {
      const ahead = this.flight(Math.min(1, t + 0.01), pp);
      rot = Math.atan2(ahead.y - f.y, ahead.x - f.x) + Math.PI / 2;
    }
    const rs = s * f.scale;
    art.rocket(ctx, f.x, f.y, rs, this.reduced ? 0.6 : 0.7 + Math.random() * 0.3, L.t, rot);
    this.rocketAt = { x: f.x, y: f.y, s: rs };
    if (f.descending && f.u > 0.4) {
      glow(ctx, pp.X, pp.Y, s * 0.9 * f.u, s * 0.35 * f.u, N.cyan, 0.5 * f.u);
      if (!this.reduced) {
        this.exhaustT -= 1 / 60;
        if (this.exhaustT <= 0) {
          this.exhaustT = 0.08;
          this.fx.dust(pad.col + 0.5, pad.row + 0.55, 2, 0.8);
        }
      }
    }
  }

  /** From Earth in a wide lazy arc to above the pad, then straight down. */
  private flight(t: number, pp: { X: number; Y: number }) {
    const e = this.sky.earth;
    const s = this.cam.z;
    const hover = { x: pp.X, y: pp.Y - s * 2.6 };
    if (t < 0.9) {
      const u = ease.inOutSine(t / 0.9);
      const x0 = e.x;
      const y0 = e.y - e.r;
      const x1 = this.w * 0.18;
      const y1 = this.topUI * 0.5;
      const x2 = this.w * 0.15;
      const y2 = this.horizonY() * 0.95;
      const a = (1 - u) ** 3;
      const b = 3 * (1 - u) ** 2 * u;
      const c = 3 * (1 - u) * u * u;
      const d = u ** 3;
      return { x: a * x0 + b * x1 + c * x2 + d * hover.x, y: a * y0 + b * y1 + c * y2 + d * hover.y, scale: 0.28 + 0.42 * u, descending: false, u: 0 };
    }
    const u = ease.outCubic((t - 0.9) / 0.1);
    return { x: pp.X, y: hover.y + (pp.Y - hover.y) * u, scale: 0.7 + 0.3 * u, descending: true, u };
  }

  launchHome() {
    this.liftAt = this.time;
    const pad = BALANCE.grid.pad;
    this.fx.dust(pad.col + 0.5, pad.row + 0.55, 20, 1.1);
  }

  private podItems(ctx: C2, state: GameState, now: number, items: { y: number; draw: () => void }[]) {
    const s = this.cam.z;
    const pad = BALANCE.grid.pad;
    const seen = new Set<string>();
    state.pods.forEach((pod, i) => {
      seen.add(pod.id);
      let v = this.pods.get(pod.id);
      if (!v) {
        v = { landed: null, landedAt: -10 };
        this.pods.set(pod.id, v);
      }
      const landed = now >= pod.arrivesAt;
      const wx = pad.col + 0.1 - i * 0.28;
      const wy = pad.row + 0.92;
      if (v.landed === false && landed) {
        v.landedAt = this.time;
        this.fx.dust(wx, wy, 10, 0.6);
      }
      v.landed = landed;
      const home = this.P(wx, wy);
      const vv = v;
      items.push({
        y: wy,
        draw: () => {
          if (landed) {
            const k = Math.min(1, (this.time - vv.landedAt) / 0.45);
            const sq = this.reduced ? 0 : Math.sin(k * Math.PI) * 0.18 * (1 - k);
            ctx.save();
            ctx.translate(home.X, home.Y);
            ctx.scale(1 + sq, 1 - sq);
            art.pod(ctx, 0, 0, s, false, this.time);
            ctx.restore();
            art.bubble(ctx, home.X, home.Y - s * 0.7 + this.bob(4 + i), s * 0.8, 'box', N.cyan, this.time);
          } else {
            const left = pod.arrivesAt - now;
            if (left > DROP_FALL_MS) return;
            const u = 1 - left / DROP_FALL_MS;
            const y = -s + (home.Y + s) * u;
            const x = home.X + (this.reduced ? 0 : Math.sin(this.time * 2) * 4 * (1 - u));
            art.pod(ctx, x, y, s, true, this.time);
          }
        },
      });
    });
    for (const [id, v] of this.pods) {
      if (!seen.has(id)) {
        if (v.landed) this.fx.sparkle(pad.col, pad.row + 0.9, 0.3, 10);
        this.pods.delete(id);
      }
    }
  }

  // ---------- crew ----------

  private spotFor(state: GameState, c: Walker): { x: number; y: number } {
    const cs = state.crew.find((x) => x.id === c.id);
    const hab = state.modules.find((m) => m.kind === 'habitat');
    const work = cs?.assigned ? state.modules.find((m) => m.id === cs.assigned) : null;
    c.leg = (c.leg + 1) % 3;
    const front = (m: ModuleState) => ({ x: m.col + m.width / 2 + (Math.random() - 0.5) * 0.4 * m.width, y: m.row + 0.97 });
    if (c.leg === 0 && work) return front(work);
    if (c.leg === 1 && hab) return front(hab);
    // A wander: a free tile somewhere open
    const free: { x: number; y: number }[] = [];
    for (let r = -2; r < 7; r++)
      for (let col = -3; col < 8; col++) {
        if (!tileOpen(state, col, r)) continue;
        if (state.modules.some((m) => r === m.row && col >= m.col && col < m.col + m.width)) continue;
        free.push({ x: col + 0.5 + (Math.random() - 0.5) * 0.4, y: r + 0.6 + Math.random() * 0.3 });
      }
    return free.length ? free[Math.floor(Math.random() * free.length)] : { x: 2.5, y: 2.9 };
  }

  private crewItems(ctx: C2, state: GameState, dt: number, L: art.Light, items: { y: number; draw: () => void }[]) {
    const s = this.cam.z;
    for (const c of this.walkers) {
      const cs = state.crew.find((x) => x.id === c.id);
      c.shown = !!cs && !(cs.awayUntil > this.now);
      if (!cs || !c.shown) continue;
      if (c.x === 0 && c.y === 0) {
        const sp = this.spotFor(state, c);
        c.x = sp.x;
        c.y = sp.y;
      }
      const sleepy = cs.mood < BALANCE.crew.sleepy;
      const cheery = cs.mood >= BALANCE.crew.cheery;
      let walking = false;
      if (!this.reduced) {
        const next = c.path[0];
        if (!next || c.waveT > 0) {
          c.wait -= dt;
          if (c.wait <= 0 && c.waveT <= 0) {
            const t = this.spotFor(state, c);
            // L shaped: across first, then up or down
            c.path = [{ x: t.x, y: c.y }, t];
            c.wait = 2 + Math.random() * 5;
          }
        } else {
          const dx = next.x - c.x;
          const dy = next.y - c.y;
          const d = Math.hypot(dx, dy);
          if (d < 0.02) c.path.shift();
          else {
            walking = true;
            const sp = (sleepy ? 0.28 : cheery ? 0.6 : 0.45) * dt;
            const k = Math.min(1, sp / d);
            c.x += dx * k;
            c.y += dy * k;
            c.step += dt * (sleepy ? 5 : 9);
            if (Math.abs(dx) > 0.01) c.face = dx > 0 ? 1 : -1;
            c.dustT -= dt;
            if (c.dustT <= 0) {
              c.dustT = 0.45;
              this.fx.step(c.x, c.y);
            }
          }
        }
      }
      c.waveT = Math.max(0, c.waveT - dt);
      c.hopT = Math.max(0, c.hopT - dt);
      const p = this.P(c.x, c.y);
      c.sx = p.X;
      c.sy = p.Y;
      if (p.X < -40 || p.X > this.w + 40 || p.Y < -40 || p.Y > this.h + 40) continue;
      const hop = c.hopT > 0 ? Math.sin((1 - c.hopT / 0.45) * Math.PI) * s * 0.12 : 0;
      const wave = c.waveT > 0 ? Math.min(1, c.waveT / 0.3, (1.6 - c.waveT) / 0.2) : 0;
      const step = walking ? Math.sin(c.step) : 0;
      const prof = CREW.find((x) => x.id === c.id);
      const color = prof ? JOB_COLOR[prof.job] ?? c.color : c.color;
      items.push({
        y: c.y,
        draw: () => {
          art.crew(ctx, p.X, p.Y - hop, s, color, c.i, step, c.face, wave, L);
          if (c.waveT > 0.2) {
            const k = Math.min(1, (1.6 - c.waveT) / 0.3);
            const sc = (this.reduced ? 1 : Math.max(0.01, ease.outBack(k))) * 0.7;
            ctx.save();
            ctx.globalAlpha = Math.min(1, c.waveT / 0.3);
            ctx.translate(p.X, p.Y - s * 0.62 - hop);
            ctx.scale(sc, sc);
            art.bubble(ctx, 0, 0, s, 'heart', '#F07FB0', L.t);
            ctx.restore();
          } else if (sleepy) {
            const z = this.reduced ? 0 : (this.time * 0.6) % 1;
            ctx.globalAlpha = 0.85 * (1 - z);
            ctx.fillStyle = N.ink;
            ctx.font = `700 ${Math.max(9, s * 0.16)}px ${FONT}`;
            ctx.fillText('z', p.X + s * 0.12 + z * s * 0.1, p.Y - s * 0.45 - z * s * 0.2);
            ctx.globalAlpha = 1;
          }
        },
      });
    }
  }

  crewWave(id: string) {
    const c = this.walkers.find((x) => x.id === id);
    if (!c) return;
    c.waveT = 1.6;
    c.hopT = this.reduced ? 0 : 0.45;
    c.wait = Math.max(c.wait, 1.6);
    c.path = [];
    this.fx.sparkle(c.x, c.y, 0.5, 6, [N.amber, '#F07FB0', '#FFFFFF']);
  }

  // ---------- rovers ----------

  private roverItems(ctx: C2, state: GameState, now: number, dt: number, L: art.Light, items: { y: number; draw: () => void }[]) {
    const s = this.cam.z;
    // One rover per open zone, driving out and back along the road
    for (const id of state.zones.slice(0, 3)) {
      let rv = this.rovers.find((r) => r.zone === id);
      if (!rv) {
        rv = { zone: id, t: Math.random() * 10, x: 2.5, y: 2.5, face: 1 };
        this.rovers.push(rv);
      }
      if (!this.reduced) rv.t += dt;
      const cycle = 22;
      const ph = rv.t % cycle;
      let u: number;
      if (ph < 8) u = ease.inOutSine(ph / 8);
      else if (ph < 11) u = 1;
      else if (ph < 19) u = 1 - ease.inOutSine((ph - 11) / 8);
      else u = 0;
      const a = { x: 2.5, y: 5.35 };
      const b = this.zoneMid(id);
      const x = a.x + (b.x - a.x) * (0.15 + 0.7 * u);
      const y = a.y + (b.y - a.y) * (0.15 + 0.7 * u);
      if (Math.abs(x - rv.x) > 0.001) rv.face = x > rv.x ? 1 : -1;
      rv.x = x;
      rv.y = y;
      const p = this.P(x, y);
      const r = rv;
      items.push({ y, draw: () => art.rover(ctx, p.X, p.Y, s * 0.8, r.face, L.t, L) });
    }
    this.rovers = this.rovers.filter((r) => state.zones.includes(r.zone));
    // An expedition rover out near the horizon
    const ex = state.expeditions.find((e) => now >= e.startedAt && now < e.returnsAt);
    if (ex) {
      const p0 = (now - ex.startedAt) / Math.max(1, ex.returnsAt - ex.startedAt);
      const x = 2.5 + Math.sin(p0 * Math.PI) * 7.5;
      const y = HORIZON + 0.9 + (1 - Math.sin(p0 * Math.PI)) * 1.2;
      const p = this.P(x, y);
      items.push({ y, draw: () => art.rover(ctx, p.X, p.Y, s * 0.55, p0 < 0.5 ? 1 : -1, L.t, L) });
    }
  }

  // ---------- what the screens ask for ----------

  setPlacing(on: boolean) {
    this.placing = on;
  }

  pop(id: string) {
    if (!this.reduced) this.pops.set(id, this.time);
  }

  harvestFx(moduleId: string, crops: string[]) {
    const m = this.state?.modules.find((x) => x.id === moduleId);
    if (!m) return;
    const cols = crops.map((c) => art.CROP_COLOR[c as keyof typeof art.CROP_COLOR] ?? N.amber);
    this.fx.leaves(m.col + m.width / 2, m.row + 0.6, ['#3FD99A', '#11865E', ...cols]);
    this.fx.sparkle(m.col + m.width / 2, m.row + 0.6, 0.4, 12, [N.amber, '#FFFFFF', ...cols]);
    this.pop(moduleId);
  }

  plantFx(moduleId: string) {
    const m = this.state?.modules.find((x) => x.id === moduleId);
    if (!m) return;
    this.fx.leaves(m.col + m.width / 2, m.row + 0.7, ['#3FD99A', '#11865E', '#A8EC8F']);
    this.pop(moduleId);
  }

  coinFx(x: number, y: number) {
    const w = this.unP(x, y);
    this.fx.sparkle(w.x, w.y, 0, 10, [N.amber, '#F6D27A', '#FFFFFF']);
  }

  celebrate(x: number, y: number) {
    const w = this.unP(x, y);
    this.fx.confetti(w.x, w.y, 0.5, 50);
  }

  /** A zone was just opened: the mist lifts, the ribbon is cut, dust and confetti. */
  zoneFx(id: string) {
    const z = zoneDef(id);
    if (!z) return;
    this.zoneOpenedAt.set(id, this.time);
    const mid = this.zoneMid(id);
    this.fx.ribbon(mid.x, mid.y, 0.6);
    this.fx.confetti(mid.x, mid.y, 0.6, 60);
    for (let i = 0; i < z.tiles.w; i++) {
      this.fx.dust(z.tiles.col + i + 0.5, z.tiles.row + z.tiles.h, 4, 0.5);
      this.fx.dust(z.tiles.col + i + 0.5, z.tiles.row, 4, 0.5);
    }
    this.fx.ring(mid.x, mid.y, 2.6, N.free);
    this.beforeFocus = null;
    this.goal = this.clamp({ x: mid.x, y: mid.y - 0.6, z: Math.max(this.goal.z, this.homeCam.z) });
  }

  moduleScreenPos(id: string): ScreenPos | null {
    const m = this.state?.modules.find((x) => x.id === id);
    if (!m) return null;
    const p = this.P(m.col + m.width / 2, m.row + 0.62);
    return { x: p.X, y: p.Y - this.cam.z * 1.1 };
  }

  padScreenPos(): ScreenPos {
    const pad = BALANCE.grid.pad;
    const p = this.P(pad.col + 0.5, pad.row + 0.55);
    return { x: p.X, y: p.Y - this.cam.z * 1.5 };
  }

  tileScreenPos(col: number, row: number): ScreenPos {
    const p = this.P(col + 0.5, row + 0.5);
    return { x: p.X, y: p.Y };
  }

  zoneScreenPos(id: string): ScreenPos | null {
    if (!zoneDef(id)) return null;
    const m = this.zoneMid(id);
    const p = this.P(m.x, m.y);
    return { x: p.X, y: p.Y };
  }

  crewScreenPos(id: string): ScreenPos | null {
    const c = this.walkers.find((x) => x.id === id);
    if (!c || !c.shown) return null;
    return { x: c.sx, y: c.sy - this.cam.z * 0.3 };
  }

  /** A small picture (data URL) of a building, the rocket or a crew member. Cached. */
  thumb(kind: string): string {
    const hit = this.thumbs.get(kind);
    if (hit) return hit;
    try {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 192;
      const ctx = cv.getContext('2d')!;
      ctx.scale(2, 2);
      const L: art.Light = { night: 0.3, t: 0 };
      const s = 64;
      const x = 48;
      const y = 72;
      if (kind === 'habitat') art.habitat(ctx, x, y, s, 2, L);
      else if (kind === 'greenhouse')
        art.greenhouse(ctx, x, y, s, 1, 1, [
          { crop: 'lettuce', progress: 1, ready: true },
          { crop: 'potato', progress: 0.6, ready: false },
        ], L);
      else if (kind === 'solar') art.solar(ctx, x, y, s, 1, 1, 0.7, L);
      else if (kind === 'galley') art.galley(ctx, x, y, s, 1, false, L);
      else if (kind === 'rocket') art.rocket(ctx, x, 84, s * 0.95, 0, 0);
      else if (kind.startsWith('crew-')) {
        const key = kind.slice(5);
        const prof = CREW.find((c) => c.id === key);
        const i = Math.max(0, CREW.findIndex((c) => c.id === key || c.job === key));
        art.crew(ctx, x, 80, s * 1.5, JOB_COLOR[prof?.job ?? key] ?? art.CREW_COLORS[i % art.CREW_COLORS.length], i, 0, 1, 0, L);
      }
      const url = cv.toDataURL('image/png');
      this.thumbs.set(kind, url);
      return url;
    } catch {
      return '';
    }
  }

  /** A picture of the colony for the Postcard, plus the part worth framing. */
  snapshot(state: GameState, now: number): Snapshot {
    const placing = this.placing;
    this.placing = false;
    this.fx.clear();
    this.draw(state, now, 0, true);
    this.placing = placing;
    const canvas = document.createElement('canvas');
    canvas.width = this.canvas.width;
    canvas.height = this.canvas.height;
    canvas.getContext('2d')!.drawImage(this.canvas, 0, 0);
    const k = this.dpr;
    const e = this.sky.earth;
    const a = this.P(-0.6, 0);
    const b = this.P(5.6, 5.4);
    const x0 = Math.max(0, Math.min(a.X, e.x - e.r * 2) - 10);
    const x1 = Math.min(this.w, Math.max(b.X, e.x + e.r * 2) + 10);
    const y0 = Math.max(0, e.y - e.r * 2.4);
    const y1 = Math.min(this.h, b.Y + 10);
    return { canvas, focus: { x: x0 * k, y: y0 * k, w: (x1 - x0) * k, h: (y1 - y0) * k } };
  }
}

function plotProgress(p: { plantedAt: number; readyAt: number }, now: number) {
  const total = p.readyAt - p.plantedAt;
  return total > 0 ? Math.max(0, Math.min(1, (now - p.plantedAt) / total)) : 1;
}

function bubbleFor(m: ModuleState, now: number, state: GameState, cap: number): { icon: IconName; color: string } | null {
  if (m.buildingUntil !== null && now < m.buildingUntil) return null;
  if (m.kind === 'greenhouse' && readyCount(m, now) > 0) {
    const p = m.plots.find((x) => x.crop && now >= x.readyAt)!;
    return { icon: p.crop as IconName, color: art.CROP_COLOR[p.crop!] };
  }
  if (m.kind === 'solar') {
    const first = state.modules.find((x) => x.kind === 'solar' && x.buildingUntil === null);
    if (first?.id === m.id && state.solarBank >= Math.max(5, cap * 0.1)) return { icon: 'credits', color: N.amber };
  }
  if (m.kind === 'galley' && m.cooking && now >= m.cooking.readyAt) return { icon: 'dinner', color: '#F4C468' };
  return null;
}

