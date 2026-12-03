import type { GameState } from '../core/state';

/** What the world tells the screens when something is tapped. */
export interface WorldHandlers {
  onModule(id: string): void;
  onEmptyTile(col: number, row: number): void;
  onPad(): void;
  onRocketInFlight(): void;
  onCrew(id: string): void;
  onEarth(): void;
  onPlace(col: number, row: number): void;
  /** A misty zone around the base was tapped. */
  onZone(id: string): void;
}

export interface ScreenPos {
  x: number;
  y: number;
}

export interface Snapshot {
  canvas: HTMLCanvasElement;
  focus: { x: number; y: number; w: number; h: number };
}

/** The picture of the colony: the 2D Star System world (render2d). The screens only talk to this shape. */
export interface WorldView {
  setReducedMotion(r: boolean): void;
  resize(w: number, h: number, safeTop: number, safeBottom: number): void;
  update(state: GameState, now: number, dtMs: number): void;
  setPlacing(on: boolean): void;
  pop(id: string): void;
  crewWave(id: string): void;
  harvestFx(moduleId: string, crops: string[]): void;
  plantFx(moduleId: string): void;
  coinFx(x: number, y: number): void;
  celebrate(x: number, y: number): void;
  moduleScreenPos(id: string): ScreenPos | null;
  padScreenPos(): ScreenPos;
  tileScreenPos(col: number, row: number): ScreenPos;
  crewScreenPos(id: string): ScreenPos | null;
  thumb(kind: string): string;
  snapshot(state: GameState, now: number): Snapshot;
  /** Smoothly bring a building into view above an open panel, or return to the whole base (null). */
  focus(moduleId: string | null): void;
  /** The rocket was unloaded: play the launch home. */
  launchHome(): void;
  /** A zone was just opened: lift the mist and cut the ribbon. */
  zoneFx(id: string): void;
  /** Where a zone sits on screen, for hints. */
  zoneScreenPos(id: string): ScreenPos | null;
  /** Glide back to the whole base. */
  home(): void;
  /** True when the camera shows the whole base. */
  atHome(): boolean;
}

/** A running world plus the bits main.ts needs to drive it. */
export interface WorldDriver {
  world: WorldView;
  kind: '2d';
  /** Starts calling onFrame once per drawn frame. */
  start(onFrame: (dtMs: number) => void): void;
  setMaxFps(fps: number): void;
  resizeCanvas(w: number, h: number): void;
  /** Optional: get the first picture ready before the loading screen hides. */
  warmUp?(state: GameState, now: number): Promise<void>;
}
