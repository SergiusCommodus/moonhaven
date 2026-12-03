import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { SKY_SIGHTS, STATION_PIECES } from '../src/config/sky';
import { ZONES, zoneDef } from '../src/config/zones';
import * as R from '../src/core/rules';
import { createNewState, migrate, SAVE_VERSION, type GameState } from '../src/core/state';
import { maxCountOf, nextZone, openTiles, skyOpen, stationPieces, takeNewSights, tileOpen, zoneAt, zoneGrowMult, zoneNeeds, zoneRestMult, zoneTripMult } from '../src/core/zones';

const T0 = 1_700_000_000_000;
const HOUR = 3_600_000;

function rich(level: number): GameState {
  const s = createNewState(T0);
  s.credits = 100_000;
  s.parts = 1_000;
  while (s.level < level) R.gainXp(s, 500);
  s.pendingLevelUps = [];
  return s;
}

describe('zones', () => {
  it('zones do not overlap each other or the starting base', () => {
    const seen = new Set<string>();
    for (let r = 0; r < BALANCE.grid.rows; r++) for (let c = 0; c < BALANCE.grid.cols; c++) seen.add(`${c},${r}`);
    for (const z of ZONES)
      for (let r = 0; r < z.tiles.h; r++)
        for (let c = 0; c < z.tiles.w; c++) {
          const k = `${z.tiles.col + c},${z.tiles.row + r}`;
          expect(seen.has(k), `${z.id} overlaps at ${k}`).toBe(false);
          seen.add(k);
        }
  });

  it('a new colony can only build on the starting 5 x 5', () => {
    const s = createNewState(T0);
    expect(openTiles(s)).toHaveLength(25);
    expect(tileOpen(s, 0, 0)).toBe(true);
    expect(tileOpen(s, 0, -1)).toBe(false);
    expect(R.isTileFree(s, 0, -1)).toBe(false);
    expect(zoneAt(0, -1)?.id).toBe('crater-rim');
  });

  it('a zone needs its level, credits and parts, said in plain words', () => {
    const s = createNewState(T0);
    const need = zoneNeeds(s, 'crater-rim')!;
    expect(need).toMatch(/^Needs colony level 4/);
    expect(need).toMatch(/more credits/);
    expect(R.unlockZone(s, 'crater-rim', T0).ok).toBe(false);
    expect(s.zones).toEqual([]);
  });

  it('opening a zone takes the price, adds the tiles and gives XP', () => {
    const s = rich(4);
    const z = zoneDef('crater-rim')!;
    const before = { credits: s.credits, parts: s.parts, xp: s.xp };
    const r = R.unlockZone(s, 'crater-rim', T0);
    expect(r.ok).toBe(true);
    expect(s.zones).toEqual(['crater-rim']);
    expect(s.credits).toBe(before.credits - z.credits);
    expect(s.parts).toBe(before.parts - z.parts);
    expect(s.xp).toBeGreaterThan(before.xp);
    expect(openTiles(s)).toHaveLength(25 + z.tiles.w * z.tiles.h);
    expect(tileOpen(s, 0, -1)).toBe(true);
    expect(R.unlockZone(s, 'crater-rim', T0).ok).toBe(false);
  });

  it('you can build in an open zone', () => {
    const s = rich(4);
    R.unlockZone(s, 'crater-rim', T0);
    expect(R.build(s, 'solar', 0, -2, T0).ok).toBe(true);
    expect(s.modules.some((m) => m.col === 0 && m.row === -2)).toBe(true);
  });

  it('Crater Rim adds room for 2 more Solar Farms, Farm Terraces 1 more Greenhouse', () => {
    const s = rich(12);
    expect(maxCountOf(s, 'solar')).toBe(BALANCE.modules.solar.maxCount);
    expect(maxCountOf(s, 'greenhouse')).toBe(BALANCE.modules.greenhouse.maxCount);
    R.unlockZone(s, 'crater-rim', T0);
    R.unlockZone(s, 'farm-terraces', T0);
    expect(maxCountOf(s, 'solar')).toBe(BALANCE.modules.solar.maxCount + 2);
    expect(maxCountOf(s, 'greenhouse')).toBe(BALANCE.modules.greenhouse.maxCount + 1);
  });

  it('the 4th Greenhouse costs the same as the 3rd, so it stays in reach', () => {
    const s = rich(12);
    R.unlockZone(s, 'farm-terraces', T0);
    expect(R.build(s, 'greenhouse', 0, 0, T0).ok).toBe(true);
    const third = R.nextBuildCost(s, 'greenhouse');
    expect(R.build(s, 'greenhouse', 1, 4, T0).ok).toBe(true);
    const fourth = R.nextBuildCost(s, 'greenhouse');
    expect(third).not.toBeNull();
    expect(fourth).toEqual(third);
    expect(R.build(s, 'greenhouse', -3, 1, T0).ok).toBe(true);
    expect(R.nextBuildCost(s, 'greenhouse')).toBeNull();
  });

  it('Ice Fields grows crops faster, Landing Field shortens trips, Lava Tube rests the crew faster', () => {
    const s = rich(12);
    const grow = R.growMs(s, 'lettuce');
    const trip = R.tripSeconds(s);
    expect(zoneGrowMult(s)).toBe(1);
    R.unlockZone(s, 'ice-fields', T0);
    R.unlockZone(s, 'landing-field', T0);
    R.unlockZone(s, 'lava-tube', T0);
    expect(zoneGrowMult(s)).toBeCloseTo(0.9);
    expect(zoneTripMult(s)).toBeCloseTo(0.85);
    expect(zoneRestMult(s)).toBeCloseTo(1.2);
    expect(R.tripSeconds(s)).toBeCloseTo(trip * 0.85);
    expect(R.growMs(s, 'lettuce')).toBeCloseTo(grow * 0.9, -2);
  });

  it('the next zone to aim for is the lowest level one still closed', () => {
    const s = rich(12);
    expect(nextZone(s)?.id).toBe('crater-rim');
    R.unlockZone(s, 'crater-rim', T0);
    expect(nextZone(s)?.id).toBe('farm-terraces');
    for (const z of ZONES) R.unlockZone(s, z.id, T0);
    expect(nextZone(s)).toBeNull();
  });

  it('level rewards name the new ground', () => {
    expect(R.unlocksAt(4)).toContain('New ground: Crater Rim');
  });
});

