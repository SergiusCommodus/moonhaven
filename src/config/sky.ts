/**
 * Sky sights: things that show up in the sky as the colony grows. Looks only; they change
 * nothing in the game. Shown on the Sky page of the Collection Book.
 */
export interface SkySight {
  id: string;
  name: string;
  /** Colony level that brings it. */
  level: number;
  blurb: string;
  icon: string;
}

export const SKY_SIGHTS: SkySight[] = [
  { id: 'shooting', name: 'Shooting stars', level: 1, blurb: 'Now and then a star streaks past. Make a wish.', icon: 'star' },
  { id: 'satellites', name: 'Satellite train', level: 3, blurb: 'A neat line of little satellites crosses the sky.', icon: 'satellite' },
  { id: 'station', name: 'Space station', level: 6, blurb: 'A station in orbit that gains a new piece every level up to 11.', icon: 'orbit' },
  { id: 'comet', name: 'Comet', level: 8, blurb: 'A slow comet with a long glowing tail.', icon: 'meteor' },
  { id: 'phases', name: 'Earth phases', level: 10, blurb: 'Earth waxes and wanes through the month, just like the Moon does from Earth.', icon: 'earth' },
  { id: 'mars', name: 'Distant Mars', level: 12, blurb: 'A small red planet rides the outer orbit ring.', icon: 'target' },
  { id: 'observatory', name: 'Observatory and nebula', level: 15, blurb: 'An observatory goes up on the base, and its telescope finds a nebula.', icon: 'telescope' },
];

/** The station's first piece comes at level 6 and the last of six at level 11. */
export const STATION_FROM = 6;
export const STATION_PIECES = 6;
