/**
 * All the drawings, made from simple shapes. No image files.
 * Each function draws around (0, 0) = the middle of the tile floor.
 * `s` is the drawing size in pixels (about one tile wide).
 *
 * Buildings return a little `Deco` list: glowing lights and spots that puff steam
 * or sparks. The World animates those, so the drawing itself never has to be redone.
 */
import { Graphics } from 'pixi.js';
import { C, CROP_COLOR } from './palette';

export const OUT = 0x251b4d;

export interface Light {
  x: number;
  y: number;
  r: number;
  color: number;
  /** Blinks per second; 0 = a gentle steady glow. */
  blink?: number;
  phase?: number;
  alpha?: number;
}
export interface Emitter {
  x: number;
  y: number;
  kind: 'steam' | 'spark' | 'smoke';
}
export interface Deco {
  lights: Light[];
  emit: Emitter[];
}
const deco = (): Deco => ({ lights: [], emit: [] });

const lwOf = (s: number) => Math.max(1.3, s * 0.022);
const ol = (s: number, k = 1) => ({ width: lwOf(s) * k, color: OUT, join: 'round' as const, cap: 'round' as const });

function dome(g: Graphics, cx: number, cy: number, r: number, ry = r) {
  const steps = 28;
  g.moveTo(cx - r, cy);
  for (let i = 1; i <= steps; i++) {
    const t = Math.PI + (Math.PI * i) / steps;
    g.lineTo(cx + r * Math.cos(t), cy + ry * Math.sin(t));
  }
  g.closePath();
}

function halfEllipse(g: Graphics, cx: number, cy: number, rx: number, ry: number, steps = 18) {
  for (let i = 0; i <= steps; i++) {
    const t = Math.PI + (Math.PI * i) / steps;
    const x = cx + rx * Math.cos(t);
    const y = cy + ry * Math.sin(t);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
}

export function shadow(g: Graphics, s: number, wide = 0.44) {
  g.ellipse(s * 0.03, s * 0.07, s * wide, s * 0.13).fill({ color: 0x120c2e, alpha: 0.38 });
  g.ellipse(s * 0.03, s * 0.07, s * wide * 0.78, s * 0.09).fill({ color: 0x120c2e, alpha: 0.18 });
}

function levelPips(g: Graphics, s: number, level: number) {
  const gap = s * 0.085;
  const start = -((level - 1) * gap) / 2;
  const y = s * 0.17;
  g.roundRect(start - s * 0.05, y - s * 0.038, (level - 1) * gap + s * 0.1, s * 0.076, s * 0.038).fill({ color: OUT, alpha: 0.7 });
  for (let i = 0; i < level; i++) {
    g.circle(start + i * gap, y, s * 0.024).fill(C.gold);
    g.circle(start + i * gap - s * 0.007, y - s * 0.008, s * 0.009).fill({ color: 0xfff1c4, alpha: 0.9 });
  }
}

function porthole(g: Graphics, x: number, y: number, r: number, s: number, glow = 0xffd27a) {
  g.circle(x, y, r).fill(C.chromeDark).stroke(ol(s, 0.8));
  g.circle(x, y, r * 0.7).fill(glow);
  g.circle(x - r * 0.22, y - r * 0.22, r * 0.22).fill({ color: 0xffffff, alpha: 0.75 });
}

function rivets(g: Graphics, x0: number, x1: number, y: number, n: number, r: number) {
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
    g.circle(x, y, r).fill({ color: 0xffffff, alpha: 0.55 });
  }
}

// ---------- Habitat ----------

function sidePod(g: Graphics, x: number, y: number, r: number, s: number, d: Deco) {
  g.roundRect(x - r * 1.05, y - r * 0.12, r * 2.1, r * 0.4, r * 0.18).fill(C.chromeDark).stroke(ol(s, 0.8));
  dome(g, x, y, r);
  g.fill(C.chromeMid).stroke(ol(s, 0.8));
  g.moveTo(x + r * 0.2, y).arc(x, y, r, -Math.PI * 0.4, 0).closePath().fill({ color: C.chromeDark, alpha: 0.35 });
  porthole(g, x, y - r * 0.45, r * 0.26, s);
  d.lights.push({ x, y: y - r * 0.45, r: r * 0.9, color: 0xffc865, alpha: 0.35 });
}

export function drawHabitat(g: Graphics, s: number, level: number): Deco {
  const d = deco();
  shadow(g, s, 0.5);
  const cy = -s * 0.06;
  if (level >= 2) sidePod(g, -s * 0.35, cy + s * 0.03, s * 0.16, s, d);
  if (level >= 3) sidePod(g, s * 0.36, cy + s * 0.04, s * 0.145, s, d);
  // Base ring with a gold trim
  g.roundRect(-s * 0.37, cy - s * 0.035, s * 0.74, s * 0.115, s * 0.05).fill(C.chromeDark).stroke(ol(s));
  g.rect(-s * 0.35, cy + s * 0.004, s * 0.7, s * 0.02).fill(C.gold);
  rivets(g, -s * 0.34, s * 0.34, cy + s * 0.05, 9, s * 0.008);

  const R = s * (0.3 + 0.012 * level);
  dome(g, 0, cy, R);
  g.fill(C.chrome).stroke(ol(s));
  // Rounded shading and a shine
  g.moveTo(R * 0.3, cy).arc(0, cy, R, -Math.PI * 0.4, 0).closePath().fill({ color: C.chromeMid, alpha: 0.75 });
  g.arc(0, cy, R * 0.8, Math.PI * 1.16, Math.PI * 1.4).stroke({ width: s * 0.03, color: 0xffffff, alpha: 0.85, cap: 'round' });
  // Rose band with rivets
  g.rect(-R * 0.955, cy - R * 0.31, R * 1.91, R * 0.14).fill(C.rose).stroke({ width: lwOf(s) * 0.6, color: OUT, alpha: 0.6 });
  rivets(g, -R * 0.9, R * 0.9, cy - R * 0.24, 10, s * 0.007);
  // Warm round windows
  for (const x of [-0.5, 0, 0.5]) {
    porthole(g, x * R, cy - R * 0.6, R * 0.13, s);
    d.lights.push({ x: x * R, y: cy - R * 0.6, r: R * 0.42, color: 0xffc865, alpha: 0.4 });
  }
  // Front door with a step
  g.roundRect(-s * 0.075, cy - s * 0.135, s * 0.15, s * 0.14, s * 0.065).fill(C.purple).stroke(ol(s));
  g.circle(0, cy - s * 0.085, s * 0.025).fill(0x9fe8dc);
  g.roundRect(-s * 0.1, cy, s * 0.2, s * 0.03, s * 0.012).fill(C.chromeMid).stroke(ol(s, 0.7));
  // Antenna with a blinking tip
  const top = cy - R;
  g.moveTo(0, top + s * 0.01).lineTo(0, top - s * 0.15).stroke({ width: Math.max(1.5, s * 0.025), color: OUT, cap: 'round' });
  g.moveTo(-s * 0.04, top - s * 0.07).lineTo(s * 0.04, top - s * 0.07).stroke({ width: Math.max(1, s * 0.015), color: OUT, cap: 'round' });
  g.circle(0, top - s * 0.165, s * 0.03).fill(level >= 5 ? C.gold : C.rose).stroke(ol(s, 0.6));
  d.lights.push({ x: 0, y: top - s * 0.165, r: s * 0.09, color: level >= 5 ? C.gold : 0xff6fa8, blink: 0.8 });
  if (level >= 4) {
    // Satellite dish
    const dx = R * 0.62;
    const dy = cy - R * 0.85;
    g.moveTo(dx - s * 0.02, dy + s * 0.05).lineTo(dx + s * 0.03, dy - s * 0.02).stroke({ width: Math.max(1, s * 0.018), color: OUT });
    g.ellipse(dx + s * 0.05, dy - s * 0.04, s * 0.075, s * 0.035).fill(C.chrome).stroke(ol(s, 0.7));
    g.circle(dx + s * 0.05, dy - s * 0.04, s * 0.012).fill(C.rose);
  }
  if (level >= 5) {
    // A little Moonhaven flag
    const fx = -R * 0.55;
    const fy = cy - R * 0.82;
    g.moveTo(fx, fy).lineTo(fx, fy - s * 0.2).stroke({ width: Math.max(1, s * 0.016), color: OUT });
    g.poly([fx, fy - s * 0.2, fx - s * 0.13, fy - s * 0.17, fx, fy - s * 0.13]).fill(C.purple).stroke(ol(s, 0.6));
    g.circle(fx - s * 0.05, fy - s * 0.165, s * 0.015).fill(C.gold);
  }
  levelPips(g, s, level);
  return d;
}

