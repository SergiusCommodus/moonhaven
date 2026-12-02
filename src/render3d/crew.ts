import * as THREE from 'three';
import { G, Kit } from './kit';
import { beacon, type Beacon } from './models';
import { P, type Mats } from './materials';

export interface Astronaut {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  hands: THREE.Group;
  lamp: Beacon;
  hit: THREE.Mesh;
}

interface Look {
  job: string;
  scale: number;
  width: number;
  pack: THREE.Material;
  antenna: boolean;
  stripe: THREE.Material;
}

/** Each crew member looks a little different: size, build, job color, backpack, helmet extras. */
export function astronaut(m: Mats, job: string, id: string): Astronaut {
  const jobMat = job === 'botanist' ? m.teal : job === 'engineer' ? m.gold : m.rose;
  const look: Look =
    id === 'gus'
      ? { job, scale: 1.08, width: 1.12, pack: m.chromeDark, antenna: true, stripe: m.gold }
      : id === 'dot'
        ? { job, scale: 0.94, width: 0.96, pack: m.cream, antenna: false, stripe: m.teal }
        : { job, scale: 1.0, width: 1.0, pack: m.white, antenna: false, stripe: m.rose };
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.scale.setScalar(look.scale);

  // Torso and backpack
  const tk = new Kit();
  tk.add(G.capsule(0.1, 0.12), m.suit, 0, 0.36, 0, 0, 0, 0, look.width, 1, 0.9);
  tk.add(G.box(0.15, 0.05, 0.02, 0.01), jobMat, 0, 0.42, 0.095);
  tk.add(G.box(0.06, 0.04, 0.02, 0.008), m.chromeDark, 0.04, 0.35, 0.095);
  tk.add(G.ring(0.105 * look.width, 0.018, 18), look.stripe, 0, 0.3, 0);
  tk.add(G.box(0.17, 0.2, 0.08, 0.03), look.pack, 0, 0.4, -0.11);
  tk.add(G.cyl(0.025, 0.025, 0.16, 8), m.chromeDark, 0.06, 0.42, -0.16);
  tk.add(G.cyl(0.025, 0.025, 0.16, 8), m.chromeDark, -0.06, 0.42, -0.16);
  tk.add(G.ring(0.09, 0.02, 20), m.chrome, 0, 0.5, 0);
  body.add(tk.build());

  // Helmet with a gold visor that reflects the sky
  const head = new THREE.Group();
  head.position.set(0, 0.58, 0);
  const hk = new Kit();
  hk.add(G.sphere(0.115, 24, 16), m.suit, 0, 0, 0);
  hk.add(new THREE.SphereGeometry(0.105, 24, 12, Math.PI * 0.08, Math.PI * 0.84, Math.PI * 0.28, Math.PI * 0.42), m.visor, 0, 0, 0.018);
  hk.add(G.hoop(0.098, 0.012, 20, Math.PI), m.chrome, 0, 0.0, 0.035, 0, 0, 0);
  if (look.antenna) {
    hk.add(G.cyl(0.006, 0.006, 0.12, 5), m.chromeDark, 0.07, 0.12, -0.02);
    hk.add(G.sphere(0.014, 8, 6), m.beaconRed, 0.07, 0.185, -0.02);
  }
  hk.add(G.box(0.03, 0.03, 0.03, 0.01), m.chromeDark, -0.11, 0.02, 0.02);
  head.add(hk.build());
  const lamp = beacon(m, 0xfff1c8, 0.28, 0, Math.random() * 6, 1.6);
  lamp.sprite.position.set(-0.12, 0.02, 0.05);
  head.add(lamp.sprite);
  body.add(head);

  // Arms and legs hang from joints so they can swing
  const limb = (x: number, y: number, len: number, r: number, end: THREE.Material, endSize: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    const k = new Kit();
    k.add(G.capsule(r, len), m.suit, 0, -len / 2 - r * 0.4, 0);
    k.add(G.sphere(endSize, 12, 8), end, 0, -len - r * 0.9, endSize * 0.3);
    g.add(k.build());
    body.add(g);
    return g;
  };
  const armL = limb(-0.13 * look.width, 0.45, 0.13, 0.038, jobMat, 0.042);
  const armR = limb(0.13 * look.width, 0.45, 0.13, 0.038, jobMat, 0.042);
  const legL = limb(-0.055, 0.25, 0.13, 0.045, m.suitGrey, 0.055);
  const legR = limb(0.055, 0.25, 0.13, 0.045, m.suitGrey, 0.055);
  const hands = new THREE.Group();
  hands.position.set(0, 0.33, 0.16);
  body.add(hands);
  // Generous invisible tap target
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.4;
  root.add(hit);
  void P;
  return { root, body, head, armL, armR, legL, legR, hands, lamp, hit };
}

export type Pose = 'idle' | 'walk' | 'wave' | 'stretch' | 'carry' | 'look' | 'sleepy';

/** Set the pose for this frame. `ph` is the walk phase, `k` 0..1 how far into an action. */
export function pose(a: Astronaut, p: Pose, t: number, ph: number, k: number, reduced: boolean) {
  const sw = reduced ? 0 : 1;
  a.armL.rotation.set(0, 0, 0.12);
  a.armR.rotation.set(0, 0, -0.12);
  a.legL.rotation.set(0, 0, 0);
  a.legR.rotation.set(0, 0, 0);
  a.head.rotation.set(0, 0, 0);
  a.body.position.y = 0;
  a.body.rotation.set(0, 0, 0);
  switch (p) {
    case 'walk':
    case 'carry': {
      const s = Math.sin(ph) * 0.55 * sw;
      a.legL.rotation.x = s;
      a.legR.rotation.x = -s;
      // Low-gravity bounce
      a.body.position.y = Math.abs(Math.sin(ph)) * 0.035 * sw;
      a.body.rotation.x = 0.06;
      if (p === 'walk') {
        a.armL.rotation.x = -s * 0.8;
        a.armR.rotation.x = s * 0.8;
      } else {
        a.armL.rotation.set(-1.25, 0, 0.18);
        a.armR.rotation.set(-1.25, 0, -0.18);
      }
      break;
    }
    case 'wave': {
      a.armR.rotation.set(0, 0, -2.6 + Math.sin(t * 12) * 0.35 * sw);
      a.head.rotation.z = -0.15;
      a.body.position.y = Math.max(0, Math.sin(Math.min(1, k * 2.5) * Math.PI)) * 0.12 * sw;
      break;
    }
    case 'stretch': {
      const e = Math.sin(Math.min(1, k) * Math.PI);
      a.armL.rotation.z = 0.12 + e * 2.7;
      a.armR.rotation.z = -0.12 - e * 2.7;
      a.head.rotation.x = -e * 0.35;
      a.body.position.y = e * 0.02;
      break;
    }
    case 'look': {
      a.head.rotation.y = Math.sin(t * 0.9) * 0.7 * sw;
      a.head.rotation.x = -0.25;
      break;
    }
    case 'sleepy': {
      a.head.rotation.x = 0.35 + Math.sin(t * 0.8) * 0.05 * sw;
      a.body.rotation.x = 0.08;
      a.armL.rotation.z = 0.05;
      a.armR.rotation.z = -0.05;
      break;
    }
    default: {
      // Breathing
      a.body.position.y = Math.sin(t * 2.2 + ph) * 0.006 * sw;
      a.armL.rotation.z = 0.12 + Math.sin(t * 2.2 + ph) * 0.03 * sw;
      a.armR.rotation.z = -0.12 - Math.sin(t * 2.2 + ph) * 0.03 * sw;
    }
  }
}
