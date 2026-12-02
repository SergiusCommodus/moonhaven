import * as THREE from 'three';
import { G, Kit, V } from './kit';
import { canvasTexture, P, type Mats } from './materials';

/** What a model needs each frame to move its parts. */
export interface AnimCtx {
  t: number;
  dt: number;
  /** Direction toward the sun (or Earth at night) in world space. */
  sun: THREE.Vector3;
  sunUp: number;
  night: number;
  reduced: boolean;
}

export interface Emitter {
  /** Local position. */
  at: THREE.Vector3;
  kind: 'steam' | 'smoke' | 'spark';
  /** Seconds between puffs. */
  every: number;
  timer: number;
  /** Optional switch: only emits while true. */
  on?: () => boolean;
}

export interface Model {
  root: THREE.Group;
  /** Top of the model (bubbles float above). */
  height: number;
  tick?: (c: AnimCtx) => void;
  emitters: Emitter[];
  beacons: Beacon[];
}

export interface Beacon {
  sprite: THREE.Sprite;
  color: THREE.Color;
  /** Blinks per second (0 = steady). */
  rate: number;
  phase: number;
  size: number;
  /** Brighter at night. */
  nightBoost: number;
}

export function beacon(mats: Mats, color: number, size: number, rate: number, phase = 0, nightBoost = 1): Beacon {
  const c = new THREE.Color(color).multiplyScalar(1.5);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: mats.glow, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  sprite.scale.setScalar(size);
  sprite.renderOrder = 8;
  return { sprite, color: c, rate, phase, size, nightBoost };
}

export function tickBeacons(list: Beacon[], c: AnimCtx) {
  for (const b of list) {
    let k = 1;
    if (b.rate > 0 && !c.reduced) {
      const s = 0.5 + 0.5 * Math.sin(c.t * b.rate * Math.PI * 2 + b.phase);
      k = 0.15 + 0.85 * s * s * s;
    } else if (!c.reduced) k = 0.9 + 0.1 * Math.sin(c.t * 1.3 + b.phase);
    const n = 0.55 + c.night * 0.45 * b.nightBoost;
    b.sprite.material.opacity = k * n;
    b.sprite.scale.setScalar(b.size * (0.7 + 0.3 * k) * (0.8 + c.night * 0.4 * b.nightBoost));
  }
}

const TAU = Math.PI * 2;

function emitter(at: THREE.Vector3, kind: Emitter['kind'], every: number, on?: () => boolean): Emitter {
  return { at, kind, every, timer: Math.random() * every, on };
}

/** Portholes around a round wall. */
function portholes(k: Kit, m: Mats, r: number, y: number, angles: number[], size = 0.07) {
  for (const a of angles) {
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    k.add(G.hoop(size, size * 0.24, 20), m.chrome, x, y, z, 0, a, 0);
    k.add(G.disc(size * 0.92, 20), m.window, x + Math.sin(a) * 0.004, y, z + Math.cos(a) * 0.004, 0, a, 0);
  }
}

function bolts(k: Kit, m: Mats, r: number, y: number, n: number, size = 0.018) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    k.add(G.sphere(size, 6, 4), m.chromeDark, Math.sin(a) * r, y, Math.cos(a) * r);
  }
}

/** Meridian ribs over a dome. */
function ribs(k: Kit, mat: THREE.Material, r: number, y: number, n: number, tube = 0.016) {
  const g = G.hoop(r, tube, 28, Math.PI);
  for (let i = 0; i < n; i++) k.add(g, mat, 0, y, 0, 0, (i / n) * Math.PI, 0);
}

// ====================================================================
// Habitat
// ====================================================================