// ---------- Greenhouse ----------

export interface GreenhouseLook {
  plots: { crop: string | null; progress: number; ready: boolean }[];
}

function sprout(g: Graphics, x: number, y: number, s: number, k: number) {
  const h = s * 0.06 * (0.6 + k);
  g.moveTo(x, y).lineTo(x, y - h).stroke({ width: Math.max(1, s * 0.014), color: C.leafDark, cap: 'round' });
  g.ellipse(x - s * 0.022, y - h, s * 0.024, s * 0.012).fill(C.leaf);
  g.ellipse(x + s * 0.022, y - h * 1.05, s * 0.024, s * 0.012).fill(C.leaf);
}

function plant(g: Graphics, x: number, y: number, s: number, crop: string, progress: number, ready: boolean) {
  const k = ready ? 1 : Math.max(0, Math.min(1, progress));
  if (!ready && k < 0.3) {
    sprout(g, x, y, s, k / 0.3);
    return;
  }
  const grow = ready ? 1 : 0.5 + 0.5 * ((k - 0.3) / 0.7);
  const col = CROP_COLOR[crop] ?? C.gold;
  switch (crop) {
    case 'potato': {
      const r = s * 0.04 * grow;
      g.circle(x - r, y - r * 1.6, r * 1.1).fill(C.leafDark);
      g.circle(x + r, y - r * 1.7, r * 1.1).fill(C.leafDark);
      g.circle(x, y - r * 2.4, r * 1.2).fill(C.leaf);
      g.circle(x - r * 0.4, y - r * 2.7, r * 0.4).fill({ color: 0xffffff, alpha: 0.25 });
      if (ready) {
        g.ellipse(x - r * 1.1, y - r * 0.2, r * 0.8, r * 0.55).fill(col).stroke(ol(s, 0.5));
        g.ellipse(x + r * 1.0, y - r * 0.1, r * 0.7, r * 0.5).fill(col).stroke(ol(s, 0.5));
      }
      break;
    }
    case 'lettuce': {
      const r = s * 0.045 * grow;
      g.ellipse(x - r * 0.9, y - r * 0.7, r * 0.9, r * 0.7).fill(0x3fae5a);
      g.ellipse(x + r * 0.9, y - r * 0.7, r * 0.9, r * 0.7).fill(0x3fae5a);
      g.ellipse(x, y - r * 1.1, r * 1.0, r * 0.9).fill(col);
      g.ellipse(x, y - r * 1.25, r * 0.55, r * 0.5).fill(0xa8ec8f);
      g.moveTo(x, y - r * 0.4).lineTo(x, y - r * 1.6).stroke({ width: 1, color: 0x3fae5a, alpha: 0.8 });
      break;
    }
    case 'strawberry': {
      const r = s * 0.04 * grow;
      g.ellipse(x - r * 0.9, y - r * 1.4, r * 0.9, r * 0.55).fill(C.leafDark);
      g.ellipse(x + r * 0.9, y - r * 1.5, r * 0.9, r * 0.55).fill(C.leafDark);
      g.ellipse(x, y - r * 2.0, r * 0.8, r * 0.6).fill(C.leaf);
      if (ready) {
        for (const [dx, dy] of [
          [-0.8, -0.5],
          [0.7, -0.4],
          [0, -0.9],
        ]) {
          const bx = x + dx * r;
          const by = y + dy * r;
          g.poly([bx - r * 0.45, by - r * 0.3, bx + r * 0.45, by - r * 0.3, bx, by + r * 0.55]).fill(col).stroke(ol(s, 0.45));
          g.circle(bx - r * 0.12, by - r * 0.08, r * 0.06).fill(0xfff1a8);
          g.circle(bx + r * 0.14, by + r * 0.06, r * 0.06).fill(0xfff1a8);
        }
      } else if (k > 0.6) {
        g.circle(x - r * 0.6, y - r * 0.6, r * 0.28).fill(0xffffff);
        g.circle(x + r * 0.6, y - r * 0.7, r * 0.28).fill(0xffffff);
      }
      break;
    }
    case 'pumpkin': {
      const r = s * 0.045 * grow;
      g.moveTo(x - r * 1.6, y - r * 0.2).quadraticCurveTo(x, y - r * 1.4, x + r * 1.6, y - r * 0.3).stroke({ width: Math.max(1, s * 0.012), color: C.leafDark });
      g.ellipse(x - r * 1.3, y - r * 0.9, r * 0.6, r * 0.4).fill(C.leaf);
      g.ellipse(x + r * 1.3, y - r * 0.9, r * 0.6, r * 0.4).fill(C.leafDark);
      const pr = r * (ready ? 1.05 : 0.6);
      g.ellipse(x, y - pr * 0.75, pr * 1.1, pr * 0.8).fill(col).stroke(ol(s, 0.5));
      g.ellipse(x, y - pr * 0.75, pr * 0.45, pr * 0.8).stroke({ width: 1, color: 0xb85a12, alpha: 0.8 });
      g.rect(x - pr * 0.08, y - pr * 1.75, pr * 0.16, pr * 0.3).fill(C.leafDark);
      break;
    }
    default:
      g.circle(x, y - s * 0.05, s * 0.04).fill(col);
  }
}

