import * as THREE from 'three';
import type { Quality } from '../render/quality';
import { canvasTexture, type Mats } from './materials';
import { fbm2, rng } from './noise';

const SKY_R = 420;
const X_AXIS = new THREE.Vector3(1, 0, 0);

/** Where things sit in the sky (unit vectors). The camera looks toward -z. */
export const SKY_TILT = 0.42;
export const EARTH_DIR = new THREE.Vector3(0.3, 0.16, -0.94).normalize();
const RING_DIR = new THREE.Vector3(-0.5, 0.2, -0.84).normalize();
const RED_DIR = new THREE.Vector3(-0.12, 0.33, -0.94).normalize();
const ICE_DIR = new THREE.Vector3(0.62, 0.3, -0.72).normalize();

const domeVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const domeFrag = /* glsl */ `
uniform vec3 uSun;
uniform float uNight;
uniform mat3 uStarRot;
uniform vec3 uHorizon;
varying vec3 vDir;

float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { s += vnoise(p) * a; p *= 2.03; a *= 0.5; } return s; }

void main() {
  vec3 d = normalize(vDir);
  float up = d.y;
  // Deep night at the top, purple, then a warm band on the horizon.
  vec3 zenith = vec3(0.012, 0.010, 0.04);
  vec3 mid = vec3(0.06, 0.035, 0.16);
  vec3 col = mix(mid, zenith, smoothstep(0.0, 0.75, up));
  float sunFacing = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0);
  float band = exp(-max(up + 0.02, 0.0) * 9.0);
  vec3 warm = mix(vec3(0.26, 0.07, 0.24), vec3(0.95, 0.46, 0.22), pow(sunFacing, 3.0) * (1.0 - uNight));
  col = mix(col, warm, band * (0.55 + 0.45 * (1.0 - uNight)));
  col = mix(col, uHorizon, exp(-abs(up) * 30.0) * 0.6);
  // Glow around the sun.
  float s = max(dot(d, uSun), 0.0);
  col += vec3(1.0, 0.72, 0.45) * (pow(s, 24.0) * 0.6 + pow(s, 4.0) * 0.08) * (1.0 - uNight * 0.85);
  // Milky Way: a soft lumpy river of light across the sky.
  vec3 sd = uStarRot * d;
  float lat = sd.y;
  float river = exp(-lat * lat * 26.0);
  float clump = fbm(sd * 4.0 + 3.0);
  float lanes = smoothstep(0.42, 0.62, fbm(sd * 9.0 + 11.0));
  vec3 mw = mix(vec3(0.42, 0.33, 0.62), vec3(0.95, 0.78, 0.62), clump);
  col += mw * river * (0.05 + 0.22 * clump * clump) * (1.0 - 0.6 * lanes) * (0.7 + 0.3 * uNight);
  // Faint nebula wisps.
  float neb = fbm(sd * 2.2 + 30.0);
  col += vec3(0.30, 0.10, 0.35) * smoothstep(0.55, 0.85, neb) * 0.12;
  col += vec3(0.05, 0.25, 0.28) * smoothstep(0.6, 0.9, fbm(sd * 2.6 + 70.0)) * 0.08;
  // Below the horizon (rarely seen): dark.
  col *= smoothstep(-0.35, -0.02, up) * 0.85 + 0.15;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const starVert = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute vec3 aColor;
uniform float uTime;
uniform float uTwinkle;
uniform float uPR;
uniform float uDim;
varying vec3 vColor;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w * 0.99999;
  float sp = 0.6 + fract(aPhase * 7.13) * 2.6;
  float tw = 1.0 - uTwinkle * 0.55 * (0.5 + 0.5 * sin(uTime * sp + aPhase * 6.283));
  vA = tw * uDim;
  vColor = aColor;
  gl_PointSize = aSize * uPR * (0.85 + 0.15 * tw);
}`;

