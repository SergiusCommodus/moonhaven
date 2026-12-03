import { storage } from '../platform/storage';

/** Motion smoothness: Smooth draws up to 60 frames a second, Battery saver up to 30. */
export type GfxChoice = 'smooth' | 'saver';

const KEY = 'moonhaven.gfx';

export const LEVEL_LABEL: Record<GfxChoice, string> = { smooth: 'Smooth', saver: 'Battery saver' };

export function getGfxChoice(): GfxChoice {
  // Older saves may say low or classic: those players wanted it light, so keep it light.
  const v = storage.get(KEY);
  return v === 'saver' || v === 'low' || v === 'classic' ? 'saver' : 'smooth';
}

export function setGfxChoice(c: GfxChoice) {
  storage.set(KEY, c);
}

/** Frames per second to aim for. Reduced motion always uses 30. */
export function maxFps(reduced: boolean): number {
  return reduced || getGfxChoice() === 'saver' ? 30 : 60;
}
