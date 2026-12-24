/** Returns a number in [min, max). */
export type Random = (min: number, max: number) => number;

/** Seeded generator (mulberry32): the same seed always builds the same village. */
export function randomFrom(seed: number): Random {
  let state = seed;
  return (min, max) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return min + (max - min) * (((t ^ (t >>> 14)) >>> 0) / 4294967296);
  };
}

export function pick<T>(rand: Random, items: readonly T[]): T {
  return items[Math.floor(rand(0, items.length))];
}
