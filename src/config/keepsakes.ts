/**
 * Keepsakes: cosmetic decor and finds for the shelf. They never change the economy.
 * Earned from Care Packages, rover expeditions, the Moon Man, events and daily goals.
 */
export interface KeepsakeDef {
  id: string;
  name: string;
  icon: string;
  /** A line for the shelf. */
  blurb: string;
}

export const KEEPSAKES: KeepsakeDef[] = [
  { id: 'lava-lamp', name: 'Lava Lamp', icon: 'lamp', blurb: 'Glows a gentle orange. Gus swears it is lunar lava.' },
  { id: 'jukebox', name: 'Tiny Jukebox', icon: 'radio', blurb: 'Plays three songs, all of them swing.' },
  { id: 'flamingo', name: 'Moon Flamingo', icon: 'bird', blurb: 'A plastic lawn flamingo, now in low gravity.' },
  { id: 'gnome', name: 'Crater Gnome', icon: 'hat', blurb: 'He guards the potatoes. Mostly he naps.' },
  { id: 'globe', name: 'Snow Globe of Earth', icon: 'earth', blurb: 'Shake it and it snows on Kansas.' },
  { id: 'teapot', name: 'Chrome Teapot', icon: 'coffee', blurb: 'Whistles a tune when the water boils.' },
  { id: 'pennant', name: 'Moonhaven Pennant', icon: 'flag', blurb: 'Go Moonhaven! Go team!' },
  { id: 'radio', name: 'Ham Radio', icon: 'signal', blurb: 'Picks up ball games from Earth, two seconds late.' },
  { id: 'fishbowl', name: 'Space Fishbowl', icon: 'fish', blurb: 'Bubbles the goldfish floats very gracefully.' },
  { id: 'cactus', name: 'Potted Cactus', icon: 'cactus', blurb: 'The only plant Dot did not have to sing to.' },
  { id: 'rocket-toy', name: 'Tin Rocket Toy', icon: 'rocket', blurb: 'Wind it up and it rolls in a circle.' },
  { id: 'telescope', name: 'Brass Telescope', icon: 'telescope', blurb: 'Point it at Earth and wave.' },
  { id: 'moon-rock', name: 'Smiling Moon Rock', icon: 'rock', blurb: 'It looks like it is smiling. Maybe it is.' },
  { id: 'crystal', name: 'Glow Crystal', icon: 'gem', blurb: 'Found in a lava tube. Hums at night.' },
  { id: 'boot-print', name: 'Framed Boot Print', icon: 'image', blurb: 'The very first step on this crater.' },
  { id: 'meteorite', name: 'Pocket Meteorite', icon: 'meteor', blurb: 'Still a little warm, somehow.' },
  { id: 'old-probe', name: 'Old Probe Antenna', icon: 'satellite', blurb: 'From a probe that landed long ago.' },
  { id: 'shell', name: 'Moon Seashell', icon: 'shell', blurb: 'There is no sea. Nobody can explain it.' },
  { id: 'kitten-bed', name: 'Kitten Bed', icon: 'basket', blurb: 'For the moon kitten who lives in the vents.' },
  { id: 'string-lights', name: 'String Lights', icon: 'bulb', blurb: 'Hung along the walkways for parties.' },
  { id: 'disco-ball', name: 'Disco Ball', icon: 'disco', blurb: 'For the crew dance on Saturdays.' },
  { id: 'holiday-wreath', name: 'Starlight Wreath', icon: 'tree', blurb: 'From the Starlight Holiday festival.' },
  { id: 'snowman', name: 'Moondust Snowman', icon: 'snowman', blurb: 'Made of moondust. Does not melt.' },
  { id: 'gift-bow', name: 'Big Red Bow', icon: 'bow', blurb: 'Tie it on anything to make it a present.' },
];

export function keepsake(id: string): KeepsakeDef | undefined {
  return KEEPSAKES.find((k) => k.id === id);
}
