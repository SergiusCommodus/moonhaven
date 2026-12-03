/**
 * Small effects: dust, sparkles, leaves, confetti, rings and ribbon pieces. They live in world
 * spots (col, row and a height in tiles) so they stay put when the camera pans or zooms.
 */
import { N, TAU, disc, glow, rgba, type C2 } from './kit';

type Kind = 'puff' | 'spark' | 'leaf' | 'confetti' | 'ring' | 'ribbon' | 'steam';
interface P {
  kind: Kind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  g: number;
  life: number;
  age: number;
  size: number;
  grow: number;
  color: string;
  rot: number;
  vr: number;
  alpha: number;
}

const CONFETTI = ['#B9A8FF', '#7C5CFF', '#3FD0F0', '#3FD99A', '#F2C15A', '#F07FB0'];

export class Fx {
  reduced = false;
  private ps: P[] = [];

  private add(p: Partial<P> & { kind: Kind; x: number; y: number }) {
    if (this.ps.length > 420) return;
    this.ps.push({ z: 0, vx: 0, vy: 0, vz: 0, g: 0, life: 1, age: 0, size: 0.1, grow: 1, color: N.ink, rot: 0, vr: 0, alpha: 1, ...p });
  }

  clear() {
    this.ps = [];
  }

  get busy() {
    return this.ps.length > 0;
  }

  dust(x: number, y: number, n = 12, spread = 0.6, color: string = N.muted) {
    const count = this.reduced ? Math.ceil(n / 3) : n;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + Math.random() * 0.4;
      const sp = spread * (0.6 + Math.random() * 0.6);
      this.add({ kind: 'puff', x, y, z: 0.02, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz: 0.15 + Math.random() * 0.2, g: -0.2, life: 0.9 + Math.random() * 0.6, size: 0.07 + Math.random() * 0.06, grow: 2.6, color, alpha: 0.45 });
    }
  }

  /** One tiny footstep puff. */
  step(x: number, y: number) {
    if (this.reduced) return;
    this.add({ kind: 'puff', x, y, z: 0.01, vx: (Math.random() - 0.5) * 0.1, vz: 0.05, life: 0.6, size: 0.025, grow: 2, color: N.muted, alpha: 0.25 });
  }

  sparkle(x: number, y: number, z: number, n = 14, colors: string[] = [N.amber, '#FFFFFF', N.accent]) {
    const count = this.reduced ? Math.ceil(n / 3) : n;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const sp = 0.4 + Math.random() * 0.9;
      this.add({ kind: 'spark', x, y, z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.4, vz: 0.6 + Math.random() * 1.1, g: 2.2, life: 0.6 + Math.random() * 0.5, size: 0.05 + Math.random() * 0.05, grow: 0.2, color: colors[i % colors.length], rot: Math.random() * TAU, vr: 6 });
    }
  }

  leaves(x: number, y: number, colors: string[]) {
    for (let i = 0; i < (this.reduced ? 3 : 10); i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      this.add({ kind: 'leaf', x, y, z: 0.3, vx: Math.cos(a) * 0.7, vy: 0, vz: 0.8 + Math.random() * 0.8, g: 2.4, life: 0.7 + Math.random() * 0.4, size: 0.07, grow: 0.6, color: colors[i % colors.length], rot: Math.random() * TAU, vr: 7 });
    }
  }

  confetti(x: number, y: number, z: number, n = 50) {
    for (let i = 0; i < (this.reduced ? 12 : n); i++) {
      const a = Math.random() * TAU;
      const sp = 0.3 + Math.random() * 1.6;
      this.add({ kind: 'confetti', x, y, z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.4, vz: 1 + Math.random() * 2, g: 2.6, life: 1.4 + Math.random() * 0.8, size: 0.05 + Math.random() * 0.04, grow: 1, color: CONFETTI[i % CONFETTI.length], rot: Math.random() * TAU, vr: 9 * (Math.random() - 0.5) });
    }
  }

  ring(x: number, y: number, size = 1.3, color: string = N.accent) {
    this.add({ kind: 'ring', x, y, life: 0.8, size: size * 0.3, grow: 3.3, color, alpha: 0.9 });
  }

  steam(x: number, y: number, z: number) {
    if (this.reduced) return;
    this.add({ kind: 'steam', x: x + (Math.random() - 0.5) * 0.05, y, z, vz: 0.35, vx: 0.04, g: 0, life: 1.6, size: 0.05, grow: 3, color: N.muted, alpha: 0.35 });
  }

  /** The two halves of a cut ribbon, falling away. */
  ribbon(x: number, y: number, z: number) {
    for (const sd of [-1, 1]) this.add({ kind: 'ribbon', x: x + sd * 0.25, y, z, vx: sd * 0.5, vz: 0.6, g: 2.4, life: 1.4, size: 0.5, grow: 1, color: N.violet, rot: 0, vr: sd * 2.6 });
  }

  update(dt: number) {
    for (const p of this.ps) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vz -= p.g * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.rot += p.vr * dt;
      p.vx *= 1 - 1.4 * dt;
      p.vy *= 1 - 1.4 * dt;
    }
    this.ps = this.ps.filter((p) => p.age < p.life);
  }

  draw(ctx: C2, proj: (x: number, y: number) => { X: number; Y: number }, zoom: number) {
    for (const p of this.ps) {
      const k = p.age / p.life;
      const sc = p.size * zoom * (1 + (p.grow - 1) * k);
      const q = proj(p.x, p.y);
      const X = q.X;
      const Y = q.Y - p.z * zoom;
      const a = p.alpha * (1 - k);
      if (p.kind === 'puff' || p.kind === 'steam') {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        disc(ctx, X, Y, sc);
        ctx.fill();
      } else if (p.kind === 'spark') {
        glow(ctx, X, Y, sc * 3, sc * 3, p.color, a * 0.6);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(X, Y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.moveTo(0, -sc);
        ctx.lineTo(sc * 0.25, -sc * 0.25);
        ctx.lineTo(sc, 0);
        ctx.lineTo(sc * 0.25, sc * 0.25);
        ctx.lineTo(0, sc);
        ctx.lineTo(-sc * 0.25, sc * 0.25);
        ctx.lineTo(-sc, 0);
        ctx.lineTo(-sc * 0.25, -sc * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'leaf' || p.kind === 'confetti') {
        ctx.globalAlpha = Math.min(1, (1 - k) * 2);
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(X, Y);
        ctx.rotate(p.rot);
        if (p.kind === 'leaf') {
          ctx.beginPath();
          ctx.ellipse(0, 0, sc, sc * 0.45, 0, 0, TAU);
          ctx.fill();
        } else ctx.fillRect(-sc / 2, -sc / 4, sc, sc / 2);
        ctx.restore();
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(X, Y, sc, sc * 0.36, 0, 0, TAU);
        ctx.stroke();
      } else if (p.kind === 'ribbon') {
        ctx.globalAlpha = Math.min(1, (1 - k) * 2);
        ctx.save();
        ctx.translate(X, Y);
        ctx.rotate(p.rot);
        const g = ctx.createLinearGradient(-sc / 2, 0, sc / 2, 0);
        g.addColorStop(0, '#9B7CFF');
        g.addColorStop(1, '#5636D6');
        ctx.fillStyle = g;
        ctx.fillRect(-sc / 2, -sc * 0.08, sc, sc * 0.16);
        ctx.strokeStyle = rgba('#FFFFFF', 0.3);
        ctx.lineWidth = 1;
        ctx.strokeRect(-sc / 2, -sc * 0.08, sc, sc * 0.16);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
}
