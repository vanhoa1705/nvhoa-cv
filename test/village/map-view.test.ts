import { describe, expect, it } from 'vitest';
import { MAP_VIEW, arrowTransform, linePoints, onMap, routePoints } from '../../src/town-map/map-view';
import { ROADS, SITES, SPAWN, STATIC_OBSTACLES, doorOf } from '../../src/village/layout';
import { stepWalker } from '../../src/village/movement';
import { NavGrid } from '../../src/village/navigation';

const walker = (heading: number) => ({ x: 3, z: -4, heading, path: [], moving: false });

describe('minimap', () => {
  it('shows every landmark, its door and the start inside the frame', () => {
    for (const place of [SPAWN, ...SITES, ...SITES.map(doorOf)]) {
      const { left, top } = onMap(place);
      expect(Math.min(left, top)).toBeGreaterThan(0);
      expect(Math.max(left, top)).toBeLessThan(100);
    }
  });

  it('puts north at the top and west on the left', () => {
    expect(onMap({ x: MAP_VIEW.x, z: MAP_VIEW.z })).toEqual({ left: 0, top: 0 });
    expect(onMap({ x: MAP_VIEW.x + MAP_VIEW.width, z: MAP_VIEW.z + MAP_VIEW.depth })).toEqual({ left: 100, top: 100 });
  });

  it('turns the arrow, drawn pointing south, the way the visitor faces', () => {
    expect(arrowTransform(walker(0))).toBe('translate(3 -4) rotate(0)');
    // East: a quarter turn against the clock from south.
    expect(arrowTransform(walker(Math.PI / 2))).toBe('translate(3 -4) rotate(-90)');
  });

  it('draws the route from the visitor to the door and clears it on arrival', () => {
    const grid = new NavGrid(STATIC_OBSTACLES);
    const visitor = { ...SPAWN, heading: 0, path: grid.findPath(SPAWN, doorOf(SITES[0])), moving: false };
    const end = visitor.path[visitor.path.length - 1];
    expect(routePoints(visitor).startsWith(linePoints([SPAWN]))).toBe(true);
    expect(routePoints(visitor).endsWith(linePoints([end]))).toBe(true);
    for (let i = 0; i < 60 * 40; i++) stepWalker(visitor, { x: 0, z: 0 }, 1 / 60, grid);
    expect(routePoints(visitor)).toBe('');
  });

  it('writes roads as SVG points', () => {
    expect(linePoints(ROADS[0].points)).toBe('0,58 0,44 0,36 0,25');
  });
});
