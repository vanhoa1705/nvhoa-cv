import { describe, expect, it } from 'vitest';
import { QualityGovernor, needsDrawing, nextLevel, pixelRatioFor, readStoredLevel, storeLevel } from '../../src/village/quality';
import type { QualityLevel } from '../../src/village/quality';

/** Feeds frames at a steady rate and collects every change of level. */
function play(governor: QualityGovernor, fps: number, seconds: number): QualityLevel[] {
  const changes: QualityLevel[] = [];
  for (let i = 0; i < fps * seconds; i++) {
    const change = governor.frame(1000 / fps);
    if (change) changes.push(change);
  }
  return changes;
}

describe('QualityGovernor', () => {
  it('leaves a smooth machine alone', () => {
    expect(play(new QualityGovernor('high', false), 60, 5)).toEqual([]);
  });

  it('steps down twice on a slow machine and then stops', () => {
    const governor = new QualityGovernor('high', false);
    expect(play(governor, 30, 1.9)).toEqual([]);
    expect(play(governor, 30, 10)).toEqual(['medium', 'low']);
  });

  it('forgives a single slow second', () => {
    const governor = new QualityGovernor('high', false);
    expect([...play(governor, 30, 1.1), ...play(governor, 60, 3), ...play(governor, 30, 1.1)]).toEqual([]);
  });

  it('ignores the long frame of a hidden tab', () => {
    const governor = new QualityGovernor('high', false);
    const changes = [];
    for (let i = 0; i < 20; i++) changes.push(governor.frame(4000), ...play(governor, 60, 0.5));
    expect(changes.every((change) => change === null)).toBe(true);
  });

  it('goes straight to low when every frame takes ages', () => {
    const governor = new QualityGovernor('high', false);
    expect([1100, 6400, 300].map((ms) => governor.frame(ms))).toEqual([null, null, 'low']);
  });

  it('still lowers a slow machine that also stutters once a second', () => {
    const governor = new QualityGovernor('high', false);
    const changes = [];
    for (let i = 0; i < 6; i++) changes.push(governor.frame(300), ...play(governor, 25, 0.8));
    expect(changes.filter(Boolean)).toContain('medium');
  });

  it('judges the opening flight only by extremely long frames', () => {
    const governor = new QualityGovernor('high', false);
    for (let i = 0; i < 200; i++) expect(governor.frame(40, true)).toBeNull();
    expect([400, 400, 400].map((ms) => governor.frame(ms, true))).toEqual([null, null, 'low']);
  });

  it('never overrules a level chosen by hand', () => {
    expect(play(new QualityGovernor('high', true), 10, 10)).toEqual([]);
  });
});

describe('pixelRatioFor', () => {
  it('keeps the desktop ratios', () => {
    expect(pixelRatioFor('high', 1440, 900, 2)).toBe(1.5);
    expect(pixelRatioFor('low', 1440, 900, 2)).toBe(0.85);
  });

  it('draws a phone sharper, either way up, with fewer pixels than a desktop', () => {
    expect(pixelRatioFor('low', 390, 844, 3)).toBeGreaterThan(1.2);
    expect(pixelRatioFor('low', 844, 390, 3)).toBe(pixelRatioFor('low', 390, 844, 3));
    expect(390 * 844 * pixelRatioFor('high', 390, 844, 3) ** 2).toBeLessThan(1440 * 900 * 1.5 ** 2);
  });

  it('never goes beyond the screen itself', () => {
    expect(pixelRatioFor('high', 390, 844, 1)).toBe(1);
  });
});

describe('needsDrawing', () => {
  const quiet = { changed: false, paused: false, sinceDrawn: 16 };

  it('draws every frame while something moves, also behind a popup', () => {
    expect(needsDrawing({ ...quiet, changed: true })).toBe(true);
    expect(needsDrawing({ ...quiet, changed: true, paused: true })).toBe(true);
  });

  it('draws only now and then while just the water drifts', () => {
    expect(needsDrawing(quiet)).toBe(false);
    expect(needsDrawing({ ...quiet, sinceDrawn: 60 })).toBe(true);
  });

  it('rests completely behind a popup', () => {
    expect(needsDrawing({ ...quiet, paused: true, sinceDrawn: 5000 })).toBe(false);
  });
});

describe('chosen level', () => {
  const memory = () => {
    const values = new Map<string, string>();
    return { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => void values.set(k, v) };
  };
  const broken = {
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('denied');
    }
  };

  it('cycles through all three levels', () => {
    expect([nextLevel('high'), nextLevel('medium'), nextLevel('low')]).toEqual(['medium', 'low', 'high']);
  });

  it('is remembered, unless storage is blocked or holds something else', () => {
    const storage = memory();
    expect(readStoredLevel(() => storage)).toBeNull();
    storeLevel(() => storage, 'low');
    expect(readStoredLevel(() => storage)).toBe('low');
    storage.setItem('village-graphics', 'toString');
    expect(readStoredLevel(() => storage)).toBeNull();
    expect(readStoredLevel(() => broken)).toBeNull();
    expect(() => storeLevel(() => broken, 'low')).not.toThrow();
  });
});