const starFrag = /* glsl */ `
varying vec3 vColor;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float core = smoothstep(0.5, 0.0, d);
  float a = core * core;
  // A tiny cross glint on bright stars.
  float glint = max(0.0, 1.0 - abs(c.x) * 14.0) * max(0.0, 1.0 - abs(c.y) * 2.2) + max(0.0, 1.0 - abs(c.y) * 14.0) * max(0.0, 1.0 - abs(c.x) * 2.2);
  a += glint * 0.25;
  gl_FragColor = vec4(vColor * vA * a, 1.0);
}`;

const earthVert = /* glsl */ `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vPos;
void main() {
  vUv = uv;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const earthFrag = /* glsl */ `
uniform sampler2D uDay;
uniform sampler2D uNightTex;
uniform float uHasTex;
uniform vec3 uSun;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vPos;
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vPos);
  float ndl = dot(n, uSun);
  float day = smoothstep(-0.12, 0.22, ndl);
  vec3 dayC = texture2D(uDay, vUv).rgb;
  float ocean = smoothstep(0.03, 0.0, dayC.r + dayC.g * 0.6 - dayC.b * 0.35);
  dayC = mix(dayC, vec3(0.015, 0.09, 0.32), ocean * 0.75);
  dayC = mix(vec3(0.05, 0.22, 0.5), dayC, uHasTex);
  vec3 lights = texture2D(uNightTex, vUv).rgb * uHasTex;
  vec3 h = normalize(uSun + v);
  float spec = pow(max(dot(n, h), 0.0), 60.0) * ocean * day;
  vec3 col = dayC * (0.03 + 1.25 * max(ndl, 0.0));
  col += lights * vec3(1.6, 1.15, 0.6) * (1.0 - day) * 1.8;
  col += vec3(1.0, 0.85, 0.6) * spec * 1.4;
  float fres = pow(1.0 - max(dot(n, v), 0.0), 2.6);
  col += vec3(0.25, 0.55, 1.0) * fres * (0.15 + 0.85 * day);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const cloudFrag = /* glsl */ `
uniform sampler2D uClouds;
uniform vec3 uSun;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vPos;
void main() {
  vec3 n = normalize(vN);
  float ndl = dot(n, uSun);
  float a = texture2D(uClouds, vUv).r;
  float lit = 0.04 + 1.1 * smoothstep(-0.15, 0.4, ndl);
  gl_FragColor = vec4(vec3(1.0, 0.98, 0.96) * lit, a * 0.85);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const atmoFrag = /* glsl */ `
uniform vec3 uSun;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vPos;
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vPos);
  float rim = pow(1.0 - abs(dot(n, v)), 3.0);
  float lit = 0.25 + 0.75 * smoothstep(-0.3, 0.4, dot(n, uSun));
  vec3 c = vec3(0.35, 0.65, 1.0) * rim * lit * 1.6;
  gl_FragColor = vec4(c, rim * lit);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function cloudTexture() {
  const W = 512;
  const H = 256;
  return canvasTexture(
    W,
    H,
    (c) => {
      const img = c.createImageData(W, H);
      for (let y = 0; y < H; y++) {
        const lat = (y / H - 0.5) * Math.PI;
        const belt = 0.55 + 0.45 * Math.abs(Math.sin(lat * 3));
        for (let x = 0; x < W; x++) {
          const u = (x / W) * 8;
          const v = (y / H) * 4;
          let n = fbm2(u, v * 1.6, 5, 77, 8);
          n += (fbm2(u * 3, v * 5, 3, 79, 24) - 0.5) * 0.25;
          const a = Math.max(0, Math.min(1, (n * belt - 0.38) * 3.2));
          const i = (y * W + x) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = a * 255;
          img.data[i + 3] = 255;
        }
      }
      c.putImageData(img, 0, 0);
    },
    { srgb: false },
  );
}

