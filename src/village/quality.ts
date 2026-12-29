/** Graphics levels, and the rule that lowers them on slow machines. */
import type { DetailLimits } from './world';

export type QualityLevel = 'high' | 'medium' | 'low';

export const QUALITY: Record<QualityLevel, DetailLimits & { pixelRatio: number }> = {
  high: { pixelRatio: 1.5, nearLimit: 38, grassLimit: 46, roofLimit: 70 },
  medium: { pixelRatio: 1.15, nearLimit: 24, grassLimit: 30, roofLimit: 50 },
  low: { pixelRatio: 0.85, nearLimit: 0, grassLimit: 0, roofLimit: 30 }
};

export const LEVELS: readonly QualityLevel[] = ['high', 'medium', 'low'];

/** A phone has few points but many pixels in each, so it can afford a sharper picture. */
const PHONE_SIDE = 500;
const PHONE_SHARPNESS = 1.5;

export function pixelRatioFor(level: QualityLevel, width: number, height: number, screenRatio: number): number {
  const sharpness = Math.min(width, height) < PHONE_SIDE ? PHONE_SHARPNESS : 1;
  return Math.min(screenRatio, QUALITY[level].pixelRatio * sharpness);
}

/** While only the water drifts and animals stroll, this many milliseconds between two pictures look smooth: every second frame. */
const QUIET_MS = 30;

/** Saves battery and heat: a village without the visitor's doing is drawn half as often, and behind a popup not at all. */
export function needsDrawing({ changed, paused, sinceDrawn }: { changed: boolean; paused: boolean; sinceDrawn: number }): boolean {
  return changed || (!paused && sinceDrawn >= QUIET_MS);
}

const SLOW_FPS = 40;
const WINDOW_MS = 1000;
const SLOW_WINDOWS = 2;
/** Once, such a frame means that the tab was hidden or the machine slept. Several in a row are the machine's real speed. */
const LONG_FRAME_MS = 250;
const LONG_FRAMES = 3;
const STORAGE_KEY = 'village-graphics';

export const nextLevel = (level: QualityLevel): QualityLevel => LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length];

/** Watches the frame rate and steps down after two slow seconds in a row, or at once when it crawls. It never steps up, to avoid going back and forth. */
export class QualityGovernor {
  private frames = 0;
  private elapsed = 0;
  private slowWindows = 0;
  private longFrames = 0;

  constructor(
    private level: QualityLevel,
    private readonly locked: boolean
  ) {}

  /**
   * Returns the new level when it has to change. While `heavyView` is on, the picture is harder to draw than usual and
   * only extremely long frames count.
   */
  frame(dtMs: number, heavyView = false): QualityLevel | null {
    if (this.locked || this.level === 'low') return null;
    if (dtMs > LONG_FRAME_MS) {
      if (++this.longFrames < LONG_FRAMES) return null;
      this.level = 'low';
      return this.level;
    }
    this.longFrames = 0;
    if (heavyView) return null;
    this.frames++;
    this.elapsed += dtMs;
    if (this.elapsed < WINDOW_MS) return null;
    const slow = (this.frames * 1000) / this.elapsed < SLOW_FPS;
    this.slowWindows = slow ? this.slowWindows + 1 : 0;
    this.frames = 0;
    this.elapsed = 0;
    if (this.slowWindows < SLOW_WINDOWS) return null;
    this.slowWindows = 0;
    this.level = nextLevel(this.level);
    return this.level;
  }
}

/** A function, because in some browsers merely naming `localStorage` throws. */
type StorageSource = () => Pick<Storage, 'getItem' | 'setItem'>;

export function readStoredLevel(storage: StorageSource): QualityLevel | null {
  try {
    const value = storage().getItem(STORAGE_KEY);
    return LEVELS.find((level) => level === value) ?? null;
  } catch {
    return null;
  }
}

export function storeLevel(storage: StorageSource, level: QualityLevel): void {
  try {
    storage().setItem(STORAGE_KEY, level);
  } catch {
    // Without storage the choice simply lasts until the page is closed.
  }
}
