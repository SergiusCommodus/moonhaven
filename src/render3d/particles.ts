import * as THREE from 'three';
import { P } from './materials';

const vert = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
attribute float aSpin;
uniform float uScale;
varying vec3 vColor;
varying float vAlpha;
varying float vSpin;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(aSize * uScale / max(0.1, -mv.z), 480.0);
  vColor = aColor;
  vAlpha = aAlpha;
  vSpin = aSpin;
}`;

const fragSoft = /* glsl */ `
uniform sampler2D uTex;
varying vec3 vColor;
varying float vAlpha;
varying float vSpin;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float s = sin(vSpin), co = cos(vSpin);
  c = vec2(c.x * co - c.y * s, c.x * s + c.y * co) + 0.5;
  vec4 t = texture2D(uTex, c);
  gl_FragColor = vec4(vColor * t.rgb, t.a * vAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const fragGlow = /* glsl */ `
uniform sampler2D uTex;
varying vec3 vColor;
varying float vAlpha;
varying float vSpin;
void main() {
  vec4 t = texture2D(uTex, gl_PointCoord);
  gl_FragColor = vec4(vColor * t.a * vAlpha, 1.0);
}`;

function puffTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  // A lumpy cloud: a few overlapping soft blobs.
  const blobs = [
    [64, 64, 50],
    [46, 56, 30],
    [82, 58, 32],
    [60, 80, 30],
    [78, 78, 26],
  ];
  for (const [x, y, r] of blobs) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.6, 'rgba(240,236,248,0.28)');
    g.addColorStop(1, 'rgba(230,226,240,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function sparkTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  // Four-point twinkle
  c.fillStyle = 'rgba(255,255,255,0.7)';
  c.beginPath();
  c.moveTo(32, 2);
  c.quadraticCurveTo(34, 30, 62, 32);
  c.quadraticCurveTo(34, 34, 32, 62);
  c.quadraticCurveTo(30, 34, 2, 32);
  c.quadraticCurveTo(30, 30, 32, 2);
  c.fill();
  return new THREE.CanvasTexture(cv);
}

export interface Emit {
  count?: number;
  colors?: number[];
  /** World units per second. */
  speed?: [number, number];
  /** Main direction; particles spread around it by `cone` radians. Default: up. */
  dir?: THREE.Vector3;
  cone?: number;
  gravity?: number;
  drag?: number;
  life?: [number, number];
  /** World size at birth and at death. */
  size?: [number, number];
  alpha?: number;
  spread?: number;
  /** Flatten the spawn area to a ring on the ground. */
  ring?: number;
  spin?: number;
  /** Velocity added to everything (e.g. a moving rocket). */
  carry?: THREE.Vector3;
}

class Pool {
  readonly points: THREE.Points;
  private n: number;
  private pos: Float32Array;
  private vel: Float32Array;
  private col: Float32Array;
  private size: Float32Array;
  private alpha: Float32Array;
  private spinA: Float32Array;
  private spinV: Float32Array;
  private life: Float32Array;
  private age: Float32Array;
  private s0: Float32Array;
  private s1: Float32Array;
  private a0: Float32Array;
  private grav: Float32Array;
  private drag: Float32Array;
  private next = 0;
  private alive = 0;
  readonly mat: THREE.ShaderMaterial;

  constructor(n: number, glow: boolean, tex: THREE.Texture) {
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    this.size = new Float32Array(n);
    this.alpha = new Float32Array(n);
    this.spinA = new Float32Array(n);
    this.spinV = new Float32Array(n);
    this.life = new Float32Array(n);
    this.age = new Float32Array(n).fill(1e9);
    this.s0 = new Float32Array(n);
    this.s1 = new Float32Array(n);
    this.a0 = new Float32Array(n);
    this.grav = new Float32Array(n);
    this.drag = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSpin', new THREE.BufferAttribute(this.spinA, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: glow ? fragGlow : fragSoft,
      uniforms: { uTex: { value: tex }, uScale: { value: 400 } },
      transparent: true,
      depthWrite: false,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = glow ? 6 : 5;
  }