export function drawGreenhouse(g: Graphics, s: number, level: number, look: GreenhouseLook): Deco {
  const d = deco();
  shadow(g, s, 0.5);
  const cy = -s * 0.06;
  const R = s * (0.36 + 0.01 * level);
  // Base ring
  g.roundRect(-R - s * 0.04, cy - s * 0.035, 2 * R + s * 0.08, s * 0.12, s * 0.05).fill(C.chromeDark).stroke(ol(s));
  g.rect(-R - s * 0.02, cy + s * 0.004, 2 * R + s * 0.04, s * 0.022).fill(C.gold);
  // Soil bed
  g.roundRect(-R * 0.86, cy - s * 0.05, R * 1.72, s * 0.05, s * 0.02).fill(0x6b4630);
  g.roundRect(-R * 0.86, cy - s * 0.05, R * 1.72, s * 0.015, s * 0.008).fill(0x8a5d3e);
  // Grow-light glow inside
  dome(g, 0, cy, R * 0.98);
  g.fill({ color: 0xff9ad1, alpha: 0.08 });
  const n = look.plots.length;
  for (let i = 0; i < n; i++) {
    const p = look.plots[i];
    const x = -R * 0.7 + (R * 1.4 * (i + 0.5)) / n;
    const y = cy - s * 0.045;
    if (!p.crop) {
      g.ellipse(x, y + s * 0.005, s * 0.035, s * 0.012).fill({ color: 0x4a2f20, alpha: 0.9 });
      continue;
    }
    plant(g, x, y, s * (n > 4 ? 0.85 : 1), p.crop, p.progress, p.ready);
  }
  // Glass
  dome(g, 0, cy, R);
  g.fill({ color: C.glass, alpha: 0.26 });
  const sw = Math.max(1, s * 0.016);
  for (const k of [0.36, 0.72]) {
    halfEllipse(g, 0, cy, R * k, R);
    g.stroke({ width: sw, color: C.chrome, alpha: 0.85 });
  }
  g.moveTo(-R * 0.866, cy - R * 0.5).lineTo(R * 0.866, cy - R * 0.5).stroke({ width: sw, color: C.chrome, alpha: 0.85 });
  dome(g, 0, cy, R);
  g.stroke({ width: Math.max(2, s * 0.045), color: OUT });
  dome(g, 0, cy, R);
  g.stroke({ width: Math.max(1.2, s * 0.022), color: C.chrome });
  // Reflections
  g.arc(0, cy, R * 0.86, Math.PI * 1.12, Math.PI * 1.33).stroke({ width: s * 0.03, color: 0xffffff, alpha: 0.7, cap: 'round' });
  g.arc(0, cy, R * 0.86, Math.PI * 1.4, Math.PI * 1.45).stroke({ width: s * 0.03, color: 0xffffff, alpha: 0.5, cap: 'round' });
  // Top vent
  g.roundRect(-s * 0.05, cy - R - s * 0.04, s * 0.1, s * 0.05, s * 0.02).fill(C.chromeMid).stroke(ol(s, 0.7));
  g.circle(0, cy - R - s * 0.055, s * 0.026).fill(C.teal).stroke(ol(s, 0.6));
  d.lights.push({ x: 0, y: cy - R - s * 0.055, r: s * 0.08, color: 0x6ff5df, blink: 0.35 });
  d.lights.push({ x: 0, y: cy - R * 0.45, r: R * 1.0, color: 0xff9ad1, alpha: 0.18 });
  levelPips(g, s, level);
  return d;
}

// ---------- Solar Farm ----------

export function drawSolar(g: Graphics, s: number, level: number, charge: number): Deco {
  const d = deco();
  shadow(g, s, 0.5);
  const panels = Math.min(4, 1 + Math.ceil(level / 2));
  const span = s * 0.62;
  const pw = span / panels;
  const x0all = -s * 0.42;
  for (let i = 0; i < panels; i++) {
    const x0 = x0all + i * pw + pw * 0.06;
    const w = pw * 0.88;
    const yb = -s * 0.11;
    const yt = -s * 0.37;
    // Stand
    g.moveTo(x0 + w * 0.5, s * 0.03).lineTo(x0 + w * 0.5, yb + s * 0.03).stroke({ width: Math.max(1.5, s * 0.03), color: OUT, cap: 'round' });
    g.moveTo(x0 + w * 0.5, s * 0.03).lineTo(x0 + w * 0.5, yb + s * 0.03).stroke({ width: Math.max(1, s * 0.014), color: C.chromeMid, cap: 'round' });
    g.ellipse(x0 + w * 0.5, s * 0.035, s * 0.03, s * 0.012).fill(C.chromeDark);
    // Panel
    const quad = [x0, yb, x0 + w, yb, x0 + w * 0.9, yt, x0 + w * 0.1, yt];
    g.poly(quad).fill(0x2b2486).stroke({ width: lwOf(s), color: OUT, join: 'round' });
    // Cells
    const rows = 3;
    const cols = 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ty0 = yt + ((yb - yt) * r) / rows;
        const ty1 = yt + ((yb - yt) * (r + 1)) / rows;
        const in0 = 0.1 * (1 - r / rows);
        const in1 = 0.1 * (1 - (r + 1) / rows);
        const lx0 = x0 + w * (in0 + ((1 - 2 * in0) * c) / cols);
        const lx1 = x0 + w * (in0 + ((1 - 2 * in0) * (c + 1)) / cols);
        const bx0 = x0 + w * (in1 + ((1 - 2 * in1) * c) / cols);
        const bx1 = x0 + w * (in1 + ((1 - 2 * in1) * (c + 1)) / cols);
        const pad = s * 0.006;
        g.poly([lx0 + pad, ty0 + pad, lx1 - pad, ty0 + pad, bx1 - pad, ty1 - pad, bx0 + pad, ty1 - pad]).fill((r + c) % 2 ? 0x4338b8 : 0x3d33a8);
      }
    }
    // Gold frame and a shine
    g.poly(quad).stroke({ width: Math.max(1, s * 0.012), color: C.gold, join: 'round' });
    g.poly([x0 + w * 0.2, yt + s * 0.01, x0 + w * 0.36, yt + s * 0.01, x0 + w * 0.24, yb - s * 0.01, x0 + w * 0.08, yb - s * 0.01]).fill({ color: 0xffffff, alpha: 0.22 });
  }
  // Battery with a charge meter
  const bx = s * 0.3;
  const by = 0;
  g.roundRect(bx - s * 0.085, by - s * 0.2, s * 0.17, s * 0.2, s * 0.035).fill(C.chrome).stroke(ol(s));
  g.roundRect(bx - s * 0.085, by - s * 0.2, s * 0.17, s * 0.04, s * 0.02).fill(C.gold);
  g.roundRect(bx - s * 0.05, by - s * 0.145, s * 0.1, s * 0.12, s * 0.018).fill(C.ink);
  const fill = Math.max(0, Math.min(1, charge));
  if (fill > 0) g.roundRect(bx - s * 0.04, by - s * 0.035 - s * 0.1 * fill, s * 0.08, s * 0.1 * fill, s * 0.012).fill(fill >= 0.999 ? 0x8ff0a4 : C.gold);
  // Cable
  g.moveTo(x0all + span - pw * 0.4, s * 0.02).quadraticCurveTo(bx - s * 0.12, s * 0.07, bx - s * 0.07, by - s * 0.03).stroke({ width: Math.max(1, s * 0.014), color: OUT });
  d.lights.push({ x: bx, y: by - s * 0.18, r: s * 0.07, color: fill >= 0.999 ? 0x8ff0a4 : 0x6ff5df, blink: fill >= 0.999 ? 1.4 : 0.5 });
  levelPips(g, s, level);
  return d;
}

// ---------- Galley ----------

