import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Builds a model from many small shapes, then merges all shapes that share a
 * material into one mesh. A whole building becomes a handful of draw calls.
 */
export class Kit {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();

  add(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    this.e.set(rx, ry, rz, 'YXZ');
    this.q.setFromEuler(this.e);
    this.m.compose(this.v.set(x, y, z), this.q, this.s.set(sx, sy, sz));
    return this.addM(geo, mat, this.m);
  }

  addM(geo: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count * 2) | 0), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.clearGroups();
    const list = this.parts.get(mat) ?? [];
    list.push(g);
    this.parts.set(mat, list);
    return this;
  }

  /** Merge into a group of meshes (one per material). */
  build(shadows = true): THREE.Group {
    const out = new THREE.Group();
    for (const [mat, list] of this.parts) {
      const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
      if (!geo) continue;
      const mesh = new THREE.Mesh(geo, mat);
      const transparent = (mat as THREE.MeshStandardMaterial).transparent;
      mesh.castShadow = shadows && !transparent && !(mat instanceof THREE.MeshBasicMaterial);
      mesh.receiveShadow = !transparent;
      if (transparent) mesh.renderOrder = 3;
      out.add(mesh);
    }
    this.parts.clear();
    return out;
  }
}

// ---------- Shape helpers (cached, since many models reuse the same sizes) ----------

const cache = new Map<string, THREE.BufferGeometry>();
/** Shapes shared between models. Never dispose these. */
export const shared = new WeakSet<THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
    shared.add(g);
  }
  return g;
}

export const G = {
  cyl: (rt: number, rb: number, h: number, seg = 24, open = false) => cached(`c${rt},${rb},${h},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open)),
  /** Torus lying flat (around the y axis). */
  ring: (r: number, tube: number, seg = 40, arc = Math.PI * 2) =>
    cached(`r${r},${tube},${seg},${arc}`, () => {
      const g = new THREE.TorusGeometry(r, tube, 8, seg, arc);
      g.rotateX(Math.PI / 2);
      return g;
    }),
  /** Torus standing up, facing +z. */
  hoop: (r: number, tube: number, seg = 24, arc = Math.PI * 2) => cached(`h${r},${tube},${seg},${arc}`, () => new THREE.TorusGeometry(r, tube, 8, seg, arc)),
  sphere: (r: number, ws = 24, hs = 16) => cached(`s${r},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs)),
  dome: (r: number, ws = 40, hs = 16, theta = Math.PI / 2) => cached(`d${r},${ws},${hs},${theta}`, () => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, theta)),
  box: (w: number, h: number, d: number, r = 0.03) => cached(`b${w},${h},${d},${r}`, () => (r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d))),
  disc: (r: number, seg = 24) => cached(`o${r},${seg}`, () => new THREE.CircleGeometry(r, seg)),
  cone: (r: number, h: number, seg = 20) => cached(`k${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg)),
  capsule: (r: number, len: number) => cached(`p${r},${len}`, () => new THREE.CapsuleGeometry(r, len, 6, 14)),
  lathe: (key: string, pts: [number, number][], seg = 32) => cached(`l${key}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg)),
  /** A thin rod from a to b. */
  rod(kit: Kit, mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.02, seg = 6) {
    const len = a.distanceTo(b);
    const geo = G.cyl(r, r, 1, seg);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, len, 1));
    kit.addM(geo, mat, m);
  },
};

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
