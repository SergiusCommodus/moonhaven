/**
 * Rover expeditions. A crew member drives out for a chosen time and comes back with
 * cosmetic finds, a few credits and parts, a letter home and sometimes a stamp.
 * Nothing bad can happen on the way: the log is all small jokes and nice views.
 */
export interface RouteDef {
  id: string;
  name: string;
  hours: number;
  /** Colony level needed. */
  level: number;
  blurb: string;
  /** Keepsakes that can turn up on this route (first one not owned is found). */
  finds: string[];
}

export const ROUTES: RouteDef[] = [
  { id: 'ridge', name: 'Quick hop to the ridge', hours: 0.5, level: 2, blurb: 'Out and back before the kettle boils.', finds: [] },
  { id: 'rille', name: 'Along the old rille', hours: 1, level: 2, blurb: 'A winding valley with pretty rocks.', finds: ['moon-rock', 'shell'] },
  { id: 'tubes', name: 'Lava tube caves', hours: 2, level: 4, blurb: 'Dark, cool and full of glowing crystals.', finds: ['crystal', 'meteorite', 'moon-rock'] },
  { id: 'probe', name: 'The old probe site', hours: 4, level: 6, blurb: 'A probe landed here long ago. Say hello.', finds: ['old-probe', 'boot-print', 'meteorite'] },
  { id: 'farside', name: 'Peek at the far side', hours: 8, level: 8, blurb: 'A long drive to see stars nobody on Earth can see.', finds: ['telescope', 'crystal', 'shell'] },
];

export const ROVER = {
  /** Trips at once: 1, then 2 from this colony level. */
  secondBayLevel: 8,
  /** Credits per hour of trip, scaled by colony level like other rewards. */
  creditsPerHour: 40,
  partsPerHour: 1.2,
  /** A Navigator drives this much faster and finds 25% more. */
  navigatorSpeed: 0.8,
  navigatorFinds: 1.25,
  /** Cheer when they get back. */
  homeMood: 10,
};

/** Little log lines, used with the driver's first name as {n}. */
export const ROVER_LINES = [
  '{n} checks the tires. All four still round. Good start.',
  '{n} waves at the landing pad until it is a dot.',
  'Radio check. {n} hums along to the swing station.',
  '{n} spots a rock shaped like a duck. Takes three photos.',
  'Low gravity bump. {n}’s sandwich floats away, then politely comes back.',
  '{n} parks to watch Earth rise. Worth every minute.',
  'Dust trail behind the rover looks like a comet. {n} is very pleased.',
  '{n} names a small crater after their mother.',
  'A very quiet stretch. {n} counts footprints: zero, as expected.',
  '{n} finds a perfectly flat rock and makes it a table for lunch.',
  '{n} reports in: “Still lovely out here. Over.”',
  'Bumpy patch. {n} says the rover laughed. Rovers cannot laugh.',
  '{n} sings the whole first act of a musical to nobody.',
  '{n} tidies the glove box. Finds a mint from 1957.',
  'Shadow of the rover is very long now. {n} waves at it.',
  '{n} leaves a little flag that says “Hi from Astro Colony”.',
];

export const ROVER_START = '{n} buckles up, honks twice and rolls out toward {r}.';
export const ROVER_END = '{n} is back at the pad, dusty and grinning.';

/** Letters home written on the trip. {n} is the driver, {c} the colony. */
export const ROVER_LETTERS = [
  'Dear Mom, today I drove {r}. The sky is black at noon here and it never gets old. The crew at {c} says hi. Love, {n}',
  'Dear Grandpa, I found a rock that looks just like your hat. I am bringing it home. Well, to {c}. Same thing now. Your {n}',
  'Dear Sis, the rover has a radio and I sang the whole way. Nobody can hear you on the Moon, which is perfect. {n}',
  'Dear Uncle Ray, you said I would never see the far side of anything. Ha! Warmly, {n} of {c}',
  'Dear Folks, quiet drive, big views, one very good sandwich. The Moon is a fine place to live. {n}',
  'Dear Mrs. Pell from third grade, you were right: the Moon is not made of cheese. I checked. {n}',
];
