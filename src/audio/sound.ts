/**
 * Soft sounds made in code with the Web Audio API. No sound files.
 * Sound is on by default; the mute choice is remembered.
 */
import { storage } from '../platform/storage';

const MUTE_KEY = 'moonhaven.muted';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = storage.get(MUTE_KEY) === '1';

function audio(): AudioContext | null {
  if (muted) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Call from the first tap so iPhones allow sound. */
export function unlockAudio() {
  audio();
}

export function isMuted() {
  return muted;
}

export function setMuted(m: boolean) {
  muted = m;
  storage.set(MUTE_KEY, m ? '1' : '0');
  if (m && ctx) void ctx.suspend().catch(() => {});
  if (!m) {
    unlockAudio();
    if (ambienceWanted) startAmbience();
  }
}

/** Set once the game asked for ambience, so unmuting brings it back. */
let ambienceWanted = false;
export function wantAmbience() {
  ambienceWanted = true;
  startAmbience();
}

function tone(freq: number, start: number, dur: number, opts: { type?: OscillatorType; gain?: number; slideTo?: number } = {}) {
  const a = audio();
  if (!a || !master) return;
  const t0 = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, t0 + dur);
  const peak = opts.gain ?? 0.18;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(start: number, dur: number, gain: number, from: number, to: number) {
  const a = audio();
  if (!a || !master) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  const t0 = a.currentTime + start;
  f.frequency.setValueAtTime(from, t0);
  f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  tap: () => tone(660, 0, 0.08, { type: 'triangle', gain: 0.07 }),
  /** A soft mechanical click for buttons. */
  click: () => {
    tone(1800, 0, 0.025, { type: 'square', gain: 0.018 });
    tone(900, 0.012, 0.04, { type: 'sine', gain: 0.03 });
  },
  /** Countdown beep (higher on the last one). */
  beep: (last = false) => tone(last ? 1320 : 880, 0, last ? 0.35 : 0.14, { type: 'sine', gain: 0.08 }),
  vent: () => noise(0, 1.2, 0.06, 4000, 900),
  /** Separation thunk. */
  thunk: () => {
    tone(140, 0, 0.25, { type: 'sine', gain: 0.12, slideTo: 70 });
    noise(0, 0.3, 0.05, 2000, 300);
  },
  open: () => tone(523, 0, 0.12, { type: 'sine', gain: 0.09, slideTo: 659 }),
  plant: () => {
    tone(392, 0, 0.12, { type: 'triangle', gain: 0.12 });
    tone(523, 0.08, 0.16, { type: 'triangle', gain: 0.1 });
  },
  harvest: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.22, { type: 'sine', gain: 0.12 })),
  coins: () => [880, 1175, 1397].forEach((f, i) => tone(f, i * 0.05, 0.14, { type: 'triangle', gain: 0.08 })),
  build: () => {
    tone(196, 0, 0.18, { type: 'triangle', gain: 0.14 });
    tone(262, 0.12, 0.18, { type: 'triangle', gain: 0.12 });
  },
  done: () => [392, 523, 659].forEach((f, i) => tone(f, i * 0.09, 0.3, { type: 'sine', gain: 0.1 })),
  launch: () => {
    noise(0, 1.6, 0.18, 300, 2400);
    tone(110, 0, 1.4, { type: 'sine', gain: 0.1, slideTo: 330 });
  },
  land: () => {
    noise(0, 0.8, 0.12, 1800, 200);
    tone(330, 0.6, 0.25, { type: 'sine', gain: 0.1 });
  },
  chime: () => [659, 880, 988, 1319].forEach((f, i) => tone(f, i * 0.12, 0.5, { type: 'sine', gain: 0.1 })),
  stamp: () => [784, 988, 1175].forEach((f, i) => tone(f, i * 0.08, 0.25, { type: 'triangle', gain: 0.09 })),
  soft: () => tone(440, 0, 0.15, { type: 'sine', gain: 0.06, slideTo: 392 }),
  hi: () => {
    tone(587, 0, 0.1, { type: 'sine', gain: 0.09 });
    tone(784, 0.09, 0.14, { type: 'sine', gain: 0.09 });
  },
  pop: () => {
    tone(880, 0, 0.1, { type: 'sine', gain: 0.08, slideTo: 1320 });
    tone(1320, 0.08, 0.14, { type: 'triangle', gain: 0.05 });
  },
  mail: () => [784, 659, 988].forEach((f, i) => tone(f, i * 0.11, 0.3, { type: 'triangle', gain: 0.09 })),
  levelUp: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.35, { type: 'triangle', gain: 0.11 }));
    [1047, 1319, 1568].forEach((f) => tone(f, 0.45, 0.9, { type: 'sine', gain: 0.07 }));
    noise(0.4, 0.6, 0.04, 6000, 1500);
  },
};

