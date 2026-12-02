/** Collection book stamps. Each is earned once. */
export interface StampDef {
  id: string;
  title: string;
  hint: string;
  icon: string;
  /** Shown with a gold edge in the book. */
  rare?: boolean;
}

export const STAMPS: StampDef[] = [
  { id: 'harvest-potato', title: 'First Spuds', hint: 'Harvest Space Potatoes', icon: '🥔' },
  { id: 'harvest-lettuce', title: 'Leafy Greens', hint: 'Harvest Grow Light Lettuce', icon: '🥬' },
  { id: 'harvest-strawberry', title: 'Berry Nice', hint: 'Harvest Moon Strawberries', icon: '🍓' },
  { id: 'harvest-pumpkin', title: 'Pumpkin Glow', hint: 'Harvest Starlight Pumpkins', icon: '🎃' },
  { id: 'build-solar', title: 'Here Comes the Sun', hint: 'Build a Solar Farm', icon: '☀️' },
  { id: 'build-greenhouse', title: 'Green Thumb', hint: 'Build a second Greenhouse', icon: '🌱' },
  { id: 'build-galley', title: 'Diner Time', hint: 'Build the Galley', icon: '🍳' },
  { id: 'upgrade-any', title: 'Shiny and New', hint: 'Upgrade any module', icon: '🔧' },
  { id: 'max-level', title: 'Top of the Line', hint: 'Get a module to level 5', icon: '🏆' },
  { id: 'rocket-landed', title: 'Special Delivery', hint: 'Unload your first rocket', icon: '🚀' },
  { id: 'liftoff-smooth', title: 'Smooth Operator', hint: 'Fly a near perfect Liftoff', icon: '🎯' },
  { id: 'real-launch', title: 'Watching the Skies', hint: 'Catch a real rocket launch', icon: '📡' },
  { id: 'meal-cooked', title: 'Chef of the Moon', hint: 'Cook a meal in the Galley', icon: '🍽️' },
  { id: 'all-cheery', title: 'Happy Crew', hint: 'Get all three crew Cheery at once', icon: '😊' },
  { id: 'rockets-10', title: 'Frequent Flyer', hint: 'Land 10 rockets', icon: '🛰️' },
  { id: 'order-first', title: 'Special Order', hint: 'Fill an order from Earth', icon: '📦' },
  { id: 'orders-10', title: 'Earth’s Favorite', hint: 'Fill 10 orders from Earth', icon: '🌎' },
  { id: 'mail-first', title: 'You’ve Got Mail', hint: 'Open a letter from Earth', icon: '💌' },
  { id: 'level-5', title: 'Growing Town', hint: 'Reach colony level 5', icon: '🏡' },
  { id: 'level-10', title: 'Moon Metropolis', hint: 'Reach colony level 10', icon: '🌆' },
  { id: 'need-first', title: 'A Little Kindness', hint: 'Help a crew member with something they need', icon: '💝' },
  { id: 'needs-10', title: 'Crew’s Best Friend', hint: 'Help the crew 10 times', icon: '🫶' },
  { id: 'merge-2', title: 'Better Together', hint: 'Merge two modules into one wide one', icon: '🤝' },
  { id: 'merge-3', title: 'Wide Load', hint: 'Make a module three tiles wide', icon: '↔️' },
  { id: 'tier-3', title: 'Gold Standard', hint: 'Get a module to tier 3 (level 7)', icon: '🥇' },
  { id: 'rocket-full', title: 'Packed to the Fins', hint: 'Send a rocket home with every slot loaded', icon: '🧳' },
  // Collector series: one every few orders on any board.
  ...[
    ['Air Mail', '✉️'],
    ['Lunar Post', '📮'],
    ['Crater Express', '🚚'],
    ['Star Parcel', '⭐'],
    ['Orbit Delivery', '🪐'],
    ['Comet Courier', '☄️'],
    ['Moonbeam Mail', '🌙'],
    ['Earthrise Edition', '🌍'],
    ['Silver Rocket', '🚀'],
    ['Golden Fins', '🏅'],
    ['Tranquility Post', '🕊️'],
    ['Big Dipper', '🥄'],
  ].map(([title, icon], i) => ({ id: `post-${i + 1}`, title, hint: `Fill ${(i + 1) * 5} orders on any board`, icon })),
  // Rare stamps from finishing a Grand Shipment.
  ...[
    ['Grand Voyage', '🎁'],
    ['Silver Shipment', '🥈'],
    ['Golden Shipment', '🥇'],
    ['Diamond Delivery', '💎'],
    ['Royal Rocket', '👑'],
    ['Starlight Cargo', '✨'],
    ['Aurora Freight', '🌈'],
    ['Legend of the Lanes', '🏆'],
  ].map(([title, icon], i) => ({ id: `grand-${i + 1}`, title, hint: i === 0 ? 'Finish a Grand Shipment' : `Finish ${i + 1} Grand Shipments`, icon, rare: true })),
];

export const COLLECTOR_STAMPS = Array.from({ length: 12 }, (_, i) => `post-${i + 1}`);
export const GRAND_STAMPS = Array.from({ length: 8 }, (_, i) => `grand-${i + 1}`);
