/**
 * The three looks for the Astro Colony look test. Each one draws the same small base
 * (draw.ts BASE and LOOP) with crew walking, a rocket on the pad, twinkling stars and one
 * planet slowly turning.
 */
import {
  BASE, CREW, FONT, H, N, TAU, W, disc, drawIcon, drawStars, dust, flame, glow, litFill, loopPath, makeCraters,
  makeStars, planet, planetBody, rgba, rocketAt, rr, tile, tileStar, toneGrad, walker,
  type C2, type Crater, type RocketState, type Scene, type Spot,
} from '../render2d/kit';
import { TONES } from '../ui/theme';

type Proj = (x: number, d: number) => { X: number; Y: number; k: number };

/** A and C stand on the Moon and look across the base: the back is smaller than the front. */
const GY = 304;
const side: Proj = (x, d) => ({ X: 180 + (x - 0.5) * W * (0.8 + 0.28 * d), Y: GY + 22 + d * 180, k: 0.64 + 0.5 * d });

/** The Moon's horizon: the top of a very big planet. */
function horizon(ctx: C2) {
  ctx.beginPath();
  ctx.arc(180, GY + 1400, 1400, 0, TAU);
}

function craters(ctx: C2, list: Crater[], rim: string) {
  for (const c of list) {
    const p = side(c.x, c.d);
    const rx = c.r * p.k;
    ctx.beginPath();
    ctx.ellipse(p.X, p.Y, rx, rx * 0.34, 0, 0, TAU);
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.X, p.Y, rx, rx * 0.34, 0, 0.15, Math.PI - 0.15);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/** Draw the base back to front, with the crew mixed in at their depth. */
function byDepth(t: number, drawSpot: (id: Spot, X: number, Y: number, k: number) => void, drawCrew: (i: number, X: number, Y: number, k: number, dir: number, step: number) => void) {
  const items: { d: number; fn: () => void }[] = BASE.map((b) => ({ d: b.d, fn: () => { const p = side(b.x, b.d); drawSpot(b.id, p.X, p.Y, p.k); } }));
  CREW.forEach((_, i) => {
    const w = walker(i, t);
    items.push({ d: w.d, fn: () => { const p = side(w.x, w.d); drawCrew(i, p.X, p.Y, p.k, w.dir, w.step); } });
  });
  items.sort((a, b) => a.d - b.d).forEach((it) => it.fn());
}

function shake(st: RocketState, t: number) {
  return st.shake ? Math.sin(t * 60) * st.shake * 0.8 : 0;
}

// =====================================================================================
// LOOK A: Star System. The base under Astro's Star System: Earth in the middle of tilted orbit
// rings, planets riding the rings, a violet sky. Buildings glow like Astro tiles.
// =====================================================================================
export function sceneA(): Scene {
  const stars = makeStars(11, 130, GY + 10);
  const pits = makeCraters(5, 16);
  const SL = (-12 * Math.PI) / 180;
  const CX = 180;
  const CY = 150;
  const orbit = (deg: number, r: number) => {
    const a = (deg * Math.PI) / 180;
    const x0 = Math.cos(a) * r;
    const y0 = Math.sin(a) * r * 0.5;
    const k = (Math.sin(a) + 1) / 2;
    return { x: CX + x0 * Math.cos(SL) - y0 * Math.sin(SL), y: CY + x0 * Math.sin(SL) + y0 * Math.cos(SL), s: 0.62 + 0.38 * k, o: 0.72 + 0.28 * k, front: Math.sin(a) > 0 };
  };
  const riders = [
    { r: 132, speed: 5, start: 20, size: 15, color: '#9B7CFF', st: { look: 'bands' as const, ring: 'saturn' as const, moons: 1 } },
    { r: 82, speed: -8, start: 230, size: 10, color: '#FF9B85', st: { look: 'craters' as const } },
    { r: 132, speed: 5, start: 200, size: 11, color: '#F4C468', st: { look: 'glow' as const, aura: true } },
  ];

  const spot = (ctx: C2, id: Spot, X: number, Y: number, k: number, t: number) => {
    const tone = id === 'habitat' ? 'plan' : id === 'greenhouse' ? 'comms' : id === 'greenhouse2' ? 'receipt' : id === 'pantry' ? 'invite' : id === 'solar' ? 'people' : id === 'tower' ? 'reply' : 'add';
    if (id !== 'pad') glow(ctx, X, Y, 44 * k, 11 * k, TONES[tone][0], 0.45);
    if (id === 'habitat') {
      const w = 74 * k;
      const bh = 11 * k;
      const dh = 38 * k;
      glow(ctx, X, Y - 26 * k, 60 * k, 44 * k, TONES.plan[0], 0.22);
      ctx.beginPath();
      ctx.moveTo(X - w / 2, Y);
      ctx.lineTo(X - w / 2, Y - bh);
      ctx.ellipse(X, Y - bh, w / 2, dh, 0, Math.PI, TAU);
      ctx.lineTo(X + w / 2, Y);
      ctx.closePath();
      litFill(ctx, 'plan', X - w / 2, Y - bh - dh, X + w / 2, Y, 1.2 * k);
      tileStar(ctx, X + w * 0.28, Y - bh - dh * 0.78, k);
      rr(ctx, X - 7 * k, Y - 17 * k, 14 * k, 17 * k, 6 * k);
      ctx.fillStyle = N.panel;
      ctx.fill();
      glow(ctx, X, Y - 8 * k, 12 * k, 12 * k, N.cyan, 0.5);
      drawIcon(ctx, 'home', X, Y - 32 * k, 17 * k);
      for (const dx of [-24, 24]) {
        glow(ctx, X + dx * k, Y - 6 * k, 6 * k, 6 * k, '#FFFFFF', 0.4);
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        disc(ctx, X + dx * k, Y - 6 * k, 2.2 * k);
        ctx.fill();
      }
    } else if (id === 'greenhouse' || id === 'greenhouse2') {
      const tn = id === 'greenhouse' ? 'comms' : 'receipt';
      const w = 54 * k;
      const dh = 42 * k;
      glow(ctx, X, Y - 20 * k, 46 * k, 36 * k, TONES[tn][0], 0.25);
      ctx.beginPath();
      ctx.moveTo(X - w / 2, Y);
      ctx.ellipse(X, Y, w / 2, dh, 0, Math.PI, TAU);
      ctx.closePath();
      litFill(ctx, tn, X - w / 2, Y - dh, X + w / 2, Y, 1.2 * k);
      ctx.strokeStyle = 'rgba(255,255,255,.2)';
      ctx.lineWidth = 1 * k;
      for (const f of [0.45, 0.8]) {
        ctx.beginPath();
        ctx.ellipse(X, Y, (w / 2) * f, dh, 0, Math.PI, TAU);
        ctx.stroke();
      }
      tileStar(ctx, X + w * 0.3, Y - dh * 0.75, k);
      drawIcon(ctx, 'crop', X, Y - 17 * k, 18 * k);
    } else if (id === 'pantry') {
      const w = 50 * k;
      const h = 32 * k;
      rr(ctx, X - w / 2, Y - h, w, h, 10 * k);
      litFill(ctx, 'invite', X - w / 2, Y - h, X + w / 2, Y, 1.2 * k);
      tileStar(ctx, X + w / 2 - 8 * k, Y - h + 7 * k, k);
      drawIcon(ctx, 'pantry', X, Y - h / 2, 17 * k);
    } else if (id === 'solar') {
      for (const dx of [-22, 0, 22]) {
        const px = X + dx * k;
        ctx.strokeStyle = rgba(N.accent, 0.45);
        ctx.lineWidth = 1.5 * k;
        ctx.beginPath();
        ctx.moveTo(px, Y);
        ctx.lineTo(px, Y - 12 * k);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px - 10 * k, Y - 10 * k);
        ctx.lineTo(px + 9 * k, Y - 13 * k);
        ctx.lineTo(px + 7 * k, Y - 30 * k);
        ctx.lineTo(px - 8 * k, Y - 26 * k);
        ctx.closePath();
        litFill(ctx, 'people', px - 10 * k, Y - 30 * k, px + 9 * k, Y - 10 * k, k);
        ctx.strokeStyle = 'rgba(255,255,255,.22)';
        ctx.beginPath();
        ctx.moveTo(px - 9 * k, Y - 18 * k);
        ctx.lineTo(px + 8 * k, Y - 21.5 * k);
        ctx.stroke();
      }
      glow(ctx, X + 10 * k, Y - 34 * k, 10 * k, 10 * k, '#FFFFFF', 0.25 + 0.2 * Math.sin(t * 1.3));
    } else if (id === 'tower') {
      ctx.strokeStyle = N.line2;
      ctx.lineWidth = 2.4 * k;
      ctx.beginPath();
      ctx.moveTo(X, Y);
      ctx.lineTo(X, Y - 62 * k);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(X, Y - 62 * k, 15 * k, 6 * k, -0.35, 0, TAU);
      litFill(ctx, 'reply', X - 15 * k, Y - 68 * k, X + 15 * k, Y - 56 * k, k);
      const on = Math.sin(t * 2.2) > 0.2;
      glow(ctx, X, Y - 74 * k, 12 * k, 12 * k, N.cyan, on ? 0.7 : 0.15);
      ctx.fillStyle = on ? '#FFFFFF' : N.cyan;
      disc(ctx, X, Y - 74 * k, 2.2 * k);
      ctx.fill();
    } else if (id === 'pad') {
      const st = rocketAt(t);
      glow(ctx, X, Y, 46 * k, 14 * k, N.violet, 0.4 + st.flame * 0.3);
      ctx.beginPath();
      ctx.ellipse(X, Y, 34 * k, 10 * k, 0, 0, TAU);
      ctx.fillStyle = rgba(N.violet, 0.16);
      ctx.fill();
      ctx.setLineDash([3, 6]);
      ctx.strokeStyle = N.line2;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.ellipse(X, Y, 22 * k, 6.5 * k, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(63,217,154,.45)';
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = t * 0.9 + (i * TAU) / 4;
        const lx = X + Math.cos(a) * 34 * k;
        const ly = Y + Math.sin(a) * 10 * k;
        glow(ctx, lx, ly, 5 * k, 5 * k, N.cyan, 0.6);
        ctx.fillStyle = '#FFFFFF';
        disc(ctx, lx, ly, 1.2 * k);
        ctx.fill();
      }
      dust(ctx, X, Y, k, st, N.muted);
      if (!st.gone) rocketA(ctx, X + shake(st, t), Y - st.h, k, st, t);
    }
  };

  const rocketA = (ctx: C2, X: number, Y: number, k: number, st: RocketState, t: number) => {
    const h = 62 * k;
    const w = 20 * k;
    flame(ctx, X, Y - 3 * k, 11 * k, 34 * k, st.flame, N.cyan, N.violet, t);
    glow(ctx, X, Y - h / 2, 30 * k, 40 * k, TONES.add[0], 0.3);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(X + s * w * 0.35, Y - 26 * k);
      ctx.quadraticCurveTo(X + s * w * 1.05, Y - 12 * k, X + s * w * 0.95, Y);
      ctx.lineTo(X + s * w * 0.3, Y - 6 * k);
      ctx.closePath();
      litFill(ctx, 'plan', X - w, Y - 26 * k, X + w, Y, k);
    }
    ctx.beginPath();
    ctx.moveTo(X, Y - h);
    ctx.bezierCurveTo(X + w * 0.75, Y - h * 0.72, X + w * 0.55, Y - h * 0.2, X + w * 0.38, Y - 3 * k);
    ctx.lineTo(X - w * 0.38, Y - 3 * k);
    ctx.bezierCurveTo(X - w * 0.55, Y - h * 0.2, X - w * 0.75, Y - h * 0.72, X, Y - h);
    ctx.closePath();
    litFill(ctx, 'add', X - w / 2, Y - h, X + w / 2, Y, 1.2 * k);
    glow(ctx, X, Y - h * 0.58, 9 * k, 9 * k, N.cyan, 0.7);
    ctx.fillStyle = N.cyan;
    disc(ctx, X, Y - h * 0.58, 4.2 * k);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    disc(ctx, X - 1.3 * k, Y - h * 0.58 - 1.3 * k, 1.3 * k);
    ctx.fill();
    tileStar(ctx, X + 6 * k, Y - h * 0.8, k * 0.8);
  };

  const crew = (ctx: C2, i: number, X: number, Y: number, k: number, dir: number, step: number) => {
    const c = CREW[i];
    glow(ctx, X, Y, 9 * k, 3 * k, c.color, 0.5);
    ctx.strokeStyle = rgba(c.color, 0.95);
    ctx.lineWidth = 2.6 * k;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(X + s * 2 * k, Y - 6 * k);
      ctx.lineTo(X + s * 2 * k + step * s * 1.8 * k, Y - 0.5 * k);
      ctx.stroke();
    }
    rr(ctx, X - 4.5 * k, Y - 15 * k, 9 * k, 10 * k, 3.5 * k);
    ctx.fillStyle = toneGrad(ctx, 'copy', X - 4.5 * k, Y - 15 * k, X + 4.5 * k, Y - 5 * k);
    ctx.fill();
    const hy = Y - 20 * k + Math.abs(step) * 0.6 * k;
    planetBody(ctx, X, hy, 6 * k, c.color, c.look, 0);
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath();
    ctx.ellipse(X + dir * 2.2 * k, hy - 0.5 * k, 2.6 * k, 1.8 * k, 0, 0, TAU);
    ctx.fill();
  };

  return (ctx, t) => {
    ctx.fillStyle = N.bg;
    ctx.fillRect(0, 0, W, H);
    glow(ctx, 60, 70, 190, 120, N.violet, 0.2);
    glow(ctx, 330, 250, 150, 90, N.violetDeep, 0.16);
    drawStars(ctx, stars, t, GY + 10);

    // The Star System: Earth in the middle, tilted orbit rings, planets riding them.
    glow(ctx, CX, CY, 144, 94, N.violet, 0.3, SL, N.cyan);
    const ring = (r: number, solid: boolean) => {
      ctx.beginPath();
      ctx.ellipse(CX, CY, r, r * 0.5, SL, 0, TAU);
      ctx.setLineDash(solid ? [] : [3, 6]);
      ctx.strokeStyle = solid ? 'rgba(63,217,154,.45)' : N.line2;
      ctx.lineWidth = solid ? 1.2 : 1;
      ctx.stroke();
      ctx.setLineDash([]);
    };
    ring(132, false);
    ring(82, true);
    const placed = riders.map((p) => ({ p, at: orbit(p.start + p.speed * t, p.r) }));
    const ride = (front: boolean) => {
      for (const { p, at } of placed) {
        if (at.front !== front) continue;
        ctx.globalAlpha = at.o;
        planet(ctx, at.x, at.y, p.size * at.s, p.color, p.st, t);
        ctx.globalAlpha = 1;
      }
    };
    ride(false);
    planet(ctx, CX, CY, 30, '#5CC2F2', { look: 'swirl', aura: true, turn: true }, t);
    ride(true);

    // The Moon underfoot: the top of a big planet, lit along its rim.
    const lift = ctx.createLinearGradient(0, GY - 46, 0, GY + 4);
    lift.addColorStop(0, rgba(N.violet, 0));
    lift.addColorStop(1, rgba(N.violet, 0.28));
    ctx.fillStyle = lift;
    ctx.fillRect(0, GY - 46, W, 52);
    ctx.save();
    horizon(ctx);
    const g = ctx.createLinearGradient(0, GY, 0, H);
    g.addColorStop(0, N.surface2);
    g.addColorStop(0.3, N.surface);
    g.addColorStop(0.7, N.panel);
    g.addColorStop(1, N.app);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    glow(ctx, 70, GY + 10, 200, 70, '#FFFFFF', 0.06);
    craters(ctx, pits, rgba(N.accent, 0.12));
    ctx.restore();
    ctx.beginPath();
    ctx.arc(180, GY + 1400, 1400, -Math.PI / 2 - 0.2, -Math.PI / 2 + 0.2);
    ctx.strokeStyle = rgba(N.accent, 0.6);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Paths: dashed like the orbit rings.
    loopPath(ctx, side);
    ctx.setLineDash([3, 6]);
    ctx.strokeStyle = rgba(N.accent, 0.35);
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.setLineDash([]);

    byDepth(t, (id, X, Y, k) => spot(ctx, id, X, Y, k, t), (i, X, Y, k, dir, step) => crew(ctx, i, X, Y, k, dir, step));
  };
}