export function habitat(m: Mats, level: number): Model {
  const k = new Kit();
  const R = 0.74;
  const band = level >= 5 ? m.gold : m.teal;
  k.add(G.cyl(R, R + 0.04, 0.34, 36), m.cream, 0, 0.17, 0);
  k.add(G.ring(R + 0.03, 0.04, 48), band, 0, 0.33, 0);
  k.add(G.ring(R + 0.05, 0.03, 48), m.chromeDark, 0, 0.03, 0);
  k.add(G.ring(R + 0.025, 0.018, 48), m.rose, 0, 0.1, 0);
  bolts(k, m, R + 0.03, 0.27, 28);
  portholes(k, m, R + 0.012, 0.2, [-1.05, -0.35, 0.35, 1.05, 2.4, -2.4, Math.PI], 0.065);
  // The big chrome dome with ribs
  k.add(G.dome(R - 0.03, 48, 20), m.chrome, 0, 0.34, 0);
  ribs(k, m.chromeDark, R - 0.025, 0.34, 6, 0.014);
  k.add(G.ring(R * 0.62, 0.02, 40), m.chromeDark, 0, 0.34 + (R - 0.03) * 0.78, 0);
  // Airlock tunnel with a round door
  k.add(G.cyl(0.17, 0.17, 0.3, 20), m.cream, 0, 0.21, R + 0.1, Math.PI / 2, 0, 0);
  k.add(G.hoop(0.17, 0.025, 24), band, 0, 0.21, R + 0.25);
  k.add(G.box(0.22, 0.27, 0.04, 0.05), m.teal, 0, 0.2, R + 0.255);
  k.add(G.disc(0.045, 16), m.window, 0, 0.27, R + 0.277);
  k.add(G.box(0.26, 0.04, 0.12, 0.015), m.chromeDark, 0, 0.02, R + 0.3);
  // Hatch on top
  const top = 0.34 + R - 0.05;
  k.add(G.cyl(0.13, 0.16, 0.07, 24), m.chromeDark, 0, top + 0.02, 0);
  k.add(G.cyl(0.09, 0.11, 0.04, 20), m.cream, 0, top + 0.07, 0);
  let height = top + 0.1;
  // Level 2: a little glass cupola
  if (level >= 2) {
    k.add(G.cyl(0.12, 0.12, 0.08, 20), m.cream, 0, top + 0.12, 0);
    k.add(G.dome(0.12, 24, 10), m.glass, 0, top + 0.16, 0);
    k.add(G.ring(0.12, 0.012, 24), m.chrome, 0, top + 0.16, 0);
    height = top + 0.3;
  }
  // Level 3: a lit observation ring around the dome
  if (level >= 3) {
    k.add(G.ring(R * 0.92, 0.03, 48), m.window, 0, 0.34 + 0.24, 0);
    k.add(G.ring(R * 0.94, 0.012, 48), m.chrome, 0, 0.34 + 0.28, 0);
  }
  // Antenna mast
  const mastH = level >= 4 ? 0.75 : 0.45;
  const ax = 0.3;
  const ay = 0.34 + Math.sqrt(Math.max(0, (R - 0.03) ** 2 - ax * ax));
  k.add(G.cyl(0.015, 0.02, mastH, 8), m.chromeDark, ax, ay + mastH / 2, -0.1);
  k.add(G.sphere(0.035, 10, 8), m.beaconRed, ax, ay + mastH + 0.02, -0.1);
  if (level >= 5) {
    k.add(G.cone(0.06, 0.28, 16), m.gold, 0, height + 0.16, 0);
    k.add(G.sphere(0.04, 12, 8), m.gold, 0, height + 0.32, 0);
    height += 0.36;
  }
  const root = k.build();
  const beacons = [beacon(m, 0xff4d6d, 0.5, 0.7, 0)];
  beacons[0].sprite.position.set(ax, ay + mastH + 0.02, -0.1);
  root.add(beacons[0].sprite);

  // Dish that slowly scans the sky
  const dish = new THREE.Group();
  const dk = new Kit();
  dk.add(G.cyl(0.018, 0.024, 0.22, 8), m.chromeDark, 0, 0.11, 0);
  const cup = new THREE.SphereGeometry(0.16, 20, 8, 0, TAU, 0, 0.75);
  dk.add(cup, m.white, 0, 0.36, 0.0, Math.PI * 0.75, 0, 0, 1, 0.5, 1);
  dk.add(G.cyl(0.008, 0.008, 0.14, 6), m.chromeDark, 0, 0.33, 0.05, -0.7, 0, 0);
  dish.add(dk.build());
  dish.position.set(-0.5, 0.34, -0.38);
  root.add(dish);

  // Level 4: radar ring turning on the mast
  let radar: THREE.Object3D | null = null;
  if (level >= 4) {
    const rk = new Kit();
    rk.add(G.box(0.36, 0.06, 0.02, 0.01), m.chrome, 0, 0, 0);
    rk.add(G.box(0.02, 0.06, 0.02, 0), m.chromeDark, 0, -0.04, 0);
    radar = rk.build();
    radar.position.set(ax, ay + mastH * 0.7, -0.1);
    root.add(radar);
  }
  return {
    root,
    height: height + 0.1,
    emitters: [emitter(V(-0.35, 0.34, 0.45), 'steam', 4.5)],
    beacons,
    tick: (c) => {
      if (c.reduced) return;
      dish.rotation.y = Math.sin(c.t * 0.25) * 1.2;
      if (radar) radar.rotation.y = c.t * 1.4;
    },
  };
}

// ====================================================================
// Greenhouse
// ====================================================================

export function plotSpots(n: number): [number, number][] {
  if (n <= 2) return [
    [-0.28, 0.05],
    [0.28, 0.05],
  ].slice(0, n) as [number, number][];
  const out: [number, number][] = [];
  const r = n <= 4 ? 0.38 : 0.44;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (n === 4 ? Math.PI / 4 : Math.PI);
    out.push([Math.sin(a) * r, Math.cos(a) * r * 0.9]);
  }
  return out;
}

export function greenhouse(m: Mats, level: number, plots: number): { model: Model; plotRoots: THREE.Group[] } {
  const k = new Kit();
  const R = 0.8;
  const band = level >= 5 ? m.gold : m.teal;
  k.add(G.cyl(R + 0.02, R + 0.06, 0.2, 8), m.cream, 0, 0.1, 0, 0, Math.PI / 8, 0);
  k.add(G.ring(R + 0.04, 0.035, 8), band, 0, 0.2, 0, 0, Math.PI / 8, 0);
  k.add(G.ring(R + 0.07, 0.025, 8), m.chromeDark, 0, 0.02, 0, 0, Math.PI / 8, 0);
  bolts(k, m, R + 0.045, 0.14, 24, 0.015);
  k.add(G.cyl(R - 0.04, R - 0.04, 0.04, 36), m.soil, 0, 0.215, 0);
  // Glass dome with chrome ribs and a vent cap
  k.add(G.dome(R - 0.02, 48, 18), m.glass, 0, 0.2, 0);
  ribs(k, m.chrome, R - 0.015, 0.2, level >= 3 ? 6 : 4, 0.014);
  k.add(G.ring((R - 0.02) * Math.cos(0.5), 0.014, 48), m.chrome, 0, 0.2 + (R - 0.02) * Math.sin(0.5), 0);
  k.add(G.cyl(0.1, 0.12, 0.06, 20), m.chromeDark, 0, 0.2 + R - 0.01, 0);
  k.add(G.cyl(0.13, 0.13, 0.02, 20), m.cream, 0, 0.2 + R + 0.04, 0);
  // Grow lights hang in a ring under the glass
  k.add(G.ring(0.42, 0.022, 40), m.grow, 0, 0.66, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    G.rod(k, m.chromeDark, V(Math.sin(a) * 0.42, 0.66, Math.cos(a) * 0.42), V(Math.sin(a) * 0.3, 0.2 + R - 0.04, Math.cos(a) * 0.3), 0.006, 4);
  }
  // Water tank on the side
  k.add(G.cyl(0.09, 0.09, 0.22, 16), m.chrome, R * 0.72, 0.32, -R * 0.52);
  k.add(G.ring(0.092, 0.012, 16), band, R * 0.72, 0.36, -R * 0.52);
  const spots = plotSpots(plots);
  for (const [x, z] of spots) {
    k.add(G.cyl(0.17, 0.19, 0.07, 18), m.dark, x, 0.25, z);
    k.add(G.cyl(0.155, 0.155, 0.01, 18), m.soil, x, 0.286, z);
  }
  const root = k.build();
  // The glass should not block taps or shadows much; keep crops visible inside.
  const plotRoots = spots.map(([x, z]) => {
    const g = new THREE.Group();
    g.position.set(x, 0.29, z);
    root.add(g);
    return g;
  });
  // A soft pink glow on the soil from the grow lights
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(0.75, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: m.glow, color: new THREE.Color(1.2, 0.45, 1.0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.4 }),
  );
  glow.position.y = 0.24;
  glow.renderOrder = 2;
  root.add(glow);
  const beacons = [beacon(m, 0xff7ad9, 0.9, 0, 0, 0.6)];
  beacons[0].sprite.position.set(0, 0.66, 0);
  root.add(beacons[0].sprite);
  return {
    model: {
      root,
      height: 0.2 + R + 0.1,
      emitters: [emitter(V(0, 0.2 + R + 0.06, 0), 'steam', 6)],
      beacons,
      tick: (c) => {
        const pulse = c.reduced ? 1 : 0.75 + 0.25 * Math.sin(c.t * 1.7);
        (glow.material as THREE.MeshBasicMaterial).opacity = (0.25 + c.night * 0.35) * pulse;
      },
    },
    plotRoots,
  };
}