function bandTexture(stops: string[], seed: number) {
  return canvasTexture(256, 128, (c, w, h) => {
    const r = rng(seed);
    for (let y = 0; y < h; y++) {
      const k = y / h;
      const i = Math.min(stops.length - 1, Math.floor((k + Math.sin(k * 40 + seed) * 0.02) * stops.length));
      c.fillStyle = stops[i];
      c.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 60; i++) {
      c.fillStyle = `rgba(255,255,255,${r() * 0.08})`;
      c.fillRect(0, r() * h, w, 1 + r() * 3);
    }
  });
}

interface Streak {
  mesh: THREE.Mesh;
  a: THREE.Vector3;
  b: THREE.Vector3;
  age: number;
  life: number;
}

export class Sky {
  readonly group = new THREE.Group();
  /**
   * The sky is tipped toward the camera so the stars, Earth and planets fill the
   * part of the screen above the curved horizon (we look down at the base).
   */
  readonly tilt = new THREE.Group();
  readonly earth = new THREE.Group();
  readonly earthBody: THREE.Mesh;
  private dome: THREE.Mesh;
  private domeMat: THREE.ShaderMaterial;
  private stars: THREE.Points;
  private starMat: THREE.ShaderMaterial;
  private earthMat: THREE.ShaderMaterial;
  private cloudMat: THREE.ShaderMaterial;
  private clouds: THREE.Mesh;
  private atmoMat: THREE.ShaderMaterial;
  private ringPlanet = new THREE.Group();
  private planets: THREE.Mesh[] = [];
  private sun: THREE.Sprite;
  private sunCore: THREE.Sprite;
  private flares: THREE.Sprite[] = [];
  private streak: Streak | null = null;
  private nextStreak = 5;
  private sats: { p: THREE.Sprite; axis: THREE.Vector3; start: THREE.Vector3; speed: number; phase: number }[] = [];
  readonly q: Quality;
  readonly earthRadius = 17;
  readonly earthDist = 300;
  private texLoaded = false;

