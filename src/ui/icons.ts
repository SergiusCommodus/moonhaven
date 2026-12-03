/**
 * Astro style icons: two tone on a 24 by 24 grid, a soft fill plus a rounded outline,
 * drawn in one color (currentColor). Names from the Astro kit are kept where they fit
 * (rocket, crew, telescope, camera, star, flag, home, book, heart, music, radio...).
 * The Moon ones (greenhouse, crop, ice, solar, rover, crater...) are new, same style.
 * No emoji anywhere: every picture in the game comes from this file.
 */

const C = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

/** A gear outline with `n` teeth. */
function gear(n: number, r1: number, r2: number): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 4; i++) {
    const a = (i / (n * 4)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 4 < 2 ? r2 : r1;
    pts.push(`${(12 + Math.cos(a) * r).toFixed(2)} ${(12 + Math.sin(a) * r).toFixed(2)}`);
  }
  return `M${pts.join('L')}z`;
}

export const PATHS = {
  // ---- From the Astro kit (same shapes as astro-app src/components/Icon.tsx) ----
  orbit: C(12, 12, 3.2) + 'M3.2 14.6c-1-2.4 2.6-6.2 8-8.4s10-2 11 .4-2.6 6.2-8 8.4-10 2-11-.4z',
  user: C(12, 8.5, 3.8) + 'M4.5 20c1.4-3.6 4.2-5.4 7.5-5.4s6.1 1.8 7.5 5.4',
  friends: C(9, 8, 3.3) + 'M3 20v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1M16 4.6a3.3 3.3 0 0 1 0 6.6M21 20v-1a4 4 0 0 0-3-3.9',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  back: 'M15 5l-7 7 7 7',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9l-5.3 2.8 1.1-5.9-4.3-4.1 5.9-.8z',
  tag: 'M4 5v6.5l9 9 7.5-7.5-9-9H4zM8 9h.01',
  home: 'M4 11 12 4l8 7v8.5a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19.5z',
  book: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 7.5h6',
  bolt: 'M13 3 4.5 13.5H12L11 21l8.5-10.5H12z',
  music: 'M9 18V5l11-2v13' + C(6, 18, 3) + C(17, 16, 3),
  radio: 'M4 9h16a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM6 9l10-5M14 14h5M14 17h5' + C(8.5, 15, 2.5),
  dinner: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 1.5-3 4-3 7h3M17 3v18',
  coffee: 'M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5c0 1 1 1.5 1 2.5M12 3.5c0 1 1 1.5 1 2.5',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 3v3M17.5 4.5h3M5 17v3M3.5 18.5h3',
  flag: 'M5 21V4M5 4h11l-2 3.5L16 11H5',
  pin: 'M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21zM9.5 9.5a2.5 2.5 0 1 0 5.0 0a2.5 2.5 0 1 0 -5.0 0',
  clock: 'M4.5 13a7.5 7.5 0 1 0 15.0 0a7.5 7.5 0 1 0 -15.0 0M12 9.5V13l2.5 1.8M5 3 2.5 5.5M19 3l2.5 2.5',
  cake: 'M4 21h16M5 21v-7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7M5 16c2 1.5 3.5 1.5 5 0s3.5-1.5 5 0 3 1.5 4 0M12 12V8M12 5.8c.8-.7.8-1.8 0-2.6-.8.8-.8 1.9 0 2.6z',
  drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  image: 'M5 4.5h14A1.5 1.5 0 0 1 20.5 6v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18V6A1.5 1.5 0 0 1 5 4.5zM3.5 16l5-5 4 4 2.5-2.5 5.5 5' + C(15.5, 9, 1.6),
  download: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14',
  play: 'M8.5 5.8v12.4a.8.8 0 0 0 1.2.7l9.8-6.2a.8.8 0 0 0 0-1.4L9.7 5.1a.8.8 0 0 0-1.2.7z',
  heart: 'M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z',
  soundOn: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
  soundOff: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5',
  rocket: 'M12 2.5c3.2 2.2 4.8 5.8 4.6 10L14.5 16h-5l-2.1-3.5C7.2 8.3 8.8 4.7 12 2.5zM9.5 16l-1.8 4.2L12 18.6l4.3 1.6-1.8-4.2' + C(12, 9, 1.6),
  crew: C(12, 12, 3) + C(4.6, 9.2, 1.7) + C(19.4, 14.8, 1.7) + C(16.2, 5, 1.3) + 'M3.2 13.8c1.8 3.8 8.5 4.6 14.2 1.7M20.8 10.2c-1.6-3.3-6.5-4.4-11.6-2.9',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  camera: 'M4 7.5h3l1.8-2.5h6.4L17 7.5h3a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5z' + C(12, 13, 3.6),
  signal: C(12, 12, 1.6) + 'M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7M5.7 18.3a9 9 0 0 1 0-12.6M18.3 5.7a9 9 0 0 1 0 12.6',
  telescope: 'M3.5 13.5l12-6 2 4-12 6zM15.5 7.5l3-1.5 2 4-3 1.5M9.5 16l-2.5 5M11 15.3l2.5 5.7M4.5 15.5l1 2',
  shield: 'M12 3 5 6v5.5c0 4.4 3 8.2 7 9.5 4-1.3 7-5.1 7-9.5V6z',
  receipt: 'M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21zM9 7.5h6M9 11h6M9 14.5h3.5' + C(15.5, 15.5, 1),
  // ---- Game icons, drawn new in the same style ----
  credits: C(12, 12, 8.5) + 'M15 9.2a3.8 3.8 0 1 0 0 5.6',
  parts: 'M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z' + C(12, 12, 3),
  settings: gear(8, 6.6, 9) + C(12, 12, 2.8),
  pantry: 'M3.5 10h17l-1.8 9a1.5 1.5 0 0 1-1.5 1.2H6.8A1.5 1.5 0 0 1 5.3 19zM8 10l3-6M16 10l-3-6M9 13.5v4M12 13.5v4M15 13.5v4',
  build: 'M3.5 18a8.5 8.5 0 0 1 17 0zM2.5 18h19M12 9.5V6M9.5 18v-2.5a2.5 2.5 0 0 1 5 0V18',
  orders: 'M7 4.5h10a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2zM9.5 3h5v3h-5zM8.5 11l1.5 1.5 2.5-2.5M8.5 16l1.5 1.5 2.5-2.5M14.5 11.5h2M14.5 16.5h2',
  postcard: 'M4 5.5h16A1.5 1.5 0 0 1 21.5 7v10a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 17V7A1.5 1.5 0 0 1 4 5.5zM12 8v8M14.5 13h4M14.5 15.5h4M15.5 8h3v2.5h-3zM5 9.5h4.5M5 12h4.5',
  mail: 'M4 6h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 18H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 6zM3 7l9 6.5L21 7',
  swap: 'M4 9h13l-3.5-3.5M20 15H7l3.5 3.5',
  help: C(12, 12, 9) + 'M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.4M12 16.8h.01',
  gift: 'M4 9.5h16v3H4zM5.5 12.5h13V20a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1zM12 9.5V21M12 9.5C10 5.5 6.5 6 7.5 8.2c.4.9 2.4 1.3 4.5 1.3M12 9.5c2-4 5.5-3.5 4.5-1.3-.4.9-2.4 1.3-4.5 1.3',
  rover: 'M3.5 14.5v-4A1.5 1.5 0 0 1 5 9h8.5l3 3H19a1.5 1.5 0 0 1 1.5 1.5v1zM14 9V5.5' + C(14, 4.5, 1) + C(7, 17, 2.3) + C(17, 17, 2.3),
  target: C(12, 12, 8.5) + C(12, 12, 4.5) + 'M12 12l6.5-6.5M16 4.5l2.5 1 1 2.5',
  greenhouse: 'M3.5 20v-8a8.5 8.5 0 0 1 17 0v8zM2.5 20h19M12 20v-5M12 15c0-2.5-1.8-4-4.2-4 0 2.4 1.8 4 4.2 4zM12 13.5c0-2.2 1.5-3.6 3.8-3.6 0 2.2-1.5 3.6-3.8 3.6z',
  crop: 'M12 21v-8M12 13c0-4-3-6.5-7-6.5 0 4 3 6.5 7 6.5zM12 11c0-3.5 2.5-6 6.5-6 0 3.5-2.5 6-6.5 6zM7 21h10',
  solar: 'M3 15l3-9h12l3 9zM4.5 10.5h15M10 6l-1 9M14 6l1 9M12 15v5M8.5 20h7',
  ice: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M10 4.5 12 6l2-1.5M10 19.5l2-1.5 2 1.5M4.5 10.3l2.3-.8-.5-2.4M19.5 13.7l-2.3.8.5 2.4M4.5 13.7l2.3.8-.5 2.4M19.5 10.3l-2.3-.8.5-2.4',
  crater: 'M2.5 15.5c0-2.5 4.3-4.5 9.5-4.5s9.5 2 9.5 4.5S17.2 20 12 20s-9.5-2-9.5-4.5zM6.5 15.5c0-1.2 2.5-2.2 5.5-2.2s5.5 1 5.5 2.2M8 7l1.5 2M16.5 6l-1 2.5M12 4v3',
  moon: 'M19 14.5A8 8 0 1 1 9.5 5a6.5 6.5 0 0 0 9.5 9.5z',
  earth: C(12, 12, 8.5) + 'M3.5 12h17M12 3.5c2.5 2.4 3.6 5.2 3.6 8.5s-1.1 6.1-3.6 8.5c-2.5-2.4-3.6-5.2-3.6-8.5S9.5 5.9 12 3.5z',
  potato: 'M5 12.5c0-4 3.6-6.5 7.6-6.5 4.4 0 6.9 2.8 6.9 6 0 4-3.4 6.5-7.6 6.5-4 0-6.9-2-6.9-6zM9.5 11h.01M13.5 14.5h.01M15.5 10.5h.01',
  lettuce: 'M4 13a8 8 0 0 0 16 0c0-3-2-5-4-5.5C15 5 13.5 4 12 4S9 5 8 7.5C6 8 4 10 4 13zM12 9v11M8.5 12.5 12 15l3.5-2.5',
  strawberry: 'M4.5 10c0 5 3.8 10 7.5 11 3.7-1 7.5-6 7.5-11 0-1.6-3-2.6-7.5-2.6S4.5 8.4 4.5 10zM8 7.5 12 4l4 3.5M12 4V2.5M9.5 12h.01M14.5 12h.01M12 15.5h.01',
  pumpkin: 'M12 7.5c-5 0-8.5 2.8-8.5 6.5S7 20.5 12 20.5s8.5-2.8 8.5-6.5S17 7.5 12 7.5zM12 7.5c-2 0-3.2 3-3.2 6.5s1.2 6.5 3.2 6.5 3.2-3 3.2-6.5-1.2-6.5-3.2-6.5zM12 7.5v-3l2-1',
  fries: 'M5 10.5h14l-1.6 10a1.4 1.4 0 0 1-1.4 1.2H8a1.4 1.4 0 0 1-1.4-1.2zM7.5 10.5V4l2 .4v6.1M11 10.5V3l2 .3v7.2M14.5 10.5V4.4l2-.4v6.5',
  salad: 'M3 12.5h18a9 9 0 0 1-18 0zM7 12.5a3 3 0 0 1 5-2.5 3 3 0 0 1 5 2.5',
  shortcake: 'M4 21h16M5 21v-7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7M5 16c2 1.5 3.5 1.5 5 0s3.5-1.5 5 0 3 1.5 4 0M12 12V9.5M10 7.5c0-1.4.9-2.5 2-2.5s2 1.1 2 2.5-.9 2-2 2-2-.6-2-2z',
  pie: 'M2.5 14h19M3.5 14c0 3.5 3.8 5.5 8.5 5.5s8.5-2 8.5-5.5M4 14c.5-3.6 3.8-6 8-6s7.5 2.4 8 6M9 11l1 1.5M14 10.5l-.5 1.8',
  trophy: 'M7.5 4h9v5a4.5 4.5 0 0 1-9 0zM7.5 6h-3a3 3 0 0 0 3 4M16.5 6h3a3 3 0 0 1-3 4M12 13.5V17M8.5 20.5h7l-1-3.5h-5z',
  wrench: 'M14.5 4a4.5 4.5 0 0 0-4.1 6.2L4 16.6a2 2 0 0 0 2.9 2.9l6.4-6.4A4.5 4.5 0 0 0 19.6 9l-2.8 2.8-2.9-.7-.7-2.9L16 5.4A4.5 4.5 0 0 0 14.5 4z',
  compass: C(12, 12, 8.5) + 'M15.5 8.5l-2 5-5 2 2-5z',
  cat: 'M5 20v-9L4 5l4.5 3h7L20 5l-1 6v9zM9.5 13h.01M14.5 13h.01M11 16h2',
  hat: 'M8 4h8v11H8zM3.5 15h17v2.5h-17zM8 11.5h8',
  moonface: C(12, 14, 7) + 'M9.5 13h.01M14.5 13h.01M9.5 16.2c1.4 1 3.6 1 5 0M6.5 7h11M9 7V2.5h6V7',
  tree: 'M12 3l5 6.5h-2.5l4 5.5h-3l3.5 4.5H5L8.5 15h-3l4-5.5H7zM12 19.5V22',
  snowman: C(12, 7, 3.2) + C(12, 15.5, 5.2) + 'M12 13.5h.01M12 16.5h.01',
  gem: 'M7 4h10l4 5.5-9 11-9-11zM3 9.5h18M9.5 4 8 9.5l4 11 4-11L14.5 4',
  fish: 'M3 12c3-4.5 9-5.5 13.5-2L21 7v10l-4.5-3C12 17.5 6 16.5 3 12zM8 11h.01',
  cactus: 'M10 21V6a2 2 0 0 1 4 0v15M10 13H7.5A1.5 1.5 0 0 1 6 11.5V9M14 11h2.5A1.5 1.5 0 0 0 18 9.5V7M7 21h10',
  rock: 'M4 17.5 6 9.5l5-4 6 1.5 3 6-2 5.5H5.5zM9.5 12.5h.01M14 12.5h.01M10 15.5c1.3 1 2.7 1 4 0',
  meteor: C(15, 15, 4.5) + 'M3 3l8 8M7.5 3l5 5M3 7.5l5 5',
  shell: 'M12 20c-5 0-8.5-3-8.5-7 0-5.5 4-9 8.5-9s8.5 3.5 8.5 9c0 4-3.5 7-8.5 7zM12 20V8M8 19 7 10M16 19l1-9',
  basket: 'M3 12h18l-2 8H5zM5 12a7 4 0 0 1 14 0M9 15v2.5M15 15v2.5',
  bulb: 'M9 17.5h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.7.6-1 1.4-1 2.3v.7h-5v-.7c0-.9-.3-1.7-1-2.3z',
  disco: C(12, 13.5, 7) + 'M12 3v3.5M5 13.5h14M12 6.5c-2 2-3 4.4-3 7s1 5 3 7M12 6.5c2 2 3 4.4 3 7s-1 5-3 7',
  bow: 'M12 12 4 7.5v9zM12 12l8-4.5v9zM12 12l-3 8M12 12l3 8' + C(12, 12, 1.5),
  bird: 'M8 21v-6M8 15c-3 0-4.5-2-4.5-4.5S5.5 6 9 6c2 0 3 1.2 3.5 3L20 7.5l-5 4c-1 2.5-3.5 3.5-7 3.5z',
  lamp: 'M9.5 3h5l2.5 14h-10zM7 17h10l1 4H6zM11 8c1 1 2 1 2 3s-1 2-1 3',
  dice: 'M6 3.5h12A2.5 2.5 0 0 1 20.5 6v12a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
  box: 'M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5zM3.5 7.5 12 12l8.5-4.5M12 12v9M7.7 5.2l8.5 4.6',
  crown: 'M3.5 8l4.5 4 4-7 4 7 4.5-4-2 11h-13zM5.5 19h13',
  medal: C(12, 15, 5) + 'M8.5 3h7l-2 7.3h-3z',
  rainbow: 'M3 18a9 9 0 0 1 18 0M6.5 18a5.5 5.5 0 0 1 11 0M10 18a2 2 0 0 1 4 0',
  satellite: 'M8.5 15.5l7-7M3 8l3-3 4 4-3 3zM14 15l3-3 4 4-3 3zM15.5 5.5a3 3 0 0 1 3 3M15.5 2.5a6 6 0 0 1 6 6',
  smile: C(12, 12, 8.5) + 'M8.5 14c1.8 2 5.2 2 7 0M9 9.5h.01M15 9.5h.01',
  merge: 'M3.5 12H10M10 12 7 9M10 12l-3 3M20.5 12H14M14 12l3-3M14 12l3 3',
  suitcase: 'M4 8h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 8zM9 8V5.5h6V8M2.5 13h19',
  map: 'M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20zM9 4v13.5M15 6.5V20',
  done: C(12, 12, 8.5) + 'M8 12.5l2.8 2.8L16 10',
  city: 'M3.5 20.5V10l5-3v13.5M8.5 20.5V4h7v16.5M15.5 20.5V9h5v11.5M2.5 20.5h19M11 7.5h2M11 11h2M11 14.5h2',
  door: 'M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21M4 21h16M14.5 12h.01',
  wheel: C(12, 12, 8.5) + C(12, 12, 3) + 'M12 3.5V9M12 15v5.5M3.5 12H9M15 12h5.5',
  broom: 'M15 3l-3.5 8.5M7.5 11.5h8l2 9.5H5.5zM9.5 15v3M12 15v3M14.5 15v3',
  hand: 'M7 11V6.5a1.5 1.5 0 0 1 3 0V11M10 10V5a1.5 1.5 0 0 1 3 0v5M13 10V6a1.5 1.5 0 0 1 3 0v6M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-2.7L3.5 14a1.5 1.5 0 0 1 2.5-1.7L7 14',
  ring: 'M3.2 14.6c-1-2.4 2.6-6.2 8-8.4s10-2 11 .4-2.6 6.2-8 8.4-10 2-11-.4z',
  palette: 'M12 3.5a8.5 8.5 0 0 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.2-1.6-1.2-2.8 0-1 .8-1.6 1.8-1.6h2.3a3.8 3.8 0 0 0 3.8-3.8C20.5 6.6 16.7 3.5 12 3.5zM7.5 12h.01M9 8h.01M13.5 7h.01M17 10h.01',
} as const;

