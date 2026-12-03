/**
 * Astro Colony art: every building, the rocket, crew, rovers and pods, drawn in the Star
 * System look (lit like Astro action tiles: a two color gradient from the top left, a night
 * side, a light rim, one small star, and a soft glow). Sizes are in tile widths (s).
 * Each function draws standing on the point x, y (the middle of the footprint).
 */
import type { CropId } from '../config/balance';
import type { IconName } from '../ui/icons';
import { TONES, type Tone } from '../ui/theme';
import { N, TAU, disc, drawIcon, glow, litFill, planetBody, rgba, rr, tileStar, toneGrad, type C2, type Look } from './kit';

export const CROP_COLOR: Record<CropId, string> = { potato: '#F4C468', lettuce: '#3FD99A', strawberry: '#F07FB0', pumpkin: '#FF9B85' };

/** Kit group colors for the crew, in the order they arrive. */
export const CREW_COLORS = ['#9B7CFF', '#5CC2F2', '#F07FB0', '#3FD99A', '#F4C468', '#2FD3B8', '#8F9BFF', '#FF9B85'];
const HEADS: Look[] = ['swirl', 'bands', 'craters'];

export const KIND_TONE: Record<string, Tone> = { habitat: 'plan', greenhouse: 'comms', solar: 'people', galley: 'invite' };

/** Night: 0 in the day, 1 at night. Lights grow warmer and brighter with it. */
export interface Light {
  night: number;
  t: number;
}

function lamp(ctx: C2, x: number, y: number, r: number, color: string, a: number) {
  glow(ctx, x, y, r * 3.2, r * 3.2, color, 0.45 * a);
  ctx.fillStyle = rgba('#FFFFFF', 0.55 + 0.4 * a);
  disc(ctx, x, y, r);
  ctx.fill();
}

/** The tier (1 to 3) adds a little more on top: an antenna, then an orbit ring. */
function tierBits(ctx: C2, tier: number, x: number, top: number, k: number, L: Light, seed: number) {
  if (tier >= 2) {
    ctx.strokeStyle = rgba(N.accent, 0.7);
    ctx.lineWidth = 1.4 * k;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, top - 11 * k);
    ctx.stroke();
    const on = 0.5 + 0.5 * Math.sin(L.t * 2.4 + seed);
    lamp(ctx, x, top - 12.5 * k, 1.8 * k, N.cyan, on);
  }
  if (tier >= 3) {
    ctx.beginPath();
    ctx.ellipse(x, top + 10 * k, 24 * k, 6 * k, -0.28, Math.PI, TAU);
    ctx.strokeStyle = rgba(N.violet, 0.8);
    ctx.lineWidth = 2 * k;
    ctx.stroke();
  }
}

// ---------- buildings ----------

export function habitat(ctx: C2, x: number, y: number, s: number, tier: number, L: Light) {
  const k = s / 72;
  const w = 74 * k;
  const bh = 11 * k;
  const dh = 38 * k;
  glow(ctx, x, y, 48 * k, 12 * k, TONES.plan[0], 0.45);
  glow(ctx, x, y - 26 * k, 62 * k, 46 * k, TONES.plan[0], 0.18 + 0.1 * L.night);
  tierBits(ctx, tier, x, y - bh - dh, k, L, 1);
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x - w / 2, y - bh);
  ctx.ellipse(x, y - bh, w / 2, dh, 0, Math.PI, TAU);
  ctx.lineTo(x + w / 2, y);
  ctx.closePath();
  litFill(ctx, 'plan', x - w / 2, y - bh - dh, x + w / 2, y, 1.2 * k);
  if (tier >= 3) {
    ctx.beginPath();
    ctx.ellipse(x, y - 4 * k, 24 * k, 6 * k, -0.28, 0, Math.PI);
    ctx.strokeStyle = rgba(N.violet, 0.9);
    ctx.lineWidth = 2 * k;
    ctx.stroke();
  }
  tileStar(ctx, x + w * 0.28, y - bh - dh * 0.78, k);
  rr(ctx, x - 7 * k, y - 17 * k, 14 * k, 17 * k, 6 * k);
  ctx.fillStyle = N.panel;
  ctx.fill();
  glow(ctx, x, y - 8 * k, 13 * k, 13 * k, N.amber, 0.25 + 0.45 * L.night);
  drawIcon(ctx, 'home', x, y - 32 * k, 17 * k);
  for (const dx of [-24, 24]) lamp(ctx, x + dx * k, y - 6 * k, 2.2 * k, L.night > 0.4 ? N.amber : '#FFFFFF', 0.5 + 0.5 * L.night);
}