export function drawGalley(g: Graphics, s: number, level: number, cooking: boolean): Deco {
  const d = deco();
  shadow(g, s, 0.5);
  const cy = -s * 0.04;
  const w = s * 0.76;
  const h = s * 0.32;
  // Chimney
  g.roundRect(-w * 0.34, cy - h - s * 0.1, s * 0.08, s * 0.14, s * 0.015).fill(C.chromeDark).stroke(ol(s));
  g.roundRect(-w * 0.34 - s * 0.01, cy - h - s * 0.115, s * 0.1, s * 0.035, s * 0.012).fill(C.chromeMid).stroke(ol(s, 0.7));
  // Building
  g.roundRect(-w / 2, cy - h, w, h, s * 0.1).fill(C.cream).stroke(ol(s));
  g.roundRect(-w / 2, cy - h * 0.22, w, h * 0.22, s * 0.04).fill(C.teal).stroke(ol(s, 0.8));
  rivets(g, -w * 0.45, w * 0.45, cy - h * 0.11, 10, s * 0.007);
  // Big window with a warm glow and a counter
  const wx = -w * 0.4;
  const wy = cy - h * 0.82;
  const ww = w * 0.5;
  const wh = h * 0.5;
  g.roundRect(wx, wy, ww, wh, s * 0.035).fill(0xffd98a).stroke(ol(s, 0.9));
  g.rect(wx + s * 0.01, wy + wh * 0.62, ww - s * 0.02, wh * 0.16).fill(C.rose);
  g.circle(wx + ww * 0.3, wy + wh * 0.45, s * 0.022).fill(C.rose);
  g.circle(wx + ww * 0.62, wy + wh * 0.42, s * 0.02).fill(C.teal);
  g.poly([wx + s * 0.02, wy + s * 0.01, wx + ww * 0.3, wy + s * 0.01, wx + s * 0.02, wy + wh * 0.5]).fill({ color: 0xffffff, alpha: 0.45 });
  d.lights.push({ x: wx + ww / 2, y: wy + wh / 2, r: ww * 0.9, color: 0xffc865, alpha: 0.4 });
  // Striped awning over the window
  const ay = wy - s * 0.03;
  const stripes = 5;
  const sw = (ww + s * 0.04) / stripes;
  for (let i = 0; i < stripes; i++) {
    const x = wx - s * 0.02 + i * sw;
    g.rect(x, ay - s * 0.035, sw, s * 0.035).fill(i % 2 ? C.cream : C.rose);
    g.moveTo(x, ay).arc(x + sw / 2, ay, sw / 2, Math.PI, 0, true).closePath().fill(i % 2 ? C.cream : C.rose);
  }
  g.rect(wx - s * 0.02, ay - s * 0.035, ww + s * 0.04, s * 0.035).stroke(ol(s, 0.7));
  // Door
  g.roundRect(w * 0.16, cy - h * 0.78, w * 0.22, h * 0.78, s * 0.03).fill(C.purple).stroke(ol(s, 0.9));
  g.circle(w * 0.27, cy - h * 0.55, s * 0.028).fill(0x9fe8dc).stroke(ol(s, 0.5));
  g.circle(w * 0.2, cy - h * 0.32, s * 0.01).fill(C.gold);
  // Round sign with a pie
  const sx = w * 0.27;
  const sy = cy - h - s * 0.14;
  g.moveTo(sx, cy - h + s * 0.005).lineTo(sx, sy + s * 0.07).stroke({ width: Math.max(1.5, s * 0.022), color: OUT });
  g.circle(sx, sy, s * 0.085).fill(C.gold).stroke(ol(s));
  g.circle(sx, sy, s * 0.06).fill(C.cream);
  g.moveTo(sx, sy).arc(sx, sy, s * 0.045, -Math.PI * 0.15, Math.PI * 1.35).closePath().fill(C.rose);
  d.lights.push({ x: sx, y: sy, r: s * 0.16, color: C.gold, blink: 0.6, alpha: 0.35 });
  if (cooking) d.emit.push({ x: -w * 0.34 + s * 0.04, y: cy - h - s * 0.12, kind: 'steam' });
  levelPips(g, s, level);
  return d;
}

// ---------- Construction ----------

export function drawConstruction(g: Graphics, s: number): Deco {
  const d = deco();
  shadow(g, s, 0.46);
  const cy = -s * 0.04;
  g.roundRect(-s * 0.38, cy - s * 0.045, s * 0.76, s * 0.09, s * 0.03).fill(C.chromeDark).stroke(ol(s));
  // Hazard stripes
  for (let i = 0; i < 8; i++) {
    const x = -s * 0.36 + i * s * 0.09;
    g.poly([x, cy + s * 0.04, x + s * 0.045, cy + s * 0.04, x + s * 0.075, cy - s * 0.04, x + s * 0.03, cy - s * 0.04]).fill({ color: C.gold, alpha: 0.85 });
  }
  const pole = (x0: number, y0: number, x1: number, y1: number, w = 1) => {
    g.moveTo(x0, y0).lineTo(x1, y1).stroke({ width: Math.max(2.4, s * 0.034) * w, color: OUT, cap: 'round' });
    g.moveTo(x0, y0).lineTo(x1, y1).stroke({ width: Math.max(1.2, s * 0.018) * w, color: C.gold, cap: 'round' });
  };
  for (const x of [-0.28, 0, 0.28]) pole(x * s, cy - s * 0.02, x * s, cy - s * 0.4);
  for (const y of [0.14, 0.27, 0.4]) pole(-0.28 * s, cy - y * s, 0.28 * s, cy - y * s);
  pole(-0.28 * s, cy - s * 0.02, 0, cy - s * 0.27, 0.8);
  pole(0.28 * s, cy - s * 0.14, 0, cy - s * 0.4, 0.8);
  // Crane arm and hook
  pole(0.1 * s, cy - 0.4 * s, 0.1 * s, cy - 0.56 * s);
  pole(-0.12 * s, cy - 0.54 * s, 0.42 * s, cy - 0.54 * s, 0.9);
  g.moveTo(0.36 * s, cy - 0.54 * s).lineTo(0.36 * s, cy - 0.36 * s).stroke({ width: 1, color: OUT });
  g.roundRect(0.33 * s, cy - 0.37 * s, 0.06 * s, 0.05 * s, s * 0.01).fill(C.chromeMid).stroke(ol(s, 0.6));
  // Cones
  for (const x of [-0.34, 0.34]) {
    g.poly([x * s - s * 0.04, cy + s * 0.05, x * s + s * 0.04, cy + s * 0.05, x * s, cy - s * 0.06]).fill(C.orange).stroke(ol(s, 0.7));
    g.rect(x * s - s * 0.022, cy - s * 0.005, s * 0.044, s * 0.016).fill(0xffffff);
  }
  d.lights.push({ x: 0.42 * s, y: cy - 0.55 * s, r: s * 0.07, color: C.orange, blink: 1.2 });
  d.emit.push({ x: 0, y: cy - s * 0.27, kind: 'spark' });
  return d;
}

// ---------- Pad, rocket, pods ----------

