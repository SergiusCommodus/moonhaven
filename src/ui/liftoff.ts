import { engineHum, sfx } from '../audio/sound';
import { BALANCE } from '../config/balance';
import { h } from './dom';
import type { UI } from './App';

/**
 * Liftoff mini game. Hold to throttle up, let go to ease off.
 * Keep the needle in the green band. Time in the band = a faster trip.
 * Nobody can fail: the rocket is already on its way. Auto Launch is always one tap away.
 */
export function openLiftoff(ui: UI, done: (score: number) => void) {
  const cfg = BALANCE.rocket.liftoff;
  const easy = ui.store.state.stats.liftoffTries < cfg.easyTries;
  const band = easy ? cfg.bandEasy : cfg.bandNormal;
  const drift = easy ? cfg.driftEasy : cfg.driftNormal;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = h('canvas', { class: 'lift-canvas', 'aria-label': 'Liftoff gauge' }) as HTMLCanvasElement;
  const status = h('p', { class: 'lift-status' }, 'Hold the button to fire the engines. Keep the needle in the green.');
  const hold = h('button', { class: 'btn btn-hold' }, 'HOLD');
  const auto = h('button', { class: 'btn btn-ghost' }, 'Auto Launch');
  const box = h('div', { class: 'modal lift', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Liftoff' },
    h('h2', { class: 'modal-title' }, 'Liftoff!'),
    canvas,
    status,
    h('div', { class: 'lift-buttons' }, hold, auto),
  );
  const scrim = h('div', { class: 'modal-scrim' }, box);
  ui.root.append(scrim);
  ui.setModal(true);
  requestAnimationFrame(() => scrim.classList.add('open'));

  const ctx = canvas.getContext('2d')!;
  let W = 0;
  let H = 0;
  const fit = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width;
    H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  fit();

  let holding = false;
  let throttle = 0;
  let elapsed = -1.2; // short countdown before the engines light
  let inBand = 0;
  let finished = false;
  let raf = 0;
  let last = performance.now();
  const hum = engineHum();

  const down = (e: Event) => {
    e.preventDefault();
    holding = true;
    hold.classList.add('on');
  };
  const up = () => {
    holding = false;
    hold.classList.remove('on');
  };
  hold.addEventListener('pointerdown', down);
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  const key = (e: KeyboardEvent) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (e.type === 'keydown') down(e);
      else up();
    }
  };
  window.addEventListener('keydown', key);
  window.addEventListener('keyup', key);

  const close = (score: number) => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    hum.stop();
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    window.removeEventListener('keydown', key);
    window.removeEventListener('keyup', key);
    scrim.classList.remove('open');
    setTimeout(() => scrim.remove(), 250);
    ui.setModal(false);
    done(score);
  };

  auto.addEventListener('click', () => close(0));

  const center = (t: number) => 0.55 + drift * Math.sin(t * 1.1) + drift * 0.5 * Math.sin(t * 2.3 + 1);

  // Smoke and sparks for the plume, plus a fixed star field.
  type Puff = { x: number; y: number; vx: number; vy: number; r: number; life: number; age: number; hot: boolean };
  const puffs: Puff[] = [];
  const stars = Array.from({ length: 60 }, (_, i) => ({ x: ((i * 97.3) % 100) / 100, y: ((i * 57.7) % 100) / 100, s: 0.5 + ((i * 13) % 7) / 6, p: i }));
  let lastT = 0;

  const drawRocket = (rx: number, ry: number) => {
    ctx.save();
    ctx.translate(rx, ry);
    // Fins
    const fin = ctx.createLinearGradient(-24, 0, 24, 0);
    fin.addColorStop(0, '#9c2f58');
    fin.addColorStop(0.5, '#ef6c98');
    fin.addColorStop(1, '#8a2a4f');
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.moveTo(-9, -30);
    ctx.quadraticCurveTo(-26, -12, -24, 2);
    ctx.lineTo(-9, -6);
    ctx.closePath();
    ctx.moveTo(9, -30);
    ctx.quadraticCurveTo(26, -12, 24, 2);
    ctx.lineTo(9, -6);
    ctx.closePath();
    ctx.fill();
    // Bell
    const bell = ctx.createLinearGradient(-8, 0, 8, 0);
    bell.addColorStop(0, '#3a3550');
    bell.addColorStop(0.4, '#9a94b5');
    bell.addColorStop(1, '#2b2740');
    ctx.fillStyle = bell;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(6, -4);
    ctx.lineTo(9, 4);
    ctx.lineTo(-9, 4);
    ctx.closePath();
    ctx.fill();
    // Body: polished metal with a bright stripe of reflected sky
    const body = ctx.createLinearGradient(-13, 0, 13, 0);
    body.addColorStop(0, '#8d86a3');
    body.addColorStop(0.28, '#ffffff');
    body.addColorStop(0.42, '#e9e5f4');
    body.addColorStop(0.8, '#a59fbd');
    body.addColorStop(1, '#6f6889');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.bezierCurveTo(14, -66, 14, -36, 10, -4);
    ctx.lineTo(-10, -4);
    ctx.bezierCurveTo(-14, -36, -14, -66, 0, -82);
    ctx.fill();
    // Nose cone and band
    ctx.save();
    ctx.clip();
    const nose = ctx.createLinearGradient(-12, 0, 12, 0);
    nose.addColorStop(0, '#a3315f');
    nose.addColorStop(0.3, '#ff86ad');
    nose.addColorStop(1, '#8a2a4f');
    ctx.fillStyle = nose;
    ctx.fillRect(-14, -84, 28, 22);
    ctx.fillStyle = '#d99a2b';
    ctx.fillRect(-14, -63, 28, 3);
    ctx.fillRect(-14, -16, 28, 3);
    // Panel lines and tiny bolts
    ctx.fillStyle = 'rgba(60,50,90,0.35)';
    ctx.fillRect(-14, -36, 28, 1);
    for (let i = -8; i <= 8; i += 4) ctx.fillRect(i, -30, 1.2, 1.2);
    ctx.restore();
    // Porthole
    ctx.fillStyle = '#d99a2b';
    ctx.beginPath();
    ctx.arc(0, -48, 6.5, 0, Math.PI * 2);
    ctx.fill();
    const glass = ctx.createRadialGradient(-2, -50, 0.5, 0, -48, 5);
    glass.addColorStop(0, '#c9fff5');
    glass.addColorStop(0.4, '#2ec4b0');
    glass.addColorStop(1, '#0d5c57');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(0, -48, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const draw = (t: number) => {
    const dt = Math.max(0, Math.min(0.05, t - lastT));
    lastT = t;
    const rise = Math.max(0, elapsed) / cfg.durationSeconds;
    const climb = rise * rise * 0.6 + rise * 0.2;
    // Camera shake while the engines roar near the ground.
    const shake = reduced || elapsed <= 0 ? 0 : throttle * Math.max(0, 1 - rise * 2) * 2.2;
    ctx.save();
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    // Sky: dusk at the bottom, space above; it darkens as we climb.
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#05040f');
    g.addColorStop(Math.max(0.05, 0.55 - climb * 0.4), '#1b1240');
    g.addColorStop(Math.max(0.1, 0.85 - climb * 0.3), '#5a2a6e');
    g.addColorStop(1, '#f08a6a');
    ctx.fillStyle = g;
    ctx.fillRect(-4, -4, W + 8, H + 8);
    for (const s of stars) {
      const a = (0.35 + 0.35 * Math.sin(t * 2 + s.p)) * (1 - s.y * 0.7);
      ctx.fillStyle = `rgba(255,246,230,${reduced ? 0.5 : a})`;
      ctx.fillRect(s.x * W, s.y * H * 0.8, s.s, s.s);
    }
    // The curve of Earth sinks away as we rise.
    const groundY = H - 22 + climb * H * 0.9;
    const glow = ctx.createRadialGradient(W * 0.4, groundY + W * 1.6, W * 1.6, W * 0.4, groundY + W * 1.6, W * 1.75);
    glow.addColorStop(0, 'rgba(120,190,255,0.55)');
    glow.addColorStop(1, 'rgba(120,190,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-4, groundY - 60, W + 8, 120);
    ctx.fillStyle = '#2a6a5a';
    ctx.beginPath();
    ctx.arc(W * 0.4, groundY + W * 1.6, W * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f4f45';
    ctx.fillRect(-4, groundY + 8, W + 8, H);

    const rx = W * 0.36;
    const ry = H - 22 - Math.min(rise * 0.25, 0.25) * H * 0.4 - climb * 30;
    const fire = elapsed > 0 ? throttle : 0;
    // Fire light on the ground
    if (fire > 0.02 && groundY < H + 40) {
      const lit = ctx.createRadialGradient(rx, groundY, 2, rx, groundY, 110);
      lit.addColorStop(0, `rgba(255,190,110,${0.55 * fire})`);
      lit.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = lit;
      ctx.fillRect(rx - 120, groundY - 110, 240, 220);
    }
    // Gantry: a lattice tower with a swing arm, sinking with the ground
    const tx = rx - 50;
    const th = H * 0.5;
    const tb = groundY + 8;
    ctx.strokeStyle = '#a9a1c6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, tb);
    ctx.lineTo(tx, tb - th);
    ctx.moveTo(tx + 12, tb);
    ctx.lineTo(tx + 12, tb - th);
    for (let y = 0; y < th; y += 14) {
      ctx.moveTo(tx, tb - y);
      ctx.lineTo(tx + 12, tb - y - 14);
      ctx.moveTo(tx + 12, tb - y);
      ctx.lineTo(tx, tb - y - 14);
    }
    ctx.stroke();
    const arm = elapsed > -0.4 ? Math.min(1, (elapsed + 0.4) * 2) : 0;
    ctx.save();
    ctx.translate(tx + 12, tb - th * 0.7);
    ctx.rotate(-arm * 0.9);
    ctx.fillStyle = '#d99a2b';
    ctx.fillRect(0, -3, 30, 6);
    ctx.restore();
    ctx.fillStyle = '#ff4d6d';
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6);
    ctx.beginPath();
    ctx.arc(tx + 6, tb - th - 4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Plume: smoke billows at the pad, sparks in the fire
    if (!reduced && fire > 0.02) {
      const n = Math.ceil(fire * 3);
      for (let i = 0; i < n; i++) {
        const near = ry > groundY - 90;
        puffs.push({ x: rx + (Math.random() - 0.5) * 8, y: ry + 6, vx: (Math.random() - 0.5) * (near ? 140 : 30), vy: near ? 40 + Math.random() * 40 : 60 + Math.random() * 60, r: 6 + Math.random() * 6, life: 1.2 + Math.random() * 1.2, age: 0, hot: false });
      }
      puffs.push({ x: rx + (Math.random() - 0.5) * 4, y: ry + 8, vx: (Math.random() - 0.5) * 30, vy: 120 + Math.random() * 80, r: 1.6, life: 0.35, age: 0, hot: true });
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      if (p.age > p.life || puffs.length > 260) {
        puffs.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.97;
      p.vy *= 0.94;
      if (p.y > groundY) {
        p.y = groundY;
        p.vy = -Math.abs(p.vy) * 0.2;
        p.vx *= 1.04;
      }
      const k = p.age / p.life;
      if (p.hot) {
        ctx.fillStyle = `rgba(255,220,140,${1 - k})`;
        ctx.fillRect(p.x, p.y, p.r, p.r * 2);
      } else {
        const r = p.r * (1 + k * 2.4);
        ctx.fillStyle = `rgba(236,228,246,${0.42 * (1 - k)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Flame: layered, flickering
    if (fire > 0.02) {
      const fl = 20 + fire * 52 + (reduced ? 0 : Math.random() * 9);
      const outer = ctx.createLinearGradient(0, ry, 0, ry + fl);
      outer.addColorStop(0, '#ffd38a');
      outer.addColorStop(0.5, 'rgba(255,120,70,0.85)');
      outer.addColorStop(1, 'rgba(232,71,111,0)');
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.moveTo(rx - 10, ry + 2);
      ctx.quadraticCurveTo(rx - 7, ry + fl * 0.5, rx, ry + fl);
      ctx.quadraticCurveTo(rx + 7, ry + fl * 0.5, rx + 10, ry + 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,250,225,0.95)';
      ctx.beginPath();
      ctx.moveTo(rx - 5, ry + 2);
      ctx.quadraticCurveTo(rx - 3, ry + fl * 0.3, rx, ry + fl * 0.55);
      ctx.quadraticCurveTo(rx + 3, ry + fl * 0.3, rx + 5, ry + 2);
      ctx.fill();
      const halo = ctx.createRadialGradient(rx, ry + 8, 1, rx, ry + 8, 40);
      halo.addColorStop(0, `rgba(255,200,120,${0.5 * fire})`);
      halo.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(rx - 40, ry - 32, 80, 80);
    } else if (elapsed > -1.2 && elapsed < 0 && !reduced && Math.random() < 0.4) {
      // Venting before ignition
      puffs.push({ x: rx + (Math.random() < 0.5 ? -10 : 10), y: ry - 20, vx: (Math.random() < 0.5 ? -1 : 1) * 40, vy: 5, r: 3, life: 0.8, age: 0, hot: false });
    }
    drawRocket(rx, ry);
    ctx.restore();

    // Gauge with a chrome bezel
    const gx = W - 64;
    const gy = 20;
    const gh = H - 50;
    const bez = ctx.createLinearGradient(gx - 4, 0, gx + 44, 0);
    bez.addColorStop(0, '#6f6889');
    bez.addColorStop(0.3, '#f2eefb');
    bez.addColorStop(1, '#5a5373');
    ctx.fillStyle = bez;
    ctx.beginPath();
    ctx.roundRect(gx - 4, gy - 4, 48, gh + 8, 15);
    ctx.fill();
    ctx.fillStyle = 'rgba(11,10,31,0.92)';
    ctx.beginPath();
    ctx.roundRect(gx, gy, 40, gh, 12);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,244,224,0.18)';
    for (let i = 1; i < 10; i++) ctx.fillRect(gx + 30, gy + (gh * i) / 10, 6, 1);
    const c = center(t);
    const bandTop = gy + gh * (1 - Math.min(1, c + band / 2));
    const bandBot = gy + gh * (1 - Math.max(0, c - band / 2));
    ctx.fillStyle = '#1FB8A0';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.roundRect(gx + 4, bandTop, 32, bandBot - bandTop, 8);
    ctx.fill();
    ctx.globalAlpha = 1;
    const ny = gy + gh * (1 - throttle);
    const ok = Math.abs(throttle - c) <= band / 2;
    ctx.fillStyle = ok ? '#FFF4E0' : '#D99A2B';
    ctx.beginPath();
    ctx.moveTo(gx - 12, ny - 8);
    ctx.lineTo(gx + 2, ny);
    ctx.lineTo(gx - 12, ny + 8);
    ctx.fill();
    ctx.fillRect(gx + 2, ny - 2, 36, 4);
    // Progress
    ctx.fillStyle = 'rgba(255,244,224,0.25)';
    ctx.fillRect(16, 14, W - 110, 6);
    ctx.fillStyle = '#D99A2B';
    ctx.fillRect(16, 14, (W - 110) * Math.max(0, Math.min(1, rise)), 6);
    if (elapsed < 0) {
      ctx.fillStyle = '#FFF4E0';
      ctx.font = '700 44px Righteous, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(Math.ceil(-elapsed / 0.4)), W * 0.4, H * 0.45);
    }
  };

  const loop = (ts: number) => {
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    elapsed += dt;
    const t = Math.max(0, elapsed);
    if (elapsed > 0) {
      throttle += (holding ? cfg.throttleUp : -cfg.throttleDown) * dt;
      throttle = Math.max(0, Math.min(1, throttle));
      if (Math.abs(throttle - center(t)) <= band / 2) inBand += dt;
      hum.set(throttle);
    }
    draw(t);
    if (elapsed >= cfg.durationSeconds) {
      const score = Math.min(1, inBand / (cfg.durationSeconds * 0.85));
      finished = true;
      hum.stop();
      showResult(score);
      return;
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  const showResult = (score: number) => {
    const pct = Math.round(score * 100);
    const words = score >= 0.9 ? 'Picture perfect!' : score >= 0.6 ? 'Smooth flying!' : score >= 0.25 ? 'Nice and steady.' : 'Off she goes!';
    const saved = Math.round(BALANCE.rocket.liftoff.maxSpeedup * score * 100);
    sfx.done();
    status.textContent = `${words} ${pct}% in the green, so the trip is ${saved}% shorter.`;
    hold.remove();
    auto.textContent = 'Lovely';
    auto.classList.remove('btn-ghost');
    auto.classList.add('btn-primary');
    finished = false;
    auto.replaceWith(auto.cloneNode(true));
    const btn = box.querySelector<HTMLButtonElement>('.lift-buttons .btn')!;
    btn.addEventListener('click', () => close(score));
    btn.focus();
  };
}