export interface PlotLook {
  crop: CropId | null;
  progress: number;
  ready: boolean;
}

export function greenhouse(ctx: C2, x: number, y: number, s: number, width: number, tier: number, plots: PlotLook[], L: Light) {
  const k = s / 72;
  const w = (56 + (width - 1) * 72) * k;
  const dh = (42 + (width - 1) * 4) * k;
  const tone: Tone = tier >= 3 ? 'receipt' : 'comms';
  glow(ctx, x, y, w * 0.85, 12 * k, TONES[tone][0], 0.45);
  glow(ctx, x, y - dh * 0.45, w * 0.8, dh * 0.9, TONES[tone][0], 0.16 + 0.12 * L.night);
  tierBits(ctx, tier, x, y - dh, k, L, 2);
  // Plants first, then the glass over them.
  const n = plots.length;
  const rows = n > 6 * width ? 2 : 1;
  const per = Math.ceil(n / rows);
  plots.forEach((p, i) => {
    const r = Math.floor(i / per);
    const c = i % per;
    const px = x - w * 0.36 + (w * 0.72 * (c + 0.5)) / per;
    const py = y - 5 * k - r * 9 * k;
    ctx.fillStyle = rgba('#11865E', 0.9);
    ctx.beginPath();
    ctx.ellipse(px, py, 5 * k, 1.8 * k, 0, 0, TAU);
    ctx.fill();
    if (!p.crop) return;
    const col = CROP_COLOR[p.crop];
    const hgt = (4 + 12 * p.progress) * k;
    ctx.strokeStyle = '#3FD99A';
    ctx.lineWidth = 1.6 * k;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, py - hgt);
    ctx.stroke();
    ctx.fillStyle = '#3FD99A';
    ctx.beginPath();
    ctx.ellipse(px - 2.6 * k, py - hgt * 0.6, 2.8 * k, 1.3 * k, -0.5, 0, TAU);
    ctx.ellipse(px + 2.6 * k, py - hgt * 0.75, 2.8 * k, 1.3 * k, 0.5, 0, TAU);
    ctx.fill();
    if (p.progress > 0.55 || p.ready) {
      if (p.ready) glow(ctx, px, py - hgt, 9 * k, 9 * k, col, 0.6 + 0.2 * Math.sin(L.t * 3 + i));
      ctx.fillStyle = col;
      disc(ctx, px, py - hgt, (p.ready ? 3.4 : 2.2) * k);
      ctx.fill();
    }
  });
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.ellipse(x, y, w / 2, dh, 0, Math.PI, TAU);
  ctx.closePath();
  const base = ctx.globalAlpha;
  ctx.globalAlpha = base * 0.5;
  ctx.fillStyle = toneGrad(ctx, tone, x - w / 2, y - dh, x + w / 2, y);
  ctx.fill();
  ctx.globalAlpha = base;
  ctx.strokeStyle = 'rgba(255,255,255,.3)';
  ctx.lineWidth = 1.2 * k;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.16)';
  ctx.lineWidth = 1 * k;
  for (const f of width > 1 ? [0.25, 0.5, 0.75] : [0.45, 0.8]) {
    ctx.beginPath();
    ctx.ellipse(x, y, (w / 2) * f, dh, 0, Math.PI, TAU);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x - w * 0.12, y - dh * 0.1, dh * 0.72, Math.PI * 1.18, Math.PI * 1.42);
  ctx.strokeStyle = 'rgba(255,255,255,.45)';
  ctx.lineWidth = 2 * k;
  ctx.lineCap = 'round';
  ctx.stroke();
  tileStar(ctx, x + w * 0.3, y - dh * 0.75, k);
  rr(ctx, x - w / 2 - 2 * k, y - 3 * k, w + 4 * k, 5 * k, 2.5 * k);
  ctx.fillStyle = toneGrad(ctx, tone, x - w / 2, y - 3 * k, x + w / 2, y + 2 * k);
  ctx.fill();
}

