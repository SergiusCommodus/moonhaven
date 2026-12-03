/**
 * Analytics stub. Every event has a fixed name and shape, so a real service can
 * be plugged in later by replacing `sink`. Today it only logs to the console
 * (in development) and keeps the last events in a small local buffer.
 * No paid service, no network.
 */
import { storage } from '../platform/storage';

export interface AnalyticsEvents {
  app_open: { sessions: number; isNew: boolean };
  scene_loaded: { ms: number; renderer: string };
  tutorial_step: { step: string; ms: number };
  tutorial_complete: { ms: number };
  first_unlock: { what: string };
  order_filled: { board: 'supply' | 'rocket' | 'grand'; credits: number };
  board_used: { board: 'supply' | 'rocket' | 'grand' };
  incident_resolved: { kind: string; byPlayer: boolean };
  expedition_return: { minutes: number; stamp: boolean };
  objective_complete: { id: string };
  care_package_opened: { source: string };
  prestige: { craters: number; level: number };
  photo_taken: { frame: string };
  look_changed: { look: string };
  session_end: { playMs: number };
  offline_return: { awayMs: number };
  error: { message: string };
}

export type EventName = keyof AnalyticsEvents;

export interface LoggedEvent {
  name: EventName;
  at: number;
  data: AnalyticsEvents[EventName];
}

const KEY = 'moonhaven.analytics';
const MAX = 200;
let buffer: LoggedEvent[] = load();
let verbose = typeof import.meta !== 'undefined' && !!import.meta.env?.DEV;

function load(): LoggedEvent[] {
  try {
    const raw = storage.get(KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.slice(-MAX) : [];
  } catch {
    return [];
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function persist() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    storage.set(KEY, JSON.stringify(buffer));
  }, 500);
}

/** Where events go. Swap this for a real service later. */
let sink: (e: LoggedEvent) => void = (e) => {
  if (verbose) console.debug('[analytics]', e.name, e.data);
};

export const analytics = {
  track<K extends EventName>(name: K, data: AnalyticsEvents[K]) {
    const e: LoggedEvent = { name, at: Date.now(), data };
    buffer.push(e);
    if (buffer.length > MAX) buffer = buffer.slice(-MAX);
    try {
      sink(e);
    } catch {
      /* analytics must never break the game */
    }
    persist();
  },
  /** The local buffer, newest last. */
  recent(): readonly LoggedEvent[] {
    return buffer;
  },
  count(name: EventName): number {
    return buffer.filter((e) => e.name === name).length;
  },
  setSink(fn: (e: LoggedEvent) => void) {
    sink = fn;
  },
  setVerbose(v: boolean) {
    verbose = v;
  },
  clear() {
    buffer = [];
    storage.remove(KEY);
  },
};