// ---------- Gentle background music ----------
// A slow, dreamy chord loop made of soft sine pads and a sparse twinkly melody.

const MUSIC_KEY = 'moonhaven.music';
let musicOn = storage.get(MUSIC_KEY) !== '0';
let musicTimer = 0;
let musicBus: GainNode | null = null;
let musicStep = 0;

const CHORDS = [
  [261.6, 329.6, 392.0, 493.9], // Cmaj7
  [220.0, 261.6, 329.6, 392.0], // Am7
  [174.6, 220.0, 261.6, 329.6], // Fmaj7
  [196.0, 246.9, 293.7, 349.2], // G7
];
const SCALE = [523.3, 587.3, 659.3, 784.0, 880.0, 1046.5];

function pad(a: AudioContext, bus: GainNode, freq: number, t0: number, dur: number, gain: number) {
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  osc.detune.value = (Math.random() - 0.5) * 8;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + dur * 0.35);
  g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(bus);
  osc.start(t0);
  osc.stop(t0 + dur + 0.1);
}

function musicBar() {
  const a = audio();
  if (!a || !master || !musicOn || document.hidden) return;
  if (!musicBus) {
    musicBus = a.createGain();
    musicBus.gain.value = 0.35;
    musicBus.connect(master);
  }
  const bar = 4.8;
  const t0 = a.currentTime + 0.05;
  const chord = CHORDS[musicStep % CHORDS.length];
  chord.forEach((f) => pad(a, musicBus!, f / 2, t0, bar + 1.2, 0.05));
  // A few soft twinkles over the top.
  const notes = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < notes; i++) {
    const f = SCALE[Math.floor(Math.random() * SCALE.length)];
    const at = t0 + 0.4 + Math.random() * (bar - 1);
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = 'triangle';
    osc.frequency.value = f;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.035, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
    osc.connect(g).connect(musicBus);
    osc.start(at);
    osc.stop(at + 1.5);
  }
  musicStep++;
}

export function isMusicOn() {
  return musicOn;
}

export function setMusic(on: boolean) {
  musicOn = on;
  storage.set(MUSIC_KEY, on ? '1' : '0');
  if (on) startMusic();
  else stopMusic();
}

/** Starts the music loop (only after a tap, so phones allow it). */
export function startMusic() {
  if (!musicOn || musicTimer) return;
  musicBar();
  musicTimer = window.setInterval(musicBar, 4800);
}

function stopMusic() {
  clearInterval(musicTimer);
  musicTimer = 0;
  if (musicBus && ctx) {
    musicBus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3);
    const old = musicBus;
    musicBus = null;
    setTimeout(() => old.disconnect(), 1500);
  }
}

// ---------- Ambience: the colony's soft background hum ----------
// A low machine hum plus the gentle "wind" of the air system, always very quiet.

let ambBus: GainNode | null = null;

function loopNoise(a: AudioContext, seconds: number) {
  const len = Math.floor(a.sampleRate * seconds);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    // Brown-ish noise: softer than white noise.
    last = (last + (Math.random() * 2 - 1) * 0.02) * 0.995;
    d[i] = last * 3.5;
  }
  const src = a.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  return src;
}

