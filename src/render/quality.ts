import { storage } from '../platform/storage';

/** The player's graphics choice. "auto" picks for the device and steps down if frames drop. */
export type GfxChoice = 'auto' | 'high' | 'medium' | 'low' | 'classic';
export type GfxLevel = 'high' | 'medium' | 'low';

const KEY = 'moonhaven.gfx';

export function getGfxChoice(): GfxChoice {
  const v = storage.get(KEY);
  return v === 'high' || v === 'medium' || v === 'low' || v === 'classic' ? v : 'auto';
}

export function setGfxChoice(c: GfxChoice) {
  storage.set(KEY, c);
}

export function isPhoneLike() {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return coarse || Math.min(window.screen?.width ?? 1200, window.screen?.height ?? 1200) < 820;
}

/** Can this browser draw the 3D world at all? */
export function supportsWebGL2(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function startLevel(choice: GfxChoice): GfxLevel {
  if (choice === 'high' || choice === 'medium' || choice === 'low') return choice;
  const cores = navigator.hardwareConcurrency || 4;
  if (isPhoneLike()) return cores <= 2 ? 'low' : 'medium';
  return cores <= 2 ? 'medium' : 'high';
}

export interface Quality {
  level: GfxLevel;
  pixelRatio: number;
  shadows: boolean;
  shadowSize: number;
  bloom: boolean;
  bloomScale: number;
  msaa: number;
  stars: number;
  particles: number;
  motes: number;
  flare: boolean;
  terrainRings: number;
  rocks: number;
}

export function qualityFor(level: GfxLevel): Quality {
  const dpr = window.devicePixelRatio || 1;
  if (level === 'high')
    return { level, pixelRatio: Math.min(dpr, 2), shadows: true, shadowSize: 2048, bloom: true, bloomScale: 0.5, msaa: 4, stars: 4200, particles: 1600, motes: 240, flare: true, terrainRings: 110, rocks: 90 };
  if (level === 'medium')
    return { level, pixelRatio: Math.min(dpr, 2), shadows: true, shadowSize: 1024, bloom: true, bloomScale: 0.35, msaa: 0, stars: 2600, particles: 900, motes: 120, flare: true, terrainRings: 80, rocks: 60 };
  return { level, pixelRatio: Math.min(dpr, 1.25), shadows: false, shadowSize: 512, bloom: false, bloomScale: 0.25, msaa: 0, stars: 1400, particles: 450, motes: 0, flare: false, terrainRings: 56, rocks: 36 };
}

export const LEVEL_LABEL: Record<GfxChoice, string> = {
  auto: 'Auto',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  classic: 'Classic 2D',
};