// ====================================================================
// Solar farm
// ====================================================================

export function solar(m: Mats, level: number, getCharge: () => number): Model {
  const k = new Kit();
  k.add(G.box(1.5, 0.08, 1.5, 0.04), m.steel, 0, 0.04, 0);
  k.add(G.box(1.42, 0.02, 1.42, 0.02), m.dark, 0, 0.085, 0);
  for (const [x, z] of [
    [-0.66, -0.66],
    [0.66, -0.66],
    [-0.66, 0.66],
    [0.66, 0.66],
  ])
    k.add(G.sphere(0.025, 6, 4), m.chromeDark, x, 0.09, z);
  // Battery with a charge gauge
  const bx = -0.52;
  const bz = 0.5;
  k.add(G.cyl(0.17, 0.17, 0.48, 24), m.cream, bx, 0.33, bz);
  k.add(G.cyl(0.18, 0.18, 0.05, 24), level >= 5 ? m.gold : m.teal, bx, 0.58, bz);
  k.add(G.cyl(0.05, 0.05, 0.05, 12), m.chromeDark, bx, 0.63, bz);
  k.add(G.ring(0.172, 0.012, 24), m.chromeDark, bx, 0.12, bz);
  // Post
  k.add(G.cyl(0.05, 0.07, 0.6, 12), m.chromeDark, 0, 0.38, 0);
  k.add(G.cyl(0.12, 0.14, 0.06, 16), m.steel, 0, 0.11, 0);
  // Cable
  const curve = new THREE.CatmullRomCurve3([V(bx + 0.12, 0.15, bz - 0.08), V(-0.25, 0.1, 0.25), V(-0.04, 0.12, 0.05)]);
  k.add(new THREE.TubeGeometry(curve, 12, 0.015, 6), m.rubber);
  const root = k.build();

  // Gauge lights
  const gauge: THREE.Mesh[] = [];
  const segGeo = G.box(0.07, 0.05, 0.02, 0.01);
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(segGeo, m.dark);
    s.position.set(bx, 0.18 + i * 0.07, bz + 0.17);
    root.add(s);
    gauge.push(s);
  }

  // The tracking head: yaw then tilt
  const yaw = new THREE.Group();
  yaw.position.set(0, 0.7, 0);
  const tilt = new THREE.Group();
  yaw.add(tilt);
  const pk = new Kit();
  pk.add(G.box(0.1, 0.1, 0.12, 0.02), m.chromeDark, 0, -0.03, 0);
  const cols = level >= 4 ? 3 : level >= 2 ? 3 : 2;
  const rows = level >= 3 ? 2 : 1;
  const pw = cols === 3 ? 0.5 : 0.62;
  const pd = rows === 2 ? 0.6 : 0.86;
  const frame = level >= 5 ? m.gold : m.chrome;
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const x = (i - (cols - 1) / 2) * (pw + 0.04);
      const z = (j - (rows - 1) / 2) * (pd + 0.04);
      pk.add(G.box(pw, 0.03, pd, 0.01), m.solar, x, 0.03, z);
      pk.add(G.box(pw + 0.03, 0.02, pd + 0.03, 0.01), frame, x, 0.008, z);
    }
  pk.add(G.box(cols * (pw + 0.04), 0.03, 0.05, 0.01), m.chromeDark, 0, -0.01, 0);
  tilt.add(pk.build());
  root.add(yaw);
  let yawNow = 0;
  let tiltNow = 0.6;
  let charge = -1;
  return {
    root,
    height: 1.25,
    emitters: [],
    beacons: [],
    tick: (c) => {
      // Point the panels at the sun; lie flat and rest at night.
      const targetYaw = Math.atan2(c.sun.x, c.sun.z);
      const elev = Math.asin(Math.max(-1, Math.min(1, c.sun.y)));
      const targetTilt = c.sunUp > 0.1 ? Math.max(0.15, Math.min(1.25, Math.PI / 2 - elev)) : 0.05;
      const k2 = c.reduced ? 1 : Math.min(1, c.dt * 0.8);
      let dy = targetYaw - yawNow;
      while (dy > Math.PI) dy -= TAU;
      while (dy < -Math.PI) dy += TAU;
      yawNow += dy * k2;
      tiltNow += (targetTilt - tiltNow) * k2;
      yaw.rotation.y = yawNow;
      tilt.rotation.x = tiltNow;
      const ch = Math.round(getCharge() * 5);
      if (ch !== charge) {
        charge = ch;
        gauge.forEach((g, i) => (g.material = i < ch ? m.windowCool : m.dark));
      }
    },
  };
}

// ====================================================================
// Galley (retro diner)
// ====================================================================