/** Starts the ambience (after a tap). Follows the sound switch. */
export function startAmbience() {
  const a = audio();
  if (!a || !master || ambBus) return;
  ambBus = a.createGain();
  ambBus.gain.value = 0.0001;
  ambBus.connect(master);
  ambBus.gain.setTargetAtTime(1, a.currentTime, 2);
  // Hum: two low, slightly detuned tones through a soft filter.
  const hum = a.createBiquadFilter();
  hum.type = 'lowpass';
  hum.frequency.value = 180;
  const hg = a.createGain();
  hg.gain.value = 0.035;
  hum.connect(hg).connect(ambBus);
  for (const f of [55, 55.6, 110.3]) {
    const o = a.createOscillator();
    o.type = f > 100 ? 'sine' : 'triangle';
    o.frequency.value = f;
    const g = a.createGain();
    g.gain.value = f > 100 ? 0.25 : 0.6;
    o.connect(g).connect(hum);
    o.start();
  }
  // Air system: filtered noise that slowly breathes.
  const n = loopNoise(a, 4);
  const bp = a.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 500;
  bp.Q.value = 0.6;
  const wg = a.createGain();
  wg.gain.value = 0.05;
  const lfo = a.createOscillator();
  lfo.frequency.value = 0.07;
  const lg = a.createGain();
  lg.gain.value = 0.03;
  lfo.connect(lg).connect(wg.gain);
  const lfo2 = a.createOscillator();
  lfo2.frequency.value = 0.05;
  const lg2 = a.createGain();
  lg2.gain.value = 220;
  lfo2.connect(lg2).connect(bp.frequency);
  n.connect(bp).connect(wg).connect(ambBus);
  n.start();
  lfo.start();
  lfo2.start();
}

/** A rocket rumble that you can turn up as the engine roars. */
export function rocketRumble() {
  const a = audio();
  if (!a || !master) return { set: (_v: number) => {}, stop: () => {} };
  const g = a.createGain();
  g.gain.value = 0.0001;
  g.connect(master);
  const n = loopNoise(a, 3);
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 200;
  n.connect(lp).connect(g);
  const o = a.createOscillator();
  o.type = 'sawtooth';
  o.frequency.value = 38;
  const og = a.createGain();
  og.gain.value = 0.12;
  const olp = a.createBiquadFilter();
  olp.type = 'lowpass';
  olp.frequency.value = 120;
  o.connect(olp).connect(og).connect(g);
  n.start();
  o.start();
  let stopped = false;
  return {
    set(v: number) {
      if (stopped) return;
      const t = a.currentTime;
      g.gain.setTargetAtTime(Math.max(0.0001, v * 0.55), t, 0.15);
      lp.frequency.setTargetAtTime(160 + v * 900, t, 0.2);
      o.frequency.setTargetAtTime(34 + v * 20, t, 0.2);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      g.gain.setTargetAtTime(0.0001, a.currentTime, 0.6);
      setTimeout(() => {
        try {
          n.stop();
          o.stop();
          g.disconnect();
        } catch {
          /* already stopped */
        }
      }, 3000);
    },
  };
}

/** A continuous engine hum for the Liftoff mini game. */
export function engineHum() {
  const a = audio();
  if (!a || !master) return { set: (_t: number) => {}, stop: () => {} };
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = 'sawtooth';
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 400;
  g.gain.value = 0.0001;
  osc.frequency.value = 70;
  osc.connect(f).connect(g).connect(master);
  osc.start();
  g.gain.exponentialRampToValueAtTime(0.05, a.currentTime + 0.2);
  let stopped = false;
  return {
    set(t: number) {
      if (stopped) return;
      osc.frequency.setTargetAtTime(70 + t * 90, a.currentTime, 0.05);
      f.frequency.setTargetAtTime(300 + t * 900, a.currentTime, 0.05);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      try {
        g.gain.setTargetAtTime(0.0001, a.currentTime, 0.08);
        osc.stop(a.currentTime + 0.4);
      } catch {
        /* already stopped */
      }
    },
  };
}