export function drawPad(g: Graphics, s: number): Deco {
  const d = deco();
  const rx = s * 0.45;
  const ry = rx * 0.62;
  g.ellipse(0, s * 0.03, rx * 1.04, ry * 1.04).fill({ color: 0x120c2e, alpha: 0.35 });
  g.ellipse(0, 0, rx, ry).fill(0x3a3170).stroke({ width: Math.max(2, s * 0.03), color: OUT });
  g.ellipse(0, 0, rx * 0.93, ry * 0.93).stroke({ width: Math.max(2, s * 0.03), color: C.gold });
  g.ellipse(0, 0, rx * 0.66, ry * 0.66).stroke({ width: Math.max(1, s * 0.016), color: C.gold, alpha: 0.55 });
  // Painted crescent emblem
  g.ellipse(0, 0, rx * 0.34, ry * 0.34).fill(C.rose);
  g.ellipse(rx * 0.1, -ry * 0.06, rx * 0.27, ry * 0.27).fill(0x3a3170);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * rx * 0.8;
    const y = Math.sin(a) * ry * 0.8;
    g.circle(x, y, s * 0.02).fill(i % 2 ? C.rose : C.teal).stroke({ width: 1, color: OUT, alpha: 0.7 });
    d.lights.push({ x, y, r: s * 0.06, color: i % 2 ? 0xff6fa8 : 0x6ff5df, blink: 0.7, phase: i / 8 });
  }
  return d;
}

/** Classic finned rocket, standing on its fins at (0, 0). */
export function drawRocket(g: Graphics, s: number) {
  const H = s * 1.0;
  const W = s * 0.26;
  const o = ol(s);
  // Back fins
  g.poly([-W * 0.45, -H * 0.36, -W * 1.2, -H * 0.02, -W * 1.05, H * 0.02, -W * 0.42, -H * 0.08]).fill(C.rose).stroke(o);
  g.poly([W * 0.45, -H * 0.36, W * 1.2, -H * 0.02, W * 1.05, H * 0.02, W * 0.42, -H * 0.08]).fill(C.rose).stroke(o);
  g.moveTo(-W * 0.8, -H * 0.15).lineTo(-W * 0.5, -H * 0.27).stroke({ width: Math.max(1, s * 0.012), color: C.cream, alpha: 0.8 });
  g.moveTo(W * 0.8, -H * 0.15).lineTo(W * 0.5, -H * 0.27).stroke({ width: Math.max(1, s * 0.012), color: C.cream, alpha: 0.8 });
  // Nozzle
  g.poly([-W * 0.3, -H * 0.07, W * 0.3, -H * 0.07, W * 0.38, H * 0.01, -W * 0.38, H * 0.01]).fill(C.chromeDark).stroke(o);
  // Body
  g.moveTo(0, -H)
    .quadraticCurveTo(W * 0.82, -H * 0.72, W * 0.5, -H * 0.28)
    .lineTo(W * 0.4, -H * 0.06)
    .lineTo(-W * 0.4, -H * 0.06)
    .lineTo(-W * 0.5, -H * 0.28)
    .quadraticCurveTo(-W * 0.82, -H * 0.72, 0, -H)
    .closePath()
    .fill(C.chrome)
    .stroke(o);
  g.moveTo(W * 0.12, -H * 0.95)
    .quadraticCurveTo(W * 0.76, -H * 0.7, W * 0.48, -H * 0.28)
    .lineTo(W * 0.38, -H * 0.07)
    .lineTo(W * 0.14, -H * 0.07)
    .closePath()
    .fill({ color: C.chromeMid, alpha: 0.6 });
  g.moveTo(-W * 0.28, -H * 0.78).quadraticCurveTo(-W * 0.5, -H * 0.55, -W * 0.36, -H * 0.3).stroke({ width: Math.max(1.5, s * 0.025), color: 0xffffff, alpha: 0.8, cap: 'round' });
  // Nose cone
  g.moveTo(0, -H).quadraticCurveTo(W * 0.38, -H * 0.9, W * 0.47, -H * 0.8).lineTo(-W * 0.47, -H * 0.8).quadraticCurveTo(-W * 0.38, -H * 0.9, 0, -H).closePath().fill(C.rose).stroke(o);
  // Band and window
  g.rect(-W * 0.62, -H * 0.42, W * 1.24, H * 0.055).fill(C.rose).stroke(ol(s, 0.7));
  g.circle(0, -H * 0.6, W * 0.28).fill(C.chromeDark).stroke(o);
  g.circle(0, -H * 0.6, W * 0.2).fill(C.teal);
  g.circle(-W * 0.07, -H * 0.63, W * 0.07).fill({ color: 0xffffff, alpha: 0.8 });
  // Center fin
  g.roundRect(-W * 0.07, -H * 0.32, W * 0.14, H * 0.28, W * 0.05).fill(C.rose).stroke(ol(s, 0.7));
}

export function drawFlame(g: Graphics, s: number, flicker: number) {
  const W = s * 0.26;
  const len = s * (0.36 + 0.1 * flicker);
  g.moveTo(-W * 0.34, 0).quadraticCurveTo(-W * 0.2, len * 0.6, 0, len).quadraticCurveTo(W * 0.2, len * 0.6, W * 0.34, 0).closePath().fill({ color: C.orange, alpha: 0.95 });
  g.moveTo(-W * 0.2, 0).quadraticCurveTo(-W * 0.1, len * 0.4, 0, len * 0.68).quadraticCurveTo(W * 0.1, len * 0.4, W * 0.2, 0).closePath().fill({ color: C.peach });
  g.moveTo(-W * 0.08, 0).quadraticCurveTo(0, len * 0.25, 0, len * 0.36).quadraticCurveTo(0, len * 0.25, W * 0.08, 0).closePath().fill({ color: 0xffffff, alpha: 0.9 });
}

export function drawPod(g: Graphics, s: number, chute: boolean) {
  const r = s * 0.16;
  const o = ol(s, 0.8);
  if (chute) {
    const top = -s * 0.85;
    for (const x of [-r * 1.8, -r * 0.6, r * 0.6, r * 1.8]) g.moveTo(x, top + r * 0.2).lineTo(0, -r * 1.5).stroke({ width: 1, color: C.cream, alpha: 0.85 });
    g.moveTo(-r * 2, top + r * 0.2).arc(0, top + r * 0.2, r * 2, Math.PI, 0).closePath().fill(C.cream).stroke(o);
    for (let i = 0; i < 4; i += 2) {
      const a0 = Math.PI + (Math.PI * i) / 4;
      const a1 = Math.PI + (Math.PI * (i + 1)) / 4;
      g.moveTo(0, top + r * 0.2).arc(0, top + r * 0.2, r * 2, a0, a1).closePath().fill(C.rose);
    }
    g.moveTo(-r * 2, top + r * 0.2).arc(0, top + r * 0.2, r * 2, Math.PI, 0).closePath().stroke(o);
  } else {
    g.ellipse(0, s * 0.03, r * 1.4, r * 0.42).fill({ color: 0x120c2e, alpha: 0.38 });
  }
  g.poly([-r * 0.55, -r * 1.5, r * 0.55, -r * 1.5, r, 0, -r, 0]).fill(C.chrome).stroke(o);
  g.poly([r * 0.2, -r * 1.5, r * 0.55, -r * 1.5, r, 0, r * 0.4, 0]).fill({ color: C.chromeMid, alpha: 0.7 });
  g.rect(-r, -r * 0.28, r * 2, r * 0.28).fill(C.gold).stroke(o);
  g.circle(0, -r * 0.88, r * 0.28).fill(C.teal).stroke(o);
  g.circle(-r * 0.08, -r * 0.96, r * 0.08).fill({ color: 0xffffff, alpha: 0.8 });
}

// ---------- Crew ----------

export interface AstroPose {
  step: number;
  /** 0..1, arm up for a wave. */
  wave: number;
  /** Facing: 1 right, -1 left. */
  face: number;
}