let eatsTex: THREE.Texture | null = null;
let awningTex: THREE.Texture | null = null;

export function galley(m: Mats, level: number, cooking: () => boolean): Model {
  const k = new Kit();
  k.add(G.box(1.5, 0.6, 0.92, 0.22), m.cream, 0, 0.36, 0);
  k.add(G.box(1.53, 0.07, 0.95, 0.03), m.chrome, 0, 0.5, 0);
  k.add(G.box(1.53, 0.08, 0.95, 0.04), m.rose, 0, 0.18, 0);
  k.add(G.box(1.56, 0.06, 0.98, 0.03), m.chromeDark, 0, 0.04, 0);
  // Windows and door on the front
  for (const x of [-0.52, -0.24, 0.04]) {
    k.add(G.box(0.24, 0.17, 0.03, 0.03), m.window, x, 0.36, 0.462);
    k.add(G.box(0.27, 0.2, 0.02, 0.03), m.chrome, x, 0.36, 0.455);
  }
  k.add(G.box(0.22, 0.36, 0.03, 0.04), m.teal, 0.42, 0.26, 0.462);
  k.add(G.disc(0.045, 16), m.window, 0.42, 0.34, 0.48);
  k.add(G.box(0.3, 0.04, 0.16, 0.015), m.chromeDark, 0.42, 0.02, 0.54);
  // Side porthole windows
  portholes(k, m, 0.76, 0.36, [Math.PI / 2, -Math.PI / 2], 0.07);
  // Roof
  k.add(G.box(1.3, 0.05, 0.7, 0.04), m.steel, 0, 0.67, 0);
  // Chimney
  k.add(G.cyl(0.06, 0.07, 0.3, 14), m.chrome, 0.5, 0.8, -0.18);
  k.add(G.cyl(0.09, 0.08, 0.05, 14), m.chromeDark, 0.5, 0.97, -0.18);
  // Sign post
  k.add(G.cyl(0.02, 0.025, 0.32, 8), m.chromeDark, -0.42, 0.84, -0.05);
  k.add(G.box(0.6, 0.24, 0.05, 0.05), level >= 5 ? m.gold : m.purple, -0.42, 1.08, -0.05);
  // Fan housing
  k.add(G.box(0.26, 0.08, 0.26, 0.03), m.chromeDark, 0.05, 0.73, -0.1);
  const root = k.build();

  // Awning with stripes
  awningTex ??= canvasTexture(128, 32, (c, w, h) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#FFF4E0' : '#D2558E';
      c.fillRect((i * w) / 8, 0, w / 8, h);
    }
  });
  const awn = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.18), new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.7, side: THREE.DoubleSide }));
  awn.position.set(-0.24, 0.53, 0.53);
  awn.rotation.x = -1.0;
  awn.castShadow = true;
  root.add(awn);

  // Neon "EATS" sign
  eatsTex ??= canvasTexture(256, 96, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.font = '64px Righteous, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.shadowColor = '#ffd3f0';
    c.shadowBlur = 10;
    c.lineWidth = 5;
    c.strokeStyle = '#ffb3e6';
    c.strokeText('EATS', w / 2, h / 2 + 4);
    c.fillStyle = '#fff4fb';
    c.fillText('EATS', w / 2, h / 2 + 4);
  });
  const neonMat = new THREE.MeshBasicMaterial({ map: eatsTex, transparent: true, color: new THREE.Color(2.2, 1.4, 2.0), depthWrite: false });
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.2), neonMat);
  neon.position.set(-0.42, 1.08, -0.02);
  root.add(neon);
  const neonBack = neon.clone();
  neonBack.rotation.y = Math.PI;
  neonBack.position.z = -0.08;
  root.add(neonBack);

  // Spinning roof fan
  const fan = new THREE.Group();
  const fk = new Kit();
  for (let i = 0; i < 3; i++) fk.add(G.box(0.2, 0.012, 0.05, 0.01), m.chrome, Math.cos((i / 3) * TAU) * 0.08, 0, Math.sin((i / 3) * TAU) * 0.08, 0.3, -(i / 3) * TAU, 0);
  fk.add(G.cyl(0.03, 0.03, 0.03, 10), m.rose, 0, 0, 0);
  fan.add(fk.build(false));
  fan.position.set(0.05, 0.785, -0.1);
  root.add(fan);
  const beacons = [beacon(m, 0xff7ad9, 1.2, 0, 1.2, 0.8)];
  beacons[0].sprite.position.set(-0.42, 1.08, 0.05);
  root.add(beacons[0].sprite);
  let flick = 0;
  return {
    root,
    height: 1.3,
    emitters: [emitter(V(0.5, 1.02, -0.18), 'steam', 1.2, cooking), emitter(V(0.5, 1.02, -0.18), 'smoke', 5)],
    beacons,
    tick: (c) => {
      if (!c.reduced) fan.rotation.y += c.dt * (cooking() ? 9 : 3);
      // An old neon sign flickers now and then.
      flick -= c.dt;
      let on = 1;
      if (!c.reduced && flick < 0.18 && flick > 0) on = Math.random() < 0.5 ? 0.25 : 1;
      if (flick <= 0) flick = 5 + Math.random() * 9;
      const k2 = (0.9 + c.night * 0.9) * on;
      neonMat.color.setRGB(2.2 * k2, 1.4 * k2, 2.0 * k2);
    },
  };
}

// ====================================================================
// Construction site
// ====================================================================

