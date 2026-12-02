/**
 * Holds the one GameState, lets time pass, saves, and tells the screen when things change.
 * Every player action goes through `act`, which keeps time up to date first.
 */
import { now } from '../core/clock';
import { advance, type AdvanceResult, type Result } from '../core/rules';
import { loadGame, saveGame } from '../core/save';
import { safeAwayMs } from '../core/economy';
import type { GameState } from '../core/state';

type Listener = () => void;

export interface StoreEvents {
  onStamps(ids: string[]): void;
  onFinished(r: AdvanceResult): void;
}

export class Store {
  state: GameState;
  readonly isNew: boolean;
  /** How long the player was away when the game opened (ms). */
  readonly awayMs: number;
  readonly finishedWhileAway: number;
  private listeners = new Set<Listener>();
  private events: StoreEvents = { onStamps: () => {}, onFinished: () => {} };

  constructor() {
    const t = now();
    const { state, isNew } = loadGame(t);
    this.state = state;
    this.isNew = isNew;
    this.awayMs = isNew ? 0 : safeAwayMs(state.lastTick, t);
    // A huge gap (or a clock set far ahead) counts as the longest allowed time away.
    if (!isNew && t - state.lastTick > this.awayMs) state.lastTick = t - this.awayMs;
    state.sessions = (state.sessions || 0) + 1;
    const r = advance(this.state, t);
    this.finishedWhileAway = r.finished.length;
    this.save();
  }

  setEvents(e: StoreEvents) {
    this.events = e;
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    for (const l of this.listeners) l();
  }

  /** Let time pass. Called about once a second. */
  private lastTickAt = 0;

  /** Visible play time in this session (ms). */
  sessionPlayMs = 0;

  /** Coming back after a long break counts as a new session. */
  newSession() {
    this.state.sessions = (this.state.sessions || 0) + 1;
    this.sessionPlayMs = 0;
    this.save();
  }

  tick(visible = true) {
    const t = now();
    if (visible && this.lastTickAt) {
      const dt = Math.max(0, Math.min(5000, t - this.lastTickAt));
      this.state.playMs += dt;
      this.sessionPlayMs += dt;
    }
    this.lastTickAt = t;
    const r = advance(this.state, t);
    if (r.finished.length || r.stamps.length) {
      this.events.onFinished(r);
      if (r.stamps.length) this.events.onStamps(r.stamps);
      this.save();
    }
    this.notify();
  }

  act<T>(fn: (s: GameState, t: number) => Result<T>): Result<T> {
    const t = now();
    const pre = advance(this.state, t);
    if (pre.finished.length) this.events.onFinished(pre);
    const r = fn(this.state, t);
    const stamps = [...pre.stamps, ...(r.stamps ?? [])];
    if (stamps.length) this.events.onStamps(stamps);
    this.save();
    this.notify();
    return r;
  }

  save() {
    saveGame(this.state);
  }

  replace(state: GameState) {
    this.state = state;
    this.save();
    this.notify();
  }
}
