/**
 * Holiday events are plain data rows: dates, a theme, decor and a small goal track.
 * Add a row here to run a new event; no code changes needed.
 * Dates are inclusive, in the player's local time.
 */
export interface EventGoalDef {
  /** A stat from core/daily statValue (crops, plantings, boardOrders, hellos, expeditions, ...). */
  stat: string;
  target: number;
  text: string;
  reward: { credits?: number; parts?: number; keepsake?: string; stamp?: string };
}

export interface EventDef {
  id: string;
  name: string;
  /** YYYY-MM-DD, local time. */
  start: string;
  end: string;
  blurb: string;
  theme: {
    /** Class added to the page while the event runs (for snow, lights, colors). */
    cssClass: string;
    accent: string;
    icon: string;
  };
  /** Keepsakes that belong to this event (shown in the event tab). */
  decor: string[];
  goals: EventGoalDef[];
  /** Given with a Care Package when every goal is done. */
  finalStamp: string;
}

export const EVENTS: EventDef[] = [
  {
    id: 'starlight-2026',
    name: 'Starlight Holiday',
    start: '2026-12-01',
    end: '2027-01-04',
    blurb: 'Snow that is really moondust, lights on every walkway, and cocoa in the Galley.',
    theme: { cssClass: 'event-starlight', accent: '#E8C25A', icon: 'tree' },
    decor: ['string-lights', 'snowman', 'holiday-wreath', 'gift-bow'],
    goals: [
      { stat: 'crops', target: 30, text: 'Harvest 30 crops for the holiday feast', reward: { keepsake: 'string-lights' } },
      { stat: 'boardOrders', target: 8, text: 'Fill 8 holiday orders', reward: { keepsake: 'snowman', credits: 150 } },
      { stat: 'hellos', target: 10, text: 'Wish the crew happy holidays 10 times', reward: { keepsake: 'gift-bow', parts: 4 } },
      { stat: 'expeditions', target: 2, text: 'Take 2 rover trips to see the starlight', reward: { keepsake: 'holiday-wreath', credits: 250 } },
    ],
    finalStamp: 'event-starlight',
  },
];