export function solar(ctx: C2, x: number, y: number, s: number, width: number, tier: number, charge: number, L: Light) {
  const k = s / 72;
  const n = 3 * width;
  const span = (66 + (width - 1) * 72) * k;
  glow(ctx, x, y, span * 0.6, 11 * k, TONES.people[0], 0.4);
  for (let i = 0; i < n; i++) {
    const px = x - span / 2 + (span * (i + 0.5)) / n;
    ctx.strokeStyle = rgba(N.accent, 0.45);
    ctx.lineWidth = 1.5 * k;
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.lineTo(px, y - 12 * k);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px - 10 * k, y - 10 * k);
    ctx.lineTo(px + 9 * k, y - 13 * k);
    ctx.lineTo(px + 7 * k, y - 30 * k);
    ctx.lineTo(px - 8 * k, y - 26 * k);
    ctx.closePath();
    litFill(ctx, 'people', px - 10 * k, y - 30 * k, px + 9 * k, y - 10 * k, k);
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath();
    ctx.moveTo(px - 9 * k, y - 18 * k);
    ctx.lineTo(px + 8 * k, y - 21.5 * k);
    ctx.moveTo(px, y - 11.5 * k);
    ctx.lineTo(px - 0.5 * k, y - 28 * k);
    ctx.stroke();
    // Charge glints along the panels as the batteries fill.
    if (charge > i / n) glow(ctx, px, y - 20 * k, 10 * k, 8 * k, N.cyan, 0.35 + 0.15 * Math.sin(L.t * 2 + i));
  }
  tierBits(ctx, tier, x + span / 2 - 4 * k, y - 30 * k, k, L, 3);
  // Battery: a small Astro tile with a charge bar.
  const bx = x + span / 2 + 2 * k;
  rr(ctx, bx - 6 * k, y - 16 * k, 12 * k, 16 * k, 4 * k);
  litFill(ctx, 'copy', bx - 6 * k, y - 16 * k, bx + 6 * k, y, k);
  const h = 11 * k * Math.max(0, Math.min(1, charge));
  rr(ctx, bx - 3 * k, y - 2.5 * k - h, 6 * k, Math.max(0.5, h), 2 * k);
  ctx.fillStyle = charge >= 0.98 ? N.amber : N.cyan;
  ctx.fill();
}

export function galley(ctx: C2, x: number, y: number, s: number, tier: number, cooking: boolean, L: Light) {
  const k = s / 72;
  const w = 56 * k;
  const h = 34 * k;
  glow(ctx, x, y, 42 * k, 11 * k, TONES.invite[0], 0.45);
  if (cooking) glow(ctx, x, y - h / 2, 50 * k, 36 * k, N.amber, 0.25);
  tierBits(ctx, tier, x - w * 0.25, y - h, k, L, 4);
  rr(ctx, x + w * 0.18, y - h - 12 * k, 9 * k, 16 * k, 3 * k);
  litFill(ctx, 'copy', x + w * 0.18, y - h - 12 * k, x + w * 0.18 + 9 * k, y - h + 4 * k, k);
  rr(ctx, x - w / 2, y - h, w, h, 11 * k);
  litFill(ctx, 'invite', x - w / 2, y - h, x + w / 2, y, 1.2 * k);
  tileStar(ctx, x + w / 2 - 8 * k, y - h + 7 * k, k);
  drawIcon(ctx, 'dinner', x - 9 * k, y - h / 2, 16 * k);
  rr(ctx, x + 4 * k, y - h * 0.62, 14 * k, 10 * k, 3 * k);
  ctx.fillStyle = N.panel;
  ctx.fill();
  glow(ctx, x + 11 * k, y - h * 0.62 + 5 * k, 12 * k, 9 * k, N.amber, cooking ? 0.8 : 0.2 + 0.4 * L.night);
}

