import { BALANCE } from '../config/balance';
import { storage } from '../platform/storage';

/**
 * The game clock.
 *
 * While the game is open it keeps its own steady time (the wall clock read once,
 * plus a monotonic timer), so changing the phone's clock mid-game does nothing.
 * When the game comes back from the background it re-reads the wall clock, the
 * same as a fresh start. A trusted time (from a server, later) can replace the
 * wall clock when one is available.
 *
 * The hidden test panel can push it forward to test long waits.
 */
const OFFSET_KEY = 'moonhaven.dev.timeOffset';

let offset = Number(storage.get(OFFSET_KEY) ?? 0) || 0;
const mono = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
let baseWall = Date.now();
let baseMono = mono();
let trustedShift = 0;
let jumps = 0;

export interface ClockReading {
  wall: number;
  mono: number;
}

/**
 * Pure rule for steady time: how far the game clock should move between two readings.
 * Uses the monotonic timer, unless the wall clock moved forward in a way that fits
 * (a sleep the monotonic timer missed is fine only when `resync` is true).
 */
export function steadyElapsed(a: ClockReading, b: ClockReading, resync: boolean): { elapsed: number; jumped: boolean } {
  const byMono = Math.max(0, b.mono - a.mono);
  const byWall = b.wall - a.wall;
  const jumped = Math.abs(byWall - byMono) > BALANCE.time.jumpToleranceSeconds * 1000;
  if (resync) return { elapsed: Math.max(0, byWall), jumped };
  return { elapsed: byMono, jumped };
}

export function now(): number {
  return baseWall + (mono() - baseMono) + trustedShift + offset;
}

/** Call when the game comes back to the front: re-read the wall clock like a fresh start. */
export function resyncClock(): { jumped: boolean } {
  const a = { wall: baseWall, mono: baseMono };
  const b = { wall: Date.now(), mono: mono() };
  const { jumped } = steadyElapsed(a, b, true);
  // Never step backwards: a clock set back simply waits.
  const before = now();
  baseWall = b.wall;
  baseMono = b.mono;
  if (now() < before) baseWall += before - now();
  return { jumped };
}

/** Called about once a second: notes when the wall clock jumps while the game is open. */
export function checkClock(): boolean {
  const wallNow = Date.now() + trustedShift + offset;
  const jumped = Math.abs(wallNow - now()) > BALANCE.time.jumpToleranceSeconds * 1000 * (1 + jumps);
  if (jumped) jumps++;
  return jumped;
}

/** A trusted time from a server (later). Shifts the game clock to match it. */
export function setTrustedTime(serverMs: number) {
  if (!Number.isFinite(serverMs)) return;
  trustedShift = serverMs - (baseWall + (mono() - baseMono));
}

export function skipAhead(ms: number) {
  offset += ms;
  storage.set(OFFSET_KEY, String(offset));
}

export function resetClock() {
  offset = 0;
  storage.remove(OFFSET_KEY);
}
