import { describe, expect, it } from 'vitest';
import { thatchBundle, thatchBundleFar } from '../../src/village/builder';
import { ball, block, lathe, leafCards, limb, mergeSolid, roofTile, roofTileFar } from '../../src/village/geometry';
import { randomFrom } from '../../src/village/random';
import { triangles } from './helpers';

describe('randomFrom', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = randomFrom(5);
    const b = randomFrom(5);
    expect([a(0, 1), a(0, 1)]).toEqual([b(0, 1), b(0, 1)]);
  });

  it('stays inside the requested range', () => {
    const rand = randomFrom(9);
    for (let i = 0; i < 1000; i++) {
      const value = rand(-2, 3);
      expect(value).toBeGreaterThanOrEqual(-2);
      expect(value).toBeLessThan(3);
    }
  });
});

describe('geometry kit', () => {
  it('uses 12 triangles for thin blocks and rounds thick ones', () => {
    expect(triangles(block(1, 1, 0.1, '#fff', [0, 0, 0]))).toBe(12);
    expect(triangles(block(1, 1, 1, '#fff', [0, 0, 0]))).toBeGreaterThan(12);
  });

  it('centres a block on the given point', () => {
    const g = block(2, 1, 0.1, '#fff', [3, 4, 5]);
    g.computeBoundingBox();
    expect(g.boundingBox!.min.toArray()).toEqual([2, 3.5, expect.closeTo(4.95)]);
  });

  it('makes exactly the requested number of leaf cards', () => {
    const blobs = [[0, 3, 0, 1, 1], [1, 2, 0, 0.6, 0.4]] as const;
    expect(triangles(leafCards(randomFrom(1), blobs, 100, 0.3, '#1f4a1c', '#7db244'))).toBe(200);
  });

  it('merges indexed and non-indexed shapes', () => {
    const limbShape = limb([0, 0, 0], [0, 1, 0], 0.1, 0.05, { sides: 6, segments: 2 });
    const parts = [block(1, 1, 0.1, '#fff', [0, 0, 0]), ball(1), roofTile(1, 1, 0.1), lathe([[1, 0], [1, 1]], 8)];
    const painted = [...parts, limbShape];
    const expected = painted.reduce((sum, g) => sum + triangles(g), 0);
    expect(triangles(mergeSolid(painted))).toBe(expected);
  });

  it('gives every shape a colour', () => {
    for (const g of [ball(1), roofTile(1, 1, 0.1), lathe([[1, 0], [1, 1]], 8)]) {
      expect(g.getAttribute('color')?.count).toBe(g.getAttribute('position').count);
    }
  });
});

describe('distant roofs', () => {
  it.each([
    ['tile', roofTile(1, 1, 0.075), roofTileFar(1, 1, 0.075)],
    ['thatch', thatchBundle(), thatchBundleFar()]
  ])('cover the same %s cell with a quarter of the triangles', (_name, near, far) => {
    expect(triangles(far)).toBeLessThanOrEqual(triangles(near) / 4);
    near.computeBoundingBox();
    far.computeBoundingBox();
    for (const axis of ['x', 'z'] as const) {
      expect(far.boundingBox!.min[axis]).toBeCloseTo(near.boundingBox!.min[axis], 1);
      expect(far.boundingBox!.max[axis]).toBeCloseTo(near.boundingBox!.max[axis], 1);
    }
  });
});
