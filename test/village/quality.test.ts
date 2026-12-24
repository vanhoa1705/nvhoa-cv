import { describe, expect, it } from 'vitest';
import { QualityGovernor, nextLevel, readStoredLevel, storeLevel } from '../../src/village/quality';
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

  it('never overrules a level chosen by hand', () => {
    expect(play(new QualityGovernor('high', true), 10, 10)).toEqual([]);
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