/** A building going up: its outline in dashes, a scaffold, and a soft violet glow. */
export function construction(ctx: C2, x: number, y: number, s: number, width: number, t: number) {
  const k = s / 72;
  const w = (60 + (width - 1) * 72) * k;
  const h = 40 * k;
  glow(ctx, x, y - h / 2, w * 0.7, h, N.violet, 0.25 + 0.1 * Math.sin(t * 3));
  rr(ctx, x - w / 2, y - h, w, h, 12 * k);
  ctx.setLineDash([3 * k, 5 * k]);
  ctx.strokeStyle = N.accent;
  ctx.lineWidth = 1.4 * k;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = rgba(N.accent, 0.45);
  ctx.lineWidth = 1.2 * k;
  ctx.beginPath();
  for (const f of [-0.3, 0, 0.3]) {
    ctx.moveTo(x + f * w, y);
    ctx.lineTo(x + f * w, y - h);
  }
  ctx.moveTo(x - w * 0.3, y - h * 0.5);
  ctx.lineTo(x + w * 0.3, y - h * 0.5);
  ctx.stroke();
  const spark = (t * 1.3) % 1;
  glow(ctx, x - w * 0.3 + w * 0.6 * spark, y - h * 0.5, 7 * k, 7 * k, N.cyan, 0.8);
  drawIcon(ctx, 'build', x, y - h - 10 * k, 16 * k, N.accent);
}

/** A progress bar in Astro colors (violet into cyan on a dark track). */
export function progress(ctx: C2, x: number, y: number, s: number, f: number) {
  const w = s * 0.62;
  const h = Math.max(4, s * 0.075);
  rr(ctx, x - w / 2, y, w, h, h / 2);
  ctx.fillStyle = rgba(N.bg, 0.85);
  ctx.fill();
  ctx.strokeStyle = N.line2;
  ctx.lineWidth = 1;
  ctx.stroke();
  const fw = Math.max(h, w * Math.max(0, Math.min(1, f)));
  rr(ctx, x - w / 2, y, fw, h, h / 2);
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, N.violet);
  g.addColorStop(1, N.cyan);
  ctx.fillStyle = g;
  ctx.fill();
}

/** A round Astro chip floating over something that is ready. */
export function bubble(ctx: C2, x: number, y: number, s: number, icon: IconName, color: string, t: number) {
  const r = Math.max(13, s * 0.21);
  glow(ctx, x, y, r * 2, r * 2, color, 0.35 + 0.1 * Math.sin(t * 3));
  ctx.beginPath();
  ctx.moveTo(x - r * 0.35, y + r * 0.9);
  ctx.lineTo(x, y + r * 1.35);
  ctx.lineTo(x + r * 0.35, y + r * 0.9);
  ctx.fillStyle = N.surface2;
  ctx.fill();
  disc(ctx, x, y, r);
  ctx.fillStyle = N.surface2;
  ctx.fill();
  ctx.strokeStyle = rgba(color, 0.9);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawIcon(ctx, icon, x, y, r * 1.2, color, 0.25, 2);
}

// ---------- the pad, rocket and pods ----------

export function pad(ctx: C2, x: number, y: number, s: number, L: Light, busy: number) {
  const k = s / 72;
  glow(ctx, x, y, 48 * k, 15 * k, N.violet, 0.4 + 0.3 * busy);
  ctx.beginPath();
  ctx.ellipse(x, y, 34 * k, 11 * k, 0, 0, TAU);
  ctx.fillStyle = rgba(N.violet, 0.16);
  ctx.fill();
  ctx.setLineDash([3, 6]);
  ctx.strokeStyle = N.line2;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.ellipse(x, y, 22 * k, 7 * k, 0, 0, TAU);
  ctx.strokeStyle = 'rgba(63,217,154,.45)';
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = L.t * 0.9 + (i * TAU) / 4;
    lamp(ctx, x + Math.cos(a) * 34 * k, y + Math.sin(a) * 11 * k, 1.2 * k, N.cyan, 0.7 + 0.3 * L.night);
  }
}

export function flame(ctx: C2, x: number, y: number, w: number, len: number, f: number, t: number) {
  if (f <= 0) return;
  const fl = len * f * (0.85 + 0.15 * Math.sin(t * 40));
  glow(ctx, x, y + fl * 0.35, w * 2.4, w * 2.4, N.cyan, 0.35 * f);
  const g = ctx.createLinearGradient(x, y, x, y + fl);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.3, N.cyan);
  g.addColorStop(1, rgba(N.violet, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x - w * 0.45, y + fl * 0.6, x, y + fl);
  ctx.quadraticCurveTo(x + w * 0.45, y + fl * 0.6, x + w / 2, y);
  ctx.closePath();
  ctx.fill();
}