export function drawAstronaut(g: Graphics, s: number, jobColor: number, pose: AstroPose) {
  const a = s * 0.21;
  const o = { width: Math.max(1.1, s * 0.016), color: OUT, join: 'round' as const, cap: 'round' as const };
  const f = pose.face >= 0 ? 1 : -1;
  const suit = 0xf6f3ff;
  const suitShade = 0xd4cdea;
  g.ellipse(0, a * 0.05, a * 0.45, a * 0.13).fill({ color: 0x120c2e, alpha: 0.38 });
  // Legs
  const sw = Math.sin(pose.step) * a * 0.1;
  g.roundRect(-a * 0.25 + sw, -a * 0.4, a * 0.2, a * 0.42, a * 0.07).fill(suitShade).stroke(o);
  g.roundRect(a * 0.05 - sw, -a * 0.4, a * 0.2, a * 0.42, a * 0.07).fill(suit).stroke(o);
  g.roundRect(-a * 0.27 + sw, -a * 0.06, a * 0.24, a * 0.08, a * 0.04).fill(C.chromeDark);
  g.roundRect(a * 0.03 - sw, -a * 0.06, a * 0.24, a * 0.08, a * 0.04).fill(C.chromeDark);
  // Backpack
  g.roundRect(-a * 0.46 * f - (f < 0 ? a * 0.26 : 0) + (f < 0 ? 0 : 0), -a * 1.0, a * 0.26, a * 0.56, a * 0.08).fill(C.chromeMid).stroke(o);
  // Body
  g.roundRect(-a * 0.35, -a * 1.02, a * 0.7, a * 0.68, a * 0.22).fill(suit).stroke(o);
  g.rect(-a * 0.34, -a * 0.62, a * 0.68, a * 0.1).fill(jobColor);
  g.roundRect(-a * 0.12, -a * 0.9, a * 0.24, a * 0.16, a * 0.04).fill(C.chromeMid).stroke({ width: 1, color: OUT, alpha: 0.6 });
  g.circle(-a * 0.05, -a * 0.82, a * 0.025).fill(C.rose);
  g.circle(a * 0.04, -a * 0.82, a * 0.025).fill(C.teal);
  // Arms: one swings, one can wave
  const armSw = Math.sin(pose.step + Math.PI) * a * 0.08;
  const back = -f;
  g.roundRect(back * a * 0.42 - a * 0.08, -a * 0.95 + armSw * 0.3, a * 0.16, a * 0.42, a * 0.08).fill(suitShade).stroke(o);
  if (pose.wave > 0.01) {
    const w = pose.wave;
    const sx = f * a * 0.36;
    const sy = -a * 0.88;
    const ex = sx + f * a * (0.14 + 0.1 * (1 - w)) + Math.sin(pose.step * 3) * a * 0.1 * w;
    const ey = sy + a * 0.4 * (1 - w) - a * 0.4 * w;
    g.moveTo(sx, sy).lineTo(ex, ey).stroke({ width: a * 0.2, color: OUT, cap: 'round' });
    g.moveTo(sx, sy).lineTo(ex, ey).stroke({ width: a * 0.15, color: suit, cap: 'round' });
    g.circle(ex, ey, a * 0.1).fill(jobColor).stroke(o);
  } else {
    g.roundRect(f * a * 0.42 - a * 0.08, -a * 0.95 - armSw * 0.3, a * 0.16, a * 0.42, a * 0.08).fill(suit).stroke(o);
    g.circle(f * a * 0.42, -a * 0.52 - armSw * 0.3, a * 0.085).fill(jobColor).stroke(o);
  }
  // Helmet
  g.circle(0, -a * 1.3, a * 0.4).fill(suit).stroke(o);
  g.ellipse(f * a * 0.07, -a * 1.29, a * 0.29, a * 0.22).fill(jobColor).stroke({ width: 1, color: OUT, alpha: 0.8 });
  g.ellipse(f * a * 0.07, -a * 1.29, a * 0.29, a * 0.22).fill({ color: 0x0b0a1f, alpha: 0.35 });
  g.ellipse(f * a * 0.0 - a * 0.02, -a * 1.36, a * 0.1, a * 0.055).fill({ color: 0xffffff, alpha: 0.85 });
  g.circle(f * a * 0.18, -a * 1.22, a * 0.025).fill({ color: 0xffffff, alpha: 0.6 });
  // Helmet lamp
  g.circle(-f * a * 0.28, -a * 1.58, a * 0.06).fill(C.gold).stroke({ width: 1, color: OUT, alpha: 0.8 });
}

// ---------- Bubbles ----------

export type BubbleIcon = { kind: 'crop'; crop: string } | { kind: 'coin' } | { kind: 'crate' } | { kind: 'meal' } | { kind: 'wrench' } | { kind: 'zzz' } | { kind: 'heart' };

export function drawCropIcon(g: Graphics, r: number, crop: string) {
  const col = CROP_COLOR[crop] ?? C.gold;
  const o = { width: Math.max(1, r * 0.08), color: OUT, join: 'round' as const };
  switch (crop) {
    case 'potato':
      g.ellipse(0, r * 0.1, r * 0.55, r * 0.42).fill(col).stroke(o);
      g.circle(-r * 0.2, 0, r * 0.05).fill(0x8a5d3e);
      g.circle(r * 0.15, r * 0.2, r * 0.05).fill(0x8a5d3e);
      g.circle(r * 0.25, -r * 0.05, r * 0.04).fill(0x8a5d3e);
      g.ellipse(-r * 0.2, -r * 0.12, r * 0.14, r * 0.07).fill({ color: 0xffffff, alpha: 0.45 });
      break;
    case 'lettuce':
      g.circle(-r * 0.25, r * 0.12, r * 0.33).fill(0x3fae5a).stroke(o);
      g.circle(r * 0.25, r * 0.12, r * 0.33).fill(0x3fae5a).stroke(o);
      g.circle(0, -r * 0.05, r * 0.4).fill(col).stroke(o);
      g.circle(0, -r * 0.08, r * 0.2).fill(0xa8ec8f);
      break;
    case 'strawberry':
      g.moveTo(-r * 0.48, -r * 0.2).quadraticCurveTo(-r * 0.5, r * 0.4, 0, r * 0.62).quadraticCurveTo(r * 0.5, r * 0.4, r * 0.48, -r * 0.2).quadraticCurveTo(0, -r * 0.42, -r * 0.48, -r * 0.2).closePath().fill(col).stroke(o);
      g.poly([-r * 0.3, -r * 0.3, 0, -r * 0.5, r * 0.3, -r * 0.3, r * 0.1, -r * 0.18, -r * 0.1, -r * 0.18]).fill(C.leaf).stroke(o);
      for (const [x, y] of [
        [-0.2, 0],
        [0.18, 0.05],
        [0, 0.28],
        [-0.12, 0.2],
        [0.2, 0.28],
      ])
        g.circle(x * r, y * r, r * 0.045).fill(0xfff1a8);
      break;
    case 'pumpkin':
      g.ellipse(0, r * 0.12, r * 0.6, r * 0.45).fill(col).stroke(o);
      g.ellipse(0, r * 0.12, r * 0.25, r * 0.45).stroke({ width: Math.max(1, r * 0.06), color: 0xb85a12 });
      g.roundRect(-r * 0.07, -r * 0.5, r * 0.14, r * 0.2, r * 0.04).fill(C.leafDark).stroke(o);
      break;
    default:
      g.circle(0, 0, r * 0.5).fill(col).stroke(o);
  }
}

