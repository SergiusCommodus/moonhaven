/** The crew. Names and quirks are flavor; edit freely. New crew arrive as the colony grows. */
export type Job = 'botanist' | 'engineer' | 'pilot';

/** Skill tags. Each matches some modules. No hidden penalties: a mismatch still helps, just less. */
export type Skill = 'greenThumb' | 'tinkerer' | 'charm' | 'navigator';

export interface CrewProfile {
  id: string;
  name: string;
  /** Used for the suit color and the three founding roles. */
  job: Job;
  skill: Skill;
  quirk: string;
  /** Colony level when they arrive (1 = from the start). */
  arrives: number;
  /** Things they say when you say hi. */
  lines: string[];
}

export const CREW: CrewProfile[] = [
  {
    id: 'dot',
    name: 'Dot Halloway',
    job: 'botanist',
    skill: 'greenThumb',
    arrives: 1,
    quirk: 'Hums swing tunes to the lettuce.',
    lines: ['The potatoes like Glenn Miller best.', 'Did you know strawberries blush in low gravity? Neither did I.', 'I named the big lettuce Gerald.'],
  },
  {
    id: 'gus',
    name: 'Gus Marlowe',
    job: 'engineer',
    skill: 'tinkerer',
    arrives: 1,
    quirk: 'Gives every bolt a name.',
    lines: ['Say hello to Bolt Number Forty-Two. His name is Herbert.', 'A wrench in time saves nine. Or so my pa said.', 'This solar panel? Purring like a kitten.'],
  },
  {
    id: 'vera',
    name: 'Vera Sparks',
    job: 'pilot',
    skill: 'navigator',
    arrives: 1,
    quirk: 'Waves at Earth every morning.',
    lines: ['Morning, Earth! Looking swell today.', 'Fins, flames and a fresh pot of coffee. That is flying.', 'One day I will race a comet. And win.'],
  },
  {
    id: 'rosie',
    name: 'Rosie Calloway',
    job: 'botanist',
    skill: 'charm',
    arrives: 3,
    quirk: 'Bakes pie for anyone having a long day.',
    lines: ['Pie fixes most things. The rest, a second slice.', 'I set the Galley radio to the dance hour.', 'Gus says my coffee could launch a rocket.'],
  },
  {
    id: 'hank',
    name: 'Hank Okafor',
    job: 'engineer',
    skill: 'tinkerer',
    arrives: 5,
    quirk: 'Fixes things before they know they are broken.',
    lines: ['I tuned the air pumps to hum in harmony.', 'Every gadget deserves a second chance.', 'Gus and I are building a robot. It is mostly a toaster.'],
  },
  {
    id: 'mabel',
    name: 'Mabel Finch',
    job: 'botanist',
    skill: 'greenThumb',
    arrives: 7,
    quirk: 'Keeps a diary for each tomato plant.',
    lines: ['Dear diary, the pumpkins are thriving.', 'I talk to the seedlings. They are great listeners.', 'Grew a carrot shaped like Ohio today.'],
  },
  {
    id: 'lou',
    name: 'Lou Delgado',
    job: 'pilot',
    skill: 'charm',
    arrives: 9,
    quirk: 'Knows every crew member’s favorite song.',
    lines: ['Saturday dance, eight sharp. Wear your good boots.', 'A smile weighs nothing, so bring plenty.', 'I organized the crew bowling league. Moon rules.'],
  },
  {
    id: 'penny',
    name: 'Penny Ashford',
    job: 'pilot',
    skill: 'navigator',
    arrives: 11,
    quirk: 'Has mapped every crater within ten miles.',
    lines: ['Found a crater shaped like a teacup.', 'The rover and I have an understanding.', 'Left a little flag on the far ridge. Hi, ridge!'],
  },
  {
    id: 'walt',
    name: 'Walt Kimura',
    job: 'engineer',
    skill: 'tinkerer',
    arrives: 13,
    quirk: 'Polishes the solar panels until they sparkle.',
    lines: ['A clean panel is a happy panel.', 'I counted the bolts on the dome. All present.', 'Built a little bench by the pad for sunset watching.'],
  },
  {
    id: 'junie',
    name: 'Junie Park',
    job: 'botanist',
    skill: 'greenThumb',
    arrives: 15,
    quirk: 'Paints tiny faces on the potatoes.',
    lines: ['This potato is named Sir Reginald.', 'I am teaching the lettuce to wave back.', 'The greenhouse smells like summer.'],
  },
];

export const JOB_LABEL: Record<Job, string> = {
  botanist: 'Botanist',
  engineer: 'Engineer',
  pilot: 'Pilot',
};

export const JOB_HELPS: Record<Job, string> = {
  botanist: 'Crops grow a little faster when Dot is cheery.',
  engineer: 'Building and upgrades go a little faster when Gus is cheery.',
  pilot: 'Rockets fly a little faster when Vera is cheery.',
};

export const SKILL_LABEL: Record<Skill, string> = {
  greenThumb: 'Green Thumb',
  tinkerer: 'Tinkerer',
  charm: 'Charm',
  navigator: 'Navigator',
};

export const SKILL_ICON: Record<Skill, string> = {
  greenThumb: 'crop',
  tinkerer: 'wrench',
  charm: 'heart',
  navigator: 'compass',
};

/** Which modules each skill is best at. Navigators shine on rover expeditions. */
export const SKILL_MODULES: Record<Skill, string[]> = {
  greenThumb: ['greenhouse'],
  tinkerer: ['solar'],
  charm: ['galley', 'habitat'],
  navigator: [],
};

export const SKILL_HELPS: Record<Skill, string> = {
  greenThumb: 'Best in a Greenhouse.',
  tinkerer: 'Best on a Solar Farm.',
  charm: 'Best in the Galley or Habitat.',
  navigator: 'Best on rover expeditions. Helps a little anywhere.',
};

/** Small things a crew member might ask for, each with a one tap fix. */
export interface NeedDef {
  id: string;
  says: string;
  fix: string;
  thanks: string;
}

export const NEEDS: NeedDef[] = [
  { id: 'window', says: 'I’d love a window seat.', fix: 'Swap seats', thanks: 'What a view! Thank you.' },
  { id: 'snack', says: 'My tummy is rumbling.', fix: 'Hand over a cookie', thanks: 'Mmm, oatmeal raisin!' },
  { id: 'letter', says: 'I miss my folks back home.', fix: 'Help write a letter', thanks: 'Mom will love this.' },
  { id: 'music', says: 'It’s awfully quiet in here.', fix: 'Put on a record', thanks: 'Now that’s a toe-tapper!' },
  { id: 'boots', says: 'My boots squeak something awful.', fix: 'Oil the boots', thanks: 'Quiet as a moon mouse.' },
  { id: 'stars', says: 'I could use a look at the stars.', fix: 'Open the roof hatch', thanks: 'There’s the Big Dipper!' },
  { id: 'cactus', says: 'My little cactus looks thirsty.', fix: 'Water it', thanks: 'Spike says thanks too.' },
  { id: 'blanket', says: 'Brr, it’s a chilly shift.', fix: 'Bring a blanket', thanks: 'Toasty as a pie!' },
];
