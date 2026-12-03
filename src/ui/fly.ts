import { tintOf } from './icons';
import { iconHtml, type IconName } from './dom';

const reduced = () => document.documentElement.classList.contains('reduced');

/**
 * Little icons that fly from a spot on the base up to a counter in the top bar,
 * then give the counter a happy bump. Purely for show; the numbers are already updated.
 */
export function flyTo(root: HTMLElement, from: { x: number; y: number }, target: HTMLElement | null, name: IconName, count = 5, onArrive?: () => void) {
  if (!target) return;
  const r = target.getBoundingClientRect();
  const tx = r.left + Math.min(r.width / 2, 22);
  const ty = r.top + r.height / 2;
  const n = reduced() ? 1 : Math.max(1, Math.min(8, count));
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    el.className = `flyer t-${tintOf(name)}`;
    el.innerHTML = iconHtml(name);
    root.append(el);
    const sx = from.x + (Math.random() - 0.5) * 36;
    const sy = from.y + (Math.random() - 0.5) * 20;
    // A curve that bursts outward a little, then swoops to the counter.
    const mx = sx + (Math.random() - 0.5) * 90;
    const my = sy - 40 - Math.random() * 50;
    const delay = i * 55;
    const dur = reduced() ? 300 : 650 + Math.random() * 150;
    const kf: Keyframe[] = reduced()
      ? [
          { transform: `translate(${tx}px, ${ty}px) scale(1)`, opacity: 0 },
          { transform: `translate(${tx}px, ${ty}px) scale(1)`, opacity: 1, offset: 0.4 },
          { transform: `translate(${tx}px, ${ty}px) scale(1)`, opacity: 0 },
        ]
      : [
          { transform: `translate(${sx}px, ${sy}px) scale(0.3)`, opacity: 0 },
          { transform: `translate(${mx}px, ${my}px) scale(1.15)`, opacity: 1, offset: 0.3 },
          { transform: `translate(${tx}px, ${ty}px) scale(0.7)`, opacity: 1, offset: 0.95 },
          { transform: `translate(${tx}px, ${ty}px) scale(0.4)`, opacity: 0 },
        ];
    const anim = el.animate(kf, { duration: dur, delay, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both' });
    anim.onfinish = () => {
      el.remove();
      bump(target);
      if (i === 0) onArrive?.();
    };
  }
}

export function bump(el: HTMLElement | null) {
  if (!el) return;
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
}

/** Smoothly counts a number up or down to its new value. */
export class Counter {
  private shown: number;
  private target: number;
  private from = 0;
  private start = 0;
  private raf = 0;
  constructor(
    private el: HTMLElement,
    value: number,
    private fmt: (n: number) => string,
  ) {
    this.shown = this.target = value;
    el.textContent = fmt(value);
  }
  set(v: number) {
    if (v === this.target) return;
    this.from = this.shown;
    this.target = v;
    this.start = performance.now();
    if (reduced() || Math.abs(v - this.from) < 1) {
      this.shown = v;
      this.el.textContent = this.fmt(v);
      return;
    }
    cancelAnimationFrame(this.raf);
    const step = (t: number) => {
      const k = Math.min(1, (t - this.start) / 700);
      const e = 1 - Math.pow(1 - k, 3);
      this.shown = this.from + (this.target - this.from) * e;
      this.el.textContent = this.fmt(Math.round(this.shown));
      if (k < 1) this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
}
