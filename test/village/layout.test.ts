import { describe, expect, it } from 'vitest';
import { companies, locations } from '../../src/town-data';
import { BOUNDS, SITES, SPAWN, STATIC_OBSTACLES, doorOf } from '../../src/village/layout';
import { NavGrid } from '../../src/village/navigation';
import type { Vec2 } from '../../src/village/layout';
import { distance, samples } from './helpers';

const grid = new NavGrid(STATIC_OBSTACLES);

describe('layout', () => {
  it('has one landmark for every CV section and nothing else', () => {
    expect(SITES.map((s) => s.id).sort()).toEqual([...locations, ...companies].map((a) => a.id).sort());
  });

  it('starts the visitor on walkable ground', () => {
    expect(grid.isWalkable(SPAWN)).toBe(true);
  });

  it.each(SITES)('lets the visitor walk from the gate to $id', (site) => {
    const path = grid.findPath(SPAWN, doorOf(site));
    expect(path.length).toBeGreaterThan(0);
    expect(distance(path.at(-1)!, doorOf(site))).toBeLessThan(0.75);
    expect(samples([SPAWN, ...path], 0.2).every((p) => grid.isWalkable(p))).toBe(true);
  });

  it('connects every door with every other door', () => {
    for (const a of SITES) {
      for (const b of SITES) {
        if (a !== b) expect(grid.findPath(doorOf(a), doorOf(b)).length, `${a.id} to ${b.id}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('NavGrid', () => {
  it('crosses the canal on the bridge only', () => {
    const start = { x: 5, z: 45 };
    const crossing = samples([start, ...grid.findPath(start, SPAWN)], 0.2).filter((p) => p.z > 37 && p.z < 42);
    expect(crossing.length).toBeGreaterThan(0);
    expect(crossing.every((p) => Math.abs(p.x) <= 1.3)).toBe(true);
  });

  it.each([
    ['the pond', 0, 17],
    ['the roof of the communal house', 0, -3],
    ['a point outside the village', 300, 0]
  ])('goes to the closest reachable spot when the target is %s', (_name, x, z) => {
    const path = grid.findPath(SPAWN, { x, z });
    expect(path.length).toBeGreaterThan(0);
    expect(grid.isWalkable(path.at(-1)!)).toBe(true);
  });

  it('keeps to the edge of the pond nearest to the click', () => {
    const end = grid.findPath(SPAWN, { x: 0, z: 19 }).at(-1)!;
    expect(distance(end, { x: 0, z: 19 })).toBeLessThan(3);
  });

  it('never walks outside the village bounds', () => {
    const outside: Vec2 = { x: BOUNDS.maxX + 1, z: 0 };
    expect(grid.isWalkable(outside)).toBe(false);
    expect(grid.isWalkable({ x: Number.NaN, z: 0 })).toBe(false);
  });
});
