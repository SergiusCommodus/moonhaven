/**
 * Astro Colony look test (preview.html): the same small 2D Moon base in three Astro looks,
 * side by side on a laptop and stacked on a phone. Each look runs on its own canvas; a look
 * that is off screen does not draw.
 */
import { astroMarkSvg } from '../ui/mark';
import { H, W, type Scene } from '../render2d/kit';
import { sceneA, sceneB, sceneC } from './scenes';

const LOOKS: { id: string; name: string; line: string; make: () => Scene }[] = [
  { id: 'A', name: 'Star System', line: 'The base under a violet sky, with Earth in the middle of Astro orbit rings and planets riding them. Buildings glow like Astro tiles.', make: sceneA },
  { id: 'B', name: 'Lit Tiles', line: 'A clean, flat map: every building is an Astro action tile glowing on the dark Nebula ground, joined by dashed orbit paths.', make: sceneB },
  { id: 'C', name: 'Retro Astro', line: '1950s chrome domes, a finned rocket and a beacon tower, lit only with Astro colors: violet sky, cyan lights, amber lamps.', make: sceneC },
];

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

const app = document.getElementById('app')!;
const head = el('header', 'top');
const mark = el('span', 'mark');
mark.innerHTML = astroMarkSvg(44);
const titles = el('div');
titles.append(el('h1', '', 'Astro Colony'), el('p', 'sub', 'Look test: the same small Moon base in three Astro looks.'));
head.append(mark, titles);

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let playing = !reduce;
const motion = el('button', 'motion', playing ? 'Pause motion' : 'Play motion');
motion.type = 'button';
motion.addEventListener('click', () => {
  playing = !playing;
  motion.textContent = playing ? 'Pause motion' : 'Play motion';
});
const bar = el('div', 'bar');
bar.append(el('span', 'hint', 'Watch each one for about 30 seconds: the rocket lifts off and lands again.'), motion);

const grid = el('main', 'grid');
interface View { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; scene: Scene; scale: number; seen: boolean; drawn: number }
const views: View[] = [];
for (const look of LOOKS) {
  const card = el('section', 'card');
  const cap = el('div', 'cap');
  cap.append(el('span', 'chip', look.id), el('h2', '', look.name));
  const wrap = el('div', 'stage');
  const canvas = el('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Look ${look.id}, ${look.name}: ${look.line}`);
  wrap.append(canvas);
  card.append(cap, wrap, el('p', 'line', look.line));
  grid.append(card);
  views.push({ canvas, ctx: canvas.getContext('2d')!, scene: look.make(), scale: 1, seen: true, drawn: 0 });
}

const foot = el('footer', 'foot');
foot.innerHTML = 'What to do next: <b>Pick A, B or C.</b>';
app.append(head, bar, grid, foot);

const size = (v: View) => {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cssW = v.canvas.parentElement!.clientWidth;
  v.canvas.width = Math.round(cssW * dpr);
  v.canvas.height = Math.round(((cssW * H) / W) * dpr);
  v.scale = (cssW / W) * dpr;
  v.drawn = 0;
};
const ro = new ResizeObserver(() => views.forEach(size));
views.forEach((v) => ro.observe(v.canvas.parentElement!));
const io = new IntersectionObserver((list) => {
  for (const e of list) {
    const v = views.find((x) => x.canvas === e.target);
    if (v) v.seen = e.isIntersecting;
  }
});
views.forEach((v) => io.observe(v.canvas));

let clock = 4;
let last = performance.now();
const frame = (now: number) => {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (playing) clock += dt;
  for (const v of views) {
    if (!v.seen || !v.canvas.width) continue;
    if (playing ? now - v.drawn < 30 : v.drawn) continue;
    v.ctx.setTransform(v.scale, 0, 0, v.scale, 0, 0);
    v.scene(v.ctx, clock);
    v.drawn = now || 1;
  }
  requestAnimationFrame(frame);
};
motion.addEventListener('click', () => views.forEach((v) => (v.drawn = 0)));
requestAnimationFrame(frame);