  emit(at: THREE.Vector3, o: Emit, reduced: boolean) {
    const count = reduced ? Math.min(2, o.count ?? 10) : (o.count ?? 10);
    const colors = o.colors ?? [0xffffff];
    const [v0, v1] = o.speed ?? [0.5, 1.5];
    const dir = o.dir ?? UP;
    const cone = o.cone ?? 0.6;
    const [l0, l1] = o.life ?? [0.6, 1.2];
    const [z0, z1] = o.size ?? [0.2, 0.5];
    const c = new THREE.Color();
    for (let k = 0; k < count; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.n;
      let sx = 0;
      let sz = 0;
      let sy = 0;
      if (o.ring) {
        const a = Math.random() * Math.PI * 2;
        sx = Math.cos(a) * o.ring;
        sz = Math.sin(a) * o.ring;
      } else if (o.spread) {
        sx = (Math.random() - 0.5) * o.spread;
        sy = (Math.random() - 0.5) * o.spread * 0.5;
        sz = (Math.random() - 0.5) * o.spread;
      }
      this.pos[i * 3] = at.x + sx;
      this.pos[i * 3 + 1] = at.y + sy;
      this.pos[i * 3 + 2] = at.z + sz;
      // Random direction inside a cone around `dir`.
      const d = randomInCone(dir, cone);
      if (o.ring) d.set(sx, 0.25, sz).normalize();
      const sp = reduced ? 0 : v0 + Math.random() * (v1 - v0);
      this.vel[i * 3] = d.x * sp + (o.carry?.x ?? 0);
      this.vel[i * 3 + 1] = d.y * sp + (o.carry?.y ?? 0);
      this.vel[i * 3 + 2] = d.z * sp + (o.carry?.z ?? 0);
      c.setHex(colors[Math.floor(Math.random() * colors.length)]);
      this.col[i * 3] = c.r;
      this.col[i * 3 + 1] = c.g;
      this.col[i * 3 + 2] = c.b;
      this.life[i] = l0 + Math.random() * (l1 - l0);
      this.age[i] = 0;
      const s = z0 * (0.8 + Math.random() * 0.4);
      this.s0[i] = s;
      this.s1[i] = z1 * (0.8 + Math.random() * 0.4);
      this.a0[i] = o.alpha ?? 1;
      this.grav[i] = reduced ? 0 : (o.gravity ?? 0);
      this.drag[i] = o.drag ?? 1.2;
      this.spinA[i] = Math.random() * 6.28;
      this.spinV[i] = reduced ? 0 : (Math.random() - 0.5) * (o.spin ?? 0.6);
      this.size[i] = s;
      this.alpha[i] = 0;
    }
    this.alive = Math.max(this.alive, 1);
  }

