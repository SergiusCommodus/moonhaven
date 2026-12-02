/**
 * Flat effects drawn on top of the world, in screen pixels: confetti and
 * coin sparkles that line up with the buttons and counters.
 */
type Kind = 'star' | 'square' | 'dot';

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  drag: number;
  life: number;
  age: number;
  rot: number;
  spin: number;
  size: number;
  color: string;
  kind: Kind;
}

export class ScreenFx {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bits: Bit[] = [];
  private raf = 0;
  private last = 0;
  private dpr = 1;
  reduced = false;

  constructor(parent: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'screen-fx';
    parent.append(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;
  }

  resize(w: number, h: number) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
  }

  private add(x: number, y: number, o: { count: number; colors: string[]; speed: [number, number]; angle: [number, number]; gravity: number; drag: number; life: [number, number]; size: [number, number]; spin: number; kind: Kind }) {
    const count = this.reduced ? Math.min(4, o.count) : o.count;
    for (let i = 0; i < count; i++) {
      const a = o.angle[0] + Math.random() * (o.angle[1] - o.angle[0]);
      const sp = this.reduced ? 0 : o.speed[0] + Math.random() * (o.speed[1] - o.speed[0]);
      this.bits.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        g: this.reduced ? 0 : o.gravity,
        drag: o.drag,
        life: o.life[0] + Math.random() * (o.life[1] - o.life[0]),
        age: 0,
        rot: Math.random() * 6.28,
        spin: (Math.random() - 0.5) * o.spin * 2,
        size: o.size[0] + Math.random() * (o.size[1] - o.size[0]),
        color: o.colors[Math.floor(Math.random() * o.colors.length)],
        kind: o.kind,
      });
    }
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  sparkle(x: number, y: number, count = 12) {
    this.add(x, y, { count, colors: ['#D99A2B', '#F6D27A', '#FFF4E0'], speed: [60, 190], angle: [0, Math.PI * 2], gravity: 120, drag: 2.2, life: [0.5, 0.9], size: [8, 16], spin: 6, kind: 'star' });
  }

  confetti(x: number, y: number, count = 60) {
    this.add(x, y, { count, colors: ['#D99A2B', '#D2558E', '#1FB8A0', '#7C5CFF', '#FFF4E0'], speed: [180, 460], angle: [-Math.PI * 0.95, -Math.PI * 0.05], gravity: 560, drag: 1.2, life: [1.3, 2.1], size: [8, 13], spin: 10, kind: 'square' });
  }

  private loop = (ts: number) => {
    const dt = Math.min(0.05, (ts - this.last) / 1000);
    this.last = ts;
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.age += dt;
      const k = b.age / b.life;
      if (k >= 1) {
        this.bits.splice(i, 1);
        continue;
      }
      const d = Math.max(0, 1 - b.drag * dt);
      b.vx *= d;
      b.vy = b.vy * d + b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.spin * dt;
      c.globalAlpha = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
      c.fillStyle = b.color;
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.rot);
      const s = b.size * (b.kind === 'star' ? 1 - k * 0.8 : 1);
      if (b.kind === 'square') {
        // Paper flutter: squash one side as it turns.
        c.scale(1, Math.abs(Math.cos(b.rot * 1.7)) * 0.8 + 0.2);
        c.fillRect(-s / 2, -s * 0.3, s, s * 0.6);
      } else if (b.kind === 'star') {
        const m = s / 2;
        c.beginPath();
        c.moveTo(0, -m);
        c.quadraticCurveTo(0, 0, m, 0);
        c.quadraticCurveTo(0, 0, 0, m);
        c.quadraticCurveTo(0, 0, -m, 0);
        c.quadraticCurveTo(0, 0, 0, -m);
        c.fill();
      } else {
        c.beginPath();
        c.arc(0, 0, s / 2, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
    c.globalAlpha = 1;
    if (this.bits.length) this.raf = requestAnimationFrame(this.loop);
    else {
      this.raf = 0;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  };
}