export function drawBubble(g: Graphics, s: number, icon: BubbleIcon) {
  const r = Math.max(12, s * 0.17);
  const o = { width: Math.max(1.5, r * 0.1), color: OUT, join: 'round' as const };
  // Soft drop shadow, tail and body
  g.circle(r * 0.06, r * 0.12, r).fill({ color: 0x0b0a1f, alpha: 0.3 });
  g.poly([-r * 0.3, r * 0.78, r * 0.3, r * 0.78, 0, r * 1.3]).fill(C.cream).stroke(o);
  g.circle(0, 0, r).fill(C.cream).stroke(o);
  g.poly([-r * 0.24, r * 0.72, r * 0.24, r * 0.72, 0, r * 1.05]).fill(C.cream);
  g.arc(0, 0, r * 0.78, Math.PI * 1.1, Math.PI * 1.4).stroke({ width: r * 0.12, color: 0xffffff, alpha: 0.9, cap: 'round' });
  const io = { width: Math.max(1, r * 0.08), color: OUT, join: 'round' as const };
  switch (icon.kind) {
    case 'crop':
      drawCropIcon(g, r, icon.crop);
      break;
    case 'coin':
      g.circle(r * 0.08, r * 0.08, r * 0.52).fill(0xb07a1c).stroke(io);
      g.circle(0, 0, r * 0.52).fill(C.gold).stroke(io);
      g.circle(0, 0, r * 0.34).stroke({ width: Math.max(1.5, r * 0.08), color: 0xf6d27a });
      g.ellipse(-r * 0.15, -r * 0.2, r * 0.12, r * 0.07).fill({ color: 0xffffff, alpha: 0.7 });
      break;
    case 'crate':
      g.roundRect(-r * 0.52, -r * 0.45, r * 1.04, r * 0.9, r * 0.12).fill(C.orange).stroke(io);
      g.rect(-r * 0.52, -r * 0.1, r * 1.04, r * 0.2).fill(0xb36a2a);
      g.moveTo(-r * 0.34, -r * 0.45).lineTo(-r * 0.34, r * 0.45).stroke({ width: Math.max(1, r * 0.07), color: 0xb36a2a });
      g.moveTo(r * 0.34, -r * 0.45).lineTo(r * 0.34, r * 0.45).stroke({ width: Math.max(1, r * 0.07), color: 0xb36a2a });
      g.circle(0, 0, r * 0.12).fill(C.gold).stroke({ width: 1, color: OUT });
      break;
    case 'meal':
      g.ellipse(0, r * 0.25, r * 0.66, r * 0.22).fill(0xffffff).stroke(io);
      g.moveTo(-r * 0.5, r * 0.2).arc(0, r * 0.2, r * 0.5, Math.PI, 0).closePath().fill(C.chrome).stroke(io);
      g.arc(0, r * 0.2, r * 0.36, Math.PI * 1.15, Math.PI * 1.4).stroke({ width: r * 0.08, color: 0xffffff, cap: 'round' });
      g.circle(0, -r * 0.36, r * 0.09).fill(C.chromeDark).stroke({ width: 1, color: OUT });
      break;
    case 'wrench':
      g.moveTo(-r * 0.4, r * 0.4).lineTo(r * 0.22, -r * 0.22).stroke({ width: r * 0.3, color: OUT, cap: 'round' });
      g.moveTo(-r * 0.4, r * 0.4).lineTo(r * 0.22, -r * 0.22).stroke({ width: r * 0.18, color: C.chromeMid, cap: 'round' });
      g.circle(r * 0.3, -r * 0.3, r * 0.24).fill(C.chromeMid).stroke(io);
      g.circle(r * 0.38, -r * 0.38, r * 0.1).fill(C.cream);
      break;
    case 'zzz':
      g.poly([-r * 0.4, -r * 0.3, r * 0.1, -r * 0.3, -r * 0.3, r * 0.3, r * 0.2, r * 0.3]).stroke({ width: r * 0.14, color: C.purple, join: 'round', cap: 'round' });
      break;
    case 'heart':
      g.moveTo(0, r * 0.45).bezierCurveTo(-r * 0.7, 0, -r * 0.45, -r * 0.55, 0, -r * 0.22).bezierCurveTo(r * 0.45, -r * 0.55, r * 0.7, 0, 0, r * 0.45).closePath().fill(C.rose).stroke(io);
      break;
  }
}

export function drawProgress(g: Graphics, s: number, t: number) {
  const w = s * 0.62;
  const h = Math.max(7, s * 0.08);
  g.roundRect(-w / 2 - 2, -2, w + 4, h + 4, (h + 4) / 2).fill({ color: OUT, alpha: 0.9 });
  g.roundRect(-w / 2, 0, w, h, h / 2).fill(0x3a3170);
  const fw = Math.max(h, w * Math.max(0, Math.min(1, t)));
  g.roundRect(-w / 2, 0, fw, h, h / 2).fill(C.teal);
  g.roundRect(-w / 2 + 2, 1, Math.max(0, fw - 4), h * 0.35, h * 0.2).fill({ color: 0xffffff, alpha: 0.35 });
}

// ---------- Sky ----------

export function drawEarth(g: Graphics, r: number) {
  g.circle(0, 0, r * 1.22).fill({ color: 0x6ff5df, alpha: 0.07 });
  g.circle(0, 0, r * 1.1).fill({ color: 0x6ff5df, alpha: 0.14 });
  g.circle(0, 0, r).fill(C.ocean);
  g.circle(-r * 0.15, -r * 0.15, r * 0.85).fill({ color: 0x4a8fe0, alpha: 0.5 });
  // Continents
  g.moveTo(-r * 0.62, -r * 0.45)
    .bezierCurveTo(-r * 0.3, -r * 0.75, r * 0.05, -r * 0.55, -r * 0.1, -r * 0.25)
    .bezierCurveTo(-r * 0.2, -r * 0.05, -r * 0.05, r * 0.1, -r * 0.2, r * 0.35)
    .bezierCurveTo(-r * 0.32, r * 0.6, -r * 0.5, r * 0.2, -r * 0.6, 0)
    .bezierCurveTo(-r * 0.8, -r * 0.2, -r * 0.75, -r * 0.35, -r * 0.62, -r * 0.45)
    .closePath()
    .fill(C.land);
  g.moveTo(r * 0.2, -r * 0.3)
    .bezierCurveTo(r * 0.5, -r * 0.5, r * 0.75, -r * 0.2, r * 0.6, r * 0.05)
    .bezierCurveTo(r * 0.5, r * 0.3, r * 0.3, r * 0.15, r * 0.25, r * 0.0)
    .closePath()
    .fill(C.land);
  g.ellipse(r * 0.1, r * 0.62, r * 0.18, r * 0.1).fill(C.land);
  g.ellipse(-r * 0.4, -r * 0.4, r * 0.15, r * 0.1).fill({ color: 0x8fe0a8, alpha: 0.7 });
  // Clouds
  g.ellipse(r * 0.05, -r * 0.66, r * 0.42, r * 0.09).fill({ color: 0xffffff, alpha: 0.85 });
  g.ellipse(-r * 0.42, r * 0.16, r * 0.3, r * 0.07).fill({ color: 0xffffff, alpha: 0.75 });
  g.ellipse(r * 0.32, r * 0.42, r * 0.34, r * 0.08).fill({ color: 0xffffff, alpha: 0.7 });
  g.ellipse(-r * 0.1, r * 0.82, r * 0.3, r * 0.06).fill({ color: 0xffffff, alpha: 0.6 });
  // Rim light
  g.arc(0, 0, r * 0.93, Math.PI * 0.95, Math.PI * 1.55).stroke({ width: r * 0.08, color: 0xbff5ff, alpha: 0.55, cap: 'round' });
}

