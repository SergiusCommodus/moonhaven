/**
 * Zones and sky sights: what is open, where you may build, and the small perks zones give.
 * Pure functions on GameState, no drawing.
 */
import { BALANCE, type ModuleKind } from '../config/balance';
import { SKY_SIGHTS, STATION_FROM, STATION_PIECES } from '../config/sky';
import { ZONES, zoneDef, type ZoneDef } from '../config/zones';
import type { GameState } from './state';

export function zoneOpen(state: GameState, id: string): boolean {
  return state.zones.includes(id);
}

export function openZones(state: GameState): ZoneDef[] {
  return ZONES.filter((z) => state.zones.includes(z.id));
}

/** The zone a tile belongs to, or null for the starting base (or nowhere). */
export function zoneAt(col: number, row: number): ZoneDef | null {
  return ZONES.find((z) => col >= z.tiles.col && col < z.tiles.col + z.tiles.w && row >= z.tiles.row && row < z.tiles.row + z.tiles.h) ?? null;
}

export function inCore(col: number, row: number): boolean {
  return col >= 0 && row >= 0 && col < BALANCE.grid.cols && row < BALANCE.grid.rows;
}

/** Is this tile ground you can build on: the starting base or an open zone? */
export function tileOpen(state: GameState, col: number, row: number): boolean {
  if (inCore(col, row)) return true;
  const z = zoneAt(col, row);
  return !!z && zoneOpen(state, z.id);
}

/** Every buildable tile, the starting base first. */
export function openTiles(state: GameState): { col: number; row: number }[] {
  const out: { col: number; row: number }[] = [];
  for (let r = 0; r < BALANCE.grid.rows; r++) for (let c = 0; c < BALANCE.grid.cols; c++) out.push({ col: c, row: r });
  for (const z of openZones(state)) for (let r = 0; r < z.tiles.h; r++) for (let c = 0; c < z.tiles.w; c++) out.push({ col: z.tiles.col + c, row: z.tiles.row + r });
  return out;
}

/** Most tiles of a kind you may own, with the room open zones add. */
export function maxCountOf(state: GameState, kind: ModuleKind): number {
  let n: number = BALANCE.modules[kind].maxCount;
  for (const z of openZones(state)) n += z.adds?.[kind] ?? 0;
  return n;
}

/** Crop grow time multiplier from open zones (1 = normal). */
export function zoneGrowMult(state: GameState): number {
  return 1 - openZones(state).reduce((s, z) => s + (z.growFaster ?? 0), 0);
}

export function zoneTripMult(state: GameState): number {
  return 1 - openZones(state).reduce((s, z) => s + (z.tripShorter ?? 0), 0);
}

export function zoneRestMult(state: GameState): number {
  return 1 + openZones(state).reduce((s, z) => s + (z.restFaster ?? 0), 0);
}

/** Why a zone cannot open yet, in plain words, or null when it can. */
export function zoneNeeds(state: GameState, id: string): string | null {
  const z = zoneDef(id);
  if (!z) return 'No such place.';
  if (zoneOpen(state, id)) return 'Already open.';
  const need: string[] = [];
  if (state.level < z.level) need.push(`colony level ${z.level}`);
  if (state.credits < z.credits) need.push(`${Math.ceil(z.credits - state.credits)} more credits`);
  if (state.parts < z.parts) need.push(`${Math.ceil(z.parts - state.parts)} more parts`);
  return need.length ? `Needs ${need.join(', ')}.` : null;
}

/** The next zone to aim for: the lowest level one still closed. */
export function nextZone(state: GameState): ZoneDef | null {
  return ZONES.filter((z) => !zoneOpen(state, z.id)).sort((a, b) => a.level - b.level)[0] ?? null;
}

// ---------- Sky sights (looks only) ----------

export function skyOpen(state: GameState, id: string): boolean {
  const s = SKY_SIGHTS.find((x) => x.id === id);
  return !!s && (state.level >= s.level || state.skySeen.includes(id));
}

/** Pieces of the space station in the sky (0 to 6). */
export function stationPieces(level: number): number {
  return Math.max(0, Math.min(STATION_PIECES, level - STATION_FROM + 1));
}

/** Sky sights that just opened and have not been announced. Marks them as seen. */
export function takeNewSights(state: GameState): string[] {
  const fresh = SKY_SIGHTS.filter((s) => state.level >= s.level && !state.skySeen.includes(s.id)).map((s) => s.id);
  state.skySeen.push(...fresh);
  return fresh;
}