  constructor(q: Quality, mats: Mats) {
    this.q = q;
    this.group.name = 'sky';
    this.tilt.rotation.x = -SKY_TILT;
    this.group.add(this.tilt);

    this.domeMat = new THREE.ShaderMaterial({
      vertexShader: domeVert,
      fragmentShader: domeFrag,
      uniforms: {
        uSun: { value: new THREE.Vector3(0, 0.2, -1) },
        uNight: { value: 0 },
        uStarRot: { value: new THREE.Matrix3() },
        uHorizon: { value: new THREE.Color(0x3a2a5a) },
      },
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(SKY_R, 48, 24), this.domeMat);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    this.tilt.add(this.dome);

    // ---- Stars ----
    const n = q.stars;
    const r = rng(2024);
    const pos = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const phase = new Float32Array(n);
    const color = new Float32Array(n * 3);
    const tilt = new THREE.Matrix4().makeRotationX(0.9).multiply(new THREE.Matrix4().makeRotationZ(0.35));
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      // About 45% of stars crowd into the Milky Way band.
      if (r() < 0.45) {
        const a = r() * Math.PI * 2;
        const lat = (r() + r() + r() - 1.5) * 0.18;
        v.set(Math.cos(a) * Math.cos(lat), Math.sin(lat), Math.sin(a) * Math.cos(lat));
        v.applyMatrix4(tilt);
      } else {
        v.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1);
        if (v.lengthSq() < 0.01) v.set(0, 1, 0);
      }
      v.normalize().multiplyScalar(SKY_R * 0.95);
      pos.set([v.x, v.y, v.z], i * 3);
      const bright = Math.pow(r(), 6);
      size[i] = 1.2 + bright * 4.5 + r() * 0.8;
      phase[i] = r();
      const t = r();
      const c = t < 0.12 ? [1, 0.82, 0.62] : t < 0.25 ? [0.75, 0.8, 1] : t < 0.3 ? [1, 0.7, 0.85] : [1, 0.97, 0.94];
      const k = 0.45 + bright * 1.6 + r() * 0.35;
      color.set([c[0] * k, c[1] * k, c[2] * k], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sg.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    sg.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    sg.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
    this.starMat = new THREE.ShaderMaterial({
      vertexShader: starVert,
      fragmentShader: starFrag,
      uniforms: { uTime: { value: 0 }, uTwinkle: { value: 1 }, uPR: { value: q.pixelRatio }, uDim: { value: 1 } },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.stars = new THREE.Points(sg, this.starMat);
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -9;
    this.tilt.add(this.stars);

    // ---- Earth: real NASA pictures, our own clouds, a blue glow at the edge ----
    const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    blank.needsUpdate = true;
    this.earthMat = new THREE.ShaderMaterial({
      vertexShader: earthVert,
      fragmentShader: earthFrag,
      uniforms: { uDay: { value: blank }, uNightTex: { value: blank }, uHasTex: { value: 0 }, uSun: { value: new THREE.Vector3(1, 0, 0) } },
    });
    const er = this.earthRadius;
    this.earthBody = new THREE.Mesh(new THREE.SphereGeometry(er, 64, 40), this.earthMat);
    this.earthBody.name = 'earth';
    this.cloudMat = new THREE.ShaderMaterial({
      vertexShader: earthVert,
      fragmentShader: cloudFrag,
      uniforms: { uClouds: { value: cloudTexture() }, uSun: this.earthMat.uniforms.uSun },
      transparent: true,
      depthWrite: false,
    });
    this.clouds = new THREE.Mesh(new THREE.SphereGeometry(er * 1.012, 64, 40), this.cloudMat);
    this.atmoMat = new THREE.ShaderMaterial({
      vertexShader: earthVert,
      fragmentShader: atmoFrag,
      uniforms: { uSun: this.earthMat.uniforms.uSun },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.BackSide,
    });
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(er * 1.09, 48, 32), this.atmoMat);
    const tiltG = new THREE.Group();
    tiltG.rotation.z = 0.41;
    tiltG.add(this.earthBody, this.clouds);
    this.earth.add(tiltG, atmo);
    this.earth.position.copy(EARTH_DIR).multiplyScalar(this.earthDist);
    this.tilt.add(this.earth);

    // ---- A ringed planet and two small far planets ----
    const rp = new THREE.Mesh(
      new THREE.SphereGeometry(9, 40, 24),
      new THREE.MeshStandardMaterial({ map: bandTexture(['#f3d9b0', '#e8b98a', '#f6e4c8', '#d9946f', '#f0cfa2', '#c98a72', '#f5dfbf'], 3), roughness: 0.9, metalness: 0, fog: false }),
    );
    const ringTex = canvasTexture(256, 8, (c, w) => {
      for (let x = 0; x < w; x++) {
        const k = x / w;
        const a = (0.25 + 0.6 * Math.abs(Math.sin(k * 31))) * (k < 0.06 || k > 0.96 ? 0 : 1) * (Math.abs(k - 0.62) < 0.03 ? 0.1 : 1);
        c.fillStyle = `rgba(${240 - k * 40},${210 - k * 50},${190 - k * 30},${a})`;
        c.fillRect(x, 0, 1, 8);
      }
    });
    const ringGeo = new THREE.RingGeometry(12, 21, 96, 1);
    // Map ring u from inner to outer radius
    const rpPos = ringGeo.attributes.position as THREE.BufferAttribute;
    const ruv = ringGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < rpPos.count; i++) {
      const d = Math.hypot(rpPos.getX(i), rpPos.getY(i));
      ruv.setXY(i, (d - 12) / 9, 0.5);
    }
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({ map: ringTex, transparent: true, side: THREE.DoubleSide, roughness: 1, metalness: 0, depthWrite: false, fog: false }));
    ring.rotation.x = -Math.PI / 2 + 0.38;
    this.ringPlanet.add(rp, ring);
    this.ringPlanet.rotation.z = -0.32;
    this.ringPlanet.position.copy(RING_DIR).multiplyScalar(340);
    this.tilt.add(this.ringPlanet);
    const red = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 32, 20),
      new THREE.MeshStandardMaterial({ map: bandTexture(['#d2558e', '#e07a8f', '#b8456f', '#e9939b'], 8), roughness: 0.85, metalness: 0, fog: false }),
    );
    red.position.copy(RED_DIR).multiplyScalar(360);
    const ice = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 32, 20),
      new THREE.MeshStandardMaterial({ map: bandTexture(['#7fe3d4', '#1fb8a0', '#9cf0e4', '#5cc9c0'], 11), roughness: 0.6, metalness: 0, fog: false }),
    );
    ice.position.copy(ICE_DIR).multiplyScalar(380);
    this.planets.push(red, ice);
    this.tilt.add(red, ice);

    // ---- The Sun and a small lens flare ----
    this.sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: mats.glow, color: new THREE.Color(1.6, 1.1, 0.7), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, fog: false }));
    this.sun.scale.setScalar(90);
    this.sunCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: mats.glowHot, color: new THREE.Color(4, 3.4, 2.6), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.sunCore.scale.setScalar(26);
    this.tilt.add(this.sun, this.sunCore);
    if (q.flare) {
      const ringFlare = canvasTexture(128, 128, (c, w) => {
        const g = c.createRadialGradient(w / 2, w / 2, w * 0.3, w / 2, w / 2, w / 2);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.7, 'rgba(255,255,255,0.35)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, w, w);
      });
      const defs: [THREE.Texture, number, number[]][] = [
        [mats.glow, 0.09, [1, 0.6, 0.9]],
        [ringFlare, 0.16, [0.5, 0.8, 1]],
        [mats.glow, 0.05, [0.4, 1, 0.8]],
        [ringFlare, 0.28, [1, 0.7, 0.4]],
        [mats.glow, 0.12, [0.8, 0.5, 1]],
      ];
      for (const [tex, s, c] of defs) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(c[0], c[1], c[2]), blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true, opacity: 0.25, fog: false }));
        sp.userData.size = s;
        sp.renderOrder = 50;
        sp.visible = false;
        this.flares.push(sp);
      }
    }

    // ---- Satellites gliding across the sky ----
    for (let i = 0; i < 2; i++) {
      const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: mats.glowHot, color: new THREE.Color(1.4, 1.4, 1.6), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      p.scale.setScalar(2.4);
      const start = new THREE.Vector3(i ? 0.9 : -0.9, 0.3 + i * 0.15, -0.3).normalize();
      const axis = new THREE.Vector3(0.15 * (i ? -1 : 1), 1, 0.35).normalize();
      this.sats.push({ p, axis, start, speed: 0.045 + i * 0.02, phase: i * 2.1 });
      this.tilt.add(p);
    }
  }

  /**
   * Place Earth and the planets for the screen shape. A tall phone sees a
   * narrow, high slice of sky; a laptop sees a wide, short one.
   */
  layout(aspect: number) {
    const portrait = aspect < 1;
    const put = (o: THREE.Object3D, x: number, y: number, dist: number, dir?: THREE.Vector3) => {
      const v = new THREE.Vector3(x, y, -1).normalize();
      dir?.copy(v);
      o.position.copy(v).multiplyScalar(dist);
    };
    const wide = Math.min(1.6, aspect);
    if (portrait) {
      put(this.earth, 0.07, 0.2, this.earthDist, EARTH_DIR);
      put(this.ringPlanet, -0.12, 0.25, 340);
      put(this.planets[0], -0.1, 0.1, 360);
      put(this.planets[1], 0.15, 0.09, 380);
    } else {
      put(this.earth, 0.2 * wide, 0.13, this.earthDist, EARTH_DIR);
      put(this.ringPlanet, -0.3 * wide, 0.17, 340);
      put(this.planets[0], -0.08 * wide, 0.22, 360);
      put(this.planets[1], 0.45 * wide, 0.2, 380);
    }
  }

  /** Flare sprites live in the main scene (they follow the camera). */
  flareSprites() {
    return this.flares;
  }

  /** Load the NASA Earth pictures in the background, after the first frame. */
  loadEarth(base: string) {
    if (this.texLoaded) return;
    this.texLoaded = true;
    const loader = new THREE.TextureLoader();
    let n = 0;
    const done = () => {
      if (++n === 2) this.earthMat.uniforms.uHasTex.value = 1;
    };
    loader.load(`${base}textures/earth-day.jpg`, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      this.earthMat.uniforms.uDay.value = t;
      done();
    });
    loader.load(`${base}textures/earth-night.jpg`, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      this.earthMat.uniforms.uNightTex.value = t;
      done();
    });
  }

  private tmp = new THREE.Vector3();

  update(t: number, dt: number, camera: THREE.PerspectiveCamera, sunDir: THREE.Vector3, night: number, reduced: boolean, horizon: THREE.Color) {
    this.group.position.copy(camera.position);
    const u = this.domeMat.uniforms;
    u.uSun.value.copy(sunDir);
    u.uNight.value = night;
    u.uHorizon.value.copy(horizon);
    // The whole star field turns very slowly.
    const drift = reduced ? 0 : t * 0.004;
    this.stars.rotation.set(0, drift, 0);
    u.uStarRot.value.setFromMatrix4(new THREE.Matrix4().makeRotationZ(-0.35).multiply(new THREE.Matrix4().makeRotationX(-0.9)).multiply(new THREE.Matrix4().makeRotationY(-drift)));
    this.starMat.uniforms.uTime.value = t;
    this.starMat.uniforms.uTwinkle.value = reduced ? 0 : 1;
    this.starMat.uniforms.uDim.value = 0.75 + night * 0.35;

    // Earth turns (one turn about every four minutes), clouds a touch faster.
    // Earth is lit by the sun where it shows in the (tipped) sky.
    // Leaned toward us so we mostly see the bright side (cozy, not a dark disc).
    this.earthMat.uniforms.uSun.value.copy(sunDir).applyAxisAngle(X_AXIS, -SKY_TILT).add(this.tmp.set(-0.35, 0.25, 1.1)).normalize();
    if (!reduced) {
      this.earthBody.rotation.y += dt * 0.026;
      this.clouds.rotation.y += dt * 0.031;
      this.ringPlanet.children[0].rotation.y += dt * 0.05;
      for (const p of this.planets) p.rotation.y += dt * 0.08;
    }

    // Sun
    const sp = this.tmp.copy(sunDir).multiplyScalar(SKY_R * 0.9);
    this.sun.position.copy(sp);
    this.sunCore.position.copy(sp);
    const up = Math.max(0, Math.min(1, (sunDir.y + 0.03) / 0.08));
    this.sun.material.opacity = up;
    this.sunCore.material.opacity = up;
    this.sun.visible = this.sunCore.visible = up > 0.01;

    this.updateFlare(camera, sunDir, up);
    this.updateStreak(dt, reduced);
    for (const s of this.sats) {
      const ang = (t * s.speed + s.phase) % (Math.PI * 2);
      const p = this.tmp.copy(s.start).applyAxisAngle(s.axis, ang);
      s.p.position.copy(p).multiplyScalar(SKY_R * 0.9);
      s.p.visible = p.y > 0.05;
      s.p.material.opacity = (0.5 + 0.5 * Math.max(0, Math.sin(t * 6 + s.phase * 3))) * 0.9;
    }
  }

  private flareTmp = new THREE.Vector3();

  private updateFlare(camera: THREE.PerspectiveCamera, sunDir: THREE.Vector3, up: number) {
    if (!this.flares.length) return;
    const seen = this.tmp.copy(sunDir).applyAxisAngle(X_AXIS, -SKY_TILT);
    const p = this.flareTmp.copy(camera.position).addScaledVector(seen, 300).project(camera);
    const on = up > 0.05 && p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1;
    const fade = on ? Math.min(1, (1.1 - Math.max(Math.abs(p.x), Math.abs(p.y))) * 4) * up : 0;
    const steps = [0.25, 0.55, 0.8, 1.15, 1.45];
    this.flares.forEach((f, i) => {
      f.visible = fade > 0.01;
      if (!f.visible) return;
      const k = steps[i];
      const nx = p.x * (1 - k * 2);
      const ny = p.y * (1 - k * 2);
      const w = this.flareTmp.set(nx, ny, 0.2).unproject(camera);
      f.position.copy(w);
      const dist = w.distanceTo(camera.position);
      f.scale.setScalar(dist * (f.userData.size as number));
      f.material.opacity = fade * 0.28;
    });
  }

  private updateStreak(dt: number, reduced: boolean) {
    if (reduced) {
      if (this.streak) this.streak.mesh.visible = false;
      return;
    }
    if (!this.streak) {
      this.nextStreak -= dt;
      if (this.nextStreak > 0) return;
      this.nextStreak = 6 + Math.random() * 10;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
      geo.setAttribute('aT', new THREE.BufferAttribute(new Float32Array([1, 1, 0, 0]), 1));
      geo.setIndex([0, 1, 2, 1, 3, 2]);
      const mat = new THREE.ShaderMaterial({
        vertexShader: `attribute float aT; varying float vT; void main(){ vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float uA; varying float vT; void main(){ gl_FragColor = vec4(vec3(1.0,0.95,0.9) * vT * vT * uA * 2.0, 1.0); }`,
        uniforms: { uA: { value: 1 } },
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      this.tilt.add(mesh);
      const az = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const el = 0.25 + Math.random() * 0.4;
      const a = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
      const b = a.clone().applyAxisAngle(new THREE.Vector3(Math.random() - 0.5, 0.3, Math.random() - 0.5).normalize(), 0.35 + Math.random() * 0.2);
      if (b.y > a.y) [a.x, a.y, a.z, b.x, b.y, b.z] = [b.x, b.y, b.z, a.x, a.y, a.z];
      this.streak = { mesh, a, b, age: 0, life: 0.9 + Math.random() * 0.5 };
      return;
    }
    const s = this.streak;
    s.age += dt;
    const k = s.age / s.life;
    if (k >= 1) {
      this.group.remove(s.mesh);
      s.mesh.geometry.dispose();
      (s.mesh.material as THREE.Material).dispose();
      this.streak = null;
      return;
    }
    const head = new THREE.Vector3().copy(s.a).lerp(s.b, Math.min(1, k * 1.2)).normalize().multiplyScalar(SKY_R * 0.9);
    const tail = new THREE.Vector3().copy(s.a).lerp(s.b, Math.max(0, k * 1.2 - 0.35)).normalize().multiplyScalar(SKY_R * 0.9);
    const side = new THREE.Vector3().subVectors(head, tail).cross(head).normalize();
    const w = 0.9;
    const p = s.mesh.geometry.attributes.position as THREE.BufferAttribute;
    p.setXYZ(0, head.x + side.x * w, head.y + side.y * w, head.z + side.z * w);
    p.setXYZ(1, head.x - side.x * w, head.y - side.y * w, head.z - side.z * w);
    p.setXYZ(2, tail.x + side.x * w * 0.2, tail.y + side.y * w * 0.2, tail.z + side.z * w * 0.2);
    p.setXYZ(3, tail.x - side.x * w * 0.2, tail.y - side.y * w * 0.2, tail.z - side.z * w * 0.2);
    p.needsUpdate = true;
    (s.mesh.material as THREE.ShaderMaterial).uniforms.uA.value = Math.sin(k * Math.PI);
  }

  /** Earth's center, in world units (for taps and rocket paths). */
  earthWorldPos(out: THREE.Vector3) {
    return this.earth.getWorldPosition(out);
  }
}
