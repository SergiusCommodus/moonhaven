import type { WorldDriver, WorldHandlers } from '../render/view';
import { StarWorld } from './StarWorld';

/** The 2D Star System world plus its own frame loop. */
export function createStarWorld(container: HTMLElement, reduced: boolean, handlers: WorldHandlers): WorldDriver {
  const world = new StarWorld(container, reduced, handlers);
  let maxFps = 60;
  let last = 0;
  let acc = 0;
  return {
    world,
    kind: '2d',
    start(onFrame) {
      const loop = (t: number) => {
        requestAnimationFrame(loop);
        if (!last) last = t;
        const dt = t - last;
        last = t;
        acc += dt;
        if (acc < 1000 / maxFps - 2) return;
        const step = acc;
        acc = 0;
        onFrame(Math.min(step, 250));
      };
      requestAnimationFrame(loop);
    },
    setMaxFps(fps) {
      maxFps = fps;
    },
    resizeCanvas(w, h) {
      world.resizeCanvas(w, h);
    },
  };
}
