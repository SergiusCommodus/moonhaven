import { Application, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import { BALANCE } from '../config/balance';
import { upgradePrice } from '../core/economy';
import { CREW } from '../config/crew';
import { isBusy, readyCount, solarCap, syncRocket } from '../core/rules';
import type { GameState, ModuleState } from '../core/state';
import * as art from './art';
import { ease, Fx } from './fx';
import { computeLayout, seeded, tileAt, tileCenter, type Layout } from './layout';
import { C, CROP_COLOR, JOB_COLOR } from './palette';

export type { WorldHandlers } from './view';
import type { WorldHandlers } from './view';

interface ModuleView {
  root: Container;
  inner: Container;
  body: Graphics;
  lights: Container;
  lightDefs: art.Light[];
  emit: art.Emitter[];
  emitT: number;
  bubble: Graphics;
  bar: Graphics;
  key: string;
  bubbleKey: string;
  bubbleAt: number;
  barOn: boolean;
  level: number;
  building: boolean | null;
  appearAt: number;
  appearKind: 'drop' | 'done' | 'level' | null;
}

interface CrewWalker {
  id: string;
  root: Container;
  body: Graphics;
  over: Graphics;
  x: number;
  y: number;
  tx: number;
  ty: number;
  wait: number;
  step: number;
  face: number;
  waveT: number;
  hopT: number;
  dustT: number;
  lastKey: string;
}

interface Prop {
  root: Container;
  g: Graphics;
  lights: Container;
  lightDefs: art.Light[];
}

const DROP_FALL_MS = 6000;
/** Buildings are drawn bigger than a tile so the base feels full and cozy. */
const MOD_SCALE = 1.42;

function ellArc(g: Graphics, cx: number, cy: number, rx: number, ry: number, a0: number, a1: number) {
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI * (a0 + ((a1 - a0) * i) / steps);
    const x = cx + Math.cos(a) * rx;
    const y = cy + Math.sin(a) * ry;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
}

export class World {
  readonly app: Application;
  readonly fx = new Fx();
  L!: Layout;
  private reduced: boolean;
  private handlers: WorldHandlers;

  private sky = new Container();
  private stars: { s: Sprite; base: number; speed: number; phase: number }[] = [];
  private starLayer = new Container();
  private shooting = new Graphics();
  private shoot: { x: number; y: number; vx: number; vy: number; life: number; age: number } | null = null;
  private nextShoot = 4;
  private earth = new Container();
  private ground = new Container();
  private gridG = new Graphics();
  private placeG = new Graphics();
  private objects = new Container();
  private modules = new Map<string, ModuleView>();
  private pad = new Container();
  private padLights = new Container();
  private padLightDefs: art.Light[] = [];
  private rocket = new Container();
  private rocketBody = new Graphics();
  private flame = new Graphics();
  private rocketBubble = new Graphics();
  private rocketStatus: string | null = null;
  private exhaustT = 0;
  private landedAt = -10;
  private pods = new Map<string, { root: Container; g: Graphics; bubble: Graphics; landed: boolean | null; landedAt: number }>();
  private crew: CrewWalker[] = [];
  private props: Prop[] = [];
  private flag: { g: Graphics; x: number; y: number } | null = null;
  private rover: { root: Container; g: Graphics; lights: Container; x0: number; x1: number; y: number; t: number; dir: number } | null = null;
  private textures: Texture[] = [];
  private glowTex: Texture;
  private earthRise = 0;
  private time = 0;
  private placing = false;
  private state: GameState | null = null;
  private now = 0;

  constructor(app: Application, reduced: boolean, handlers: WorldHandlers) {
    this.app = app;
    this.reduced = reduced;
    this.fx.reduced = reduced;
    this.handlers = handlers;
    this.earthRise = reduced ? 1 : 0;
    this.objects.sortableChildren = true;
    this.glowTex = this.makeGlow();
    app.stage.addChild(this.sky, this.starLayer, this.shooting, this.earth, this.ground, this.gridG, this.placeG, this.objects, this.fx.layer);
    this.rocket.addChild(this.flame, this.rocketBody, this.rocketBubble);
    this.objects.addChild(this.pad, this.rocket);
    app.stage.eventMode = 'static';
    app.stage.on('pointertap', (e) => this.tap(e.global.x, e.global.y));
    for (const c of CREW) {
      const root = new Container();
      const body = new Graphics();
      const over = new Graphics();
      root.addChild(body, over);
      this.objects.addChild(root);
      this.crew.push({ id: c.id, root, body, over, x: 0, y: 0, tx: 0, ty: 0, wait: 0, step: 0, face: 1, waveT: 0, hopT: 0, dustT: 0, lastKey: '' });
    }
  }

  private makeGlow() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const ctx = cv.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return Texture.from(cv);
  }

  setReducedMotion(r: boolean) {
    this.reduced = r;
    this.fx.reduced = r;
    if (r) this.earthRise = 1;
  }

  resize(w: number, h: number, safeTop: number, safeBottom: number) {
    this.L = computeLayout(w, h, safeTop, safeBottom);
    this.app.stage.hitArea = { contains: (x: number, y: number) => x >= 0 && y >= 0 && x <= w && y <= h };
    this.buildBackdrop();
    this.buildProps();
    for (const v of this.modules.values()) v.key = '';
    for (const p of this.pods.values()) p.landed = null;
    this.drawPad();
    this.drawRocketBody();
    this.placeCrewInitially();
    for (const c of this.crew) c.lastKey = '';
    this.fx.clear();
  }

  // ---------- Lights ----------

  private fillLights(layer: Container, defs: art.Light[]) {
    for (const c of layer.removeChildren()) c.destroy();
    for (const l of defs) {
      const sp = new Sprite(this.glowTex);
      sp.anchor.set(0.5);
      sp.x = l.x;
      sp.y = l.y;
      sp.width = sp.height = l.r * 2;
      sp.tint = l.color;
      sp.blendMode = 'add';
      sp.alpha = l.alpha ?? 0.7;
      layer.addChild(sp);
    }
  }

  private animateLights(layer: Container, defs: art.Light[], seed = 0) {
    for (let i = 0; i < defs.length; i++) {
      const l = defs[i];
      const sp = layer.children[i];
      if (!sp) continue;
      const base = l.alpha ?? 0.7;
      if (this.reduced) {
        sp.alpha = base;
        continue;
      }
      const ph = (l.phase ?? 0) * Math.PI * 2 + seed;
      if (l.blink) {
        const k = 0.5 + 0.5 * Math.sin(this.time * l.blink * Math.PI * 2 + ph);
        sp.alpha = base * (0.15 + 0.85 * k * k);
      } else {
        sp.alpha = base * (0.85 + 0.15 * Math.sin(this.time * 1.3 + ph * 3));
      }
    }
  }

  // ---------- Backdrop: sky, stars, Earth, ground ----------

  private canvasTexture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w));
    cv.height = Math.max(1, Math.round(h));
    const ctx = cv.getContext('2d')!;
    paint(ctx);
    const t = Texture.from(cv);
    this.textures.push(t);
    return t;
  }

  private buildBackdrop() {
    const L = this.L;
    for (const c of [...this.sky.removeChildren(), ...this.starLayer.removeChildren(), ...this.earth.removeChildren(), ...this.ground.removeChildren()]) c.destroy({ children: true });
    for (const t of this.textures) t.destroy(true);
    this.textures = [];
    this.stars = [];

    const skyTex = this.canvasTexture(4, 256, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#0B0A1F');
      g.addColorStop(0.4, '#1a1340');
      g.addColorStop(0.7, '#43226a');
      g.addColorStop(0.88, '#a8467f');
      g.addColorStop(1, '#f2a65a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 4, 256);
    });
    const sky = new Sprite(skyTex);
    sky.width = L.w;
    sky.height = L.horizonY + 4;
    this.sky.addChild(sky);

    // Soft nebula clouds
    const neb = this.canvasTexture(256, 128, (ctx) => {
      const blob = (x: number, y: number, r: number, col: string) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 128);
      };
      blob(70, 60, 60, 'rgba(124,92,255,0.35)');
      blob(140, 50, 50, 'rgba(210,85,142,0.25)');
      blob(190, 75, 60, 'rgba(31,184,160,0.18)');
      blob(110, 80, 40, 'rgba(255,211,165,0.12)');
    });
    const nebula = new Sprite(neb);
    nebula.x = -L.w * 0.1;
    nebula.y = L.topUI * 0.2;
    nebula.width = L.w * 1.2;
    nebula.height = Math.max(80, (L.horizonY - L.topUI * 0.2) * 0.75);
    nebula.alpha = 0.9;
    nebula.blendMode = 'add';
    this.sky.addChild(nebula);

    const glowTex = this.canvasTexture(256, 128, (ctx) => {
      const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
      g.addColorStop(0, 'rgba(255,211,165,0.85)');
      g.addColorStop(0.4, 'rgba(242,166,90,0.35)');
      g.addColorStop(1, 'rgba(242,166,90,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 128);
    });
    const glow = new Sprite(glowTex);
    glow.anchor.set(0.5, 1);
    glow.x = L.w * 0.28;
    glow.y = L.horizonY + 2;
    glow.width = Math.max(L.w * 0.9, 300);
    glow.height = Math.min(L.horizonY * 0.7, 200);
    this.sky.addChild(glow);

    const rnd = seeded(7);
    const count = Math.round(Math.min(130, (L.w * L.horizonY) / 1900));
    for (let i = 0; i < count; i++) {
      const s = new Sprite(this.glowTex);
      s.anchor.set(0.5);
      s.x = rnd() * L.w;
      s.y = Math.pow(rnd(), 1.4) * (L.horizonY - 20);
      const size = 3 + rnd() * 7;
      s.width = s.height = size;
      s.tint = rnd() < 0.15 ? C.peach : rnd() < 0.2 ? 0xc9bbff : 0xffffff;
      const base = 0.35 + rnd() * 0.6;
      s.alpha = base;
      this.starLayer.addChild(s);
      this.stars.push({ s, base, speed: 0.6 + rnd() * 1.6, phase: rnd() * 6.28 });
    }
    // A few bright four-point stars
    for (let i = 0; i < 5; i++) {
      const g = new Graphics();
      const r = 3 + rnd() * 3;
      g.poly([0, -r * 2, r * 0.3, -r * 0.3, r * 2, 0, r * 0.3, r * 0.3, 0, r * 2, -r * 0.3, r * 0.3, -r * 2, 0, -r * 0.3, -r * 0.3]).fill({ color: 0xfff4e0, alpha: 0.9 });
      g.x = rnd() * L.w;
      g.y = 10 + rnd() * (L.horizonY * 0.6);
      this.starLayer.addChild(g);
      this.stars.push({ s: g as unknown as Sprite, base: 0.9, speed: 0.4 + rnd(), phase: rnd() * 6.28 });
    }

    // A small ringed planet far away
    const planet = new Graphics();
    art.drawPlanet(planet, Math.max(6, L.earth.r * 0.24));
    planet.x = L.w * (L.portrait ? 0.16 : 0.12);
    planet.y = L.topUI + (L.horizonY - L.topUI) * 0.28;
    planet.rotation = -0.25;
    planet.alpha = 0.95;
    this.starLayer.addChild(planet);

    // Earth with its night side
    const e = new Graphics();
    art.drawEarth(e, L.earth.r);
    const shade = new Graphics();
    art.drawEarthShade(shade, L.earth.r);
    this.earth.addChild(e, shade);
    this.earth.x = L.earth.x;
    this.placeEarth();

    // Distant hills, three layers
    const hills = new Graphics();
    const rh = seeded(11);
    const layer = (step: number, base: number, amp: number, color: number) => {
      const pts: number[] = [0, L.horizonY + 14];
      for (let x = -step; x <= L.w + step * 2; x += step) pts.push(x, L.horizonY + base - rh() * amp);
      pts.push(L.w, L.horizonY + 14);
      hills.poly(pts).fill(color);
    };
    layer(52, -10, 18, 0x9a6aa8);
    layer(40, -4, 14, 0x8c5f9e);
    layer(64, 2, 10, 0x7a5698);
    this.ground.addChild(hills);

    const groundTex = this.canvasTexture(4, 256, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#a77aa6');
      g.addColorStop(0.16, '#8268ad');
      g.addColorStop(0.55, '#5c4c96');
      g.addColorStop(1, '#382d6c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 4, 256);
    });
    const ground = new Sprite(groundTex);
    ground.y = L.horizonY + 6;
    ground.width = L.w;
    ground.height = L.h - L.horizonY - 6;
    this.ground.addChild(ground);

    // Speckles and craters, kept off the grid
    const cr = new Graphics();
    const rc = seeded(23);
    const gx0 = L.gridX - 10;
    const gx1 = L.gridX + L.cols * L.tileW + 10;
    const gy0 = L.gridY - L.tileW * 0.6;
    const gy1 = L.gridY + L.rows * L.tileH + 10;
    for (let i = 0; i < Math.min(220, (L.w * (L.h - L.horizonY)) / 900); i++) {
      const y = L.horizonY + 10 + rc() * (L.h - L.horizonY - 10);
      const x = rc() * L.w;
      const depth = (y - L.horizonY) / (L.h - L.horizonY);
      cr.circle(x, y, (0.6 + rc() * 1.4) * (0.5 + depth)).fill({ color: rc() < 0.5 ? 0x2c2556 : 0xd2b8ea, alpha: 0.25 + rc() * 0.2 });
    }
    let placed = 0;
    for (let i = 0; i < 70 && placed < 14; i++) {
      const y = L.horizonY + 16 + rc() * (L.h - L.horizonY - 30);
      const x = rc() * L.w;
      const depth = (y - L.horizonY) / (L.h - L.horizonY);
      const rx = (8 + rc() * 22) * (0.5 + depth);
      if (x + rx > gx0 && x - rx < gx1 && y + rx > gy0 && y - rx < gy1) continue;
      placed++;
      cr.ellipse(x, y, rx, rx * 0.38).fill({ color: 0x2c2556, alpha: 0.45 });
      cr.ellipse(x, y + rx * 0.06, rx * 0.86, rx * 0.3).fill({ color: 0x3a2f6e, alpha: 0.6 });
      ellArc(cr, x, y, rx, rx * 0.38, 0.08, 0.92);
      cr.stroke({ width: Math.max(1, rx * 0.08), color: 0xc8a8d8, alpha: 0.4 });
      ellArc(cr, x, y, rx * 0.95, rx * 0.34, 1.1, 1.9);
      cr.stroke({ width: Math.max(1, rx * 0.06), color: 0x1c163e, alpha: 0.4 });
    }
    // Rocks
    let rocks = 0;
    for (let i = 0; i < 60 && rocks < 9; i++) {
      const y = L.horizonY + 14 + rc() * (L.h - L.horizonY - 24);
      const x = rc() * L.w;
      const depth = (y - L.horizonY) / (L.h - L.horizonY);
      const r = (3 + rc() * 6) * (0.6 + depth);
      if (x + r * 2 > gx0 && x - r * 2 < gx1 && y + r > gy0 && y - r < gy1) continue;
      rocks++;
      const rg = new Graphics();
      art.drawRock(rg, r, rocks);
      rg.x = x;
      rg.y = y;
      cr.addChild(rg);
    }
    this.ground.addChild(cr);

    this.drawGrid();
  }

  private buildProps() {
    const L = this.L;
    for (const p of this.props) p.root.destroy({ children: true });
    this.props = [];
    if (this.flag) this.flag.g.destroy();
    this.flag = null;
    if (this.rover) this.rover.root.destroy({ children: true });
    this.rover = null;

    const band = L.gridY - L.horizonY;
    const s = L.tileW;
    // Lamps at both sides of the back of the base
    for (const fx of [0.05, 0.95]) {
      const x = L.w * fx;
      if ((fx < 0.5 && x > L.gridX + s * 0.3) || (fx > 0.5 && x < L.gridX + L.cols * L.tileW - s * 0.3)) continue;
      const root = new Container();
      const g = new Graphics();
      const lights = new Container();
      const d = art.drawLamp(g, s * 0.9);
      root.addChild(g, lights);
      this.fillLights(lights, d.lights);
      root.x = x;
      root.y = L.horizonY + band * 0.75;
      root.zIndex = root.y - 1000;
      this.objects.addChild(root);
      this.props.push({ root, g, lights, lightDefs: d.lights });
    }
    // Flag
    const fg = new Graphics();
    this.objects.addChild(fg);
    this.flag = { g: fg, x: L.gridX + s * 0.35, y: L.horizonY + band * 0.48 };
    fg.zIndex = this.flag.y - 1000;
    // Rover that potters about behind the base
    const root = new Container();
    const g = new Graphics();
    const lights = new Container();
    root.addChild(g, lights);
    root.zIndex = -900;
    this.objects.addChild(root);
    this.rover = { root, g, lights, x0: L.w * 0.3, x1: L.w * 0.62, y: L.horizonY + band * 0.3, t: 0, dir: 1 };
    root.x = this.rover.x0;
    root.y = this.rover.y;
  }

  private placeEarth() {
    const L = this.L;
    const e = 1 - Math.pow(1 - Math.min(1, this.earthRise), 3);
    this.earth.y = L.earth.y + (1 - e) * L.earth.r * 2.2;
  }

  private drawGrid() {
    const L = this.L;
    const g = this.gridG;
    g.clear();
    const rad = Math.max(8, L.tileW * 0.3);
    const x = L.gridX - 8;
    const y = L.gridY - 6;
    const w = L.cols * L.tileW + 16;
    const h = L.rows * L.tileH + 14;
    // A raised, smoothed plaza of Moon dust under the whole base
    g.roundRect(x - 2, y + 6, w + 4, h + 4, rad).fill({ color: 0x1c1542, alpha: 0.45 });
    g.roundRect(x, y, w, h, rad).fill({ color: 0x8d79c8, alpha: 0.35 });
    g.roundRect(x, y, w, h, rad).stroke({ width: 2, color: 0xe2d6ff, alpha: 0.18 });
    g.roundRect(x + 6, y + 3, w - 12, Math.max(2, L.tileW * 0.04), 3).fill({ color: 0xffffff, alpha: 0.08 });
    // Tiny survey marks where tiles meet, so spots read without boxes
    const k = Math.max(2, L.tileW * 0.045);
    for (let r = 1; r < L.rows; r++) {
      for (let c = 1; c < L.cols; c++) {
        const px = L.gridX + c * L.tileW;
        const py = L.gridY + r * L.tileH;
        g.moveTo(px - k, py).lineTo(px + k, py).stroke({ width: 1.5, color: 0xf0e8ff, alpha: 0.22, cap: 'round' });
        g.moveTo(px, py - k * 0.7).lineTo(px, py + k * 0.7).stroke({ width: 1.5, color: 0xf0e8ff, alpha: 0.22, cap: 'round' });
      }
    }
  }

  private drawPad() {
    const { pad } = BALANCE.grid;
    const p = tileCenter(this.L, pad.col, pad.row);
    this.pad.removeChildren().forEach((c) => c.destroy({ children: true }));
    const g = new Graphics();
    const d = art.drawPad(g, this.L.tileW);
    this.padLights = new Container();
    this.padLightDefs = d.lights;
    this.fillLights(this.padLights, d.lights);
    this.pad.addChild(g, this.padLights);
    this.pad.x = p.x;
    this.pad.y = p.y;
    this.pad.zIndex = p.y - this.L.tileH;
  }

  private drawRocketBody() {
    this.rocketBody.clear();
    art.drawRocket(this.rocketBody, this.L.tileW);
    this.rocketBubble.clear();
    art.drawBubble(this.rocketBubble, this.L.tileW, { kind: 'crate' });
    this.rocketBubble.y = -this.L.tileW * 1.3;
  }

  // ---------- Placement mode ----------

  setPlacing(on: boolean) {
    this.placing = on;
    if (!on) this.placeG.clear();
  }

  private drawPlacing() {
    const g = this.placeG;
    g.clear();
    if (!this.placing || !this.state) return;
    const L = this.L;
    const pulse = this.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 4);
    const inset = Math.max(2, L.tileW * 0.045);
    const rad = Math.max(4, L.tileW * 0.12);
    for (let r = 0; r < L.rows; r++) {
      for (let c = 0; c < L.cols; c++) {
        if (!this.tileFree(c, r)) continue;
        const x = L.gridX + c * L.tileW;
        const y = L.gridY + r * L.tileH;
        g.roundRect(x + inset, y + inset, L.tileW - inset * 2, L.tileH - inset * 2, rad)
          .fill({ color: C.teal, alpha: 0.25 + pulse * 0.25 })
          .stroke({ width: 2, color: 0xbff5ea, alpha: 0.6 + pulse * 0.4 });
        const cx = x + L.tileW / 2;
        const cy = y + L.tileH / 2;
        const k = L.tileW * 0.09;
        g.moveTo(cx - k, cy).lineTo(cx + k, cy).stroke({ width: Math.max(2, L.tileW * 0.035), color: 0xffffff, alpha: 0.8, cap: 'round' });
        g.moveTo(cx, cy - k).lineTo(cx, cy + k).stroke({ width: Math.max(2, L.tileW * 0.035), color: 0xffffff, alpha: 0.8, cap: 'round' });
      }
    }
  }

  private tileFree(c: number, r: number) {
    const { pad } = BALANCE.grid;
    if (c === pad.col && r === pad.row) return false;
    return !this.state!.modules.some((m) => m.col === c && m.row === r);
  }

  // ---------- Each frame ----------

  update(state: GameState, now: number, dtMs: number) {
    this.state = state;
    this.now = now;
    const dt = Math.min(0.1, dtMs / 1000);
    this.time += dt;
    syncRocket(state, now);

    if (this.earthRise < 1) {
      this.earthRise = Math.min(1, this.earthRise + dt / 2.2);
      this.placeEarth();
    } else if (!this.reduced) {
      this.earth.y = this.L.earth.y + Math.sin(this.time * 0.4) * 1.5;
    }
    if (!this.reduced) {
      for (const st of this.stars) st.s.alpha = st.base * (0.65 + 0.35 * Math.sin(this.time * st.speed + st.phase));
      this.updateShootingStar(dt);
    }

    this.syncModules(state, now, dt);
    this.syncRocket(state, now, dt);
    this.syncPods(state, now);
    this.syncCrew(state, dt);
    this.syncProps(dt);
    this.animateLights(this.padLights, this.padLightDefs);
    if (this.placing) this.drawPlacing();
    this.fx.update(dt);
  }

  private updateShootingStar(dt: number) {
    const g = this.shooting;
    const L = this.L;
    if (!this.shoot) {
      this.nextShoot -= dt;
      if (this.nextShoot <= 0) {
        this.nextShoot = 7 + Math.random() * 12;
        const fromLeft = Math.random() < 0.5;
        const speed = L.w * (0.9 + Math.random() * 0.5);
        this.shoot = {
          x: fromLeft ? L.w * (0.05 + Math.random() * 0.4) : L.w * (0.55 + Math.random() * 0.4),
          y: L.topUI * 0.3 + Math.random() * (L.horizonY * 0.35),
          vx: (fromLeft ? 1 : -1) * speed,
          vy: speed * 0.35,
          life: 0.7,
          age: 0,
        };
      }
      return;
    }
    const s = this.shoot;
    s.age += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    g.clear();
    const k = s.age / s.life;
    if (k >= 1) {
      this.shoot = null;
      return;
    }
    const a = Math.sin(k * Math.PI);
    const tail = 0.12;
    g.moveTo(s.x, s.y).lineTo(s.x - s.vx * tail, s.y - s.vy * tail).stroke({ width: 2, color: 0xfff4e0, alpha: a * 0.8, cap: 'round' });
    g.moveTo(s.x, s.y).lineTo(s.x - s.vx * tail * 0.4, s.y - s.vy * tail * 0.4).stroke({ width: 3, color: 0xffffff, alpha: a, cap: 'round' });
    g.circle(s.x, s.y, 2.2).fill({ color: 0xffffff, alpha: a });
  }

  private bob(phase = 0) {
    return this.reduced ? 0 : Math.sin(this.time * 3 + phase) * 3;
  }

  private syncModules(state: GameState, now: number, dt: number) {
    const L = this.L;
    const s = L.tileW;
    const seen = new Set<string>();
    const cap = solarCap(state);
    for (const m of state.modules) {
      seen.add(m.id);
      let v = this.modules.get(m.id);
      if (!v) {
        const root = new Container();
        const inner = new Container();
        const body = new Graphics();
        const lights = new Container();
        const bar = new Graphics();
        const bubble = new Graphics();
        inner.addChild(body, lights);
        root.addChild(inner, bar, bubble);
        this.objects.addChild(root);
        v = { root, inner, body, lights, lightDefs: [], emit: [], emitT: 0, bubble, bar, key: '', bubbleKey: '', bubbleAt: -10, barOn: false, level: m.level, building: null, appearAt: -10, appearKind: null };
        this.modules.set(m.id, v);
      }
      const p = tileCenter(L, m.col, m.row);
      v.root.x = p.x;
      v.root.y = p.y;
      v.root.zIndex = p.y;

      const building = m.buildingUntil !== null && now < m.buildingUntil;
      // Notice changes worth celebrating.
      if (v.building === null) {
        if (building && this.time > 1) this.startAppear(v, 'drop');
      } else if (v.building && !building) {
        this.startAppear(v, 'done');
        this.fx.dust(p.x, p.y, s);
        this.fx.sparkle(p.x, p.y - s * 0.4, undefined, 18);
        this.fx.ring(p.x, p.y, s * 1.3, C.gold);
      }
      if (!building && v.level !== m.level && v.building !== null) {
        this.startAppear(v, 'level');
        this.fx.sparkle(p.x, p.y - s * 0.45, [C.gold, C.teal, C.cream, C.rose], 22);
        this.fx.ring(p.x, p.y, s * 1.4, C.teal);
      }
      v.building = building;
      v.level = m.level;

      const key = this.moduleKey(m, now, cap, state, building);
      if (key !== v.key) {
        v.key = key;
        v.body.clear();
        const d = building ? art.drawConstruction(v.body, s * 1.25) : this.drawModule(v.body, m, now, state, cap);
        v.lightDefs = d.lights;
        v.emit = d.emit;
        this.fillLights(v.lights, d.lights);
      }
      this.animateLights(v.lights, v.lightDefs, m.col * 1.7 + m.row);

      // Steam and sparks
      if (v.emit.length && !this.reduced) {
        v.emitT -= dt;
        if (v.emitT <= 0) {
          for (const e of v.emit) {
            const sc = v.inner.scale.x;
            if (e.kind === 'steam') this.fx.smoke(p.x + e.x * sc, p.y + e.y * sc, s * 0.16);
            else if (e.kind === 'spark') this.fx.spark(p.x + e.x * sc + (Math.random() - 0.5) * s * 0.4, p.y + e.y * sc + (Math.random() - 0.5) * s * 0.2);
            else this.fx.smoke(p.x + e.x * sc, p.y + e.y * sc, s * 0.2, 0xb9a6dd);
          }
          v.emitT = v.emit[0].kind === 'spark' ? 0.35 + Math.random() * 0.5 : 0.45;
        }
      }

      // Pop-in, level-up and tap bounces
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
      } else if (v.appearKind) {
        v.appearKind = null;
      }
      const pop = this.pops.get(m.id);
      if (pop !== undefined) {
        const k = Math.min(1, (this.time - pop) / 0.4);
        const sq = Math.sin(k * Math.PI * 2) * 0.09 * (1 - k);
        sx *= 1 + sq;
        sy *= 1 - sq;
        if (k >= 1) this.pops.delete(m.id);
      }
      if (!this.reduced) {
        // A tiny breathing motion so the base feels alive.
        const br = Math.sin(this.time * 1.6 + m.col + m.row * 2) * 0.006;
        sy *= 1 + br;
      }
      v.inner.scale.set(sx, sy);

      // Progress bar for building or upgrading
      if (isBusy(m, now)) {
        const until = (building ? m.buildingUntil : m.upgradingUntil)!;
        const total = this.busyTotal(m, building);
        v.bar.clear();
        art.drawProgress(v.bar, s, total > 0 ? 1 - (until - now) / total : 1);
        v.bar.y = s * 0.24;
        v.barOn = true;
      } else if (v.barOn) {
        v.bar.clear();
        v.barOn = false;
      }

      const icon = this.bubbleFor(m, now, state, cap);
      const bkey = icon ? JSON.stringify(icon) : '';
      if (bkey !== v.bubbleKey) {
        v.bubbleKey = bkey;
        v.bubble.clear();
        if (icon) {
          art.drawBubble(v.bubble, s, icon);
          v.bubbleAt = this.time;
        }
      }
      v.bubble.visible = !!icon;
      if (icon) {
        const k = Math.min(1, (this.time - v.bubbleAt) / 0.45);
        const sc = this.reduced ? 1 : ease.outBack(k);
        v.bubble.scale.set(sc);
        v.bubble.y = -s * 1.06 + this.bob(m.col + m.row);
      }
    }
    for (const [id, v] of this.modules) {
      if (!seen.has(id)) {
        v.root.destroy({ children: true });
        this.modules.delete(id);
      }
    }
  }

  private startAppear(v: ModuleView, kind: 'drop' | 'done' | 'level') {
    if (this.reduced) return;
    v.appearAt = this.time;
    v.appearKind = kind;
  }

  private busyTotal(m: ModuleState, building: boolean): number {
    // Store the job length on first sight so the bar fills smoothly.
    const k = building ? 'b' : 'u';
    const until = (building ? m.buildingUntil : m.upgradingUntil)!;
    const id = `${m.id}:${k}:${until}`;
    let t = this.jobLengths.get(id);
    if (t === undefined) {
      if (building) {
        const n = this.state!.modules.filter((x) => x.kind === m.kind).indexOf(m);
        const secs = BALANCE.modules[m.kind].buildSeconds;
        t = secs[Math.min(Math.max(0, n), secs.length - 1)] * 1000;
      } else {
        t = (upgradePrice(m.level)?.seconds ?? 60) * 1000;
      }
      t = Math.max(t, until - this.now);
      this.jobLengths.set(id, t);
    }
    return t;
  }
  private jobLengths = new Map<string, number>();
  private pops = new Map<string, number>();

  /** Little bounce on a module when the player taps it. */
  pop(id: string) {
    if (!this.reduced) this.pops.set(id, this.time);
  }

  private moduleKey(m: ModuleState, now: number, cap: number, state: GameState, building: boolean) {
    if (building) return 'build';
    let extra = '';
    if (m.kind === 'greenhouse') {
      extra = m.plots.map((p) => (p.crop ? `${p.crop}${now >= p.readyAt ? 'R' : Math.floor(this.plotProgress(p, now) * 8)}` : '-')).join(',');
    } else if (m.kind === 'solar') {
      extra = String(cap > 0 ? Math.round((state.solarBank / cap) * 20) : 0);
    } else if (m.kind === 'galley') {
      extra = m.cooking ? 'c' : '';
    }
    return `${m.kind}${m.level}|${extra}`;
  }

  private plotProgress(p: { plantedAt: number; readyAt: number }, now: number) {
    const total = p.readyAt - p.plantedAt;
    return total > 0 ? Math.max(0, Math.min(1, (now - p.plantedAt) / total)) : 1;
  }

  private drawModule(g: Graphics, m: ModuleState, now: number, state: GameState, cap: number): art.Deco {
    // Buildings are drawn a little larger than the tile so the base feels full and cozy.
    const s = this.L.tileW * MOD_SCALE;
    switch (m.kind) {
      case 'habitat':
        return art.drawHabitat(g, s, m.level);
      case 'greenhouse':
        return art.drawGreenhouse(g, s, m.level, {
          plots: m.plots.map((p) => ({ crop: p.crop, progress: this.plotProgress(p, now), ready: p.crop !== null && now >= p.readyAt })),
        });
      case 'solar':
        return art.drawSolar(g, s, m.level, cap > 0 ? state.solarBank / cap : 0);
      case 'galley':
        return art.drawGalley(g, s, m.level, !!m.cooking && now < m.cooking.readyAt);
    }
  }

  private bubbleFor(m: ModuleState, now: number, state: GameState, cap: number): art.BubbleIcon | null {
    if (m.buildingUntil !== null && now < m.buildingUntil) return null;
    if (m.kind === 'greenhouse' && readyCount(m, now) > 0) {
      const p = m.plots.find((x) => x.crop && now >= x.readyAt)!;
      return { kind: 'crop', crop: p.crop! };
    }
    if (m.kind === 'solar') {
      const first = state.modules.find((x) => x.kind === 'solar' && x.buildingUntil === null);
      if (first?.id === m.id && state.solarBank >= Math.max(5, cap * 0.1)) return { kind: 'coin' };
    }
    if (m.kind === 'galley' && m.cooking && now >= m.cooking.readyAt) return { kind: 'meal' };
    return null;
  }

  private padPos() {
    const { pad } = BALANCE.grid;
    return tileCenter(this.L, pad.col, pad.row);
  }

  private flightPos(t: number) {
    const L = this.L;
    const pad = this.padPos();
    const s = L.tileW;
    const hover = { x: pad.x, y: pad.y - s * 2.6 };
    if (t < 0.9) {
      // A wide, lazy arc across the sky from Earth to above the pad.
      const u = ease.inOutSine(t / 0.9);
      const x0 = L.earth.x - L.earth.r * 0.5;
      const y0 = L.earth.y - L.earth.r * 0.9;
      const x1 = L.w * 0.2;
      const y1 = L.topUI * 0.4;
      const x2 = L.w * 0.12;
      const y2 = L.horizonY * 0.95;
      const a = (1 - u) ** 3;
      const b = 3 * (1 - u) ** 2 * u;
      const c = 3 * (1 - u) * u * u;
      const d = u ** 3;
      const x = a * x0 + b * x1 + c * x2 + d * hover.x;
      const y = a * y0 + b * y1 + c * y2 + d * hover.y;
      return { x, y, scale: 0.28 + 0.4 * u, descending: false, u: 0 };
    }
    const u = ease.outCubic((t - 0.9) / 0.1);
    return { x: pad.x, y: hover.y + (pad.y - hover.y) * u, scale: 0.68 + 0.32 * u, descending: true, u };
  }

  private syncRocket(state: GameState, now: number, dt: number) {
    const r = state.rocket;
    const pad = this.padPos();
    const s = this.L.tileW;
    this.flame.clear();
    if (this.rocketStatus === 'flying' && r.status === 'landed') {
      this.landedAt = this.time;
      this.fx.dust(pad.x, pad.y, s * 1.4, 16);
      this.fx.ring(pad.x, pad.y, s * 1.4, C.cream);
    }
    this.rocketStatus = r.status;
    if (r.status === 'home') {
      this.rocket.visible = false;
      return;
    }
    this.rocket.visible = true;
    if (r.status === 'landed' || r.status === 'loading') {
      this.rocket.x = pad.x;
      this.rocket.y = pad.y;
      const k = Math.min(1, (this.time - this.landedAt) / 0.5);
      const sq = this.reduced ? 0 : Math.sin(k * Math.PI) * 0.12 * (1 - k);
      this.rocket.scale.set(1 + sq, 1 - sq);
      this.rocket.rotation = 0;
      this.rocket.zIndex = pad.y;
      this.rocketBubble.visible = r.status === 'landed';
      const bk = Math.min(1, Math.max(0, (this.time - this.landedAt - 0.4) / 0.45));
      this.rocketBubble.scale.set(this.reduced ? 1 : ease.outBack(bk));
      this.rocketBubble.y = -this.L.tileW * 1.3 + this.bob(2);
      return;
    }
    this.rocketBubble.visible = false;
    const total = Math.max(1, r.arrivesAt - r.launchedAt);
    const t = Math.max(0, Math.min(1, (now - r.launchedAt) / total));
    const p = this.flightPos(t);
    this.rocket.x = p.x;
    this.rocket.y = p.y;
    this.rocket.scale.set(p.scale);
    this.rocket.zIndex = p.descending ? pad.y : -1000;
    let rot = 0;
    if (!p.descending) {
      const ahead = this.flightPos(Math.min(1, t + 0.01));
      rot = Math.atan2(ahead.y - p.y, ahead.x - p.x) + Math.PI / 2;
    }
    this.rocket.rotation = rot;
    art.drawFlame(this.flame, s, this.reduced ? 0.5 : Math.random());
    // Exhaust puffs trail behind
    if (!this.reduced) {
      this.exhaustT -= dt;
      if (this.exhaustT <= 0) {
        this.exhaustT = 0.05;
        const L0 = s * 0.4 * p.scale;
        this.fx.exhaust(p.x - Math.sin(rot) * L0, p.y + Math.cos(rot) * L0, s * 0.22 * p.scale);
        if (p.descending && p.u > 0.5) this.fx.dust(pad.x, pad.y, s * 0.7, 2);
      }
    }
  }

  private podPos(i: number) {
    const pad = this.padPos();
    const s = this.L.tileW;
    return { x: pad.x - s * 0.36 - i * s * 0.22, y: pad.y + this.L.tileH * 0.32 };
  }

  private syncPods(state: GameState, now: number) {
    const seen = new Set<string>();
    const s = this.L.tileW;
    state.pods.forEach((pod, i) => {
      seen.add(pod.id);
      let v = this.pods.get(pod.id);
      if (!v) {
        const root = new Container();
        const g = new Graphics();
        const bubble = new Graphics();
        root.addChild(g, bubble);
        this.objects.addChild(root);
        v = { root, g, bubble, landed: null, landedAt: -10 };
        this.pods.set(pod.id, v);
      }
      const landed = now >= pod.arrivesAt;
      const home = this.podPos(i);
      if (landed !== v.landed) {
        if (v.landed === false && landed) {
          v.landedAt = this.time;
          this.fx.dust(home.x, home.y, s * 0.8, 10);
        }
        v.landed = landed;
        v.g.clear();
        art.drawPod(v.g, s, !landed);
        v.bubble.clear();
        if (landed) art.drawBubble(v.bubble, s, { kind: 'crate' });
      }
      v.root.x = home.x;
      if (landed) {
        v.root.y = home.y;
        const k = Math.min(1, (this.time - v.landedAt) / 0.45);
        const sq = this.reduced ? 0 : Math.sin(k * Math.PI) * 0.18 * (1 - k);
        v.g.scale.set(1 + sq, 1 - sq);
        v.bubble.y = -s * 0.62 + this.bob(4 + i);
      } else {
        const left = pod.arrivesAt - now;
        const u = left > DROP_FALL_MS ? 0 : 1 - left / DROP_FALL_MS;
        v.root.y = left > DROP_FALL_MS ? -s * 2 : -s + (home.y + s) * u;
        if (!this.reduced) {
          v.root.x = home.x + Math.sin(this.time * 2) * 4 * (1 - u);
          v.root.rotation = Math.sin(this.time * 2) * 0.06 * (1 - u);
        }
      }
      if (landed) v.root.rotation = 0;
      v.root.zIndex = home.y + 1;
    });
    for (const [id, v] of this.pods) {
      if (!seen.has(id)) {
        if (v.landed) this.fx.sparkle(v.root.x, v.root.y - s * 0.3, undefined, 10);
        v.root.destroy({ children: true });
        this.pods.delete(id);
      }
    }
  }

  private syncProps(dt: number) {
    for (const p of this.props) this.animateLights(p.lights, p.lightDefs, p.root.x);
    const s = this.L.tileW;
    if (this.flag) {
      this.flag.g.clear();
      art.drawFlag(this.flag.g, s * 0.9, this.reduced ? 0 : this.time * 2.4);
      this.flag.g.x = this.flag.x;
      this.flag.g.y = this.flag.y;
    }
    const rv = this.rover;
    if (rv) {
      if (!this.reduced) {
        rv.t += dt;
        // Drive, pause, turn around.
        const span = rv.x1 - rv.x0;
        const cycle = 16;
        const ph = rv.t % cycle;
        let u: number;
        if (ph < 6) u = ease.inOutSine(ph / 6);
        else if (ph < 8) u = 1;
        else if (ph < 14) u = 1 - ease.inOutSine((ph - 8) / 6);
        else u = 0;
        const dir = ph < 8 ? 1 : -1;
        rv.root.x = rv.x0 + span * u;
        rv.root.scale.x = dir;
        rv.root.y = rv.y + (ph < 6 || (ph > 8 && ph < 14) ? Math.sin(rv.t * 12) * 0.6 : 0);
      }
      rv.g.clear();
      const d = art.drawRover(rv.g, s * 0.75, rv.t);
      if (rv.lights.children.length !== d.lights.length) this.fillLights(rv.lights, d.lights);
      this.animateLights(rv.lights, d.lights);
    }
  }

  // ---------- Crew ----------

  private freeSpots(): { x: number; y: number }[] {
    const st = this.state;
    const out: { x: number; y: number }[] = [];
    if (!st) return [{ x: 0.5, y: 0.5 }];
    const { pad } = BALANCE.grid;
    for (let r = 0; r < BALANCE.grid.rows; r++) {
      for (let c = 0; c < BALANCE.grid.cols; c++) {
        if (c === pad.col && r === pad.row) continue;
        if (st.modules.some((m) => m.col === c && m.row === r)) continue;
        out.push({ x: c + 0.5, y: r + 0.5 });
      }
    }
    return out.length ? out : [{ x: 0.5, y: 0.5 }];
  }

  private placeCrewInitially() {
    if (!this.state) return;
    const spots = this.freeSpots();
    this.crew.forEach((c, i) => {
      if (c.x === 0 && c.y === 0) {
        const sp = spots[(i * 3) % spots.length];
        c.x = c.tx = sp.x + (i - 1) * 0.15;
        c.y = c.ty = sp.y + 0.2;
        c.wait = 1 + i;
      }
    });
  }

  /** The tapped crew member hops and waves. */
  crewWave(id: string) {
    const c = this.crew.find((x) => x.id === id);
    if (!c) return;
    c.waveT = 1.6;
    c.hopT = this.reduced ? 0 : 0.45;
    c.wait = Math.max(c.wait, 1.6);
    c.tx = c.x;
    c.ty = c.y;
    this.fx.burst(c.root.x, c.root.y - this.L.tileW * 0.55, { kind: 'star', count: 6, colors: [C.gold, C.rose, C.cream], speed: [40, 90], angle: [-Math.PI * 0.9, -Math.PI * 0.1], gravity: 60, life: [0.5, 0.8], size: [6, 10], spin: 5, endScale: 0 });
  }

  private syncCrew(state: GameState, dt: number) {
    const L = this.L;
    const s = L.tileW;
    for (const c of this.crew) {
      const cs = state.crew.find((x) => x.id === c.id);
      c.root.visible = !!cs && !(cs.awayUntil > this.now);
      if (!cs || !c.root.visible) continue;
      const profile = CREW.find((x) => x.id === c.id)!;
      const sleepy = cs.mood < BALANCE.crew.sleepy;
      const cheery = cs.mood >= BALANCE.crew.cheery;
      if (c.x === 0 && c.y === 0) this.placeCrewInitially();
      let walking = false;
      if (!this.reduced) {
        const dx = c.tx - c.x;
        const dy = c.ty - c.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.02 || c.waveT > 0) {
          c.wait -= dt;
          if (c.wait <= 0 && c.waveT <= 0) {
            const spots = this.freeSpots();
            const sp = spots[Math.floor(Math.random() * spots.length)];
            c.tx = sp.x + (Math.random() - 0.5) * 0.5;
            c.ty = sp.y + (Math.random() - 0.3) * 0.4;
            c.wait = 2 + Math.random() * 5;
          }
        } else {
          walking = true;
          const speed = (sleepy ? 0.25 : cheery ? 0.55 : 0.4) * dt;
          const k = Math.min(1, speed / d);
          c.x += dx * k;
          c.y += dy * k;
          c.step += dt * (sleepy ? 5 : 9);
          if (Math.abs(dx) > 0.01) c.face = dx > 0 ? 1 : -1;
          c.dustT -= dt;
          if (c.dustT <= 0) {
            c.dustT = 0.4;
            this.fx.burst(c.root.x, c.root.y, { kind: 'puff', count: 1, colors: [0xd9c7ef], speed: [5, 15], angle: [Math.PI, Math.PI * 2], gravity: -6, life: [0.5, 0.7], size: [s * 0.07, s * 0.12], endScale: 1.8, alpha: 0.45 });
          }
        }
      }
      c.waveT = Math.max(0, c.waveT - dt);
      c.hopT = Math.max(0, c.hopT - dt);
      const hop = c.hopT > 0 ? Math.sin((1 - c.hopT / 0.45) * Math.PI) * s * 0.12 : 0;
      const breathe = this.reduced || walking ? 0 : Math.sin(this.time * 2.2 + c.x * 3) * 0.02;
      const px = L.gridX + c.x * L.tileW;
      const py = L.gridY + c.y * L.tileH;
      c.root.x = px;
      c.root.y = py;
      c.body.y = -hop;
      c.body.scale.set(1, 1 + breathe);
      c.root.zIndex = py + 0.5;
      const wave = c.waveT > 0 ? Math.min(1, c.waveT / 0.3, (1.6 - c.waveT) / 0.2) : 0;
      const step = Math.round(c.step * 4) / 4;
      const key = `${step}|${c.face}|${wave.toFixed(2)}|${c.waveT > 0 ? Math.round(this.time * 10) : 0}`;
      if (key !== c.lastKey) {
        c.lastKey = key;
        c.body.clear();
        art.drawAstronaut(c.body, s * 1.2, JOB_COLOR[profile.job], { step: c.waveT > 0 ? this.time * 3 : step, wave, face: c.face });
      }
      c.over.clear();
      if (c.waveT > 0.2) {
        const k = Math.min(1, (1.6 - c.waveT) / 0.3);
        const sc = this.reduced ? 0.8 : ease.outBack(k) * 0.8;
        c.over.scale.set(sc);
        c.over.y = -s * 0.62 - hop;
        art.drawBubble(c.over, s * 0.7, { kind: 'heart' });
        c.over.alpha = Math.min(1, c.waveT / 0.3);
      } else if (sleepy) {
        c.over.scale.set(1);
        c.over.alpha = 1;
        c.over.y = 0;
        const a = s * 0.21;
        const z = this.reduced ? 0 : (this.time * 0.6) % 1;
        const zz = (x: number, y: number, r: number, al: number) =>
          c.over.poly([x - r, y - r, x + r, y - r, x - r, y + r, x + r, y + r]).stroke({ width: Math.max(1.2, r * 0.45), color: C.cream, alpha: al, join: 'round', cap: 'round' });
        zz(a * 0.55 + z * a * 0.3, -a * 2.0 - z * a, a * 0.13, 0.85 * (1 - z));
        zz(a * 0.85 + z * a * 0.3, -a * 2.45 - z * a, a * 0.09, 0.6 * (1 - z));
      }
    }
  }

  // ---------- Effects the screen can ask for ----------

  harvestFx(moduleId: string, crops: string[]) {
    const p = this.moduleScreenPos(moduleId);
    if (!p) return;
    const cols = crops.map((c) => CROP_COLOR[c] ?? C.gold);
    this.fx.leaves(p.x, p.y + this.L.tileW * 0.3, [C.leaf, C.leafDark, ...cols]);
    this.fx.sparkle(p.x, p.y + this.L.tileW * 0.2, [C.gold, C.cream, ...cols], 12);
    this.pop(moduleId);
  }

  plantFx(moduleId: string) {
    const p = this.moduleScreenPos(moduleId);
    if (!p) return;
    this.fx.burst(p.x, p.y + this.L.tileW * 0.6, { kind: 'leaf', count: 8, colors: [C.leaf, C.leafDark, 0xa8ec8f], speed: [40, 120], angle: [-Math.PI * 0.85, -Math.PI * 0.15], gravity: 200, life: [0.5, 0.9], size: [6, 10], spin: 6, endScale: 0.5 });
    this.pop(moduleId);
  }

  coinFx(x: number, y: number) {
    this.fx.sparkle(x, y, [C.gold, 0xf6d27a, C.cream], 10);
  }

  celebrate(x: number, y: number) {
    this.fx.confetti(x, y, 50);
  }

  // ---------- Positions for hints and floating text ----------

  moduleScreenPos(id: string) {
    const m = this.state?.modules.find((x) => x.id === id);
    if (!m) return null;
    const p = tileCenter(this.L, m.col, m.row);
    return { x: p.x, y: p.y - this.L.tileW * 1.12 };
  }

  padScreenPos() {
    const p = this.padPos();
    return { x: p.x, y: p.y - this.L.tileW * 1.5 };
  }

  tileScreenPos(col: number, row: number) {
    return tileCenter(this.L, col, row);
  }

  crewScreenPos(id: string) {
    const c = this.crew.find((x) => x.id === id);
    if (!c) return null;
    return { x: c.root.x, y: c.root.y - this.L.tileW * 0.3 };
  }

  // ---------- Tapping ----------

  private tap(x: number, y: number) {
    const st = this.state;
    if (!st) return;
    const L = this.L;
    const s = L.tileW;
    if (this.placing) {
      const t = tileAt(L, x, y);
      if (t) this.handlers.onPlace(t.col, t.row);
      return;
    }
    // Rocket in the sky
    if (st.rocket.status === 'flying' && this.rocket.visible) {
      if (Math.hypot(x - this.rocket.x, y - (this.rocket.y - s * 0.4 * this.rocket.scale.y)) < s * 0.6) {
        this.handlers.onRocketInFlight();
        return;
      }
    }
    if (y < L.horizonY && Math.hypot(x - L.earth.x, y - this.earth.y) < L.earth.r * 1.2) {
      this.handlers.onEarth();
      return;
    }
    // Pad, landed rocket and supply pods
    const pad = this.padPos();
    const nearPad = Math.abs(x - (pad.x - s * 0.2)) < s * 0.75 && y > pad.y - s * 1.8 && y < pad.y + L.tileH * 0.75;
    if (nearPad) {
      this.handlers.onPad();
      return;
    }
    // Crew (generous touch target)
    let best: CrewWalker | null = null;
    let bestD = s * 0.32;
    for (const c of this.crew) {
      if (!c.root.visible) continue;
      const d = Math.hypot(x - c.root.x, y - (c.root.y - s * 0.2));
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (best) {
      this.handlers.onCrew(best.id);
      return;
    }
    // Modules: front rows first, each covers its tile plus the space above it
    const mods = [...st.modules].sort((a, b) => b.row - a.row);
    for (const m of mods) {
      const p = tileCenter(L, m.col, m.row);
      if (x > p.x - s * 0.5 && x < p.x + s * 0.5 && y < p.y + L.tileH * 0.5 && y > p.y - s * 1.05) {
        this.pop(m.id);
        this.handlers.onModule(m.id);
        return;
      }
    }
    const t = tileAt(L, x, y);
    if (t) this.handlers.onEmptyTile(t.col, t.row);
  }

  private thumbs = new Map<string, string>();

  /**
   * A small picture (data URL) of a building, the rocket or a crew member,
   * drawn with the same art as the base. Used in panels. Cached.
   */
  thumb(kind: string): string {
    const hit = this.thumbs.get(kind);
    if (hit) return hit;
    const g = new Graphics();
    const s = 96;
    try {
      if (kind === 'habitat') art.drawHabitat(g, s, 2);
      else if (kind === 'greenhouse')
        art.drawGreenhouse(g, s, 1, {
          plots: [
            { crop: 'lettuce', progress: 1, ready: true },
            { crop: 'potato', progress: 0.6, ready: false },
          ],
        });
      else if (kind === 'solar') art.drawSolar(g, s, 1, 0.7);
      else if (kind === 'galley') art.drawGalley(g, s, 1, false);
      else if (kind === 'rocket') art.drawRocket(g, s * 0.8);
      else if (kind.startsWith('crew-')) art.drawAstronaut(g, s * 1.4, JOB_COLOR[kind.slice(5)] ?? C.teal, { step: 0, wave: 0, face: 1 });
      const canvas = this.app.renderer.extract.canvas({ target: g, resolution: 2, antialias: true }) as HTMLCanvasElement;
      const url = canvas.toDataURL('image/png');
      this.thumbs.set(kind, url);
      return url;
    } catch {
      return '';
    } finally {
      g.destroy();
    }
  }

  /**
   * A picture of the colony for the Postcard: the whole screen, plus the part
   * worth framing (from just above Earth down to the bottom of the base), in picture pixels.
   */
  snapshot(state: GameState, now: number): { canvas: HTMLCanvasElement; focus: { x: number; y: number; w: number; h: number } } {
    const L = this.L;
    const res = Math.min(2, window.devicePixelRatio || 1);
    // Make sure everything is drawn and Earth is fully up before the photo.
    this.earthRise = 1;
    this.placeEarth();
    this.update(state, now, 0);
    this.placeG.visible = false;
    this.fx.layer.visible = false;
    this.app.renderer.render(this.app.stage);
    const canvas = this.app.renderer.extract.canvas({
      target: this.app.stage,
      frame: new Rectangle(0, 0, L.w, L.h),
      resolution: res,
    }) as HTMLCanvasElement;
    this.placeG.visible = true;
    this.fx.layer.visible = true;
    const k = canvas.width / L.w;
    const x0 = Math.max(0, Math.min(L.gridX, L.earth.x - L.earth.r) - 16);
    const x1 = Math.min(L.w, Math.max(L.gridX + L.cols * L.tileW, L.earth.x + L.earth.r) + 16);
    const y0 = Math.max(0, L.earth.y - L.earth.r * 2.2);
    const y1 = Math.min(L.h, L.gridY + L.rows * L.tileH + 14);
    return { canvas, focus: { x: x0 * k, y: y0 * k, w: (x1 - x0) * k, h: (y1 - y0) * k } };
  }

  /** Classic 2D has a fixed camera. */
  focus(_moduleId: string | null) {}

  /** Classic 2D shows the rocket leaving through its normal flight drawing. */
  launchHome() {}
}
