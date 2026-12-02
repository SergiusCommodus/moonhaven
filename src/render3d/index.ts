import { getGfxChoice, startLevel, type GfxLevel } from '../render/quality';
import type { WorldDriver, WorldHandlers } from '../render/view';
import { World3D } from './World3D';

const ORDER: GfxLevel[] = ['low', 'medium', 'high'];

/** The 3D world plus its own frame loop. */
export function createWorld3D(container: HTMLElement, reduced: boolean, handlers: WorldHandlers): WorldDriver {
  const choice = getGfxChoice();
  let level = startLevel(choice);
  // If Auto stepped down before on this device, start there.
  if (choice === 'auto') {
    try {
      const saved = localStorage.getItem('moonhaven.gfxAuto') as GfxLevel | null;
      if (saved && ORDER.indexOf(saved) >= 0 && ORDER.indexOf(saved) < ORDER.indexOf(level)) level = saved;
    } catch {
      /* private mode */
    }
  }
  const world = new World3D(container, level, choice === 'auto', reduced, handlers);
  world.sky.loadEarth(import.meta.env.BASE_URL);
  let maxFps = 60;
  let last = 0;
  let acc = 0;
  return {
    world,
    kind: '3d',
    start(onFrame) {
      const loop = (t: number) => {
        requestAnimationFrame(loop);
        if (!last) last = t;
        const dt = t - last;
        last = t;
        acc += dt;
        const min = 1000 / maxFps - 2;
        if (acc < min) return;
        const step = acc;
        acc = 0;
        onFrame(Math.min(step, 250));
      };
      requestAnimationFrame(loop);
    },
    setMaxFps(fps) {
      maxFps = fps;
    },
    resizeCanvas() {
      /* World3D.resize sizes the canvas */
    },
    warmUp: (state, now) => world.warmUp(state, now),
  };
}
