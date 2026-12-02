import * as THREE from 'three';

/**
 * A cozy camera: a fixed slant looking down at the base. Pinch or wheel to zoom,
 * drag to pan, twist (or right-drag) to turn a little. It eases back gently and
 * can glide to a building when a panel opens.
 */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  private w = 1;
  private h = 1;
  private topUI = 62;
  private bottomUI = 84;
  // What the player asked for
  private panX = 0;
  private panZ = 0;
  private zoom = 1;
  private yaw = 0;
  // Smoothed values
  private cur = { x: 0, y: 0, z: 0, zoom: 1, yaw: 0, screenY: 0.6, lift: 0 };
  private focusPos: THREE.Vector3 | null = null;
  private follow: THREE.Vector3 | null = null;
  private followW = 0;
  private shakeAmp = 0;
  private baseDist = 20;
  private fitDist = 20;
  private pitch = 0.6;
  /** Fraction of screen height where the base center sits. */
  private screenY = 0.6;
  reduced = false;
  onTap: (x: number, y: number) => void = () => {};

  private pointers = new Map<number, { x: number; y: number; x0: number; y0: number; t0: number }>();
  private pinch0 = 0;
  private angle0 = 0;
  private zoom0 = 1;
  private yaw0 = 0;
  private moved = false;
  private vel = { x: 0, z: 0 };

  constructor(private el: HTMLElement) {
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1400);
    el.addEventListener('pointerdown', this.down);
    el.addEventListener('pointermove', this.move);
    el.addEventListener('pointerup', this.up);
    el.addEventListener('pointercancel', this.cancel);
    el.addEventListener('pointerleave', this.cancel);
    el.addEventListener('wheel', this.wheel, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  resize(w: number, h: number, safeTop: number, safeBottom: number) {
    this.w = w;
    this.h = h;
    this.topUI = 62 + safeTop;
    this.bottomUI = 84 + safeBottom;
    const portrait = h >= w;
    const aspect = w / h;
    this.camera.fov = portrait ? 46 : 36;
    this.camera.aspect = aspect;
    this.pitch = portrait ? 0.54 : 0.5;
    // Fit the plaza (about 12 units wide with a margin) across the screen.
    const half = portrait ? 6.1 : 6.9;
    const vHalf = Math.tan(((this.camera.fov * Math.PI) / 180) / 2);
    const hHalf = vHalf * aspect;
    const usable = (h - this.topUI - this.bottomUI) / h;
    const byWidth = half / hHalf;
    const byHeight = (half * 0.9) / (vHalf * Math.max(0.45, usable));
    this.fitDist = Math.max(byWidth, portrait ? 0 : byHeight) + 4;
    this.baseDist = this.fitDist;
    const free0 = this.topUI / h;
    const free1 = 1 - this.bottomUI / h;
    this.screenY = free0 + (free1 - free0) * (portrait ? 0.64 : 0.6);
    if (!this.focusPos) this.cur.screenY = this.screenY;
    this.apply(1);
  }

  /** Bring a spot into view above the panel, or null to return home. */
  focus(p: THREE.Vector3 | null) {
    this.focusPos = p ? p.clone() : null;
  }

  /** Lean toward a moving thing (the rocket) with weight 0..1. */
  setFollow(p: THREE.Vector3 | null, w = 0) {
    this.follow = p;
    this.followW = w;
  }

  shake(a: number) {
    if (!this.reduced) this.shakeAmp = Math.max(this.shakeAmp, a);
  }

  private tmp = new THREE.Vector3();

  update(dt: number) {
    // Gentle inertia after a flick, and a soft pull back toward the base.
    if (!this.pointers.size) {
      this.panX += this.vel.x * dt;
      this.panZ += this.vel.z * dt;
      const d = Math.pow(0.04, dt);
      this.vel.x *= d;
      this.vel.z *= d;
    }
    const r = Math.hypot(this.panX, this.panZ);
    const maxR = 5.5;
    if (r > maxR) {
      this.panX *= maxR / r;
      this.panZ *= maxR / r;
    }
    this.apply(this.reduced ? 1 : Math.min(1, dt * 6));
  }

  private apply(k: number) {
    const c = this.cur;
    let tx = this.panX;
    let tz = this.panZ;
    let ty = 0;
    let zoom = this.zoom;
    let screenY = this.screenY;
    if (this.focusPos) {
      tx = this.focusPos.x;
      tz = this.focusPos.z;
      ty = 0.5;
      zoom = Math.min(this.zoom, 0.72);
      const free0 = this.topUI / this.h;
      screenY = free0 + (this.h > this.w ? 0.2 : 0.22);
    }
    let lift = 0;
    if (this.follow && this.followW > 0) {
      tx += (this.follow.x - tx) * this.followW * 0.5;
      tz += (this.follow.z - tz) * this.followW * 0.5;
      lift = Math.max(0, this.follow.y) * this.followW;
    }
    c.x += (tx - c.x) * k;
    c.y += (ty - c.y) * k;
    c.z += (tz - c.z) * k;
    c.zoom += (zoom - c.zoom) * k;
    c.yaw += (this.yaw - c.yaw) * k;
    c.screenY += (screenY - c.screenY) * k;
    c.lift += (lift - c.lift) * Math.min(1, k * 1.5);
    const dist = this.baseDist * c.zoom + c.lift * 0.35;
    const pitch = this.pitch - Math.min(0.32, c.lift * 0.02);
    const cam = this.camera;
    const target = this.tmp.set(c.x, c.y + c.lift * 0.7, c.z);
    cam.position.set(target.x + Math.sin(c.yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(c.yaw) * Math.cos(pitch) * dist);
    if (this.shakeAmp > 0.001) {
      cam.position.x += (Math.random() - 0.5) * this.shakeAmp;
      cam.position.y += (Math.random() - 0.5) * this.shakeAmp;
      this.shakeAmp *= 0.9;
    }
    cam.lookAt(target);
    // Shift the picture so the target sits at screenY (leaves room for the sky above).
    const offY = this.h / 2 - c.screenY * this.h;
    cam.setViewOffset(this.w, this.h, 0, offY, this.w, this.h);
    cam.updateProjectionMatrix();
  }

  // ---------- Input ----------

  private down = (e: PointerEvent) => {
    try {
      this.el.setPointerCapture?.(e.pointerId);
    } catch {
      /* not a live pointer */
    }
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
    this.vel.x = this.vel.z = 0;
    if (this.pointers.size === 1) this.moved = false;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
      this.angle0 = Math.atan2(b.y - a.y, b.x - a.x);
      this.zoom0 = this.zoom;
      this.yaw0 = this.yaw;
      this.moved = true;
    }
  };

  private move = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 8) this.moved = true;
    if (!this.moved) return;
    if (this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinch0 > 0) this.zoom = clamp(this.zoom0 * (this.pinch0 / d), 0.55, 1.35);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      this.yaw = clamp(this.yaw0 - (ang - this.angle0), -0.6, 0.6);
      return;
    }
    if (e.buttons === 2 || e.shiftKey) {
      this.yaw = clamp(this.yaw - dx * 0.005, -0.6, 0.6);
      return;
    }
    if (this.focusPos) return;
    // Drag pans across the ground (scaled so the ground follows the finger).
    const s = (this.baseDist * this.zoom * 2.2) / this.h;
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    const mx = -dx * s;
    const mz = -dy * s * 1.6;
    this.panX += mx * cy + mz * sy;
    this.panZ += -mx * sy + mz * cy;
    const dt = Math.max(0.008, (performance.now() - p.t0) / 1000);
    p.t0 = performance.now();
    this.vel.x = (mx * cy + mz * sy) / dt;
    this.vel.z = (-mx * sy + mz * cy) / dt;
  };

  private up = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    if (!p) return;
    if (!this.moved && this.pointers.size === 0 && performance.now() - p.t0 < 600 && e.button !== 2) this.onTap(e.clientX, e.clientY);
    if (this.pointers.size === 0) {
      // Limit flick speed.
      const v = Math.hypot(this.vel.x, this.vel.z);
      if (v > 25) {
        this.vel.x *= 25 / v;
        this.vel.z *= 25 / v;
      }
      if (!this.moved) this.vel.x = this.vel.z = 0;
    }
    if (this.pointers.size === 1) {
      const rest = [...this.pointers.values()][0];
      rest.x0 = rest.x;
      rest.y0 = rest.y;
    }
  };

  private cancel = (e: PointerEvent) => {
    if (e.type === 'pointerleave' && e.pointerType !== 'mouse') return;
    this.pointers.delete(e.pointerId);
  };

  private wheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.0012), 0.55, 1.35);
  };

  /** Back to the starting view. */
  home() {
    this.panX = this.panZ = 0;
    this.zoom = 1;
    this.yaw = 0;
  }

  get viewport() {
    return { w: this.w, h: this.h };
  }
}

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}
