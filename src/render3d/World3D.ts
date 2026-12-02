import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { rocketRumble, sfx } from '../audio/sound';
import { BALANCE } from '../config/balance';
import { upgradePrice } from '../core/economy';
import { CREW } from '../config/crew';
import { isBusy, isTileFree, moduleAt, readyCount, solarCap, syncRocket } from '../core/rules';
import { tierOf } from '../core/economy';
import type { GameState, ModuleState } from '../core/state';
import { qualityFor, type GfxLevel, type Quality } from '../render/quality';
import type { ScreenPos, Snapshot, WorldHandlers, WorldView } from '../render/view';
import { bubbleMaterial, ProgressBar } from './bubbles';
import { CameraRig } from './camera';
import { CropMats, cropModel } from './crops';
import { astronaut, pose, type Astronaut, type Pose } from './crew';
import { shared } from './kit';
import { Mats, P } from './materials';
import * as M from './models';
import { clamp01, ease, rng } from './noise';
import { Particles } from './particles';
import { ScreenFx } from './screenfx';
import { EARTH_DIR, Sky } from './sky';
import { buildTerrain, groundHeight, TILE, type Terrain } from './terrain';

const CROP_HEX: Record<string, number> = { potato: 0xc9955a, lettuce: 0x6fd36b, strawberry: 0xe8475f, pumpkin: 0xf08a24 };
const DAY_CYCLE = 12 * 60;
const LAND_SECONDS = 11;
/** Buildings drawn a little larger than their 2-unit tile feels right from this distance. */
const BSCALE = 1.2;
/** Top of the plaza slab. */
const DECK = 0.05;
const DROP_FALL_MS = 6000;
const PARK = new THREE.Vector3(6.4, 0, -6.6);
const BY_PAD = new THREE.Vector3(5.75, 0, -3.6);

const tileX = (c: number) => (c - 2) * TILE;
const tileZ = (r: number) => (r - 2) * TILE;

interface ModuleView {
  id: string;
  root: THREE.Group;
  holder: THREE.Group;
  model: M.Model | null;
  modelKey: string;
  plotRoots: THREE.Group[];
  plotKeys: string[];
  plotModels: (THREE.Group | null)[];
  site: ReturnType<typeof M.scaffold> | null;
  siteOut: number;
  building: boolean | null;
  level: number;
  appearAt: number;
  appearKind: 'drop' | 'done' | 'level' | null;
  bubble: THREE.Sprite;
  bubbleKind: string;
  bubbleAt: number;
  bar: ProgressBar;
  hit: THREE.Mesh;
  height: number;
}

interface Walker {
  id: string;
  a: Astronaut;
  x: number;
  z: number;
  path: { x: number; z: number }[];
  yaw: number;
  ph: number;
  act: Pose;
  actT: number;
  actLen: number;
  waveT: number;
  carry: THREE.Group | null;
  carryTo: THREE.Vector3 | null;
  bubble: THREE.Sprite;
  bubbleKind: string;
  dustT: number;
}

interface Show {
  t: number;
  rocket: M.RocketModel;
  dropped: { g: THREE.Group; vel: THREE.Vector3; spin: THREE.Vector3; age: number }[];
  beeps: number;
  rumble: ReturnType<typeof rocketRumble>;
  pos: THREE.Vector3;
}

function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh && m.geometry && !shared.has(m.geometry)) m.geometry.dispose();
  });
}

