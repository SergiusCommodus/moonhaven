import { Application } from 'pixi.js';
import type { WorldDriver, WorldHandlers } from './view';
import { World } from './World';

/** Classic 2D: the original flat PixiJS picture. Used on old devices or when chosen in Settings. */
export async function createClassic(container: HTMLElement, reduced: boolean, handlers: WorldHandlers): Promise<WorldDriver> {
  const app = new Application();
  await app.init({
    width: window.innerWidth,
    height: window.innerHeight,
    background: 0x0b0a1f,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
    powerPreference: 'low-power',
  });
  container.append(app.canvas);
  const world = new World(app, reduced, handlers);
  return {
    world,
    kind: 'classic',
    start(onFrame) {
      app.ticker.add(() => onFrame(app.ticker.deltaMS));
    },
    setMaxFps(fps) {
      app.ticker.maxFPS = fps;
    },
    resizeCanvas(w, h) {
      app.renderer.resize(w, h);
    },
  };
}