export function drawEarthShade(g: Graphics, r: number) {
  // Night side, as a crescent of shadow on the right, with a few city lights.
  g.moveTo(r * 0.2, -r * 0.98)
    .arc(0, 0, r, -Math.PI * 0.44, Math.PI * 0.44)
    .quadraticCurveTo(r * 0.75, 0, r * 0.2, -r * 0.98)
    .closePath()
    .fill({ color: C.night, alpha: 0.55 });
  for (const [x, y] of [
    [0.7, -0.2],
    [0.78, 0.1],
    [0.62, 0.3],
    [0.85, -0.05],
  ])
    g.circle(x * r, y * r, Math.max(0.8, r * 0.025)).fill({ color: 0xffd98a, alpha: 0.9 });
}

export function drawPlanet(g: Graphics, r: number) {
  g.ellipse(0, 0, r * 2.1, r * 0.5).stroke({ width: r * 0.18, color: 0xd99a2b, alpha: 0.55 });
  g.circle(0, 0, r).fill(0xc45f8f);
  g.circle(-r * 0.25, -r * 0.25, r * 0.75).fill({ color: 0xe089b3, alpha: 0.6 });
  g.ellipse(0, r * 0.25, r * 0.95, r * 0.14).fill({ color: 0x9e4373, alpha: 0.6 });
  // Front half of the ring over the planet
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const t = (Math.PI * i) / steps;
    const x = Math.cos(t) * r * 2.1;
    const y = Math.sin(t) * r * 0.5;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke({ width: r * 0.18, color: 0xf6c76a, alpha: 0.85 });
}

// ---------- Props around the base ----------

export function drawLamp(g: Graphics, s: number): Deco {
  const d = deco();
  const h = s * 0.5;
  g.ellipse(0, s * 0.02, s * 0.08, s * 0.03).fill({ color: 0x120c2e, alpha: 0.35 });
  g.roundRect(-s * 0.035, -s * 0.03, s * 0.07, s * 0.04, s * 0.015).fill(C.chromeDark).stroke(ol(s, 0.6));
  g.moveTo(0, -s * 0.03).lineTo(0, -h).stroke({ width: Math.max(2.4, s * 0.034), color: OUT, cap: 'round' });
  g.moveTo(0, -s * 0.03).lineTo(0, -h).stroke({ width: Math.max(1.2, s * 0.016), color: C.chromeMid, cap: 'round' });
  g.circle(0, -h - s * 0.04, s * 0.05).fill(0xffe7a8).stroke(ol(s, 0.7));
  g.poly([-s * 0.06, -h - s * 0.06, s * 0.06, -h - s * 0.06, s * 0.035, -h - s * 0.1, -s * 0.035, -h - s * 0.1]).fill(C.purple).stroke(ol(s, 0.6));
  d.lights.push({ x: 0, y: -h - s * 0.04, r: s * 0.22, color: 0xffd98a, alpha: 0.55 });
  return d;
}

export function drawFlag(g: Graphics, s: number, wave: number) {
  const h = s * 0.55;
  g.ellipse(0, s * 0.01, s * 0.06, s * 0.02).fill({ color: 0x120c2e, alpha: 0.35 });
  g.moveTo(0, 0).lineTo(0, -h).stroke({ width: Math.max(2, s * 0.028), color: OUT, cap: 'round' });
  g.moveTo(0, 0).lineTo(0, -h).stroke({ width: Math.max(1, s * 0.012), color: C.chrome, cap: 'round' });
  const fw = s * 0.26;
  const fh = s * 0.16;
  const w1 = Math.sin(wave) * fh * 0.12;
  const w2 = Math.sin(wave + 1.6) * fh * 0.12;
  g.moveTo(0, -h)
    .quadraticCurveTo(fw * 0.5, -h + w1 - fh * 0.08, fw, -h + w2)
    .lineTo(fw, -h + fh + w2)
    .quadraticCurveTo(fw * 0.5, -h + fh + w1 - fh * 0.08, 0, -h + fh)
    .closePath()
    .fill(C.purple)
    .stroke(ol(s, 0.7));
  g.circle(fw * 0.45, -h + fh * 0.5 + w1 * 0.5, fh * 0.26).fill(C.gold);
  g.circle(fw * 0.53, -h + fh * 0.44 + w1 * 0.5, fh * 0.22).fill(C.purple);
  g.circle(0, -h - s * 0.015, s * 0.02).fill(C.gold);
}

export function drawRock(g: Graphics, r: number, tone = 0) {
  const base = [0x5a4b92, 0x6b5aa6, 0x4c3f80][tone % 3];
  g.ellipse(r * 0.1, r * 0.25, r * 1.1, r * 0.35).fill({ color: 0x120c2e, alpha: 0.3 });
  g.moveTo(-r, r * 0.2).quadraticCurveTo(-r * 0.9, -r * 0.6, -r * 0.1, -r * 0.7).quadraticCurveTo(r * 0.8, -r * 0.6, r, r * 0.2).closePath().fill(base).stroke({ width: Math.max(1, r * 0.12), color: OUT, alpha: 0.8 });
  g.moveTo(-r * 0.6, -r * 0.2).quadraticCurveTo(-r * 0.4, -r * 0.55, 0, -r * 0.55).stroke({ width: Math.max(1, r * 0.14), color: 0xffffff, alpha: 0.25, cap: 'round' });
}

export function drawRover(g: Graphics, s: number, t: number): Deco {
  const d = deco();
  const o = ol(s, 0.8);
  g.ellipse(0, s * 0.02, s * 0.22, s * 0.05).fill({ color: 0x120c2e, alpha: 0.35 });
  for (const x of [-0.14, 0.14]) {
    g.circle(x * s, -s * 0.03, s * 0.055).fill(0x3a3170).stroke(o);
    const a = t * 3;
    g.moveTo(x * s, -s * 0.03).lineTo(x * s + Math.cos(a) * s * 0.04, -s * 0.03 + Math.sin(a) * s * 0.04).stroke({ width: 1, color: C.chromeMid });
  }
  g.roundRect(-s * 0.2, -s * 0.13, s * 0.4, s * 0.08, s * 0.03).fill(C.gold).stroke(o);
  g.roundRect(-s * 0.08, -s * 0.21, s * 0.16, s * 0.09, s * 0.03).fill(C.chrome).stroke(o);
  g.roundRect(-s * 0.05, -s * 0.19, s * 0.1, s * 0.04, s * 0.015).fill(C.teal);
  g.moveTo(s * 0.14, -s * 0.13).lineTo(s * 0.17, -s * 0.27).stroke({ width: Math.max(1, s * 0.012), color: OUT });
  g.circle(s * 0.17, -s * 0.28, s * 0.018).fill(C.rose);
  d.lights.push({ x: s * 0.17, y: -s * 0.28, r: s * 0.06, color: 0xff6fa8, blink: 1.1 });
  return d;
}
