/** Graphics levels, and the rule that lowers them on slow machines. */
import type { DetailLimits } from './world';

export type QualityLevel = 'high' | 'medium' | 'low';

export const QUALITY: Record<QualityLevel, DetailLimits & { pixelRatio: number }> = {
  high: { pixelRatio: 1.5, nearLimit: 38, grassLimit: 46 },
  medium: { pixelRatio: 1.15, nearLimit: 24, grassLimit: 30 },
  low: { pixelRatio: 0.85, nearLimit: 0, grassLimit: 0 }
};

export const LEVELS: readonly QualityLevel[] = ['high', 'medium', 'low'];

const SLOW_FPS = 40;
const WINDOW_MS = 1000;
const SLOW_WINDOWS = 2;
/** Longer than any real frame: the tab was hidden or the machine slept. */
const INTERRUPTION_MS = 250;
const STORAGE_KEY = 'village-graphics';

export const nextLevel = (level: QualityLevel): QualityLevel => LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length];

/** Watches the frame rate and steps down after two slow seconds in a row. It never steps up, to avoid going back and forth. */
export class QualityGovernor {
  private frames = 0;
  private elapsed = 0;
  private slowWindows = 0;

  constructor(
    private level: QualityLevel,
    private readonly locked: boolean
  ) {}

  /** Returns the new level when it has to change. */
  frame(dtMs: number): QualityLevel | null {
    if (this.locked || this.level === 'low') return null;
    if (dtMs > INTERRUPTION_MS) {
      this.restartWindow();
      return null;
    }
    this.frames++;
    this.elapsed += dtMs;
    if (this.elapsed < WINDOW_MS) return null;
    const slow = (this.frames * 1000) / this.elapsed < SLOW_FPS;
    this.slowWindows = slow ? this.slowWindows + 1 : 0;
    this.restartWindow();
    if (this.slowWindows < SLOW_WINDOWS) return null;
    this.slowWindows = 0;
    this.level = nextLevel(this.level);
    return this.level;
  }

  private restartWindow(): void {
    this.frames = 0;
    this.elapsed = 0;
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