  update(dt: number) {
    if (!this.alive) return;
    let any = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.age[i] >= this.life[i]) {
        if (this.alpha[i] !== 0) this.alpha[i] = 0;
        continue;
      }
      any++;
      this.age[i] += dt;
      const k = Math.min(1, this.age[i] / this.life[i]);
      const dr = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i * 3] *= dr;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * dr - this.grav[i] * dt;
      this.vel[i * 3 + 2] *= dr;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.02 && this.grav[i] > 0) {
        this.pos[i * 3 + 1] = 0.02;
        this.vel[i * 3 + 1] *= -0.3;
      }
      this.spinA[i] += this.spinV[i] * dt;
      const e = 1 - (1 - k) * (1 - k);
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * e;
      const fin = Math.min(1, this.age[i] / 0.08);
      this.alpha[i] = this.a0[i] * fin * (k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45);
    }
    this.alive = any;
    const g = this.points.geometry;
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (g.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (g.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    (g.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
    (g.attributes.aSpin as THREE.BufferAttribute).needsUpdate = true;
  }

  clear() {
    this.age.fill(1e9);
    this.alpha.fill(0);
    (this.points.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
  }
}

const UP = new THREE.Vector3(0, 1, 0);

function randomInCone(dir: THREE.Vector3, cone: number) {
  const u = Math.random();
  const cosT = 1 - u * (1 - Math.cos(cone));
  const sinT = Math.sqrt(1 - cosT * cosT);
  const phi = Math.random() * Math.PI * 2;
  const v = new THREE.Vector3(Math.cos(phi) * sinT, cosT, Math.sin(phi) * sinT);
  return v.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
}

interface Ring {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  size: number;
}

/**
 * All effects inside the 3D world: dust, smoke, steam, sparks, sparkles, rocket fire.
 * Two pools: soft (normal blending) and glowing (added light).
 */
export class Particles {
  readonly group = new THREE.Group();
  private soft: Pool;
  private glow: Pool;
  private rings: Ring[] = [];
  private ringGeo = new THREE.RingGeometry(0.8, 1, 48);
  reduced = false;

  constructor(max: number, private glowTex: THREE.Texture) {
    this.soft = new Pool(Math.round(max * 0.6), false, puffTexture());
    this.glow = new Pool(Math.round(max * 0.4), true, sparkTexture());
    this.group.add(this.soft.points, this.glow.points);
    this.ringGeo.rotateX(-Math.PI / 2);
  }

  setScale(viewportHeightPx: number, fovDeg: number) {
    const s = viewportHeightPx / (2 * Math.tan((fovDeg * Math.PI) / 360));
    this.soft.mat.uniforms.uScale.value = s;
    this.glow.mat.uniforms.uScale.value = s;
  }

  puff(at: THREE.Vector3, o: Emit) {
    this.soft.emit(at, o, this.reduced);
  }

  shine(at: THREE.Vector3, o: Emit) {
    this.glow.emit(at, o, this.reduced);
  }

  // ---------- Ready-made effects ----------

  dust(at: THREE.Vector3, radius = 1, count = 14) {
    this.puff(at, { count, colors: [0xd6cce6, 0xc2b6d6, 0xe8e0f4], speed: [0.6, 1.8], ring: radius * 0.5, gravity: 0.15, drag: 1.6, life: [0.9, 1.6], size: [radius * 0.5, radius * 1.4], alpha: 0.75, spin: 0.8 });
  }

  steam(at: THREE.Vector3, size = 0.25) {
    this.puff(at, { count: 1, colors: [0xffffff, 0xf3ecff], speed: [0.25, 0.5], cone: 0.25, gravity: -0.05, drag: 0.3, life: [1.4, 2.2], size: [size, size * 3.2], alpha: 0.45, spin: 0.5 });
  }

  smoke(at: THREE.Vector3, size = 0.5, color = 0xe6def2) {
    this.puff(at, { count: 1, colors: [color], speed: [0.2, 0.5], cone: 0.5, gravity: -0.05, drag: 0.5, life: [1.6, 2.6], size: [size, size * 3], alpha: 0.55, spin: 0.6 });
  }

  sparks(at: THREE.Vector3, count = 6) {
    this.shine(at, { count, colors: [0xfff1b8, 0xffc75a, 0xffffff], speed: [1.2, 3.2], cone: 1.3, gravity: 6, drag: 0.4, life: [0.25, 0.55], size: [0.09, 0.02], alpha: 1.4 });
  }

  sparkle(at: THREE.Vector3, colors: number[] = [P.gold, 0xf6d27a, P.cream], count = 16) {
    this.shine(at, { count, colors, speed: [1, 2.8], cone: Math.PI, gravity: 1.2, drag: 2.2, life: [0.6, 1.1], size: [0.32, 0.02], alpha: 1.3, spread: 0.6 });
  }

  leaves(at: THREE.Vector3, colors: number[]) {
    this.puff(at, { count: 12, colors, speed: [1.4, 3], cone: 0.9, gravity: 5, drag: 0.6, life: [0.7, 1.2], size: [0.14, 0.1], alpha: 1, spin: 8 });
  }

  /** A flat ring that grows on the ground and fades. */
  ring(at: THREE.Vector3, size: number, color: number) {
    if (this.reduced) return;
    const mesh = new THREE.Mesh(
      this.ringGeo,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: this.glowTex }),
    );
    mesh.position.copy(at).setY(at.y + 0.04);
    mesh.renderOrder = 7;
    this.group.add(mesh);
    this.rings.push({ mesh, age: 0, life: 0.7, size });
  }

  update(dt: number) {
    this.soft.update(dt);
    this.glow.update(dt);
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      const k = r.age / r.life;
      if (k >= 1) {
        this.group.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const s = r.size * (0.3 + 1.1 * (1 - (1 - k) * (1 - k)));
      r.mesh.scale.setScalar(s);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    }
  }

  clear() {
    this.soft.clear();
    this.glow.clear();
  }
}