describe('sky sights', () => {
  it('shooting stars from the start; the rest come with colony level', () => {
    const s = createNewState(T0);
    expect(skyOpen(s, 'shooting')).toBe(true);
    expect(skyOpen(s, 'satellites')).toBe(false);
    s.level = 3;
    expect(skyOpen(s, 'satellites')).toBe(true);
    expect(skyOpen(s, 'station')).toBe(false);
    s.level = 15;
    for (const x of SKY_SIGHTS) expect(skyOpen(s, x.id)).toBe(true);
  });

  it('the space station grows one piece a level from 6 to 11', () => {
    expect(stationPieces(5)).toBe(0);
    expect(stationPieces(6)).toBe(1);
    expect(stationPieces(8)).toBe(3);
    expect(stationPieces(11)).toBe(STATION_PIECES);
    expect(stationPieces(30)).toBe(STATION_PIECES);
  });

  it('each new sight is announced once', () => {
    const s = createNewState(T0);
    expect(takeNewSights(s)).toEqual([]);
    s.level = 8;
    expect(takeNewSights(s)).toEqual(['satellites', 'station', 'comet']);
    expect(takeNewSights(s)).toEqual([]);
    expect(s.skySeen).toContain('comet');
  });

  it('a sight once seen stays, even after a New Crater resets the level', () => {
    const s = createNewState(T0);
    s.skySeen.push('comet');
    s.level = 1;
    expect(skyOpen(s, 'comet')).toBe(true);
  });

  it('sky sights are looks only: they change nothing in the game', () => {
    const a = rich(5);
    const b = rich(5);
    b.skySeen = SKY_SIGHTS.map((x) => x.id);
    R.advance(a, T0 + 5 * HOUR);
    R.advance(b, T0 + 5 * HOUR);
    expect(b.credits).toBe(a.credits);
    expect(b.solarBank).toBe(a.solarBank);
  });
});

describe('saves from the 3D game', () => {
  it('a version 4 save loads with nothing lost', () => {
    const s0 = rich(9);
    R.build(s0, 'solar', 0, 0, T0);
    R.advance(s0, T0 + HOUR);
    s0.stamps.push('first-harvest');
    s0.keepsakes.push('pennant');
    s0.look = 'aurora';
    s0.colonyName = 'Tranquility';
    const old = JSON.parse(JSON.stringify(s0)) as Record<string, unknown>;
    old.version = 4;
    delete old.zones;
    delete old.skySeen;
    const s = migrate(old, T0 + HOUR);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.credits).toBe(s0.credits);
    expect(s.parts).toBe(s0.parts);
    expect(s.xp).toBe(s0.xp);
    expect(s.level).toBe(s0.level);
    expect(s.modules).toEqual(s0.modules);
    expect(s.crew.map((c) => c.id)).toEqual(s0.crew.map((c) => c.id));
    expect(s.stamps).toEqual(s0.stamps);
    expect(s.keepsakes).toEqual(s0.keepsakes);
    expect(s.look).toBe('aurora');
    expect(s.colonyName).toBe(s0.colonyName);
    expect(s.zones).toEqual([]);
    expect(s.skySeen).toEqual(['shooting']);
  });

  it('bad zone and sight data in a save is cleaned up', () => {
    const old = JSON.parse(JSON.stringify(createNewState(T0))) as Record<string, unknown>;
    old.zones = ['crater-rim', 'atlantis', 42];
    old.skySeen = 'nope';
    const s = migrate(old, T0);
    expect(s.zones).toEqual(['crater-rim']);
    expect(s.skySeen).toEqual(['shooting']);
  });
});