/** The rocket standing on x, y. rot tips it along its flight. */
export function rocket(ctx: C2, x: number, y: number, s: number, fl: number, t: number, rot = 0) {
  const k = s / 72;
  const h = 62 * k;
  const w = 20 * k;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  flame(ctx, 0, -3 * k, 11 * k, 34 * k, fl, t);
  glow(ctx, 0, -h / 2, 30 * k, 40 * k, TONES.add[0], 0.3);
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * w * 0.35, -26 * k);
    ctx.quadraticCurveTo(sd * w * 1.05, -12 * k, sd * w * 0.95, 0);
    ctx.lineTo(sd * w * 0.3, -6 * k);
    ctx.closePath();
    litFill(ctx, 'plan', -w, -26 * k, w, 0, k);
  }
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.bezierCurveTo(w * 0.75, -h * 0.72, w * 0.55, -h * 0.2, w * 0.38, -3 * k);
  ctx.lineTo(-w * 0.38, -3 * k);
  ctx.bezierCurveTo(-w * 0.55, -h * 0.2, -w * 0.75, -h * 0.72, 0, -h);
  ctx.closePath();
  litFill(ctx, 'add', -w / 2, -h, w / 2, 0, 1.2 * k);
  glow(ctx, 0, -h * 0.58, 9 * k, 9 * k, N.cyan, 0.7);
  ctx.fillStyle = N.cyan;
  disc(ctx, 0, -h * 0.58, 4.2 * k);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  disc(ctx, -1.3 * k, -h * 0.58 - 1.3 * k, 1.3 * k);
  ctx.fill();
  tileStar(ctx, 6 * k, -h * 0.8, k * 0.8);
  ctx.restore();
}

export function pod(ctx: C2, x: number, y: number, s: number, falling: boolean, t: number) {
  const k = s / 72;
  if (falling) {
    ctx.strokeStyle = rgba(N.accent, 0.6);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 9 * k, y - 16 * k);
    ctx.lineTo(x - 14 * k, y - 34 * k);
    ctx.moveTo(x + 9 * k, y - 16 * k);
    ctx.lineTo(x + 14 * k, y - 34 * k);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y - 36 * k, 18 * k, 9 * k, 0, Math.PI, TAU);
    ctx.closePath();
    litFill(ctx, 'profile', x - 18 * k, y - 45 * k, x + 18 * k, y - 36 * k, k);
    flame(ctx, x, y, 6 * k, 10 * k, 0.5, t);
  }
  glow(ctx, x, y, 18 * k, 6 * k, TONES.invite[0], 0.4);
  rr(ctx, x - 10 * k, y - 18 * k, 20 * k, 18 * k, 7 * k);
  litFill(ctx, 'invite', x - 10 * k, y - 18 * k, x + 10 * k, y, k);
  drawIcon(ctx, 'box', x, y - 9 * k, 11 * k);
}

// ---------- crew and rovers ----------

/** A crew member: a suit in Astro tile colors and a little planet for a helmet. */
export function crew(ctx: C2, x: number, y: number, s: number, color: string, i: number, step: number, face: number, wave: number, L: Light) {
  const k = s / 64;
  glow(ctx, x, y, 9 * k, 3 * k, color, 0.5);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6 * k;
  ctx.lineCap = 'round';
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + sd * 2 * k, y - 6 * k);
    ctx.lineTo(x + sd * 2 * k + Math.sin(step) * sd * 1.8 * k, y - 0.5 * k);
    ctx.stroke();
  }
  rr(ctx, x - 4.5 * k, y - 15 * k, 9 * k, 10 * k, 3.5 * k);
  ctx.fillStyle = toneGrad(ctx, 'copy', x - 4.5 * k, y - 15 * k, x + 4.5 * k, y - 5 * k);
  ctx.fill();
  if (wave > 0) {
    ctx.strokeStyle = N.ink;
    ctx.lineWidth = 2 * k;
    ctx.beginPath();
    ctx.moveTo(x + 4 * k, y - 12 * k);
    ctx.lineTo(x + 9 * k, y - 18 * k + Math.sin(L.t * 14) * 2 * k);
    ctx.stroke();
  }
  const hy = y - 20 * k - Math.abs(Math.sin(step)) * 0.6 * k;
  planetBody(ctx, x, hy, 6 * k, color, HEADS[i % HEADS.length], 0);
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath();
  ctx.ellipse(x + face * 2.2 * k, hy - 0.5 * k, 2.6 * k, 1.8 * k, 0, 0, TAU);
  ctx.fill();
  if (L.night > 0.5) glow(ctx, x + face * 3 * k, hy, 8 * k, 5 * k, '#FFFFFF', 0.25 * L.night);
}

