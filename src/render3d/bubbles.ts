import * as THREE from 'three';

/** Little speech-bubble icons that float over buildings (ripe crops, coins, meals, crates). */

const CROP: Record<string, string> = { potato: '#C9955A', lettuce: '#6FD36B', strawberry: '#E8475F', pumpkin: '#F08A24' };
const cache = new Map<string, THREE.SpriteMaterial>();

function draw(kind: string): HTMLCanvasElement {
  const S = 160;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const c = cv.getContext('2d')!;
  const cx = S / 2;
  const cy = 68;
  const R = 54;
  // Soft shadow, bubble and tail
  c.fillStyle = 'rgba(11,10,31,0.3)';
  c.beginPath();
  c.arc(cx, cy + 6, R, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#FFF4E0';
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.moveTo(cx - 16, cy + R - 6);
  c.lineTo(cx, cy + R + 22);
  c.lineTo(cx + 16, cy + R - 6);
  c.fill();
  c.lineWidth = 6;
  c.strokeStyle = '#D99A2B';
  c.beginPath();
  c.arc(cx, cy, R - 3, 0, Math.PI * 2);
  c.stroke();
  // Icon
  c.save();
  c.translate(cx, cy);
  if (kind === 'coin') {
    c.fillStyle = '#D99A2B';
    c.beginPath();
    c.arc(0, 0, 30, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#F6D27A';
    c.beginPath();
    c.arc(-3, -3, 24, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#B07A1C';
    c.font = 'bold 34px Righteous, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('¢', -2, 0);
  } else if (kind === 'crate') {
    c.fillStyle = '#9A6A4A';
    c.fillRect(-28, -24, 56, 48);
    c.fillStyle = '#D99A2B';
    c.fillRect(-28, -6, 56, 8);
    c.fillStyle = '#1FB8A0';
    c.fillRect(-5, -24, 10, 48);
    c.strokeStyle = '#5c3d2a';
    c.lineWidth = 3;
    c.strokeRect(-28, -24, 56, 48);
  } else if (kind === 'meal') {
    c.fillStyle = '#EAE7F5';
    c.beginPath();
    c.ellipse(0, 12, 34, 12, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#F2A65A';
    c.beginPath();
    c.arc(0, 4, 22, Math.PI, 0);
    c.fill();
    c.fillStyle = '#E8475F';
    c.beginPath();
    c.arc(0, -20, 7, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#FFF4E0';
    c.fillRect(-22, 2, 44, 5);
  } else if (kind === 'heart') {
    c.fillStyle = '#D2558E';
    c.beginPath();
    c.moveTo(0, 26);
    c.bezierCurveTo(-40, -2, -22, -36, 0, -14);
    c.bezierCurveTo(22, -36, 40, -2, 0, 26);
    c.fill();
  } else if (kind.startsWith('crop:')) {
    const crop = kind.slice(5);
    const col = CROP[crop] ?? '#6FD36B';
    c.fillStyle = '#2F9A58';
    c.beginPath();
    c.ellipse(-12, -24, 8, 16, -0.6, 0, Math.PI * 2);
    c.ellipse(12, -24, 8, 16, 0.6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = col;
    c.beginPath();
    if (crop === 'strawberry') {
      c.moveTo(-24, -10);
      c.quadraticCurveTo(0, -18, 24, -10);
      c.quadraticCurveTo(18, 22, 0, 30);
      c.quadraticCurveTo(-18, 22, -24, -10);
    } else if (crop === 'lettuce') {
      c.arc(0, 4, 26, 0, Math.PI * 2);
    } else c.ellipse(0, 4, 28, 22, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath();
    c.ellipse(-9, -3, 8, 5, -0.5, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  return cv;
}

export function bubbleMaterial(kind: string): THREE.SpriteMaterial {
  let m = cache.get(kind);
  if (!m) {
    const t = new THREE.CanvasTexture(draw(kind));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    m = new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, toneMapped: false, color: new THREE.Color(0.86, 0.86, 0.86) });
    cache.set(kind, m);
  }
  return m;
}

/** A progress bar sprite for buildings under construction. */
export class ProgressBar {
  readonly sprite: THREE.Sprite;
  private cv: HTMLCanvasElement;
  private tex: THREE.CanvasTexture;
  private last = -1;

  constructor() {
    this.cv = document.createElement('canvas');
    this.cv.width = 256;
    this.cv.height = 48;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, depthTest: false, depthWrite: false, transparent: true, toneMapped: false, color: new THREE.Color(0.86, 0.86, 0.86) }));
    this.sprite.scale.set(1.3, 0.245, 1);
    this.sprite.renderOrder = 20;
  }

  set(p: number) {
    const q = Math.round(Math.max(0, Math.min(1, p)) * 80);
    if (q === this.last) return;
    this.last = q;
    const c = this.cv.getContext('2d')!;
    c.clearRect(0, 0, 256, 48);
    c.fillStyle = 'rgba(11,10,31,0.75)';
    c.beginPath();
    c.roundRect(4, 8, 248, 32, 16);
    c.fill();
    c.fillStyle = '#1FB8A0';
    c.beginPath();
    c.roundRect(10, 14, Math.max(20, 236 * (q / 80)), 20, 10);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath();
    c.roundRect(14, 16, Math.max(12, 228 * (q / 80)), 6, 3);
    c.fill();
    c.strokeStyle = '#FFF4E0';
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(4, 8, 248, 32, 16);
    c.stroke();
    this.tex.needsUpdate = true;
  }

  dispose() {
    this.tex.dispose();
    this.sprite.material.dispose();
  }
}