export function scaffold(m: Mats): { model: Model; frame: THREE.Group; crane: THREE.Group } {
  const root = new THREE.Group();
  const fk = new Kit();
  fk.add(G.cyl(0.84, 0.88, 0.06, 32), m.concrete, 0, 0.03, 0);
  fk.add(G.ring(0.86, 0.025, 32), m.chromeDark, 0, 0.06, 0);
  root.add(fk.build());
  const k = new Kit();
  const s = 0.72;
  const H = 1.3;
  const corners = [V(-s, 0, -s), V(s, 0, -s), V(s, 0, s), V(-s, 0, s)];
  for (const c of corners) G.rod(k, m.gold, c, c.clone().setY(H), 0.022);
  for (let lv = 1; lv <= 3; lv++) {
    const y = (lv / 3) * H;
    for (let i = 0; i < 4; i++) G.rod(k, m.chromeDark, corners[i].clone().setY(y), corners[(i + 1) % 4].clone().setY(y), 0.015);
    for (let i = 0; i < 4; i++) G.rod(k, m.chromeDark, corners[i].clone().setY(y - H / 3), corners[(i + 1) % 4].clone().setY(y), 0.01);
  }
  // Planks on two levels
  k.add(G.box(1.5, 0.025, 0.22, 0.01), m.wood, 0, H / 3, s + 0.06);
  k.add(G.box(0.22, 0.025, 1.5, 0.01), m.wood, -s - 0.06, (2 * H) / 3, 0);
  const frame = k.build();
  root.add(frame);
  // A little crane on top
  const crane = new THREE.Group();
  const ck = new Kit();
  ck.add(G.cyl(0.03, 0.03, 0.5, 8), m.gold, 0, 0.25, 0);
  ck.add(G.box(1.0, 0.05, 0.05, 0.01), m.gold, 0.3, 0.5, 0);
  ck.add(G.box(0.16, 0.1, 0.1, 0.02), m.dark, -0.18, 0.47, 0);
  G.rod(ck, m.chromeDark, V(0.7, 0.48, 0), V(0.7, 0.1, 0), 0.006, 4);
  ck.add(G.box(0.12, 0.1, 0.12, 0.02), m.wood, 0.7, 0.05, 0);
  crane.add(ck.build());
  crane.position.set(s, H, -s);
  root.add(crane);
  const beacons = [beacon(m, 0xffb347, 0.6, 1.4, 0, 0.7)];
  beacons[0].sprite.position.set(-s, H + 0.06, -s);
  root.add(beacons[0].sprite);
  const sparkAt = [V(-0.3, 0.9, s), V(0.4, 0.5, s), V(s, 0.8, 0.2), V(-s, 0.4, -0.2)];
  return {
    model: {
      root,
      height: H + 0.2,
      emitters: sparkAt.map((p, i) => emitter(p, 'spark', 0.5 + i * 0.17)),
      beacons,
      tick: (c) => {
        if (!c.reduced) crane.rotation.y = Math.sin(c.t * 0.35) * 1.4;
      },
    },
    frame,
    crane,
  };
}

// ====================================================================
// Landing pad and gantry
// ====================================================================

let padTex: THREE.Texture | null = null;

export function pad(m: Mats): { model: Model; arm: THREE.Group } {
  const k = new Kit();
  k.add(G.cyl(0.92, 0.98, 0.1, 48), m.concrete, 0, 0.05, 0);
  k.add(G.ring(0.95, 0.03, 48), m.chromeDark, 0, 0.1, 0);
  // Gantry tower
  const gx = 0.74;
  const gz = -0.66;
  const w = 0.13;
  const H = 2.9;
  const legs = [V(gx - w, 0, gz - w), V(gx + w, 0, gz - w), V(gx + w, 0, gz + w), V(gx - w, 0, gz + w)];
  for (const l of legs) G.rod(k, m.chromeDark, l, l.clone().setY(H), 0.018);
  const seg = 9;
  for (let i = 0; i < seg; i++) {
    const y0 = (i / seg) * H;
    const y1 = ((i + 1) / seg) * H;
    const mat = i % 2 ? m.white : m.rose;
    for (let j = 0; j < 4; j++) {
      G.rod(k, mat, legs[j].clone().setY(y0), legs[(j + 1) % 4].clone().setY(y1), 0.01, 4);
      G.rod(k, mat, legs[j].clone().setY(y1), legs[(j + 1) % 4].clone().setY(y1), 0.012, 4);
    }
  }
  k.add(G.box(0.4, 0.04, 0.4, 0.01), m.steel, gx, H, gz);
  // Fuel tank
  k.add(G.sphere(0.2, 20, 14), m.chrome, -0.68, 0.36, -0.66);
  for (const a of [0.6, 2.7, 4.8]) G.rod(k, m.chromeDark, V(-0.68 + Math.cos(a) * 0.12, 0.25, -0.66 + Math.sin(a) * 0.12), V(-0.68 + Math.cos(a) * 0.18, 0, -0.66 + Math.sin(a) * 0.18), 0.015, 5);
  k.add(G.ring(0.2, 0.015, 24), m.teal, -0.68, 0.36, -0.66);
  const root = k.build();

  padTex ??= canvasTexture(256, 256, (c, W) => {
    const cx = W / 2;
    c.fillStyle = '#9d95b0';
    c.fillRect(0, 0, W, W);
    c.lineWidth = 10;
    c.strokeStyle = '#f2c14e';
    c.beginPath();
    c.arc(cx, cx, W * 0.42, 0, TAU);
    c.stroke();
    c.setLineDash([14, 12]);
    c.lineWidth = 6;
    c.strokeStyle = '#2a2540';
    c.beginPath();
    c.arc(cx, cx, W * 0.42, 0, TAU);
    c.stroke();
    c.setLineDash([]);
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(255,244,224,0.8)';
    c.beginPath();
    c.arc(cx, cx, W * 0.26, 0, TAU);
    c.stroke();
    c.fillStyle = 'rgba(255,244,224,0.85)';
    c.font = 'bold 72px Righteous, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('M', cx, cx + 4);
    // Scorch marks
    const g = c.createRadialGradient(cx, cx, W * 0.05, cx, cx, W * 0.36);
    g.addColorStop(0, 'rgba(40,30,50,0.45)');
    g.addColorStop(1, 'rgba(40,30,50,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, W);
  });
  const deck = new THREE.Mesh(new THREE.CircleGeometry(0.9, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.85 }));
  deck.position.y = 0.102;
  deck.receiveShadow = true;
  root.add(deck);

  // Edge lights chase around the rim
  const beacons: Beacon[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const b = beacon(m, i % 2 ? 0xffc75a : 0x5ff5dc, 0.32, 0.5, -a, 1);
    b.sprite.position.set(Math.cos(a) * 0.93, 0.13, Math.sin(a) * 0.93);
    root.add(b.sprite);
    beacons.push(b);
  }
  const top = beacon(m, 0xff4d6d, 0.6, 0.8, 0, 1);
  top.sprite.position.set(gx, H + 0.1, gz);
  root.add(top.sprite);
  beacons.push(top);

  // Swing arm that reaches the rocket
  const arm = new THREE.Group();
  const ak = new Kit();
  ak.add(G.box(0.6, 0.05, 0.08, 0.01), m.chromeDark, -0.3, 0, 0);
  ak.add(G.box(0.08, 0.1, 0.12, 0.02), m.rose, -0.6, 0, 0);
  arm.add(ak.build());
  arm.position.set(gx - w, 1.9, gz + 0.1);
  arm.rotation.y = -0.55;
  root.add(arm);
  return { model: { root, height: 1.2, emitters: [], beacons }, arm };
}