// =====================================================================================
// LOOK B: Lit Tiles. The base as a clean, flat map: each building is an Astro action tile
// glowing on the dark Nebula ground, joined by dashed orbit paths. Crew are planet avatars.
// =====================================================================================
export function sceneB(): Scene {
  const stars = makeStars(23, 70, 200);
  const top: Proj = (x, d) => ({ X: 42 + x * 276, Y: 236 + d * 250, k: 1 });
  const SPOTS: Record<Spot, { tone: keyof typeof TONES; icon: Parameters<typeof tile>[5]; label: string }> = {
    habitat: { tone: 'plan', icon: 'home', label: 'Habitat' },
    greenhouse: { tone: 'comms', icon: 'greenhouse', label: 'Greenhouse' },
    greenhouse2: { tone: 'receipt', icon: 'crop', label: 'Greenhouse' },
    pantry: { tone: 'invite', icon: 'pantry', label: 'Pantry' },
    solar: { tone: 'people', icon: 'solar', label: 'Solar Farm' },
    tower: { tone: 'reply', icon: 'satellite', label: 'Radio' },
    pad: { tone: 'add', icon: 'rocket', label: 'Launch Pad' },
  };

  const label = (ctx: C2, X: number, Y: number, text: string) => {
    ctx.font = `700 10.5px ${FONT}`;
    const w = ctx.measureText(text).width + 14;
    rr(ctx, X - w / 2, Y, w, 18, 9);
    ctx.fillStyle = N.app;
    ctx.fill();
    ctx.strokeStyle = N.line;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = N.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, X, Y + 9.5);
  };

  return (ctx, t) => {
    ctx.fillStyle = N.app;
    ctx.fillRect(0, 0, W, H);
    glow(ctx, 260, 90, 170, 110, N.violet, 0.28, 0, N.cyan);
    drawStars(ctx, stars, t, 200);
    planet(ctx, 64, 74, 9, '#F07FB0', { look: 'craters' }, t);
    planet(ctx, 262, 96, 32, '#7C5CFF', { look: 'bands', ring: 'saturn', ringColor: '#E8E0C8', moons: 2, aura: true, turn: true }, t);

    // The ground: one Astro card, dotted like a map, with a soft violet light in the middle.
    const gx = 14;
    const gy = 182;
    rr(ctx, gx, gy, W - gx * 2, H - gy - 14, 28);
    ctx.fillStyle = N.panel;
    ctx.fill();
    ctx.save();
    ctx.clip();
    glow(ctx, 180, 360, 190, 170, N.violet, 0.16);
    ctx.fillStyle = rgba(N.line2, 0.7);
    for (let y = gy + 14; y < H - 20; y += 20) for (let x = gx + 14; x < W - gx; x += 20) { disc(ctx, x, y, 0.9); ctx.fill(); }
    ctx.restore();
    rr(ctx, gx, gy, W - gx * 2, H - gy - 14, 28);
    ctx.strokeStyle = N.line;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Paths: spokes from the habitat in the dashed outer ring style, the walking loop in the green inner ring style.
    const home = BASE.find((b) => b.id === 'habitat')!;
    const hp = top(home.x, home.d);
    ctx.setLineDash([3, 6]);
    ctx.strokeStyle = N.line2;
    ctx.lineWidth = 1.2;
    for (const b of BASE) {
      if (b.id === 'habitat') continue;
      const p = top(b.x, b.d);
      ctx.beginPath();
      ctx.moveTo(hp.X, hp.Y);
      ctx.lineTo(p.X, p.Y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    loopPath(ctx, top);
    ctx.strokeStyle = 'rgba(63,217,154,.45)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    const st = rocketAt(t);
    for (const b of BASE) {
      const p = top(b.x, b.d);
      const s = SPOTS[b.id];
      if (b.id === 'pad') {
        glow(ctx, p.X, p.Y, 46, 46, N.violet, 0.35 + st.flame * 0.3);
        disc(ctx, p.X, p.Y, 30);
        ctx.fillStyle = rgba(N.violet, 0.14);
        ctx.fill();
        ctx.setLineDash([3, 6]);
        ctx.strokeStyle = N.accent;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 4; i++) {
          const a = t * 0.9 + (i * TAU) / 4;
          glow(ctx, p.X + Math.cos(a) * 30, p.Y + Math.sin(a) * 30, 5, 5, N.cyan, 0.7);
        }
        dust(ctx, p.X, p.Y + 14, 1, st, N.muted);
        if (!st.gone) {
          const ry = p.Y - st.h;
          const rx = p.X + shake(st, t);
          flame(ctx, rx, ry + 15, 9, 30, st.flame, N.cyan, N.violet, t);
          glow(ctx, rx, ry, 28, 28, N.accent, 0.35);
          drawIcon(ctx, 'rocket', rx, ry, 40, '#FFFFFF', 0.22, 1.7);
        }
        label(ctx, p.X, p.Y + 36, s.label);
        continue;
      }
      glow(ctx, p.X, p.Y + 6, 48, 40, TONES[s.tone][0], 0.38);
      tile(ctx, p.X, p.Y, 50, s.tone, s.icon);
      label(ctx, p.X, p.Y + 31, s.label);
    }

    // Crew: Astro planet avatars with a letter, riding the loop.
    CREW.forEach((c, i) => {
      const w = walker(i, t);
      const p = top(w.x, w.d);
      const y = p.Y - Math.abs(w.step) * 1.2;
      glow(ctx, p.X, p.Y + 2, 14, 14, c.color, 0.45);
      planetBody(ctx, p.X, y, 9, c.color, c.look, 0);
      ctx.font = `800 9.5px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.fillText(c.letter, p.X, y + 1.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(c.letter, p.X, y + 0.5);
    });
  };
}

// =====================================================================================
// LOOK C: Retro Astro. 1950s chrome domes, a finned rocket and an antenna with a beacon,
// but every color, glow and the sky come from Astro. Warm amber is the kit's own amber.
// =====================================================================================
export function sceneC(): Scene {
  const stars = makeStars(37, 120, GY + 10);
  const pits = makeCraters(9, 14);
  const hills = (ctx: C2, base: number, amp: number, seed: number, color: string, rim: string) => {
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, base);
    for (let x = 0; x <= W; x += 6) {
      const y = base - amp * (0.55 + 0.45 * Math.sin(x / 47 + seed) * Math.sin(x / 23 + seed * 2.1));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1;
    ctx.stroke();
  };
  const chromeRadial = (ctx: C2, x: number, y: number, r: number) => {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, 0, x - r * 0.1, y - r * 0.1, r * 1.2);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.18, N.ink);
    g.addColorStop(0.5, N.muted);
    g.addColorStop(0.82, N.line2);
    g.addColorStop(1, N.surface);
    return g;
  };
  const chromeBand = (ctx: C2, x0: number, x1: number) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, N.line2);
    g.addColorStop(0.28, N.ink);
    g.addColorStop(0.45, '#FFFFFF');
    g.addColorStop(0.7, N.muted);
    g.addColorStop(1, N.line);
    return g;
  };
  const lamp = (ctx: C2, x: number, y: number, k: number, t: number, ph = 0) => {
    const a = 0.55 + 0.1 * Math.sin(t * 1.7 + ph);
    glow(ctx, x, y, 12 * k, 12 * k, N.amber, a);
    ctx.fillStyle = '#FFF3D6';
    disc(ctx, x, y, 2 * k);
    ctx.fill();
  };

  const spot = (ctx: C2, id: Spot, X: number, Y: number, k: number, t: number) => {
    ctx.beginPath();
    ctx.ellipse(X, Y, 34 * k, 6 * k, 0, 0, TAU);
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.fill();
    if (id === 'habitat') {
      const r = 38 * k;
      ctx.beginPath();
      ctx.ellipse(X, Y - 10 * k, r, r * 0.95, 0, Math.PI, TAU);
      ctx.closePath();
      ctx.fillStyle = chromeRadial(ctx, X, Y - 10 * k - r * 0.5, r);
      ctx.fill();
      glow(ctx, X + r * 0.5, Y - 30 * k, r * 0.5, r * 0.6, N.violet, 0.25);
      ctx.beginPath();
      ctx.ellipse(X, Y - 10 * k, r * 0.55, r * 0.95, 0, Math.PI, TAU);
      ctx.strokeStyle = rgba(N.line2, 0.8);
      ctx.lineWidth = 1;
      ctx.stroke();
      rr(ctx, X - r - 3 * k, Y - 12 * k, (r + 3 * k) * 2, 12 * k, 4 * k);
      ctx.fillStyle = N.surface2;
      ctx.fill();
      ctx.strokeStyle = N.violet;
      ctx.lineWidth = 1.4 * k;
      ctx.stroke();
      for (const dx of [-26, -13, 13, 26]) lamp(ctx, X + dx * k, Y - 6 * k, k * 0.8, t, dx);
      rr(ctx, X - 6 * k, Y - 15 * k, 12 * k, 15 * k, 6 * k);
      ctx.fillStyle = rgba(N.amber, 0.9);
      ctx.fill();
      glow(ctx, X, Y - 5 * k, 16 * k, 10 * k, N.amber, 0.45);
    } else if (id === 'greenhouse' || id === 'greenhouse2') {
      const r = 27 * k;
      const cy = Y - 4 * k;
      glow(ctx, X, cy - r * 0.4, r * 1.3, r, N.free, 0.3);
      for (const [dx, dy, s, c] of [[-12, -6, 7, '#11865E'], [0, -9, 9, N.free], [12, -5, 7, '#1F8F78'], [-5, -16, 6, '#7FE7C4'], [7, -18, 5, N.free]] as const) {
        ctx.fillStyle = c;
        disc(ctx, X + dx * k, cy + dy * k, s * k);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(X, cy, r, r, 0, Math.PI, TAU);
      ctx.closePath();
      ctx.fillStyle = rgba(N.cyan, 0.12);
      ctx.fill();
      ctx.strokeStyle = N.ink;
      ctx.lineWidth = 1.6 * k;
      ctx.stroke();
      ctx.strokeStyle = rgba(N.muted, 0.7);
      ctx.lineWidth = 0.9 * k;
      for (const f of [0.35, 0.72]) {
        ctx.beginPath();
        ctx.ellipse(X, cy, r * f, r, 0, Math.PI, TAU);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(X, cy - r * 0.45, r * 0.88, r * 0.14, 0, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(X, cy, r * 0.82, Math.PI * 1.15, Math.PI * 1.4);
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.lineWidth = 2 * k;
      ctx.lineCap = 'round';
      ctx.stroke();
      rr(ctx, X - r - 2 * k, cy, (r + 2 * k) * 2, 6 * k, 3 * k);
      ctx.fillStyle = chromeBand(ctx, X - r, X + r);
      ctx.fill();
    } else if (id === 'pantry') {
      const w = 50 * k;
      const h = 26 * k;
      ctx.beginPath();
      ctx.moveTo(X - w / 2, Y);
      ctx.ellipse(X, Y, w / 2, h, 0, Math.PI, TAU);
      ctx.closePath();
      ctx.fillStyle = chromeBand(ctx, X - w / 2, X + w / 2);
      ctx.fill();
      ctx.strokeStyle = rgba(N.line2, 0.9);
      ctx.lineWidth = 1;
      for (const f of [-0.6, -0.2, 0.2, 0.6]) {
        ctx.beginPath();
        ctx.moveTo(X + (f * w) / 2, Y);
        ctx.lineTo(X + (f * w) / 2, Y - h * Math.sqrt(1 - f * f));
        ctx.stroke();
      }
      rr(ctx, X - 7 * k, Y - 12 * k, 14 * k, 9 * k, 3 * k);
      ctx.fillStyle = rgba(N.amber, 0.9);
      ctx.fill();
      glow(ctx, X, Y - 8 * k, 14 * k, 8 * k, N.amber, 0.4);
    } else if (id === 'solar') {
      for (const dx of [-21, 0, 21]) {
        const px = X + dx * k;
        ctx.strokeStyle = chromeBand(ctx, px - 2, px + 2);
        ctx.lineWidth = 2 * k;
        ctx.beginPath();
        ctx.moveTo(px, Y);
        ctx.lineTo(px, Y - 14 * k);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px - 10 * k, Y - 12 * k);
        ctx.lineTo(px + 10 * k, Y - 15 * k);
        ctx.lineTo(px + 8 * k, Y - 32 * k);
        ctx.lineTo(px - 8 * k, Y - 28 * k);
        ctx.closePath();
        ctx.fillStyle = toneGrad(ctx, 'reply', px - 8 * k, Y - 32 * k, px + 10 * k, Y - 12 * k);
        ctx.fill();
        ctx.strokeStyle = N.ink;
        ctx.lineWidth = 1 * k;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.25)';
        ctx.beginPath();
        ctx.moveTo(px - 9 * k, Y - 20 * k);
        ctx.lineTo(px + 9 * k, Y - 23.5 * k);
        ctx.moveTo(px + 1 * k, Y - 13.5 * k);
        ctx.lineTo(px, Y - 30 * k);
        ctx.stroke();
      }
    } else if (id === 'tower') {
      ctx.strokeStyle = chromeBand(ctx, X - 3, X + 3);
      ctx.lineWidth = 3 * k;
      ctx.beginPath();
      ctx.moveTo(X, Y);
      ctx.lineTo(X, Y - 70 * k);
      ctx.stroke();
      ctx.lineWidth = 1.2 * k;
      ctx.strokeStyle = N.muted;
      ctx.beginPath();
      ctx.moveTo(X - 12 * k, Y);
      ctx.lineTo(X, Y - 40 * k);
      ctx.lineTo(X + 12 * k, Y);
      ctx.stroke();
      // the beacon: a ball with a tilted orbit ring, like the Astro mark
      const by = Y - 78 * k;
      const on = 0.5 + 0.5 * Math.sin(t * 2.4);
      glow(ctx, X, by, 18 * k, 18 * k, N.cyan, 0.25 + on * 0.5);
      ctx.fillStyle = chromeRadial(ctx, X, by, 6 * k);
      disc(ctx, X, by, 6 * k);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(X, by, 13 * k, 4 * k, -0.32, 0, TAU);
      ctx.strokeStyle = N.violet;
      ctx.lineWidth = 1.8 * k;
      ctx.stroke();
      ctx.fillStyle = N.cyan;
      disc(ctx, X + Math.cos(t * 1.5) * 13 * k, by + Math.sin(t * 1.5) * 4 * k - Math.cos(t * 1.5) * 4 * k, 1.8 * k);
      ctx.fill();
    } else if (id === 'pad') {
      const st = rocketAt(t);
      ctx.beginPath();
      ctx.ellipse(X, Y, 34 * k, 9 * k, 0, 0, TAU);
      ctx.fillStyle = N.surface2;
      ctx.fill();
      ctx.strokeStyle = N.line2;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(X, Y, 20 * k, 5 * k, 0, 0, TAU);
      ctx.strokeStyle = rgba(N.amber, 0.6);
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const s of [-1, 1]) {
        ctx.strokeStyle = N.muted;
        ctx.lineWidth = 1.4 * k;
        ctx.beginPath();
        ctx.moveTo(X + s * 38 * k, Y);
        ctx.lineTo(X + s * 38 * k, Y - 22 * k);
        ctx.stroke();
        lamp(ctx, X + s * 38 * k, Y - 23 * k, k, t, s);
      }
      dust(ctx, X, Y, k, st, N.muted);
      if (!st.gone) rocketC(ctx, X + shake(st, t), Y - st.h, k, st, t);
    }
  };

  const rocketC = (ctx: C2, X: number, Y: number, k: number, st: RocketState, t: number) => {
    const h = 74 * k;
    const w = 15 * k;
    flame(ctx, X, Y - 6 * k, 10 * k, 38 * k, st.flame, N.amber, N.danger, t);
    // three swept fins in Astro violet
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(X + s * w * 0.45, Y - 30 * k);
      ctx.quadraticCurveTo(X + s * w * 1.6, Y - 14 * k, X + s * w * 1.45, Y);
      ctx.lineTo(X + s * w * 0.5, Y - 9 * k);
      ctx.closePath();
      ctx.fillStyle = toneGrad(ctx, 'plan', X - w, Y - 30 * k, X + w, Y);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(X, Y - h);
    ctx.bezierCurveTo(X + w * 0.9, Y - h * 0.7, X + w * 0.62, Y - h * 0.18, X + w * 0.4, Y - 6 * k);
    ctx.lineTo(X - w * 0.4, Y - 6 * k);
    ctx.bezierCurveTo(X - w * 0.62, Y - h * 0.18, X - w * 0.9, Y - h * 0.7, X, Y - h);
    ctx.closePath();
    ctx.fillStyle = chromeBand(ctx, X - w * 0.7, X + w * 0.7);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = toneGrad(ctx, 'plan', X - w, Y - h, X + w, Y - h * 0.75);
    ctx.fillRect(X - w, Y - h, w * 2, h * 0.22);
    ctx.fillStyle = N.violet;
    ctx.fillRect(X - w, Y - h * 0.32, w * 2, 3 * k);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(X, Y - 26 * k);
    ctx.lineTo(X, Y - 4 * k);
    ctx.strokeStyle = toneGrad(ctx, 'plan', X, Y - 26 * k, X, Y);
    ctx.lineWidth = 3 * k;
    ctx.stroke();
    glow(ctx, X, Y - h * 0.55, 9 * k, 9 * k, N.cyan, 0.6);
    ctx.fillStyle = N.line2;
    disc(ctx, X, Y - h * 0.55, 5.4 * k);
    ctx.fill();
    ctx.fillStyle = N.cyan;
    disc(ctx, X, Y - h * 0.55, 3.9 * k);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    disc(ctx, X - 1.2 * k, Y - h * 0.55 - 1.2 * k, 1.2 * k);
    ctx.fill();
  };

  const crew = (ctx: C2, i: number, X: number, Y: number, k: number, dir: number, step: number) => {
    const c = CREW[i];
    ctx.beginPath();
    ctx.ellipse(X, Y, 6 * k, 1.8 * k, 0, 0, TAU);
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.fill();
    ctx.strokeStyle = N.muted;
    ctx.lineWidth = 2.8 * k;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(X + s * 2 * k, Y - 6 * k);
      ctx.lineTo(X + s * 2 * k + step * s * 1.8 * k, Y - 0.5 * k);
      ctx.stroke();
    }
    rr(ctx, X - 5 * k, Y - 16 * k, 10 * k, 11 * k, 4 * k);
    ctx.fillStyle = chromeBand(ctx, X - 5 * k, X + 5 * k);
    ctx.fill();
    ctx.fillStyle = c.color;
    ctx.fillRect(X - 5 * k, Y - 11 * k, 10 * k, 2 * k);
    const hy = Y - 21 * k + Math.abs(step) * 0.6 * k;
    ctx.fillStyle = rgba(c.color, 0.9);
    disc(ctx, X + dir * 0.8 * k, hy, 3.6 * k);
    ctx.fill();
    disc(ctx, X, hy, 6.5 * k);
    ctx.fillStyle = rgba(N.cyan, 0.14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = 1 * k;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(X, hy, 4.6 * k, Math.PI * 1.1, Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = N.muted;
    ctx.beginPath();
    ctx.moveTo(X + 3 * k, hy - 5.5 * k);
    ctx.lineTo(X + 5 * k, hy - 10 * k);
    ctx.stroke();
    ctx.fillStyle = N.danger;
    disc(ctx, X + 5 * k, hy - 10 * k, 1.2 * k);
    ctx.fill();
  };

  return (ctx, t) => {
    const sky = ctx.createLinearGradient(0, 0, 0, GY);
    sky.addColorStop(0, N.bg);
    sky.addColorStop(0.6, N.app);
    sky.addColorStop(1, '#151040');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    glow(ctx, 80, 120, 200, 120, N.violet, 0.3, -0.4);
    glow(ctx, 300, 40, 140, 80, N.cyan, 0.08);
    glow(ctx, 180, GY, 260, 60, N.violet, 0.35);
    drawStars(ctx, stars, t, GY + 10);
    planet(ctx, 74, 86, 10, '#F4C468', { look: 'ring', ring: 'dust', ringColor: '#C9CEEE' }, t);
    planet(ctx, 256, 128, 40, '#5CC2F2', { look: 'swirl', aura: true, turn: true, moons: 1 }, t);

    hills(ctx, GY - 6, 26, 1.3, N.surface, rgba(N.accent, 0.35));
    hills(ctx, GY + 6, 16, 4.1, N.surface2, rgba(N.violet, 0.5));
    const g = ctx.createLinearGradient(0, GY, 0, H);
    g.addColorStop(0, '#22285A');
    g.addColorStop(0.35, N.surface2);
    g.addColorStop(1, N.app);
    ctx.save();
    horizon(ctx);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    craters(ctx, pits, rgba(N.muted, 0.18));
    glow(ctx, 170, 420, 150, 60, N.amber, 0.06);
    ctx.restore();

    loopPath(ctx, side);
    ctx.strokeStyle = rgba(N.muted, 0.14);
    ctx.lineWidth = 7;
    ctx.stroke();

    byDepth(t, (id, X, Y, k) => spot(ctx, id, X, Y, k, t), (i, X, Y, k, dir, step) => crew(ctx, i, X, Y, k, dir, step));
  };
}
