/**
 * The three order boards.
 *  - Supply Desk: the Earth orders in rules.ts (3 at a time, never expire, free swap).
 *  - Rocket Window: each rocket visit opens 4 to 6 cargo slots until it departs. Partial loads still pay.
 *  - Grand Shipment: a row of 8 to 12 crates once a week, ending in a Care Package and a rare stamp.
 * A collector stamp arrives every few orders filled on any board.
 */
import { BALANCE, type CropId, type RecipeId } from '../config/balance';
import { COLLECTOR_STAMPS, GRAND_STAMPS } from '../config/stamps';
import { nice } from './economy';
import { addCredits, award, gainXp, have, itemPool, itemPrice, itemName, rng, type Result } from './rules';
import type { CargoSlot, GameState, OrderItem } from './state';
import { grantCarePackage } from './extras';

const SEC = 1000;
const DAY = 24 * 3600 * SEC;
const WEEK = 7 * DAY;
/** A Monday (UTC). Grand Shipment weeks count from here. */
const EPOCH_MONDAY = Date.UTC(2024, 0, 1);

const fail = (reason: string): Result<never> => ({ ok: false, reason });

export type Board = 'supply' | 'rocket' | 'grand';

/** Count one filled order on any board; every Nth earns the next collector stamp. */
export function countBoardOrder(state: GameState): string[] {
  state.stats.boardOrders = (state.stats.boardOrders ?? 0) + 1;
  const every = BALANCE.orders.stampEvery;
  if (state.stats.boardOrders % every !== 0) return [];
  const next = COLLECTOR_STAMPS.find((id) => !state.stamps.includes(id));
  return next ? award(state, next) : [];
}

/** How many orders until the next collector stamp. */
export function ordersToNextStamp(state: GameState): number {
  const every = BALANCE.orders.stampEvery;
  return every - ((state.stats.boardOrders ?? 0) % every);
}

function makeSlots(state: GameState, n: number, seed: number, mult: number, big: boolean): CargoSlot[] {
  const r = rng(seed);
  const pool = itemPool(state);
  const out: CargoSlot[] = [];
  for (let i = 0; i < n; i++) {
    const pick = pool[Math.min(pool.length - 1, Math.floor(Math.pow(r(), 0.9) * pool.length))];
    const price = itemPrice(pick);
    let qty: number;
    if (pick.kind === 'meal') qty = 1;
    else if (price < 20) qty = 2 + Math.floor(r() * (big ? 5 : 3));
    else if (price < 60) qty = 1 + Math.floor(r() * (big ? 3 : 2));
    else qty = 1 + Math.floor(r() * (big ? 2 : 1));
    const item: OrderItem = { kind: pick.kind, id: pick.id, qty };
    out.push({ item, done: false, credits: Math.max(10, nice(price * qty * mult)) });
  }
  return out;
}

function take(state: GameState, it: OrderItem): boolean {
  if (have(state, it) < it.qty) return false;
  if (it.kind === 'crop') state.pantry[it.id as CropId] -= it.qty;
  else state.meals[it.id as RecipeId] -= it.qty;
  return true;
}

// ---------- Rocket Window ----------

export function openRocketWindow(state: GameState, now: number) {
  const cfg = BALANCE.rocketWindow;
  const n = Math.min(cfg.slotsMax, cfg.slotsMin + Math.floor((state.level - 1) / 4));
  state.rocketWindow = {
    openedAt: now,
    departsAt: now + cfg.openSeconds * SEC,
    slots: makeSlots(state, n, state.stats.rocketsLanded * 977 + 13, cfg.rewardMultiplier, false),
  };
  state.rocket.status = 'loading';
}

export function loadSlot(state: GameState, index: number, now: number): Result<CargoSlot> {
  const w = state.rocketWindow;
  if (!w || state.rocket.status !== 'loading') return fail('No rocket is loading right now.');
  if (now >= w.departsAt) return fail('That rocket has left.');
  const slot = w.slots[index];
  if (!slot) return fail('No such slot.');
  if (slot.done) return fail('Already loaded.');
  if (!take(state, slot.item)) return fail(`Need ${slot.item.qty - have(state, slot.item)} more ${itemName(slot.item)}.`);
  slot.done = true;
  state.stats.rocketSlotsLoaded = (state.stats.rocketSlotsLoaded ?? 0) + 1;
  return { ok: true, value: slot, stamps: countBoardOrder(state) };
}