// ====================================================================
// Rocket
// ====================================================================

export interface RocketModel {
  root: THREE.Group;
  /** The part that flies (everything but the boosters once they drop). */
  body: THREE.Group;
  boosters: THREE.Group[];
  flame: THREE.Mesh;
  flameMat: THREE.ShaderMaterial;
  glowSprite: THREE.Sprite;
  height: number;
}

const flameVert = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform float uPower;
void main() {
  vUv = uv;
  vec3 p = position;
  float k = 1.0 - uv.y;
  p.xz *= 1.0 + sin(uTime * 40.0 + k * 9.0) * 0.06 * k;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const flameFrag = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform float uPower;
void main() {
  float k = vUv.y;            // 1 at the nozzle, 0 at the tip
  float edge = 1.0 - abs(vUv.x - 0.5) * 2.0;
  float flick = 0.85 + 0.15 * sin(uTime * 55.0 + vUv.x * 30.0);
  vec3 core = vec3(1.0, 0.97, 0.85);
  vec3 mid = vec3(1.0, 0.62, 0.22);
  vec3 tip = vec3(0.85, 0.25, 0.55);
  vec3 c = mix(tip, mid, smoothstep(0.0, 0.5, k));
  c = mix(c, core, smoothstep(0.6, 1.0, k) * edge);
  float a = pow(k, 0.7) * flick * uPower;
  gl_FragColor = vec4(c * a * 3.2, 1.0);
}`;

export function rocket(m: Mats): RocketModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const k = new Kit();
  const lower: [number, number][] = [
    [0.0, 0.42],
    [0.2, 0.42],
    [0.27, 0.5],
    [0.32, 0.72],
    [0.345, 1.05],
    [0.34, 1.45],
    [0.31, 1.8],
    [0.26, 2.05],
  ];
  const upper: [number, number][] = [
    [0.26, 2.05],
    [0.19, 2.32],
    [0.11, 2.55],
    [0.045, 2.74],
    [0.0, 2.8],
  ];
  k.add(G.lathe('rk-low', lower, 40), m.chrome);
  k.add(G.lathe('rk-up', upper, 40), m.rose);
  k.add(G.ring(0.348, 0.028, 40), m.teal, 0, 1.0, 0);
  k.add(G.ring(0.262, 0.02, 40), m.chromeDark, 0, 2.05, 0);
  // Porthole facing the camera
  k.add(G.hoop(0.1, 0.024, 24), m.chrome, 0, 1.42, 0.343, -0.05, 0, 0);
  k.add(G.disc(0.09, 24), m.window, 0, 1.42, 0.347, -0.05, 0, 0);
  // Rivets
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    k.add(G.sphere(0.012, 6, 4), m.chromeDark, Math.sin(a) * 0.343, 1.22, Math.cos(a) * 0.343);
    k.add(G.sphere(0.012, 6, 4), m.chromeDark, Math.sin(a) * 0.318, 1.75, Math.cos(a) * 0.318);
  }
  // Three swept fins that the rocket stands on
  const fin = new THREE.Shape();
  fin.moveTo(0.26, 1.2);
  fin.quadraticCurveTo(0.5, 0.85, 0.66, 0.35);
  fin.lineTo(0.72, 0.02);
  fin.lineTo(0.6, 0.0);
  fin.quadraticCurveTo(0.45, 0.32, 0.27, 0.52);
  fin.lineTo(0.26, 1.2);
  const finGeo = new THREE.ExtrudeGeometry(fin, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 10 });
  finGeo.translate(0, 0, -0.02);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + Math.PI / 2;
    k.add(finGeo, m.rose, 0, 0, 0, 0, a, 0);
    k.add(G.sphere(0.05, 10, 6), m.chromeDark, Math.cos(a) * 0.68, 0.02, -Math.sin(a) * 0.68, 0, 0, 0, 1, 0.45, 1);
  }
  // Engine bell
  k.add(
    G.lathe('rk-bell', [
      [0.12, 0.44],
      [0.15, 0.36],
      [0.2, 0.24],
      [0.235, 0.14],
    ], 28),
    m.steel,
  );
  body.add(k.build());
  // Bell inside glow
  const inner = new THREE.Mesh(G.cone(0.2, 0.28, 20), m.lampWarm);
  inner.rotation.x = Math.PI;
  inner.position.y = 0.28;
  inner.visible = false;
  body.add(inner);
  // Flame
  const flameMat = new THREE.ShaderMaterial({
    vertexShader: flameVert,
    fragmentShader: flameFrag,
    uniforms: { uTime: { value: 0 }, uPower: { value: 0 } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flameGeo = new THREE.ConeGeometry(0.21, 1.6, 20, 6, true);
  flameGeo.rotateX(Math.PI);
  flameGeo.translate(0, -0.8 + 0.16, 0);
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.visible = false;
  flame.renderOrder = 9;
  body.add(flame);
  flame.userData.inner = inner;
  const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: m.glow, color: new THREE.Color(3, 1.8, 0.9), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  glowSprite.scale.setScalar(2.4);
  glowSprite.position.y = 0.0;
  glowSprite.renderOrder = 9;
  body.add(glowSprite);

  // Two strap-on boosters that drop away during launch
  const boosters: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const bk = new Kit();
    bk.add(G.cyl(0.11, 0.12, 1.0, 20), m.cream, 0, 0.62, 0);
    bk.add(G.cone(0.11, 0.26, 20), m.rose, 0, 1.25, 0);
    bk.add(G.ring(0.115, 0.015, 20), m.teal, 0, 0.9, 0);
    bk.add(G.cyl(0.07, 0.1, 0.1, 14), m.steel, 0, 0.07, 0);
    bk.add(G.box(0.1, 0.04, 0.04, 0.01), m.chromeDark, -side * 0.1, 1.0, 0);
    bk.add(G.box(0.1, 0.04, 0.04, 0.01), m.chromeDark, -side * 0.1, 0.4, 0);
    const b = bk.build();
    const g = new THREE.Group();
    g.add(b);
    g.position.set(side * 0.47, 0, -0.04);
    root.add(g);
    boosters.push(g);
  }
  return { root, body, boosters, flame, flameMat, glowSprite, height: 2.8 };
}

/** Light the engine. power 0..1 */
export function setFlame(r: RocketModel, power: number, t: number, length = 1) {
  const on = power > 0.01;
  r.flame.visible = on;
  (r.flame.userData.inner as THREE.Mesh).visible = on;
  r.flameMat.uniforms.uPower.value = power;
  r.flameMat.uniforms.uTime.value = t;
  r.flame.scale.set(0.8 + power * 0.4, (0.4 + power * 0.9) * length, 0.8 + power * 0.4);
  r.glowSprite.material.opacity = power;
  r.glowSprite.scale.setScalar(1.4 + power * 2.2);
}

// ====================================================================
// Supply pod, crates, rover
// ====================================================================

export function pod(m: Mats): THREE.Group {
  const k = new Kit();
  k.add(
    G.lathe('pod', [
      [0.0, 0.12],
      [0.17, 0.12],
      [0.2, 0.2],
      [0.18, 0.42],
      [0.1, 0.55],
      [0.0, 0.58],
    ], 24),
    m.chrome,
  );
  k.add(G.cyl(0.2, 0.17, 0.06, 24), m.rose, 0, 0.12, 0);
  k.add(G.ring(0.19, 0.015, 24), m.teal, 0, 0.32, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    G.rod(k, m.chromeDark, V(Math.cos(a) * 0.15, 0.16, Math.sin(a) * 0.15), V(Math.cos(a) * 0.26, 0.0, Math.sin(a) * 0.26), 0.012, 5);
    k.add(G.sphere(0.03, 8, 5), m.chromeDark, Math.cos(a) * 0.26, 0.01, Math.sin(a) * 0.26, 0, 0, 0, 1, 0.5, 1);
  }
  k.add(G.disc(0.05, 16), m.window, 0, 0.36, 0.178, -0.2, 0, 0);
  return k.build();
}

export function crate(m: Mats): THREE.Group {
  const k = new Kit();
  k.add(G.box(0.22, 0.17, 0.22, 0.02), m.wood, 0, 0.085, 0);
  k.add(G.box(0.23, 0.03, 0.23, 0.01), m.gold, 0, 0.06, 0);
  k.add(G.box(0.03, 0.18, 0.23, 0.01), m.teal, 0, 0.085, 0);
  return k.build();
}

export function rover(m: Mats): { root: THREE.Group; wheels: THREE.Object3D[]; bed: THREE.Group; beacons: Beacon[] } {
  const root = new THREE.Group();
  const k = new Kit();
  k.add(G.box(0.74, 0.16, 0.42, 0.06), m.cream, 0, 0.22, 0);
  k.add(G.box(0.76, 0.05, 0.44, 0.02), m.teal, 0, 0.17, 0);
  k.add(G.dome(0.16, 24, 10), m.glass, 0.18, 0.3, 0);
  k.add(G.ring(0.16, 0.014, 24), m.chrome, 0.18, 0.3, 0);
  k.add(G.box(0.3, 0.04, 0.36, 0.01), m.steel, -0.2, 0.31, 0);
  G.rod(k, m.chromeDark, V(-0.3, 0.3, -0.15), V(-0.3, 0.72, -0.15), 0.008, 4);
  k.add(G.box(0.1, 0.06, 0.005, 0), m.rose, -0.25, 0.68, -0.15);
  k.add(G.disc(0.035, 12), m.lampWarm, 0.375, 0.24, 0.12, 0, Math.PI / 2, 0);
  k.add(G.disc(0.035, 12), m.lampWarm, 0.375, 0.24, -0.12, 0, Math.PI / 2, 0);
  root.add(k.build());
  const wheels: THREE.Object3D[] = [];
  const wk = new Kit();
  wk.add(G.cyl(0.09, 0.09, 0.07, 16), m.rubber, 0, 0, 0, Math.PI / 2, 0, 0);
  wk.add(G.cyl(0.05, 0.05, 0.075, 12), m.chrome, 0, 0, 0, Math.PI / 2, 0, 0);
  wk.add(G.box(0.02, 0.1, 0.078, 0), m.chromeDark, 0, 0, 0);
  const wheelMesh = wk.build();
  for (const x of [-0.26, 0, 0.26])
    for (const z of [-0.24, 0.24]) {
      const w = wheelMesh.clone();
      w.position.set(x, 0.09, z);
      root.add(w);
      wheels.push(w);
    }
  const bed = new THREE.Group();
  bed.position.set(-0.2, 0.33, 0);
  root.add(bed);
  const beacons = [beacon(m, 0xffd08a, 0.35, 0, 0, 1.6), beacon(m, 0xffd08a, 0.35, 0, 0, 1.6), beacon(m, 0xffb347, 0.3, 1.2, 0, 1)];
  beacons[0].sprite.position.set(0.4, 0.24, 0.12);
  beacons[1].sprite.position.set(0.4, 0.24, -0.12);
  beacons[2].sprite.position.set(-0.3, 0.74, -0.15);
  for (const b of beacons) root.add(b.sprite);
  return { root, wheels, bed, beacons };
}

// ====================================================================
// Little props: lamps, flag, ice drill
// ====================================================================

export function lamp(m: Mats): Model {
  const k = new Kit();
  k.add(G.cyl(0.1, 0.13, 0.06, 16), m.chromeDark, 0, 0.03, 0);
  k.add(G.cyl(0.022, 0.03, 1.2, 10), m.chrome, 0, 0.63, 0);
  k.add(G.sphere(0.2, 24, 8), m.cream, 0, 1.27, 0, 0, 0, 0, 1, 0.28, 1);
  k.add(G.ring(0.2, 0.015, 24), m.teal, 0, 1.27, 0);
  k.add(G.sphere(0.07, 14, 8), m.lampWarm, 0, 1.2, 0);
  const root = k.build();
  const b = beacon(m, 0xffd08a, 0.55, 0, Math.random() * 6, 1.2);
  b.sprite.position.set(0, 1.17, 0);
  root.add(b.sprite);
  return { root, height: 1.3, emitters: [], beacons: [b] };
}

let flagTex: THREE.Texture | null = null;

export function flag(m: Mats): { root: THREE.Group; cloth: THREE.Mesh } {
  const root = new THREE.Group();
  const k = new Kit();
  k.add(G.cyl(0.015, 0.02, 1.5, 8), m.chrome, 0, 0.75, 0);
  k.add(G.sphere(0.03, 10, 6), m.gold, 0, 1.52, 0);
  k.add(G.cyl(0.07, 0.09, 0.04, 12), m.chromeDark, 0, 0.02, 0);
  root.add(k.build());
  flagTex ??= canvasTexture(128, 80, (c, w, h) => {
    const stripes = ['#7C5CFF', '#FFF4E0', '#1FB8A0', '#FFF4E0', '#D2558E'];
    stripes.forEach((s, i) => {
      c.fillStyle = s;
      c.fillRect(0, (i * h) / 5, w, h / 5 + 1);
    });
    c.fillStyle = '#0B0A1F';
    c.fillRect(0, 0, w * 0.4, h * 0.6);
    c.fillStyle = '#D99A2B';
    c.beginPath();
    c.arc(w * 0.2, h * 0.3, h * 0.17, 0, TAU);
    c.fill();
    c.fillStyle = '#0B0A1F';
    c.beginPath();
    c.arc(w * 0.25, h * 0.26, h * 0.14, 0, TAU);
    c.fill();
  });
  const geo = new THREE.PlaneGeometry(0.62, 0.38, 12, 6);
  geo.translate(0.31, 0, 0);
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.8 }));
  cloth.position.y = 1.3;
  cloth.castShadow = true;
  cloth.userData.base = Float32Array.from(geo.attributes.position.array as Float32Array);
  root.add(cloth);
  return { root, cloth };
}

export function waveFlag(cloth: THREE.Mesh, t: number) {
  const base = cloth.userData.base as Float32Array;
  const p = cloth.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = base[i * 3];
    const y = base[i * 3 + 1];
    const k = x / 0.62;
    p.setZ(i, Math.sin(t * 2.2 - x * 9) * 0.05 * k + Math.sin(t * 3.1 + y * 6) * 0.01 * k);
  }
  p.needsUpdate = true;
  cloth.geometry.computeVertexNormals();
}

export function drill(m: Mats): Model {
  const k = new Kit();
  k.add(G.box(1.1, 0.12, 1.1, 0.04), m.steel, 0, 0.06, 0);
  const H = 2.3;
  const feet = [V(-0.45, 0.12, -0.4), V(0.45, 0.12, -0.4), V(0, 0.12, 0.5)];
  for (const f of feet) G.rod(k, m.gold, f, V(0, H, 0), 0.03);
  for (let i = 1; i < 4; i++) {
    const y = 0.12 + (i / 4) * (H - 0.12);
    const s = 1 - i / 4;
    for (let j = 0; j < 3; j++) G.rod(k, m.chromeDark, feet[j].clone().multiplyScalar(s).setY(y), feet[(j + 1) % 3].clone().multiplyScalar(s).setY(y), 0.012, 4);
  }
  k.add(G.box(0.22, 0.18, 0.22, 0.03), m.rose, 0, H - 0.1, 0);
  k.add(G.cyl(0.18, 0.18, 0.5, 20), m.chrome, 0.75, 0.35, 0.2);
  k.add(G.ring(0.182, 0.015, 20), m.teal, 0.75, 0.45, 0.2);
  const hose = new THREE.CatmullRomCurve3([V(0.62, 0.3, 0.2), V(0.35, 0.18, 0.15), V(0.08, 0.3, 0.02)]);
  k.add(new THREE.TubeGeometry(hose, 10, 0.025, 6), m.rubber);
  const root = k.build();
  const bit = new THREE.Group();
  const bk = new Kit();
  bk.add(G.cyl(0.045, 0.045, H - 0.3, 10), m.chrome, 0, (H - 0.3) / 2, 0);
  for (let i = 0; i < 8; i++) bk.add(G.box(0.16, 0.025, 0.04, 0.008), m.chromeDark, 0, 0.25 + i * 0.12, 0, 0, i * 0.8, 0.25);
  bit.add(bk.build());
  bit.position.y = 0.05;
  root.add(bit);
  const b = beacon(m, 0xff4d6d, 0.5, 0.6, 1.3, 1);
  b.sprite.position.set(0, H + 0.04, 0);
  root.add(b.sprite);
  return {
    root,
    height: H,
    emitters: [emitter(V(0, 0.14, 0), 'smoke', 1.6)],
    beacons: [b],
    tick: (c) => {
      if (!c.reduced) {
        bit.rotation.y += c.dt * 5;
        bit.position.y = 0.05 + Math.sin(c.t * 0.8) * 0.04;
      }
    },
  };
}

export { P };
