import { describe, expect, it } from 'vitest';
import { CANAL, ROADS, SITES, SPAWN, STATIC_OBSTACLES, doorOf } from '../../src/village/layout';
import type { Obstacle, Vec2 } from '../../src/village/layout';
import { NavGrid } from '../../src/village/navigation';
import { banyan, plantModel, treeInOne } from '../../src/village/plants';
import type { PlantKind } from '../../src/village/plants';
import { roadLine } from '../../src/village/roads';
import { plantObstacles, scatterVillage } from '../../src/village/scatter';
import { distance, samples, triangles } from './helpers';

const scatter = scatterVillage();
const plants = Object.entries(scatter.plants).flatMap(([kind, list]) => list.map((p) => ({ kind, x: p.x, z: p.z })));

function contains(o: Obstacle, p: Vec2): boolean {
  const dx = p.x - o.x;
  const dz = p.z - o.z;
  if (o.kind === 'circle') return Math.hypot(dx, dz) < o.radius;
  const across = dx * Math.cos(o.facing) - dz * Math.sin(o.facing);
  const along = dx * Math.sin(o.facing) + dz * Math.cos(o.facing);
  return Math.abs(across) < o.halfWidth && Math.abs(along) < o.halfDepth;
}

const roadPoints = ROADS.flatMap((road) => samples(roadLine(road), 0.25).map((p) => ({ p, reach: road.width / 2 })));
const onRoad = (at: Vec2) => roadPoints.some(({ p, reach }) => distance(p, at) < reach);

describe('scatterVillage', () => {
  it('gives the same village every time', () => {
    expect(scatterVillage()).toEqual(scatter);
  });

  it('plants every kind', () => {
    for (const [kind, list] of Object.entries(scatter.plants)) expect(list.length, kind).toBeGreaterThan(15);
    expect(scatter.grass.length).toBeGreaterThan(5000);
    expect(scatter.rice.length).toBeGreaterThan(3000);
  });

  it('keeps plants off roads, water, paddies and buildings', () => {
    const wrong = plants.filter(
      (p) => onRoad(p) || Math.abs(p.z - CANAL.z) < CANAL.halfWidth || STATIC_OBSTACLES.some((o) => contains(o, p))
    );
    expect(wrong.slice(0, 3)).toEqual([]);
  });

  it('keeps grass off roads and buildings', () => {
    const wrong = scatter.grass.filter((p) => STATIC_OBSTACLES.some((o) => contains(o, p)) || onRoad(p));
    expect(wrong.slice(0, 3)).toEqual([]);
  });

  it('never puts pebbles in the middle of a road', () => {
    const wrong = scatter.pebbles.filter((p) => roadPoints.some(({ p: q, reach }) => distance(p, q) < reach - 0.2));
    expect(wrong.slice(0, 3)).toEqual([]);
  });

  it('leaves every door reachable once trees block the way', () => {
    const grid = new NavGrid([...STATIC_OBSTACLES, ...plantObstacles(scatter)]);
    for (const site of SITES) {
      const path = grid.findPath(SPAWN, doorOf(site));
      expect(path.length, site.id).toBeGreaterThan(0);
      expect(distance(path.at(-1)!, doorOf(site)), site.id).toBeLessThan(0.75);
    }
  });
});

describe('treeInOne', () => {
  it.each(['broad-a', 'bamboo', 'shrub'] as const)('draws the wood of a distant %s with one full spot of the leaf picture', (kind) => {
    const { leaf, wood } = plantModel(kind, 'far');
    const tree = treeInOne({ leaf: leaf!, wood }, { u: 0.5, v: 0.7, grey: 0.5 });
    expect(triangles(tree)).toBe(triangles(leaf!) + triangles(wood));
    const uv = tree.getAttribute('uv');
    const first = leaf!.getAttribute('uv').count;
    expect(uv.count).toBeGreaterThan(first);
    for (let i = first; i < uv.count; i++) expect([uv.getX(i), uv.getY(i)]).toEqual([0.5, expect.closeTo(0.7)]);
    // The picture darkens the wood, so its own colour makes up for that.
    expect(tree.getAttribute('color').getX(first)).toBeCloseTo(wood.getAttribute('color').getX(0) / 0.5);
  });
});

describe('plantModel', () => {
  const size = (kind: PlantKind, detail: 'near' | 'far') => {
    const { leaf, wood } = plantModel(kind, detail);
    return (leaf ? triangles(leaf) : 0) + triangles(wood);
  };

  it.each([
    ['broad-a', 0.25],
    ['broad-b', 0.25],
    ['broad-c', 0.25],
    ['bamboo', 0.25],
    ['shrub', 0.35],
    ['areca', 0.45],
    ['banana', 0.6]
  ] as const)('%s is much lighter from far away', (kind, limit) => {
    expect(size(kind, 'far') / size(kind, 'near')).toBeLessThanOrEqual(limit);
  });

  it('stands on the ground', () => {
    for (const { leaf, wood } of [plantModel('broad-a', 'near'), plantModel('areca', 'near'), banyan()]) {
      wood.computeBoundingBox();
      expect(wood.boundingBox!.min.y).toBeGreaterThan(-0.2);
      expect(wood.boundingBox!.min.y).toBeLessThan(0.05);
      if (leaf) {
        leaf.computeBoundingBox();
        expect(leaf.boundingBox!.min.y).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