export type IconName = keyof typeof PATHS;

/** Line only icons (no fill), like the kit's line set. */
const LINE = new Set<string>(['plus', 'close', 'back', 'check', 'swap', 'clock', 'flag', 'link', 'download', 'ice', 'merge', 'rainbow', 'broom', 'signal', 'crop']);

/** Each icon's tint, as a theme token, so meaning stays clear (credits are gold, crops are green). */
const TINT: Partial<Record<IconName, string>> = {
  credits: 'amber', star: 'amber', trophy: 'amber', medal: 'amber', crown: 'amber', solar: 'amber', bulb: 'amber', lamp: 'amber',
  parts: 'cyan', moon: 'cyan', earth: 'cyan', ice: 'cyan', drop: 'cyan', fish: 'cyan', satellite: 'cyan', signal: 'cyan', ring: 'cyan',
  potato: 'free', lettuce: 'free', strawberry: 'danger', pumpkin: 'amber', crop: 'free', greenhouse: 'free', cactus: 'free', tree: 'free', done: 'free', check: 'free',
  heart: 'pink', gift: 'pink', bow: 'pink', bird: 'pink', smile: 'pink',
};

export function hasIcon(name: string): name is IconName {
  return Object.prototype.hasOwnProperty.call(PATHS, name);
}

/** The SVG markup for one icon, in currentColor. */
export function iconSvg(name: IconName, fill = 0.2): string {
  const d = PATHS[name];
  const f = LINE.has(name) ? '' : `<path d="${d}" fill="currentColor" fill-opacity="${fill}"/>`;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${f}<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export function tintOf(name: IconName): string {
  return TINT[name] ?? 'accent';
}