export class World3D implements WorldView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly rig: CameraRig;
  private q: Quality;
  private level: GfxLevel;
  private auto: boolean;
  private mats = new Mats();
  private crops = new CropMats();
  readonly sky: Sky;
  private terrain: Terrain;
  private fx: Particles;
  private screen: ScreenFx;
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private sun = new THREE.DirectionalLight(0xffd9a8, 2.8);
  private hemi = new THREE.HemisphereLight(0x9a88e0, 0x4a3a5a, 1.0);
  private rocketLight: THREE.PointLight | null = null;
  private sunDir = new THREE.Vector3(0, 0.3, -1).normalize();
  private keyDir = new THREE.Vector3();
  private night = 0;
  private sunUp = 1;
  private horizon = new THREE.Color();
  private handlers: WorldHandlers;
  private reduced: boolean;
  private time = 0;
  private now = 0;
  private state: GameState | null = null;
  private w = 1;
  private h = 1;
  private safeTop = 0;
  private safeBottom = 0;
  private placing = false;

  private modules = new Map<string, ModuleView>();
  private padRoot = new THREE.Group();
  private padModel: M.Model;
  private padArm: THREE.Group;
  private padHit: THREE.Mesh;
  private arrival: M.RocketModel;
  private arrivalHit: THREE.Mesh;
  private rocketStatus: string | null = null;
  private landedAt = -10;
  private exhaustT = 0;
  private show: Show | null = null;
  private crateStack = new THREE.Group();
  private pods = new Map<string, { g: THREE.Group; bubble: THREE.Sprite; landed: boolean | null; landedAt: number; hit: THREE.Mesh; glow: THREE.Sprite }>();
  private rover: ReturnType<typeof M.rover>;
  private roverPos = PARK.clone();
  private roverYaw = Math.PI;
  private roverGoal: THREE.Vector3 | null = null;
  private roverT = 0;
  private walkers: Walker[] = [];
  private props: M.Model[] = [];
  private flagCloth: THREE.Mesh;
  private motes: THREE.Points | null = null;
  private countEl: HTMLDivElement;
  private pops = new Map<string, number>();
  private jobLengths = new Map<string, number>();
  private raycaster = new THREE.Raycaster();
  private thumbs = new Map<string, string>();
  private frameTimes: number[] = [];
  private slowWindows = 0;
  private lastCheck = 0;
  private warm = 0;
  private v1 = new THREE.Vector3();
  private v2 = new THREE.Vector3();
  /** For testing: pin the time of day (0 = noon, 0.5 = midnight). */
  dayPhase: number | null = null;

  constructor(container: HTMLElement, level: GfxLevel, auto: boolean, reduced: boolean, handlers: WorldHandlers) {
    this.level = level;
    this.auto = auto;
    this.q = qualityFor(level);
    this.reduced = reduced;
    this.handlers = handlers;
    const r = new THREE.WebGLRenderer({ antialias: this.q.msaa === 0 && level !== 'low', alpha: false, powerPreference: 'high-performance', stencil: false });
    r.setPixelRatio(this.q.pixelRatio);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = this.q.shadows;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = r;
    r.domElement.className = 'world-canvas';
    container.append(r.domElement);
    r.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
    r.domElement.addEventListener('webglcontextrestored', () => window.location.reload());

    this.rig = new CameraRig(r.domElement);
    this.rig.reduced = reduced;
    this.rig.onTap = (x, y) => this.tap(x, y);
    this.screen = new ScreenFx(container);
    this.screen.reduced = reduced;
    this.countEl = document.createElement('div');
    this.countEl.className = 'launch-count';
    container.append(this.countEl);

    // Reflections for chrome and glass: a soft studio made from the sky's colors.
    this.scene.environment = this.makeEnv();
    this.scene.background = new THREE.Color(P.night);
    this.scene.fog = new THREE.Fog(0x3a2a5a, 30, 120);

    this.sky = new Sky(this.q, this.mats);
    this.scene.add(this.sky.group);
    for (const f of this.sky.flareSprites()) this.scene.add(f);
    this.terrain = buildTerrain(this.q, this.mats);
    this.scene.add(this.terrain.group);

    this.sun.castShadow = this.q.shadows;
    this.sun.shadow.mapSize.set(this.q.shadowSize, this.q.shadowSize);
    const sc = this.sun.shadow.camera;
    sc.left = -9.5;
    sc.right = 9.5;
    sc.top = 9.5;
    sc.bottom = -9.5;
    sc.near = 1;
    sc.far = 70;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target, this.hemi);
    if (level !== 'low') {
      this.rocketLight = new THREE.PointLight(0xffa04a, 0, 9, 1.6);
      this.scene.add(this.rocketLight);
    }

    this.fx = new Particles(this.q.particles, this.mats.glow);
    this.fx.reduced = reduced;
    this.scene.add(this.fx.group);

    // Pad, gantry and the arriving rocket
    const pd = M.pad(this.mats);
    this.padModel = pd.model;
    this.padArm = pd.arm;
    this.padRoot.add(pd.model.root);
    const { pad } = BALANCE.grid;
    this.padRoot.position.set(tileX(pad.col), DECK, tileZ(pad.row));
    this.scene.add(this.padRoot);
    this.padHit = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 3.4, 12), new THREE.MeshBasicMaterial({ visible: false }));
    this.padHit.position.y = 1.7;
    this.padRoot.add(this.padHit);
    this.arrival = M.rocket(this.mats);
    this.arrival.root.visible = false;
    this.scene.add(this.arrival.root);
    this.arrivalHit = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    this.arrivalHit.position.y = 1.4;
    this.arrival.root.add(this.arrivalHit);
    this.crateStack.visible = false;
    this.scene.add(this.crateStack);

    // Rover
    this.rover = M.rover(this.mats);
    this.scene.add(this.rover.root);

    // Props around the plaza: lamps, flag, ice drill
    for (const [x, z] of [
      [-5.9, -5.9],
      [5.9, 5.9],
      [-5.9, 5.9],
      [1.2, -6.1],
    ]) {
      const l = M.lamp(this.mats);
      l.root.position.set(x, groundHeight(x, z), z);
      this.scene.add(l.root);
      this.props.push(l);
    }
    const fl = M.flag(this.mats);
    fl.root.position.set(-6.3, groundHeight(-6.3, -2.2), -2.2);
    this.scene.add(fl.root);
    this.flagCloth = fl.cloth;
    const dr = M.drill(this.mats);
    dr.root.position.set(-7.6, groundHeight(-7.6, -6.2), -6.2);
    dr.root.rotation.y = 0.5;
    this.scene.add(dr.root);
    this.props.push(dr);

    // Crew
    CREW.forEach((c, i) => {
      const a = astronaut(this.mats, c.job, c.id);
      this.scene.add(a.root);
      const bubble = new THREE.Sprite(bubbleMaterial('heart'));
      bubble.visible = false;
      bubble.renderOrder = 21;
      bubble.scale.setScalar(0.5);
      a.root.add(bubble);
      const x = ((i % 5) - 2) * TILE + TILE / 2;
      const z = 0.5 * TILE;
      a.root.userData.crew = c.id;
      a.hit.userData.crew = c.id;
      this.walkers.push({ id: c.id, a, x, z, path: [], yaw: 0, ph: i, act: 'idle', actT: 0, actLen: 1 + i, waveT: 0, carry: null, carryTo: null, bubble, bubbleKind: '', dustT: 0 });
    });

    if (this.q.motes > 0) this.makeMotes(this.q.motes);
    this.setupPost();
  }

  // ---------- Setup helpers ----------

  private makeEnv() {
    const env = new THREE.Scene();
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec3 vD; void main(){
        float y = vD.y;
        vec3 top = vec3(0.10,0.08,0.28);
        vec3 hor = vec3(1.0,0.62,0.45);
        vec3 gnd = vec3(0.32,0.28,0.38);
        vec3 c = y > 0.0 ? mix(hor, top, smoothstep(0.0,0.6,y)) : mix(hor*0.6, gnd, smoothstep(0.0,-0.3,y));
        c += vec3(0.55,0.4,1.0) * smoothstep(0.85,1.0,y) * 0.4;
        gl_FragColor = vec4(c,1.0);
      }`,
    });
    env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), mat));
    const panel = (color: number, x: number, y: number, z: number, s: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    panel(0xffe2c0, 6, 4, -5, 5);
    panel(0xb9a6ff, -7, 3, 3, 4);
    panel(0x9ff3e4, 2, 6, 6, 3);
    const pm = new THREE.PMREMGenerator(this.renderer);
    const tex = pm.fromScene(env, 0.03).texture;
    pm.dispose();
    return tex;
  }

  private setupPost() {
    this.composer?.dispose();
    this.composer = null;
    this.bloom = null;
    if (!this.q.bloom) return;
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), { type: THREE.HalfFloatType, samples: this.q.msaa });
    const c = new EffectComposer(this.renderer, rt);
    c.setPixelRatio(this.q.pixelRatio);
    c.addPass(new RenderPass(this.scene, this.rig.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(this.w, this.h), 0.55, 0.55, 0.9);
    c.addPass(this.bloom);
    c.addPass(new OutputPass());
    c.setSize(this.w, this.h);
    this.composer = c;
  }

  private makeMotes(n: number) {
    const pos = new Float32Array(n * 3);
    const r = rng(5);
    for (let i = 0; i < n; i++) pos.set([(r() - 0.5) * 20, 0.2 + r() * 4, (r() - 0.5) * 20], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ size: 0.05, map: this.mats.glow, color: new THREE.Color(1.2, 1.1, 1.3), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.motes = new THREE.Points(g, mat);
    this.motes.frustumCulled = false;
    this.scene.add(this.motes);
  }

  // ---------- WorldView ----------

  setReducedMotion(r: boolean) {
    this.reduced = r;
    this.rig.reduced = r;
    this.fx.reduced = r;
    this.screen.reduced = r;
  }

  resize(w: number, h: number, safeTop: number, safeBottom: number) {
    this.w = w;
    this.h = h;
    this.safeTop = safeTop;
    this.safeBottom = safeBottom;
    this.renderer.setSize(w, h);
    this.rig.resize(w, h, safeTop, safeBottom);
    this.sky.layout(w / Math.max(1, h));
    this.composer?.setSize(w, h);
    this.fx.setScale(h * this.q.pixelRatio, this.rig.camera.fov);
    this.screen.resize(w, h);
  }

  setPlacing(on: boolean) {
    this.placing = on;
    if (!on) for (const t of this.terrain.placeTiles) t.visible = false;
  }

  pop(id: string) {
    if (!this.reduced) this.pops.set(id, this.time);
  }

  focus(moduleId: string | null) {
    if (!moduleId) {
      this.rig.focus(null);
      return;
    }
    const m = this.state?.modules.find((x) => x.id === moduleId);
    if (m) this.rig.focus(new THREE.Vector3(tileX(m.col), 0, tileZ(m.row)));
  }

  crewWave(id: string) {
    const w = this.walkers.find((x) => x.id === id);
    if (!w) return;
    w.waveT = 1.8;
    w.path = [];
    // Turn to face the camera.
    w.yaw = Math.atan2(this.rig.camera.position.x - w.x, this.rig.camera.position.z - w.z);
    const p = this.v1.set(w.x, 0.9, w.z);
    this.fx.sparkle(p, [P.gold, P.rose, P.cream], 8);
  }

  harvestFx(moduleId: string, crops: string[]) {
    const v = this.modules.get(moduleId);
    if (!v) return;
    const p = v.root.position.clone().setY(0.5);
    const cols = crops.map((c) => CROP_HEX[c] ?? P.gold);
    this.fx.leaves(p, [0x5ccf7a, 0x2f9a58, ...cols]);
    this.fx.sparkle(p.setY(0.8), [P.gold, P.cream, ...cols], 18);
    this.fx.ring(v.root.position, 1.4, P.gold);
    this.pop(moduleId);
  }

  plantFx(moduleId: string) {
    const v = this.modules.get(moduleId);
    if (!v) return;
    const p = v.root.position.clone().setY(0.4);
    this.fx.leaves(p, [0x5ccf7a, 0x2f9a58, 0xa8ec8f]);
    this.fx.ring(v.root.position, 1.2, P.teal);
    this.pop(moduleId);
  }

  coinFx(x: number, y: number) {
    this.screen.sparkle(x, y);
  }

  celebrate(x: number, y: number) {
    this.screen.confetti(x, y, 70);
  }

  private project(p: THREE.Vector3): ScreenPos {
    const v = this.v2.copy(p).project(this.rig.camera);
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h };
  }

  moduleScreenPos(id: string) {
    const v = this.modules.get(id);
    if (!v) return null;
    return this.project(this.v1.copy(v.root.position).setY(v.height + 0.25));
  }

  padScreenPos() {
    const { pad } = BALANCE.grid;
    return this.project(this.v1.set(tileX(pad.col), 2.2, tileZ(pad.row)));
  }

  tileScreenPos(col: number, row: number) {
    return this.project(this.v1.set(tileX(col), 0, tileZ(row)));
  }

  crewScreenPos(id: string) {
    const w = this.walkers.find((x) => x.id === id);
    if (!w || !w.a.root.visible) return null;
    return this.project(this.v1.set(w.x, 0.85, w.z));
  }

  // ---------- Each frame ----------

  update(state: GameState, now: number, dtMs: number) {
    this.state = state;
    this.now = now;
    const dt = Math.min(0.1, dtMs / 1000);
    this.time += dt;
    syncRocket(state, now);
    this.dayNight(dt);
    const ctx: M.AnimCtx = { t: this.time, dt, sun: this.sunDir, sunUp: this.sunUp, night: this.night, reduced: this.reduced };
    this.syncModules(state, now, dt, ctx);
    this.syncPadAndRocket(state, now, dt, ctx);
    this.syncPods(state, now, dt);
    this.syncRover(dt);
    this.syncCrew(state, dt);
    for (const p of this.props) {
      p.tick?.(ctx);
      M.tickBeacons(p.beacons, ctx);
      this.runEmitters(p, dt);
    }
    if (!this.reduced) M.waveFlag(this.flagCloth, this.time);
    if (this.motes && !this.reduced) {
      this.motes.rotation.y = this.time * 0.01;
      this.motes.position.y = Math.sin(this.time * 0.2) * 0.2;
    }
    if (this.placing) this.drawPlacing();
    this.fx.update(dt);
    this.rig.update(dt);
    this.sky.update(this.time, dt, this.rig.camera, this.sunDir, this.night, this.reduced, this.horizon);
    this.render();
    this.watchSpeed(dtMs);
  }

  private render() {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.rig.camera);
  }

  private dayNight(dt: number) {
    const phase = this.dayPhase ?? ((Date.now() / 1000) % DAY_CYCLE) / DAY_CYCLE;
    const az = phase * Math.PI * 2;
    const el = ((-8 + 34 * (0.5 + 0.5 * Math.cos(az))) * Math.PI) / 180;
    this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    this.sunUp = clamp01((this.sunDir.y + 0.02) / 0.12);
    const dayK = this.sunUp;
    this.night = 1 - dayK;
    // At night a soft blue "earthshine and floodlight" key light keeps the base readable.
    const nightDir = this.v1.set(-0.45, 0.62, 0.64).normalize();
    this.keyDir.copy(nightDir).lerp(this.sunDir, dayK).normalize();
    if (this.keyDir.y < 0.12) this.keyDir.y = 0.12;
    this.keyDir.normalize();
    this.sun.position.copy(this.keyDir).multiplyScalar(30);
    this.sun.target.position.set(0, 0, 0);
    const warm = new THREE.Color(0xffd2a0).lerp(new THREE.Color(0xfff0dc), clamp01((this.sunDir.y - 0.1) / 0.3));
    this.sun.color.copy(new THREE.Color(0xa9b8ff).lerp(warm, dayK));
    this.sun.intensity = 0.95 + dayK * 2.1;
    this.hemi.color.copy(new THREE.Color(0x4a5aa8).lerp(new THREE.Color(0x9a88e0), dayK));
    this.hemi.groundColor.copy(new THREE.Color(0x1d1835).lerp(new THREE.Color(0x4a3a5a), dayK));
    this.hemi.intensity = 0.85 + dayK * 0.35;
    this.scene.environmentIntensity = 0.45 + dayK * 0.45;
    this.horizon.copy(new THREE.Color(0x2a2050).lerp(new THREE.Color(0x6a3a6a), dayK));
    (this.scene.fog as THREE.Fog).color.copy(this.horizon);
    this.mats.setNight(this.night, this.time);
    this.crops.setGlow(0.6 + 0.4 * Math.sin(this.time * 1.7));
    if (this.bloom) this.bloom.strength = 0.45 + this.night * 0.35;
    void dt;
  }

  private runEmitters(m: M.Model, dt: number) {
    if (this.reduced || !m.emitters.length) return;
    for (const e of m.emitters) {
      if (e.on && !e.on()) continue;
      e.timer -= dt;
      if (e.timer > 0) continue;
      e.timer = e.every * (0.7 + Math.random() * 0.6);
      const p = m.root.localToWorld(this.v1.copy(e.at));
      if (e.kind === 'steam') this.fx.steam(p, 0.18);
      else if (e.kind === 'smoke') this.fx.smoke(p, 0.3);
      else {
        this.fx.sparks(p, 5);
        this.fx.shine(p, { count: 1, colors: [0xbfe8ff], speed: [0, 0], life: [0.08, 0.12], size: [0.6, 0.3], alpha: 1.2 });
      }
    }
  }

  // ---------- Buildings ----------

  private moduleView(m: ModuleState): ModuleView {
    let v = this.modules.get(m.id);
    if (v) return v;
    const root = new THREE.Group();
    const holder = new THREE.Group();
    root.add(holder);
    const bubble = new THREE.Sprite(bubbleMaterial('coin'));
    bubble.visible = false;
    bubble.renderOrder = 21;
    root.add(bubble);
    const bar = new ProgressBar();
    bar.sprite.visible = false;
    root.add(bar.sprite);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.0, 1.9), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.0;
    hit.userData.module = m.id;
    root.add(hit);
    this.scene.add(root);
    v = { id: m.id, root, holder, model: null, modelKey: '', plotRoots: [], plotKeys: [], plotModels: [], site: null, siteOut: -1, building: null, level: m.level, appearAt: -10, appearKind: null, bubble, bubbleKind: '', bubbleAt: 0, bar, hit, height: 1 };
    this.modules.set(m.id, v);
    return v;
  }

  private buildModel(v: ModuleView, m: ModuleState, state: GameState) {
    if (v.model) {
      v.holder.remove(v.model.root);
      disposeTree(v.model.root);
    }
    for (const pm of v.plotModels) if (pm) disposeTree(pm);
    v.plotRoots = [];
    v.plotKeys = [];
    v.plotModels = [];
    let model: M.Model;
    if (m.kind === 'habitat') model = M.habitat(this.mats, m.level);
    else if (m.kind === 'greenhouse') {
      const g = M.greenhouse(this.mats, m.level, m.plots.length);
      model = g.model;
      v.plotRoots = g.plotRoots;
      v.plotKeys = g.plotRoots.map(() => '');
      v.plotModels = g.plotRoots.map(() => null);
    } else if (m.kind === 'solar') {
      model = M.solar(this.mats, m.level, () => {
        const cap = solarCap(state);
        return cap > 0 ? this.state!.solarBank / cap : 0;
      });
    } else {
      const id = m.id;
      model = M.galley(this.mats, m.level, () => {
        const mm = this.state?.modules.find((x) => x.id === id);
        return !!mm?.cooking && this.now < mm.cooking.readyAt;
      });
    }
    // Every model faces the camera a little, so fronts and doors read well.
    model.root.rotation.y = m.kind === 'solar' || (m.width || 1) > 1 ? 0 : -0.12 * (m.col - 2);
    // Tiers 2 and 3 get a new look: a gold band, then a crest and pennant on top.
    const tier = tierOf(m.level);
    if (tier >= 2) model.root.add(this.tierTrim(tier, model.height));
    model.root.scale.setScalar(BSCALE);
    v.holder.add(model.root);
    v.model = model;
    v.height = model.height * BSCALE;
  }

  /** Gold trim that shows a module's tier. */
  private tierTrim(tier: number, height: number): THREE.Group {
    const g = new THREE.Group();
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.035, 8, 40), this.mats.gold);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.06;
    g.add(band);
    if (tier >= 3) {
      const band2 = band.clone();
      band2.scale.setScalar(0.93);
      band2.position.y = 0.14;
      g.add(band2);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6), this.mats.chrome);
      mast.position.set(0, height + 0.2, 0);
      g.add(mast);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), this.mats.beaconGold);
      star.position.set(0, height + 0.5, 0);
      g.add(star);
      this.pennantMat ??= new THREE.MeshStandardMaterial({ color: P.rose, roughness: 0.6, side: THREE.DoubleSide });
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.15), this.pennantMat);
      flag.position.set(0.14, height + 0.36, 0);
      g.add(flag);
    }
    return g;
  }

  private pennantMat: THREE.MeshStandardMaterial | null = null;

  /** The module being moved in move mode (its own tiles count as free). */
  movingId: string | null = null;

  private syncModules(state: GameState, now: number, dt: number, ctx: M.AnimCtx) {
    const seen = new Set<string>();
    for (const m of state.modules) {
      seen.add(m.id);
      const v = this.moduleView(m);
      const width = m.width || 1;
      v.root.position.set(tileX(m.col + (width - 1) / 2), DECK, tileZ(m.row));
      // A wide module stretches across its tiles.
      const wide = 1 + (width - 1) * 0.96;
      v.hit.scale.x = wide;
      const building = m.buildingUntil !== null && now < m.buildingUntil;
      const key = `${m.kind}${m.level}|${m.plots.length}|${width}`;
      if (key !== v.modelKey) {
        v.modelKey = key;
        this.buildModel(v, m, state);
      }
      // Notice changes worth celebrating.
      if (v.building === null) {
        if (building && this.time > 1) this.startAppear(v, 'drop');
      } else if (v.building && !building) {
        this.startAppear(v, 'done');
        v.siteOut = this.time;
        this.fx.dust(v.root.position, 1.6, 22);
        this.fx.sparkle(this.v1.copy(v.root.position).setY(1), undefined, 20);
        this.fx.ring(v.root.position, 1.8, P.gold);
        sfx.pop();
      }
      if (!building && v.level !== m.level && v.building !== null) {
        this.startAppear(v, 'level');
        this.fx.sparkle(this.v1.copy(v.root.position).setY(1), [P.gold, P.teal, P.cream, P.rose], 24);
        this.fx.ring(v.root.position, 1.8, P.teal);
      }
      v.building = building;
      v.level = m.level;

      // Construction site
      const upgrading = !building && isBusy(m, now);
      if ((building || upgrading) && !v.site) {
        v.site = M.scaffold(this.mats);
        v.site.model.root.scale.set(BSCALE, 0.01, BSCALE);
        v.root.add(v.site.model.root);
        v.siteOut = -1;
      }
      if (v.site) {
        const s = v.site;
        let sy: number;
        if (building || upgrading) {
          const until = (building ? m.buildingUntil : m.upgradingUntil)!;
          const total = this.busyTotal(m, building);
          const p = total > 0 ? clamp01(1 - (until - now) / total) : 1;
          sy = Math.min(1, ease.outBack(clamp01((this.time - (v.appearAt > 0 ? v.appearAt : 0)) / 0.8)));
          if (upgrading) s.frame.visible = true;
          v.bar.sprite.visible = true;
          v.bar.set(p);
          v.bar.sprite.position.set(0, (building ? 1.6 : v.height) + 0.35, 0);
          // While building, the building itself grows up inside the scaffold.
          if (building) v.holder.scale.set(0.92 * wide, 0.08 + 0.85 * ease.outCubic(p), 0.92);
          s.model.tick?.(ctx);
          M.tickBeacons(s.model.beacons, ctx);
          this.runEmitters(s.model, dt);
        } else {
          // Take the scaffold down quickly once done.
          const k = v.siteOut > 0 ? clamp01((this.time - v.siteOut) / 0.45) : 1;
          sy = 1 - ease.inOutCubic(k);
          v.bar.sprite.visible = false;
          if (k >= 1) {
            v.root.remove(s.model.root);
            disposeTree(s.model.root);
            v.site = null;
          }
        }
        if (v.site) v.site.model.root.scale.set(BSCALE, Math.max(0.01, sy) * BSCALE, BSCALE);
      } else v.bar.sprite.visible = false;

      // Crops
      if (m.kind === 'greenhouse' && !building) this.syncCrops(v, m, now, dt);

      // Pop-in, settle, level-up and tap bounces
      let sx = 1;
      let sy = 1;
      let lift = 0;
      const age = this.time - v.appearAt;
      if (v.appearKind && age < 0.9) {
        const k = clamp01(age / 0.7);
        if (v.appearKind === 'done') {
          // Drop in and settle with a little bounce.
          lift = (1 - ease.outBounce(k)) * 0.8;
          const e = ease.outElastic(k);
          sx = 0.85 + 0.15 * e;
          sy = 0.8 + 0.2 * e;
          if (age > 0.35 && age - dt <= 0.35) this.fx.dust(v.root.position, 1.4, 14);
        } else if (v.appearKind === 'level') {
          const sq = Math.sin(k * Math.PI * 2) * 0.14 * (1 - k);
          sx = 1 + sq;
          sy = 1 - sq;
        }
      } else if (v.appearKind && age >= 0.9) v.appearKind = null;
      const pop = this.pops.get(m.id);
      if (pop !== undefined) {
        const k = clamp01((this.time - pop) / 0.45);
        const sq = Math.sin(k * Math.PI * 2) * 0.1 * (1 - k);
        sx *= 1 + sq;
        sy *= 1 - sq;
        if (k >= 1) this.pops.delete(m.id);
      }
      if (!building) {
        if (!this.reduced) sy *= 1 + Math.sin(this.time * 1.6 + m.col + m.row * 2) * 0.004;
        v.holder.scale.set(sx * wide, sy, sx);
      }
      v.holder.position.y = lift;

      if (v.model && !building) {
        v.model.tick?.(ctx);
        M.tickBeacons(v.model.beacons, ctx);
        this.runEmitters(v.model, dt);
      }

      // Bubble
      const icon = this.bubbleFor(m, now, state);
      if (icon !== v.bubbleKind) {
        v.bubbleKind = icon;
        if (icon) {
          v.bubble.material = bubbleMaterial(icon);
          v.bubbleAt = this.time;
        }
      }
      v.bubble.visible = !!icon;
      if (icon) {
        const k = clamp01((this.time - v.bubbleAt) / 0.45);
        const s = (this.reduced ? 1 : ease.outBack(k)) * 1.05;
        v.bubble.scale.set(s, s, 1);
        v.bubble.position.y = v.height + 0.5 + (this.reduced ? 0 : Math.sin(this.time * 3 + m.col + m.row) * 0.06);
      }
    }
    for (const [id, v] of this.modules) {
      if (!seen.has(id)) {
        this.scene.remove(v.root);
        disposeTree(v.root);
        v.bar.dispose();
        this.modules.delete(id);
      }
    }
  }

  private syncCrops(v: ModuleView, m: ModuleState, now: number, dt: number) {
    m.plots.forEach((p, i) => {
      const root = v.plotRoots[i];
      if (!root) return;
      const progress = p.crop ? clamp01((now - p.plantedAt) / Math.max(1, p.readyAt - p.plantedAt)) : 0;
      const ready = !!p.crop && now >= p.readyAt;
      const key = p.crop ? `${p.crop}${ready ? 'R' : Math.floor(progress * 6)}` : '';
      if (key !== v.plotKeys[i]) {
        const wasReady = v.plotKeys[i]?.endsWith('R');
        v.plotKeys[i] = key;
        const old = v.plotModels[i];
        if (old) {
          root.remove(old);
          disposeTree(old);
        }
        v.plotModels[i] = null;
        if (p.crop) {
          const g = cropModel(this.crops, p.crop, progress, ready, i * 31 + m.col * 7 + m.row);
          root.add(g);
          v.plotModels[i] = g;
          g.userData.born = this.time;
          if (ready && !wasReady && this.time > 1) {
            // Ripe! A little twinkle.
            this.fx.sparkle(root.getWorldPosition(this.v1).setY(0.6), [P.gold, P.cream, CROP_HEX[p.crop] ?? P.gold], 6);
          }
        }
      }
      const g = v.plotModels[i];
      if (g) {
        const born = clamp01((this.time - (g.userData.born as number)) / 0.4);
        const s = this.reduced ? 1 : 0.7 + 0.3 * ease.outBack(born);
        g.scale.setScalar(s);
        if (!this.reduced) {
          g.rotation.z = Math.sin(this.time * 1.3 + i * 1.7) * 0.06;
          g.rotation.x = Math.sin(this.time * 1.1 + i) * 0.05;
          if (ready) g.position.y = Math.abs(Math.sin(this.time * 2.4 + i)) * 0.015;
        }
      }
    });
    void dt;
  }

  private startAppear(v: ModuleView, kind: 'drop' | 'done' | 'level') {
    v.appearAt = this.time;
    v.appearKind = this.reduced && kind !== 'drop' ? null : kind;
  }

  private busyTotal(m: ModuleState, building: boolean): number {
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

  private bubbleFor(m: ModuleState, now: number, state: GameState): string {
    if (m.buildingUntil !== null && now < m.buildingUntil) return '';
    if (m.kind === 'greenhouse' && readyCount(m, now) > 0) {
      const p = m.plots.find((x) => x.crop && now >= x.readyAt)!;
      return `crop:${p.crop}`;
    }
    if (m.kind === 'solar') {
      const cap = solarCap(state);
      const first = state.modules.find((x) => x.kind === 'solar' && x.buildingUntil === null);
      if (first?.id === m.id && state.solarBank >= Math.max(5, cap * 0.1)) return 'coin';
    }
    if (m.kind === 'galley' && m.cooking && now >= m.cooking.readyAt) return 'meal';
    return '';
  }

  // ---------- Placing ----------

  private drawPlacing() {
    const st = this.state;
    if (!st) return;
    const { pad } = BALANCE.grid;
    for (const t of this.terrain.placeTiles) {
      const { col, row } = t.userData as { col: number; row: number };
      t.visible = !(col === pad.col && row === pad.row) && isTileFree(st, col, row, this.movingId ?? undefined);
    }
    const pulse = this.reduced ? 0.7 : 0.55 + 0.45 * Math.sin(this.time * 4);
    this.terrain.placeMat.opacity = 0.5 + pulse * 0.5;
  }

  // ---------- Pad and rocket ----------

  private padPos(out: THREE.Vector3) {
    return out.copy(this.padRoot.position);
  }

  private syncPadAndRocket(state: GameState, now: number, dt: number, ctx: M.AnimCtx) {
    this.padModel.tick?.(ctx);
    M.tickBeacons(this.padModel.beacons, ctx);
    const r = state.rocket;
    const R = this.arrival;
    const pad = this.padPos(new THREE.Vector3());
    if (this.rocketStatus === 'flying' && r.status === 'landed') {
      this.landedAt = this.time;
      this.fx.dust(pad, 2.6, 34);
      this.fx.ring(pad, 2.4, P.cream);
      this.rig.shake(0.08);
      this.roverGoal = BY_PAD.clone();
    }
    if ((this.rocketStatus === 'landed' || this.rocketStatus === 'loading') && r.status === 'home' && !this.show) {
      // Unloaded somewhere else (e.g. a test button): start the trip home too.
      this.launchHome();
    }
    this.rocketStatus = r.status;
    let armTarget = -0.55;
    let lightPower = 0;
    if (r.status === 'landed' || r.status === 'loading') {
      R.root.visible = true;
      R.root.position.copy(pad).setY(0.1);
      R.root.rotation.set(0, 0, 0);
      const k = clamp01((this.time - this.landedAt) / 0.55);
      const sq = this.reduced ? 0 : Math.sin(k * Math.PI) * 0.1 * (1 - k);
      R.root.scale.set(1 + sq, 1 - sq, 1 + sq);
      M.setFlame(R, 0, this.time);
      for (const b of R.boosters) b.visible = true;
      armTarget = 0.05;
      this.crateBubble(r.status === 'landed', pad);
    } else if (r.status === 'flying') {
      this.crateBubble(false, pad);
      R.root.visible = true;
      for (const b of R.boosters) b.visible = false;
      const total = Math.max(1, r.arrivesAt - r.launchedAt);
      const left = (r.arrivesAt - now) / 1000;
      const high = new THREE.Vector3(pad.x - 6, 46, pad.z - 10);
      if (left > LAND_SECONDS) {
        // Cruising in from Earth: a small bright traveler crossing the sky.
        const span = Math.max(0.001, total / 1000 - LAND_SECONDS);
        const u = clamp01((total / 1000 - left) / span);
        const from = this.sky.earthWorldPos(new THREE.Vector3()).sub(this.rig.camera.position).normalize().multiplyScalar(220).add(this.rig.camera.position);
        const mid = new THREE.Vector3(pad.x - 40, 90, pad.z - 120);
        const a = ease.inOutSine(u);
        const p = new THREE.Vector3().copy(from).multiplyScalar((1 - a) * (1 - a)).addScaledVector(mid, 2 * a * (1 - a)).addScaledVector(high, a * a);
        R.root.position.copy(p);
        const ahead = new THREE.Vector3().copy(from).multiplyScalar((1 - a - 0.01) ** 2).addScaledVector(mid, 2 * (a + 0.01) * (1 - a - 0.01)).addScaledVector(high, (a + 0.01) ** 2);
        const dir = ahead.sub(p).normalize();
        R.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.negate().negate());
        const dist = p.distanceTo(this.rig.camera.position);
        R.root.scale.setScalar(Math.max(1, dist * 0.009));
        M.setFlame(R, 0.55, this.time, 0.7);
      } else {
        // Landing: a retro burn on the way down, then dust and a soft touchdown.
        const u = clamp01(1 - left / LAND_SECONDS);
        const e = 1 - Math.pow(1 - u, 2.4);
        const p = new THREE.Vector3().lerpVectors(high, pad, e);
        p.y = high.y * Math.pow(1 - u, 2.2) + 0.1;
        R.root.position.copy(p);
        const tilt = Math.max(0, 1 - u * 2.2);
        R.root.rotation.set(tilt * 0.5, 0, -tilt * 0.4);
        R.root.scale.setScalar(1);
        const power = u < 0.08 ? u / 0.08 : 0.55 + 0.45 * Math.min(1, p.y / 20);
        M.setFlame(R, power, this.time, 0.9);
        lightPower = power * clamp01(1 - p.y / 8);
        if (!this.reduced) {
          this.exhaustT -= dt;
          if (this.exhaustT <= 0) {
            this.exhaustT = 0.04;
            const nozzle = R.root.localToWorld(this.v1.set(0, 0.0, 0));
            this.fx.shine(nozzle, { count: 2, colors: [0xffd38a, 0xff9a4a], speed: [2, 4], dir: new THREE.Vector3(0, -1, 0), cone: 0.25, life: [0.15, 0.3], size: [0.5, 0.1], alpha: 1.2 });
            if (p.y < 7) this.fx.dust(pad, 1.8 + (7 - p.y) * 0.3, 2);
          }
        }
      }
      this.arrivalHit.scale.setScalar(R.root.position.y > 3 ? 1.5 : 1);
    } else {
      this.crateBubble(false, pad);
      R.root.visible = false;
      M.setFlame(R, 0, this.time);
    }
    // Swing arm
    if (this.show) armTarget = this.show.t > 1.2 ? -1.7 : 0.05;
    this.padArm.rotation.y += (armTarget - this.padArm.rotation.y) * Math.min(1, dt * 2.5);
    if (this.show) lightPower = Math.max(lightPower, this.updateShow(dt, pad));
    if (this.rocketLight) {
      this.rocketLight.position.copy(pad).setY(0.8);
      this.rocketLight.intensity = lightPower * 14;
    }
  }

  private crateBubble(on: boolean, pad: THREE.Vector3) {
    let b = this.crateStack.userData.bubble as THREE.Sprite | undefined;
    if (!b) {
      b = new THREE.Sprite(bubbleMaterial('crate'));
      b.renderOrder = 21;
      this.scene.add(b);
      this.crateStack.userData.bubble = b;
      this.crateStack.userData.at = 0;
    }
    if (on && !b.visible) this.crateStack.userData.at = this.time;
    b.visible = on;
    if (on) {
      const k = clamp01((this.time - this.landedAt - 0.5) / 0.45);
      const s = (this.reduced ? 1 : ease.outBack(k)) * 1.05;
      b.scale.set(s, s, 1);
      b.position.set(pad.x, 3.3 + (this.reduced ? 0 : Math.sin(this.time * 3) * 0.06), pad.z);
    }
  }

  /** After unloading: crates come off, then countdown, ignition and the flight home. */
  launchHome() {
    if (this.show) return;
    const rocketM = M.rocket(this.mats);
    const pad = this.padPos(new THREE.Vector3());
    rocketM.root.position.copy(pad).setY(0.1);
    this.scene.add(rocketM.root);
    this.arrival.root.visible = false;
    this.show = { t: 0, rocket: rocketM, dropped: [], beeps: 0, rumble: { set: () => {}, stop: () => {} }, pos: rocketM.root.position.clone() };
    // Crates stacked by the rocket for the rover and crew to take in.
    this.crateStack.clear();
    for (let i = 0; i < 3; i++) {
      const c = M.crate(this.mats);
      c.position.set(-0.75 + (i % 2) * 0.26, i === 2 ? 0.27 : 0.1, 0.55);
      c.userData.born = this.time + i * 0.12;
      this.crateStack.add(c);
    }
    this.crateStack.position.copy(pad);
    this.crateStack.visible = true;
    this.roverGoal = BY_PAD.clone();
    const w = this.walkers.find((x) => x.id === 'gus') ?? this.walkers[0];
    const crate = M.crate(this.mats);
    w.carry = crate;
    w.carryTo = null;
    w.path = this.pathTo(w, pad.x - 1, pad.z + 1);
  }

  private updateShow(dt: number, pad: THREE.Vector3): number {
    const s = this.show!;
    s.t += dt;
    const R = s.rocket;
    const t = s.t;
    const T0 = 2.2; // countdown starts
    const IGN = T0 + 3;
    const LIFT = IGN + 0.7;
    // Crates pop in, then hop onto the rover when it arrives.
    this.crateStack.children.forEach((c) => {
      const k = clamp01((this.time - (c.userData.born as number)) / 0.35);
      c.scale.setScalar(this.reduced ? 1 : ease.outBack(k));
    });
    // Countdown
    if (t >= T0 && t < IGN) {
      const n = 3 - Math.floor(t - T0);
      if (s.beeps < 4 - n) {
        s.beeps = 4 - n;
        sfx.beep(false);
        if (n === 3) sfx.vent();
        this.countEl.textContent = String(n);
        this.countEl.classList.remove('go');
        void this.countEl.offsetWidth;
        this.countEl.classList.add('show', 'go');
      }
      // Venting: white puffs from the base
      if (!this.reduced && Math.random() < dt * 14) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const p = R.root.localToWorld(this.v1.set(side * 0.3, 0.5 + Math.random() * 0.6, 0.1));
        this.fx.puff(p, { count: 1, colors: [0xffffff, 0xeef2ff], speed: [0.8, 1.6], dir: new THREE.Vector3(side, 0.2, 0), cone: 0.4, gravity: 0.1, drag: 1.5, life: [0.8, 1.3], size: [0.15, 0.8], alpha: 0.7 });
      }
    }
    if (t >= IGN && s.beeps < 5) {
      s.beeps = 5;
      sfx.beep(true);
      this.countEl.textContent = 'Liftoff!';
      this.countEl.classList.remove('go');
      void this.countEl.offsetWidth;
      this.countEl.classList.add('show', 'go');
      setTimeout(() => this.countEl.classList.remove('show'), 1400);
      s.rumble = rocketRumble();
      sfx.launch();
    }
    let power = 0;
    if (t >= IGN) power = clamp01((t - IGN) / 0.5);
    const flying = t - LIFT;
    let y = 0.1;
    if (flying > 0) y = 0.1 + 0.5 * 2.4 * flying * flying + flying * 0.2;
    R.root.position.set(pad.x, y, pad.z);
    if (flying > 0 && !this.reduced) {
      // A slight wobble, then a slow lean toward Earth.
      const lean = clamp01((flying - 2) / 5) * 0.32;
      const ed = EARTH_DIR;
      R.root.rotation.set(-ed.z * lean + Math.sin(this.time * 7) * 0.006, 0, -ed.x * lean + Math.sin(this.time * 5) * 0.006);
      R.root.position.x += ed.x * flying * flying * 0.35 * lean;
      R.root.position.z += ed.z * flying * flying * 0.35 * lean;
    }
    s.pos.copy(R.root.position);
    M.setFlame(R, power, this.time, 1.1);
    s.rumble.set(power * (flying > 0 ? Math.max(0.25, 1 - flying / 9) : 1));
    if (power > 0) {
      this.rig.shake(flying < 2 ? 0.07 * power : 0.02);
      const nozzle = R.body.localToWorld(this.v1.set(0, 0.1, 0));
      if (!this.reduced) {
        // Fire and smoke
        this.fx.shine(nozzle, { count: 3, colors: [0xfff1c8, 0xffc070, 0xff8a3a], speed: [3, 6], dir: new THREE.Vector3(0, -1, 0), cone: 0.22, gravity: 0, drag: 0.5, life: [0.15, 0.35], size: [0.7, 0.15], alpha: 1.3 });
        const near = nozzle.y < 3;
        this.fx.puff(near ? this.v2.copy(pad).setY(0.25) : nozzle, near
          ? { count: 3, colors: [0xf3ecff, 0xd9cfe8, 0xffe2c8], speed: [2.5, 5], ring: 0.6, gravity: -0.05, drag: 1.3, life: [1.8, 3], size: [0.6, 2.6], alpha: 0.75, spin: 0.6 }
          : { count: 1, colors: [0xe6def2, 0xcfc4e0], speed: [0.3, 0.8], dir: new THREE.Vector3(0, -1, 0), cone: 0.6, gravity: 0, drag: 0.6, life: [2.5, 4], size: [0.5, 2.4], alpha: 0.55, spin: 0.4 });
      }
    }
    // Boosters drop away
    if (flying > 3.1 && s.dropped.length === 0) {
      for (const b of R.boosters) {
        const world = new THREE.Vector3();
        b.getWorldPosition(world);
        const q = new THREE.Quaternion();
        b.getWorldQuaternion(q);
        R.root.remove(b);
        this.scene.add(b);
        b.position.copy(world);
        b.quaternion.copy(q);
        const side = Math.sign(b.position.x - R.root.position.x) || 1;
        s.dropped.push({ g: b, vel: new THREE.Vector3(side * 1.6, 4 + flying * 2.4, 0.4), spin: new THREE.Vector3(Math.random() * 0.6, 0, side * 1.4), age: 0 });
        this.fx.puff(world.clone().setY(world.y + 0.6), { count: 6, colors: [0xffffff], speed: [0.5, 1.5], cone: Math.PI, life: [0.6, 1], size: [0.3, 1], alpha: 0.7 });
      }
      sfx.thunk();
    }
    for (const d of s.dropped) {
      d.age += dt;
      d.vel.y -= 4.5 * dt;
      d.g.position.addScaledVector(d.vel, dt);
      d.g.rotation.x += d.spin.x * dt;
      d.g.rotation.z += d.spin.z * dt;
      d.g.visible = d.age < 4.5;
    }
    // Camera leans up to watch.
    const follow = flying > 0 ? clamp01(flying / 1.5) * (1 - clamp01((flying - 7.5) / 2)) : 0;
    this.rig.setFollow(follow > 0 ? R.root.position : null, follow);
    // Rover and the crates
    if (t > 1.5 && this.crateStack.visible && this.roverPos.distanceTo(BY_PAD) < 0.3) {
      this.crateStack.visible = false;
      this.rover.bed.clear();
      for (let i = 0; i < 3; i++) {
        const c = M.crate(this.mats);
        c.position.set((i % 2) * 0.24 - 0.12, i === 2 ? 0.17 : 0, 0);
        c.scale.setScalar(0.9);
        this.rover.bed.add(c);
      }
      this.fx.sparkle(this.v1.copy(this.roverPos).setY(0.6), [P.gold, P.cream], 6);
      setTimeout(() => (this.roverGoal = PARK.clone()), 900);
    }
    const lightPower = power * clamp01(1 - (y - 0.1) / 10);
    if (flying > 11.5) {
      s.rumble.stop();
      this.scene.remove(R.root);
      disposeTree(R.root);
      for (const d of s.dropped) {
        this.scene.remove(d.g);
        disposeTree(d.g);
      }
      this.rig.setFollow(null, 0);
      this.show = null;
    }
    return lightPower;
  }

  // ---------- Supply pods ----------

  private podPos(i: number, out: THREE.Vector3) {
    const pad = this.padPos(out);
    return out.set(pad.x - 1.25 - (i % 2) * 0.5, 0, pad.z + 1.35 + Math.floor(i / 2) * 0.5);
  }

  private syncPods(state: GameState, now: number, dt: number) {
    const seen = new Set<string>();
    state.pods.forEach((pod, i) => {
      seen.add(pod.id);
      let v = this.pods.get(pod.id);
      if (!v) {
        const g = M.pod(this.mats);
        const bubble = new THREE.Sprite(bubbleMaterial('crate'));
        bubble.renderOrder = 21;
        bubble.position.y = 1.0;
        bubble.scale.set(0.6, 0.6, 1);
        g.add(bubble);
        const glow = M.beacon(this.mats, 0xffa04a, 1.2, 0, 0, 1).sprite;
        glow.position.y = 0.05;
        g.add(glow);
        const hit = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
        hit.position.y = 0.4;
        hit.userData.pod = pod.id;
        g.add(hit);
        this.scene.add(g);
        v = { g, bubble, landed: null, landedAt: -10, hit, glow };
        this.pods.set(pod.id, v);
      }
      const home = this.podPos(i, new THREE.Vector3());
      const landed = now >= pod.arrivesAt;
      if (v.landed === false && landed) {
        v.landedAt = this.time;
        this.fx.dust(home, 1, 14);
        this.fx.ring(home, 1.2, P.cream);
      }
      v.landed = landed;
      v.bubble.visible = landed;
      if (landed) {
        v.g.position.copy(home);
        const k = clamp01((this.time - v.landedAt) / 0.45);
        const sq = this.reduced ? 0 : Math.sin(k * Math.PI) * 0.16 * (1 - k);
        v.g.scale.set(1 + sq, 1 - sq, 1 + sq);
        v.glow.material.opacity = 0;
        v.bubble.position.y = 1.0 + (this.reduced ? 0 : Math.sin(this.time * 3 + i) * 0.05);
      } else {
        const left = pod.arrivesAt - now;
        const u = left > DROP_FALL_MS ? 0 : 1 - left / DROP_FALL_MS;
        const yy = left > DROP_FALL_MS ? 60 : 30 * Math.pow(1 - u, 2);
        v.g.position.set(home.x, yy, home.z);
        v.glow.material.opacity = u > 0 ? 0.9 : 0.3;
        v.glow.scale.setScalar(0.8 + Math.random() * 0.4);
        if (!this.reduced && u > 0.6 && Math.random() < dt * 20) this.fx.dust(home, 0.7, 1);
      }
    });
    for (const [id, v] of this.pods) {
      if (!seen.has(id)) {
        if (v.landed) this.fx.sparkle(v.g.position.clone().setY(0.5), undefined, 12);
        this.scene.remove(v.g);
        disposeTree(v.g);
        this.pods.delete(id);
      }
    }
  }

  // ---------- Rover ----------

  private syncRover(dt: number) {
    const rv = this.rover;
    const ctx: M.AnimCtx = { t: this.time, dt, sun: this.sunDir, sunUp: this.sunUp, night: this.night, reduced: this.reduced };
    M.tickBeacons(rv.beacons, ctx);
    this.roverT += dt;
    let goal = this.roverGoal;
    if (!goal && !this.reduced) {
      // Potter about behind the base when there is nothing to fetch.
      const ph = (this.roverT % 40) / 40;
      goal = ph < 0.5 ? new THREE.Vector3(-3.5, 0, -6.9) : PARK.clone();
    }
    if (goal) {
      const d = this.v1.copy(goal).sub(this.roverPos);
      d.y = 0;
      const dist = d.length();
      if (dist > 0.05) {
        const speed = Math.min(1.3, dist * 1.5 + 0.2);
        const want = Math.atan2(d.x, d.z) - Math.PI / 2;
        let dy = want - this.roverYaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        this.roverYaw += dy * Math.min(1, dt * 3);
        const step = Math.min(dist, speed * dt);
        this.roverPos.addScaledVector(d.normalize(), step * Math.max(0.2, Math.cos(dy)));
        for (const w of rv.wheels) w.rotation.z -= (step / 0.09) * 1;
        if (!this.reduced && Math.random() < dt * 4) this.fx.puff(this.v2.copy(this.roverPos).setY(0.05), { count: 1, colors: [0xd6cce6], speed: [0.1, 0.3], life: [0.6, 1], size: [0.1, 0.4], alpha: 0.5 });
      } else if (this.roverGoal && this.roverGoal.equals(PARK)) {
        this.roverGoal = null;
        if (rv.bed.children.length) {
          rv.bed.clear();
          this.fx.sparkle(this.v2.copy(this.roverPos).setY(0.6), [P.gold, P.cream], 8);
        }
      }
    }
    rv.root.position.set(this.roverPos.x, groundHeight(this.roverPos.x, this.roverPos.z) + (this.reduced ? 0 : Math.sin(this.time * 9) * 0.004), this.roverPos.z);
    rv.root.rotation.y = this.roverYaw;
  }

  // ---------- Crew ----------

  private pathTo(w: Walker, x: number, z: number) {
    // Walk along the walkways between tiles: first one way, then the other.
    const snap = (v: number) => Math.max(-2.5, Math.min(2.5, Math.round(v / TILE - 0.5) + 0.5)) * TILE;
    const sx = snap(w.x);
    const sz = snap(w.z);
    const ex = snap(x);
    const ez = snap(z);
    const pts = [{ x: sx, z: sz }];
    if (Math.random() < 0.5) pts.push({ x: ex, z: sz });
    else pts.push({ x: sx, z: ez });
    pts.push({ x: ex, z: ez });
    if (Math.abs(x - ex) + Math.abs(z - ez) > 0.01) pts.push({ x, z });
    return pts;
  }

  private syncCrew(state: GameState, dt: number) {
    for (const w of this.walkers) {
      const cs = state.crew.find((x) => x.id === w.id);
      // Crew who have not arrived yet, or are out on the rover, are not on the base.
      const here = !!cs && !(cs.awayUntil > this.now);
      w.a.root.visible = here;
      w.a.hit.visible = here;
      if (!here) continue;
      const sleepy = !!cs && cs.mood < BALANCE.crew.sleepy;
      const cheery = !!cs && cs.mood >= BALANCE.crew.cheery;
      let p: Pose = 'idle';
      let k = 0;
      w.waveT = Math.max(0, w.waveT - dt);
      if (w.waveT > 0) {
        p = 'wave';
        k = 1 - w.waveT / 1.8;
      } else if (w.path.length && !this.reduced) {
        const tgt = w.path[0];
        const dx = tgt.x - w.x;
        const dz = tgt.z - w.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.03) {
          w.path.shift();
          if (!w.path.length) this.arrived(w);
        } else {
          const speed = (sleepy ? 0.55 : cheery ? 1.05 : 0.8) * (w.carry ? 0.8 : 1);
          const step = Math.min(d, speed * dt);
          w.x += (dx / d) * step;
          w.z += (dz / d) * step;
          const want = Math.atan2(dx, dz);
          let dy = want - w.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          w.yaw += dy * Math.min(1, dt * 10);
          w.ph += dt * (sleepy ? 6 : 9);
          p = w.carry ? 'carry' : 'walk';
          w.dustT -= dt;
          if (w.dustT <= 0) {
            w.dustT = 0.35;
            this.fx.puff(this.v1.set(w.x, 0.04, w.z), { count: 1, colors: [0xe2d9ef], speed: [0.05, 0.2], life: [0.5, 0.8], size: [0.06, 0.22], alpha: 0.45 });
          }
        }
      } else {
        w.actT += dt;
        if (w.actT >= w.actLen) this.nextAction(w, sleepy);
        p = sleepy && w.act === 'idle' ? 'sleepy' : w.act;
        k = w.actT / w.actLen;
        if (w.carry && !w.path.length) p = 'carry';
      }
      pose(w.a, p, this.time, w.ph, k, this.reduced);
      w.a.root.position.set(w.x, DECK, w.z);
      w.a.root.rotation.y = w.yaw;
      // Carried crate sits in the hands.
      if (w.carry) {
        if (w.carry.parent !== w.a.hands) {
          w.a.hands.add(w.carry);
          w.carry.position.set(0, -0.05, 0.02);
          w.carry.scale.setScalar(0.85);
        }
      }
      // Bubble: a heart while waving, Zzz when sleepy
      const want = w.waveT > 0.2 ? 'heart' : '';
      if (want !== w.bubbleKind) {
        w.bubbleKind = want;
        if (want) w.bubble.material = bubbleMaterial(want);
      }
      w.bubble.visible = !!want;
      if (want) {
        const kk = clamp01((1.8 - w.waveT) / 0.3);
        const s = (this.reduced ? 1 : ease.outBack(kk)) * 0.45;
        w.bubble.scale.set(s, s, 1);
        w.bubble.position.set(0, 1.15, 0);
      }
      w.a.lamp.sprite.material.opacity = 0.2 + this.night * 0.6;
      w.a.lamp.sprite.scale.setScalar(0.08 + this.night * 0.1);
    }
  }

  private arrived(w: Walker) {
    if (w.carry && !w.carryTo) {
      // Picked up at the pad; now take it home to the Habitat.
      const hab = this.state?.modules.find((m) => m.kind === 'habitat');
      const hx = hab ? tileX(hab.col) : 0;
      const hz = hab ? tileZ(hab.row) : 0;
      w.carryTo = new THREE.Vector3(hx, 0, hz + 1);
      w.path = this.pathTo(w, hx, hz + 1);
      return;
    }
    if (w.carry && w.carryTo) {
      this.fx.sparkle(this.v1.set(w.x, 0.6, w.z), [P.gold, P.cream], 8);
      w.carry.removeFromParent();
      disposeTree(w.carry);
      w.carry = null;
      w.carryTo = null;
    }
    w.act = 'idle';
    w.actT = 0;
    w.actLen = 1;
  }

  private nextAction(w: Walker, sleepy: boolean) {
    w.actT = 0;
    const r = Math.random();
    if (!this.reduced && r < (sleepy ? 0.3 : 0.5)) {
      // Stroll to a spot next to a building or a random corner.
      const mods = this.state?.modules ?? [];
      let x: number;
      let z: number;
      if (mods.length && Math.random() < 0.7) {
        const m = mods[Math.floor(Math.random() * mods.length)];
        x = tileX(m.col) + (Math.random() < 0.5 ? -1 : 1) * TILE * 0.5;
        z = tileZ(m.row) + TILE * 0.5;
      } else {
        x = (Math.floor(Math.random() * 6) - 2.5) * TILE;
        z = (Math.floor(Math.random() * 6) - 2.5) * TILE;
      }
      w.path = this.pathTo(w, x, z);
      w.act = 'idle';
      w.actLen = 0.5;
      return;
    }
    const acts: Pose[] = sleepy ? ['idle', 'idle', 'look'] : ['idle', 'look', 'stretch', 'idle'];
    w.act = acts[Math.floor(Math.random() * acts.length)];
    w.actLen = w.act === 'stretch' ? 2.2 : 2 + Math.random() * 4;
    // Face something interesting: Earth, or the camera.
    if (w.act === 'look') w.yaw = Math.atan2(EARTH_DIR.x, EARTH_DIR.z);
  }

  // ---------- Taps ----------

  private tap(x: number, y: number) {
    const st = this.state;
    if (!st) return;
    const ndc = new THREE.Vector2((x / this.w) * 2 - 1, -((y / this.h) * 2 - 1));
    this.raycaster.setFromCamera(ndc, this.rig.camera);
    if (this.placing) {
      const t = this.groundTile();
      if (t) this.handlers.onPlace(t.col, t.row);
      return;
    }
    const targets: THREE.Object3D[] = [];
    if (st.rocket.status === 'flying' && this.arrival.root.visible) targets.push(this.arrivalHit);
    targets.push(this.padHit);
    for (const w of this.walkers) targets.push(w.a.hit);
    for (const v of this.modules.values()) targets.push(v.hit);
    for (const p of this.pods.values()) targets.push(p.hit);
    const hits = this.raycaster.intersectObjects(targets, false);
    // Crew win when close, since they are small.
    const crewHit = hits.find((h) => h.object.userData.crew && h.object.visible);
    if (crewHit && crewHit.distance - hits[0].distance < 3) {
      this.handlers.onCrew(crewHit.object.userData.crew as string);
      return;
    }
    const h0 = hits[0];
    if (h0) {
      const o = h0.object;
      if (o === this.arrivalHit) {
        if (st.rocket.status === 'flying') this.handlers.onRocketInFlight();
        else this.handlers.onPad();
        return;
      }
      if (o === this.padHit || o.userData.pod) {
        this.handlers.onPad();
        return;
      }
      if (o.userData.module) {
        this.pop(o.userData.module as string);
        this.handlers.onModule(o.userData.module as string);
        return;
      }
    }
    const e = this.raycaster.intersectObject(this.sky.earthBody, false);
    if (e.length) {
      this.handlers.onEarth();
      return;
    }
    const t = this.groundTile();
    if (t) {
      const m = moduleAt(st, t.col, t.row);
      if (m) {
        this.pop(m.id);
        this.handlers.onModule(m.id);
      } else this.handlers.onEmptyTile(t.col, t.row);
    }
  }

  private groundTile() {
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return null;
    const col = Math.floor(hit.x / TILE + 2.5);
    const row = Math.floor(hit.z / TILE + 2.5);
    if (col < 0 || row < 0 || col > 4 || row > 4) return null;
    return { col, row };
  }

  // ---------- Pictures for panels and the postcard ----------

  thumb(kind: string): string {
    const hit = this.thumbs.get(kind);
    if (hit !== undefined) return hit;
    try {
      const url = this.renderThumb(kind);
      this.thumbs.set(kind, url);
      return url;
    } catch {
      return '';
    }
  }

  private renderThumb(kind: string): string {
    const studio = new THREE.Scene();
    studio.environment = this.scene.environment;
    studio.environmentIntensity = 0.9;
    const key = new THREE.DirectionalLight(0xffe6c8, 2.6);
    key.position.set(3, 5, 4);
    const rim = new THREE.DirectionalLight(0xb9a6ff, 1.6);
    rim.position.set(-4, 2, -3);
    studio.add(key, rim, new THREE.HemisphereLight(0xb8a8f0, 0x3a3050, 1.2));
    let obj: THREE.Object3D;
    let h = 1.4;
    let look = 0.55;
    let dist = 3.1;
    if (kind === 'habitat') obj = M.habitat(this.mats, 2).root;
    else if (kind === 'greenhouse') {
      const g = M.greenhouse(this.mats, 1, 2);
      g.plotRoots[0].add(cropModel(this.crops, 'lettuce', 1, true, 1));
      g.plotRoots[1].add(cropModel(this.crops, 'potato', 0.6, false, 2));
      obj = g.model.root;
    } else if (kind === 'solar') {
      const s = M.solar(this.mats, 2, () => 0.7);
      s.tick?.({ t: 0, dt: 1, sun: new THREE.Vector3(0.3, 0.7, 0.6).normalize(), sunUp: 1, night: 0, reduced: true });
      obj = s.root;
    } else if (kind === 'galley') obj = M.galley(this.mats, 1, () => false).root;
    else if (kind === 'rocket') {
      obj = M.rocket(this.mats).root;
      h = 3;
      look = 1.4;
      dist = 4.6;
    } else if (kind.startsWith('crew-')) {
      const job = kind.slice(5);
      const id = CREW.find((c) => c.job === job)?.id ?? 'dot';
      const a = astronaut(this.mats, job, id);
      pose(a, 'wave', 0.3, 0, 0.5, true);
      a.root.rotation.y = 0.35;
      obj = a.root;
      h = 0.8;
      look = 0.5;
      dist = 1.55;
    } else return '';
    studio.add(obj);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
    cam.position.set(dist * 0.55, look + dist * 0.42, dist * 0.85);
    cam.lookAt(0, look * (kind === 'rocket' ? 1 : 0.85), 0);
    void h;
    const S = 192;
    const r = this.renderer;
    const prevTarget = r.getRenderTarget();
    const pr = r.getPixelRatio();
    const size = r.getSize(new THREE.Vector2());
    r.setRenderTarget(null);
    r.setScissorTest(true);
    r.setViewport(0, 0, S / pr, S / pr);
    r.setScissor(0, 0, S / pr, S / pr);
    r.setClearColor(0x000000, 0);
    r.clear();
    const fog = studio.fog;
    r.render(studio, cam);
    const cv = document.createElement('canvas');
    cv.width = S;
    cv.height = S;
    const c2 = cv.getContext('2d')!;
    const H = r.domElement.height;
    c2.drawImage(r.domElement, 0, H - S, S, S, 0, 0, S, S);
    r.setScissorTest(false);
    r.setViewport(0, 0, size.x, size.y);
    r.setClearColor(P.night, 1);
    r.setRenderTarget(prevTarget);
    void fog;
    disposeTree(obj);
    // Put the real picture back right away so nothing flashes.
    this.render();
    // Cut out the dark background: our studio clear is black, so make it transparent.
    const img = c2.getImageData(0, 0, S, S);
    for (let i = 0; i < img.data.length; i += 4) {
      const m = Math.max(img.data[i], img.data[i + 1], img.data[i + 2]);
      if (img.data[i + 3] === 0 || m < 2) img.data[i + 3] = 0;
    }
    c2.putImageData(img, 0, 0);
    return cv.toDataURL('image/png');
  }

  snapshot(state: GameState, now: number): Snapshot {
    this.update(state, now, 0);
    this.render();
    const src = this.renderer.domElement;
    const canvas = document.createElement('canvas');
    canvas.width = src.width;
    canvas.height = src.height;
    canvas.getContext('2d')!.drawImage(src, 0, 0);
    const k = src.width / this.w;
    const pts = [this.project(new THREE.Vector3(-5.5, 0, 5.5)), this.project(new THREE.Vector3(5.5, 0, 5.5)), this.project(new THREE.Vector3(-5.5, 0, -5.5)), this.project(new THREE.Vector3(5.5, 2.5, -5.5))];
    const e = this.project(this.sky.earthWorldPos(new THREE.Vector3()));
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y).concat([e.y - 50]);
    const x0 = Math.max(0, Math.min(...xs) - 10);
    const x1 = Math.min(this.w, Math.max(...xs) + 10);
    const y0 = Math.max(0, Math.min(...ys));
    const y1 = Math.min(this.h, Math.max(...ys) + 10);
    return { canvas, focus: { x: x0 * k, y: y0 * k, w: (x1 - x0) * k, h: (y1 - y0) * k } };
  }

  // ---------- Speed watch: step down quality if frames are slow ----------

  private watchSpeed(dtMs: number) {
    this.warm += dtMs;
    // Skip the first seconds (shaders warming up) and one-off hitches.
    if (!this.auto || this.warm < 8000 || document.hidden || dtMs > 250) return;
    this.frameTimes.push(dtMs);
    if (this.frameTimes.length < 150) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes = [];
    const nowT = performance.now();
    if (nowT - this.lastCheck < 1500) return;
    this.lastCheck = nowT;
    if (avg > 26) this.slowWindows++;
    else this.slowWindows = 0;
    if (this.slowWindows >= 2 && this.level !== 'low') {
      this.slowWindows = 0;
      this.setLevel(this.level === 'high' ? 'medium' : 'low');
    }
  }

  /** Build all shaders before the loading screen goes away, so the first frame is not blank. */
  async warmUp(state: GameState, now: number) {
    this.update(state, now, 16);
    try {
      await Promise.race([this.renderer.compileAsync(this.scene, this.rig.camera), new Promise((r) => setTimeout(r, 6000))]);
    } catch {
      /* compile on first draw instead */
    }
    this.render();
  }

  /** Change quality on the fly. */
  setLevel(level: GfxLevel) {
    if (level === this.level) return;
    this.level = level;
    this.q = qualityFor(level);
    try {
      localStorage.setItem('moonhaven.gfxAuto', level);
    } catch {
      /* private mode */
    }
    const r = this.renderer;
    r.setPixelRatio(this.q.pixelRatio);
    const shadowsChanged = r.shadowMap.enabled !== this.q.shadows;
    r.shadowMap.enabled = this.q.shadows;
    this.sun.castShadow = this.q.shadows;
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null as unknown as THREE.WebGLRenderTarget;
    }
    this.sun.shadow.mapSize.set(this.q.shadowSize, this.q.shadowSize);
    if (shadowsChanged)
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(m)) m.forEach((x) => (x.needsUpdate = true));
        else if (m) m.needsUpdate = true;
      });
    if (this.motes) this.motes.visible = this.q.motes > 0;
    this.setupPost();
    this.resize(this.w, this.h, this.safeTop, this.safeBottom);
  }

  get gfxLevel() {
    return this.level;
  }
}