export interface Departure {
  credits: number;
  parts: number;
  loaded: number;
  slots: number;
  full: boolean;
}

/** What the rocket will pay if it leaves now. */
export function windowPayout(state: GameState): Departure {
  const w = state.rocketWindow;
  if (!w) return { credits: 0, parts: 0, loaded: 0, slots: 0, full: false };
  const loaded = w.slots.filter((s) => s.done);
  const full = loaded.length === w.slots.length;
  let credits = loaded.reduce((a, s) => a + s.credits, 0);
  if (full) credits = nice(credits * (1 + BALANCE.rocketWindow.fullBonus));
  const parts = loaded.length * BALANCE.rocketWindow.partsPerSlot + (full ? BALANCE.rocketWindow.fullParts : 0);
  return { credits, parts, loaded: loaded.length, slots: w.slots.length, full };
}

/** The rocket leaves: loaded slots pay, empty ones simply stay home. */
export function departRocket(state: GameState, _now: number): Result<Departure> {
  if (state.rocket.status !== 'loading' || !state.rocketWindow) return fail('No rocket is loading.');
  const pay = windowPayout(state);
  addCredits(state, pay.credits);
  state.parts += pay.parts;
  state.rocketWindow = null;
  state.rocket.status = 'home';
  const stamps = pay.loaded > 0 ? gainXp(state, Math.max(2, Math.round(pay.credits / 12))) : [];
  if (pay.full) stamps.push(...award(state, 'rocket-full'));
  return { ok: true, value: pay, stamps };
}

// ---------- Grand Shipment ----------

export function weekOf(now: number): number {
  return Math.floor((now - EPOCH_MONDAY) / WEEK);
}

export function ensureGrand(state: GameState, now: number) {
  const cfg = BALANCE.grand;
  if (state.level < cfg.unlockLevel) return;
  const week = weekOf(now);
  if (state.grand && state.grand.week === week) return;
  const startsAt = EPOCH_MONDAY + week * WEEK;
  const r = rng(week * 31 + 7);
  const n = cfg.cratesMin + Math.floor(r() * (cfg.cratesMax - cfg.cratesMin + 1));
  state.grand = {
    week,
    startsAt,
    endsAt: startsAt + cfg.openDays * DAY,
    crates: makeSlots(state, n, week * 7919 + state.level, cfg.rewardMultiplier, true),
    done: false,
  };
}

export function grandOpen(state: GameState, now: number): boolean {
  return !!state.grand && !state.grand.done && now >= state.grand.startsAt && now < state.grand.endsAt;
}

/** Ship one crate. Each crate pays right away; the last one sends a Care Package and a rare stamp. */
export function shipCrate(state: GameState, index: number, now: number): Result<CargoSlot> {
  const g = state.grand;
  if (!g || !grandOpen(state, now)) return fail('The Grand Shipment is resting until next week.');
  const crate = g.crates[index];
  if (!crate) return fail('No such crate.');
  if (crate.done) return fail('Already shipped.');
  if (!take(state, crate.item)) return fail(`Need ${crate.item.qty - have(state, crate.item)} more ${itemName(crate.item)}.`);
  crate.done = true;
  addCredits(state, crate.credits);
  state.stats.cratesShipped = (state.stats.cratesShipped ?? 0) + 1;
  const stamps = [...countBoardOrder(state), ...gainXp(state, Math.max(2, Math.round(crate.credits / 10)))];
  if (g.crates.every((c) => c.done)) {
    g.done = true;
    state.stats.grandShipments = (state.stats.grandShipments ?? 0) + 1;
    grantCarePackage(state, 'grand', now);
    const rare = GRAND_STAMPS.find((id) => !state.stamps.includes(id));
    if (rare) stamps.push(...award(state, rare));
  }
  return { ok: true, value: crate, stamps };
}

/** Time passing for the boards: rockets depart on their own; a new Grand Shipment each week. */
export function advanceBoards(state: GameState, now: number): string[] {
  const stamps: string[] = [];
  if (state.rocket.status === 'loading' && state.rocketWindow && now >= state.rocketWindow.departsAt) {
    stamps.push(...(departRocket(state, now).stamps ?? []));
  }
  ensureGrand(state, now);
  return stamps;
}