export function rover(ctx: C2, x: number, y: number, s: number, face: number, t: number, L: Light) {
  const k = s / 72;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  glow(ctx, 0, 0, 22 * k, 6 * k, TONES.people[0], 0.45);
  rr(ctx, -15 * k, -17 * k, 30 * k, 11 * k, 5 * k);
  litFill(ctx, 'people', -15 * k, -17 * k, 15 * k, -6 * k, k);
  ctx.strokeStyle = rgba(N.accent, 0.8);
  ctx.lineWidth = 1.2 * k;
  ctx.beginPath();
  ctx.moveTo(-8 * k, -17 * k);
  ctx.lineTo(-10 * k, -26 * k);
  ctx.stroke();
  lamp(ctx, -10 * k, -27 * k, 1.4 * k, N.cyan, 0.5 + 0.5 * Math.sin(t * 4));
  for (const wx of [-9, 9]) {
    ctx.save();
    ctx.translate(wx * k, -4 * k);
    ctx.rotate(t * 6);
    disc(ctx, 0, 0, 4.4 * k);
    ctx.fillStyle = N.surface;
    ctx.fill();
    ctx.strokeStyle = N.line2;
    ctx.lineWidth = 1.4 * k;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3 * k, 0);
    ctx.lineTo(3 * k, 0);
    ctx.stroke();
    ctx.restore();
  }
  lamp(ctx, 15 * k, -12 * k, 1.6 * k, L.night > 0.4 ? N.amber : '#FFFFFF', 0.6 + 0.4 * L.night);
  if (L.night > 0.3) glow(ctx, 30 * k, -6 * k, 20 * k, 6 * k, N.amber, 0.3 * L.night);
  ctx.restore();
}

/** A path lamp: dark in the day, a warm amber pool at dusk. */
export function pathLamp(ctx: C2, x: number, y: number, s: number, L: Light) {
  const k = s / 72;
  ctx.strokeStyle = N.line2;
  ctx.lineWidth = 1.6 * k;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 16 * k);
  ctx.stroke();
  if (L.night > 0.05) glow(ctx, x, y, 22 * k, 7 * k, N.amber, 0.35 * L.night);
  lamp(ctx, x, y - 17 * k, 2 * k, L.night > 0.05 ? N.amber : N.muted, 0.2 + 0.8 * L.night);
}

/** The observatory (a sky sight at level 15): a dome with a slot and a telescope. */
export function observatory(ctx: C2, x: number, y: number, s: number, L: Light) {
  const k = s / 72;
  glow(ctx, x, y, 34 * k, 9 * k, TONES.reply[0], 0.45);
  rr(ctx, x - 20 * k, y - 16 * k, 40 * k, 16 * k, 4 * k);
  litFill(ctx, 'copy', x - 20 * k, y - 16 * k, x + 20 * k, y, k);
  ctx.beginPath();
  ctx.moveTo(x - 22 * k, y - 15 * k);
  ctx.ellipse(x, y - 15 * k, 22 * k, 22 * k, 0, Math.PI, TAU);
  ctx.closePath();
  litFill(ctx, 'reply', x - 22 * k, y - 37 * k, x + 22 * k, y - 15 * k, 1.2 * k);
  ctx.save();
  ctx.translate(x + 2 * k, y - 26 * k);
  ctx.rotate(-0.7 + Math.sin(L.t * 0.2) * 0.15);
  rr(ctx, -3 * k, -22 * k, 6 * k, 22 * k, 3 * k);
  ctx.fillStyle = N.ink;
  ctx.fill();
  glow(ctx, 0, -22 * k, 6 * k, 6 * k, N.cyan, 0.8);
  ctx.restore();
  tileStar(ctx, x + 14 * k, y - 30 * k, k);
}
