/**
 * Every tunable number in Astro Colony lives here.
 * Times are in seconds unless the name says otherwise.
 * Change a number, run `npm run simulate` to see how a week plays, then save.
 *
 * The cost formula (see src/core/economy.ts):
 *   next build cost   = build.base x build.rate ^ (units owned beyond the free ones)
 *   next upgrade cost = upgrades.base x upgrades.growth ^ (level - 1) x width
 *   output            = base output for the level x width x merge bonus x milestone bonus x crew bonus x Pioneer Bonus
 */

const MIN = 60;
const HOUR = 60 * MIN;

export const BALANCE = {
  start: {
    credits: 60,
    parts: 2,
  },

  /** Away earnings from Solar Farms stop growing after this many hours. Nothing already earned is lost. */
  idle: {
    capHours: 10,
    /** Show the "Welcome back" card if you were away at least this long. */
    welcomeBackAfterSeconds: 5 * MIN,
  },

  /** Time safety. The game only ever gives, never takes. */
  time: {
    /** Longest time away that still counts. Longer gaps count as this long. */
    maxAwayDays: 30,
    /** While the game is open, a wall clock jump bigger than this is ignored (the game keeps its own steady time). */
    jumpToleranceSeconds: 120,
  },

  /** Costs that climb, pushed back by milestone bonuses. */
  economy: {
    /** Default cost growth per unit already owned. Each building kind can set its own `rate`. */
    rate: 1.07,
    /** Milestones: total levels of one kind (a 2-wide level 3 counts as 6). */
    milestones: [10, 25, 50],
    /** Extra output for that kind once each milestone is reached. They add up. */
    milestoneBonus: [0.1, 0.25, 0.5],
    /** Merged wide modules make a little more than the same number of small ones. Index = width. */
    mergeBonus: [1, 1, 1.1, 1.25],
  },

  grid: {
    cols: 5,
    rows: 5,
    /** Tile reserved for the rocket landing pad. */
    pad: { col: 4, row: 0 },
  },

  crops: {
    potato: {
      name: 'Space Potatoes',
      short: 'Potatoes',
      growSeconds: 30 * MIN,
      /** The very first potatoes ever planted grow this fast, so the first harvest happens in the first minute. */
      firstGrowSeconds: 20,
      sellPrice: 8,
      unlockGreenhouseLevel: 1,
      /** Colony level needed to grow it. */
      unlockLevel: 1,
      xp: 1,
    },
    lettuce: {
      name: 'Grow Light Lettuce',
      short: 'Lettuce',
      growSeconds: 2 * HOUR,
      sellPrice: 28,
      unlockGreenhouseLevel: 1,
      unlockLevel: 2,
      xp: 3,
    },
    strawberry: {
      name: 'Moon Strawberries',
      short: 'Strawberries',
      growSeconds: 6 * HOUR,
      sellPrice: 80,
      unlockGreenhouseLevel: 1,
      unlockLevel: 4,
      xp: 8,
    },
    pumpkin: {
      name: 'Starlight Pumpkins',
      short: 'Pumpkins',
      growSeconds: 10 * HOUR,
      sellPrice: 130,
      unlockGreenhouseLevel: 2,
      unlockLevel: 6,
      xp: 12,
    },
  },

  modules: {
    habitat: {
      name: 'Habitat',
      /** Most tiles of this kind (a 3-wide module uses 3). */
      maxCount: 1,
      /** How many come free (the starting ones). */
      free: 1,
      build: { credits: 0, parts: 0, rate: 1.07 },
      /** Colony level needed for the 1st, 2nd... tile of this kind. */
      unlockLevel: [1],
      buildSeconds: [5],
      /** Crew mood recovered per hour, by Habitat level (index 0 = level 1). */
      moodPerHour: [10, 14, 18, 23, 28, 33, 38, 44, 50],
      /** Crew who can work here per tile of width. */
      crewSlots: 2,
    },
    greenhouse: {
      name: 'Greenhouse',
      maxCount: 3,
      free: 1,
      build: { credits: 220, parts: 4, rate: 2.4 },
      unlockLevel: [1, 3, 5],
      buildSeconds: [5, 2 * MIN, 10 * MIN],
      /** Growing spots per tile of width, by Greenhouse level. */
      plots: [2, 3, 4, 5, 6, 6, 7, 7, 8],
      crewSlots: 2,
    },
    solar: {
      name: 'Solar Farm',
      maxCount: 6,
      free: 0,
      build: { credits: 20, parts: 0.9, rate: 2.3 },
      unlockLevel: [1, 2, 4, 6, 8, 10],
      buildSeconds: [10, 2 * MIN, 10 * MIN, 30 * MIN, 1 * HOUR, 2 * HOUR],
      /** Moon Credits per hour from one tile of Solar Farm, by level. */
      creditsPerHour: [30, 45, 60, 80, 100, 125, 150, 180, 215],
      crewSlots: 2,
    },
    galley: {
      name: 'Galley',
      maxCount: 1,
      free: 0,
      build: { credits: 300, parts: 6, rate: 1.07 },
      unlockLevel: [3],
      buildSeconds: [3 * MIN],
      /** Each level cooks this share faster. */
      speedPerLevel: 0.06,
      crewSlots: 2,
    },
  },

  /** Upgrading any module to the next level. */
  upgrades: {
    maxLevel: 9,
    /** Cost to go from level 1 to 2, per tile of width. */
    base: { credits: 80, parts: 3, seconds: 2 * MIN },
    /** Each level costs this much more than the last. */
    growth: { credits: 1.75, parts: 1.4, seconds: 2.3 },
    /** No upgrade takes longer than this. */
    maxSeconds: 4 * HOUR,
    /** Three tiers with a new look: levels 1 to 3, 4 to 6, 7 to 9. */
    levelsPerTier: 3,
  },

  crew: {
    startMood: 85,
    /** Mood at or above this = Cheery. Below `sleepy` = Sleepy. */
    cheery: 70,
    sleepy: 30,
    /** Mood only ever helps: from `moodBonusFrom` up to 100 mood adds 0 to `moodBonusMax` extra. Never less than normal. */
    moodBonusFrom: 50,
    moodBonusMax: 0.1,
    /** Mood each job uses up. Mood comes back on its own over time. */
    moodCost: { plant: 3, build: 12, upgrade: 12, launch: 10, cook: 4 },
    sayHi: { mood: 6, cooldownSeconds: 1 * HOUR },
    snackMood: 15,
    mealMood: 30,
    /** Each crew member working in a module adds this much output (skill match / any other). */
    matchBonus: 0.08,
    otherBonus: 0.03,
    /** Needs: one shows up about this often while the game is open (minutes of play). */
    needEveryMinutes: 8,
    /** No needs in the first minutes of a brand new colony. */
    needGraceMinutes: 4,
    maxNeeds: 2,
    needMood: 12,
  },

  rocket: {
    travelSeconds: 20 * MIN,
    /** The very first rocket is quick, so a new player sees one land. */
    firstTravelSeconds: 45,
    cargo: { credits: 50, parts: 4 },
    liftoff: {
      /** A perfect Liftoff cuts the trip by this share (0.5 = half the time). */
      maxSpeedup: 0.5,
      durationSeconds: 8,
      /** Green band height as a share of the gauge. Wide for the first tries, then narrower. */
      bandEasy: 0.46,
      bandNormal: 0.26,
      easyTries: 3,
      /** How fast the throttle rises while held and falls when released (share of gauge per second). */
      throttleUp: 0.55,
      throttleDown: 0.45,
      /** How far and how fast the green band drifts. */
      driftEasy: 0.08,
      driftNormal: 0.22,
    },
  },

  realLaunch: {
    boostHours: 24,
    cargoMultiplier: 2,
    /** A free supply pod lands soon after a real launch. */
    supplyDrop: { credits: 100, parts: 5, arriveSeconds: 25 },
  },

  /** Colony experience. Everything you do earns a little. */
  xp: {
    build: 10,
    /** Per level reached by the upgrade. */
    upgrade: 6,
    rocket: 5,
    cook: 4,
    mail: 3,
  },

  levels: {
    /** Total XP needed to reach each level. Index 0 = level 1. After the table, each level needs `after` more. */
    xp: [0, 15, 50, 110, 200, 330, 500, 720, 1000, 1350, 1800, 2350, 3000],
    after: 750,
    /** Gift for reaching a new level, times the level number. */
    reward: { credits: 40, parts: 2 },
  },

  /** Supply Desk (Earth orders): friendly requests for crops and meals. They never expire. */
  orders: {
    slots: 3,
    /** A new order arrives this long after you fill or swap one. */
    refillSeconds: 6 * MIN,
    /** Orders pay this much more than selling in the pantry. */
    rewardMultiplier: 1.6,
    /** Parts are added to some orders. */
    partsChance: 0.45,
    /** A collector stamp every this many orders filled on any board. */
    stampEvery: 5,
  },

  /** Rocket Window: each rocket visit opens cargo slots until it departs. Partial loads still pay. */
  rocketWindow: {
    slotsMin: 4,
    slotsMax: 6,
    /** The rocket waits on the pad this long, or until you launch it. */
    openSeconds: 45 * MIN,
    /** Slots pay this much more than selling in the pantry. */
    rewardMultiplier: 1.5,
    /** A full load adds this share on top, plus parts. */
    fullBonus: 0.25,
    fullParts: 3,
    /** Spare parts Earth sends back for each loaded slot. */
    partsPerSlot: 1,
  },

  /** Grand Shipment: one big row of crates a week, ending in a Care Package and a rare stamp. */
  grand: {
    cratesMin: 8,
    cratesMax: 12,
    /** It stays open this many days (a new one starts every 7). */
    openDays: 6,
    rewardMultiplier: 1.7,
    /** Colony level needed before the first one shows up. */
    unlockLevel: 3,
  },

  /** Mail from Earth: a little letter with a gift, a few times a day. */
  mail: {
    firstSeconds: 2 * MIN,
    everySeconds: 6 * HOUR,
    credits: [30, 90],
    parts: [1, 4],
  },

  /** New Crater: start fresh in a new crater with a permanent bonus. */
  incidents: {
    /** Minutes of play into a session before the first one, and between them. */
    firstAfterMinutes: 3,
    everyMinutes: 14,
    /** Cheer for everyone when one ends. More if you helped. */
    moodHelped: 8,
    moodWaited: 4,
    xpHelped: 6,
  },
  prestige: {
    unlockLevel: 15,
    /** Extra output for every crater founded. They add up. */
    pioneerBonus: 0.1,
  },

  galley: {
    recipes: {
      fries: {
        name: 'Moon Fries',
        needs: { potato: 3 },
        cookSeconds: 10 * MIN,
        sellPrice: 40,
      },
      salad: {
        name: 'Crater Salad',
        needs: { lettuce: 2, potato: 1 },
        cookSeconds: 30 * MIN,
        sellPrice: 95,
      },
      shortcake: {
        name: 'Strawberry Shortcake',
        needs: { strawberry: 2, potato: 2 },
        cookSeconds: 1 * HOUR,
        sellPrice: 240,
      },
      pie: {
        name: 'Starlight Pie',
        needs: { pumpkin: 1, strawberry: 1 },
        cookSeconds: 2 * HOUR,
        sellPrice: 300,
      },
    },
  },
} as const;

export type CropId = keyof typeof BALANCE.crops;
export type ModuleKind = keyof typeof BALANCE.modules;
export type RecipeId = keyof typeof BALANCE.galley.recipes;

export const CROP_IDS = Object.keys(BALANCE.crops) as CropId[];
export const MODULE_KINDS = Object.keys(BALANCE.modules) as ModuleKind[];
export const RECIPE_IDS = Object.keys(BALANCE.galley.recipes) as RecipeId[];
