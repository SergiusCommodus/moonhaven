/**
 * Zones: new ground around the starting base. Each one opens with colony level plus credits
 * and parts, gives room to build and one lasting perk. Tile spots use the same col and row
 * numbers as the starting base (cols 0 to 4, rows 0 to 4), so a zone can sit at negative
 * numbers (behind or to the left) or past 4 (to the right or in front).
 */
import type { ModuleKind } from './balance';

export interface ZoneDef {
  id: string;
  name: string;
  /** One line about the place. */
  blurb: string;
  /** What it gives, in plain words. */
  gives: string;
  level: number;
  credits: number;
  parts: number;
  /** Build tiles: a block of w by h tiles with its top left at col, row. */
  tiles: { col: number; row: number; w: number; h: number };
  /** More of a building kind you may own. */
  adds?: Partial<Record<ModuleKind, number>>;
  /** Share faster crops grow (0.1 = 10% faster). */
  growFaster?: number;
  /** Share shorter rocket trips. */
  tripShorter?: number;
  /** Share faster crew rest in the Habitat. */
  restFaster?: number;
  /** Icon on its sign. */
  icon: string;
}

export const ZONES: ZoneDef[] = [
  {
    id: 'crater-rim',
    name: 'Crater Rim',
    blurb: 'The high edge of the crater, where the sun never quite sets.',
    gives: 'Room for 2 more Solar Farms',
    level: 4,
    credits: 400,
    parts: 4,
    tiles: { col: 0, row: -2, w: 4, h: 2 },
    adds: { solar: 2 },
    icon: 'crater',
  },
  {
    id: 'farm-terraces',
    name: 'Farm Terraces',
    blurb: 'Flat steps cut into the slope, just right for growing.',
    gives: 'Room for a 4th Greenhouse',
    level: 5,
    credits: 700,
    parts: 8,
    tiles: { col: -3, row: 1, w: 3, h: 3 },
    adds: { greenhouse: 1 },
    icon: 'crop',
  },
  {
    id: 'ice-fields',
    name: 'Ice Fields',
    blurb: 'Old ice under the dust. Melted, it makes the best water on the Moon.',
    gives: 'Crops grow 10% faster',
    level: 7,
    credits: 1500,
    parts: 12,
    tiles: { col: 5, row: 2, w: 3, h: 3 },
    growFaster: 0.1,
    icon: 'ice',
  },
  {
    id: 'landing-field',
    name: 'Landing Field',
    blurb: 'A long flat field with landing lights for the rockets from Earth.',
    gives: 'Rocket trips are 15% shorter',
    level: 9,
    credits: 2500,
    parts: 16,
    tiles: { col: 5, row: -1, w: 3, h: 3 },
    tripShorter: 0.15,
    icon: 'rocket',
  },
  {
    id: 'lava-tube',
    name: 'Lava Tube Entrance',
    blurb: 'A cool, quiet cave left by lava long ago. The crew love it.',
    gives: 'Crew rest 20% faster',
    level: 12,
    credits: 4000,
    parts: 24,
    tiles: { col: 0, row: 5, w: 5, h: 2 },
    restFaster: 0.2,
    icon: 'moon',
  },
];

export const ZONE_IDS = ZONES.map((z) => z.id);

export function zoneDef(id: string): ZoneDef | undefined {
  return ZONES.find((z) => z.id === id);
}
