/**
 * Gentle mishaps. Nothing breaks for good and nobody gets hurt. Helping makes them
 * end sooner; ignoring one only means it takes a little longer to sort itself out.
 * Every one ends with a cheer for the crew and a funny line in the colony log.
 */
import type { ModuleKind } from './balance';

export interface IncidentDef {
  id: string;
  title: string;
  /** What the player sees. */
  says: string;
  /** The fix button. */
  fix: string;
  icon: string;
  /** Taps to fix it right away. */
  taps: number;
  /** Minutes until it sorts itself out with no help. */
  selfMinutes: number;
  /** Needs a module of this kind to exist (it happens there). */
  where?: ModuleKind;
  /** While it lasts, that module works at this pace (1 = no change). */
  pace?: number;
  /** Log lines: one if you helped, one if it sorted itself out. */
  helped: string;
  waited: string;
  stamp?: string;
}

export const INCIDENTS: IncidentDef[] = [
  {
    id: 'dust',
    title: 'Dusty solar panels',
    says: 'A puff of moondust settled on the Solar Farm. It is working a bit slower.',
    fix: 'Sweep',
    icon: 'broom',
    taps: 3,
    selfMinutes: 12,
    where: 'solar',
    pace: 0.85,
    helped: 'Panels swept to a shine. Gus used his good broom, the one with the racing stripe.',
    waited: 'A little moonquake shook the dust off the panels. Gus says he planned it.',
  },
  {
    id: 'airlock',
    title: 'Stuck airlock',
    says: 'The airlock door is stuck halfway. Everyone is waiting politely.',
    fix: 'Give it a nudge',
    icon: 'door',
    taps: 2,
    selfMinutes: 8,
    where: 'habitat',
    helped: 'One firm nudge and the airlock slid open. It just needed some encouragement.',
    waited: 'Gus oiled the airlock with salad dressing. It works. Nobody ask.',
  },
  {
    id: 'sprinkler',
    title: 'Sprinkler leak',
    says: 'A greenhouse sprinkler is spraying sideways. The potatoes are delighted.',
    fix: 'Tighten it',
    icon: 'drop',
    taps: 3,
    selfMinutes: 10,
    where: 'greenhouse',
    helped: 'Sprinkler tightened. Dot thanked the potatoes for their patience.',
    waited: 'The sprinkler fixed itself after a good sulk. The lettuce got a shower.',
  },
  {
    id: 'rover',
    title: 'Runaway rover',
    says: 'The little cargo rover is doing donuts by the landing pad.',
    fix: 'Catch it',
    icon: 'wheel',
    taps: 4,
    selfMinutes: 10,
    helped: 'Rover caught and parked. It got a firm talking-to and a fresh battery.',
    waited: 'The rover ran out of battery doing its tenth lap. Victory lap, says Vera.',
  },
  {
    id: 'kitten',
    title: 'Moon kitten in the vents',
    says: 'Something small is mewing in the air vents. It sounds like a kitten!',
    fix: 'Shake the treats',
    icon: 'cat',
    taps: 3,
    selfMinutes: 12,
    where: 'habitat',
    helped: 'The moon kitten came out for treats, took a bow, and went back to napping in the vents.',
    waited: 'The moon kitten wandered out on its own, sat on the radio, and purred at Earth.',
    stamp: 'moon-kitten',
  },
  {
    id: 'dance',
    title: 'Power hiccup at the dance',
    says: 'The lights flickered at the crew dance. Everyone froze mid-twist.',
    fix: 'Flip the breaker',
    icon: 'disco',
    taps: 1,
    selfMinutes: 6,
    where: 'habitat',
    helped: 'Breaker flipped. The band picked up right where it left off. Dot never stopped dancing.',
    waited: 'They finished the dance by flashlight. Everyone agreed it was more romantic.',
  },
  {
    id: 'meteors',
    title: 'Meteor shower',
    says: 'A harmless meteor shower is lighting up the sky. The crew wants to watch.',
    fix: 'Watch the show',
    icon: 'meteor',
    taps: 1,
    selfMinutes: 6,
    helped: 'The whole crew lay on the dust and counted shooting stars. Vera counted 212.',
    waited: 'The meteor shower faded. Gus made a wish and will not tell anyone what it was.',
  },
];

export function incidentDef(id: string): IncidentDef | undefined {
  return INCIDENTS.find((i) => i.id === id);
}
