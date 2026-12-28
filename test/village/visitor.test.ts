import { describe, expect, it } from 'vitest';
import { SITES, SPAWN, STATIC_OBSTACLES, doorOf, gapToSite, siteById, toVillage } from '../../src/village/layout';
import { NavGrid } from '../../src/village/navigation';
import { plantObstacles, scatterVillage } from '../../src/village/scatter';
import { Visitor } from '../../src/village/visitor';
import { distance } from './helpers';

const grid = new NavGrid([...STATIC_OBSTACLES, ...plantObstacles(scatterVillage())]);
const STILL = { x: 0, z: 0 };

function visit() {
  const log: string[] = [];
  const visitor = new Visitor(grid, { onArrive: (id) => log.push(`+${id}`), onLeave: (id) => log.push(`-${id}`) });
  const run = (seconds: number, input = STILL) => {
    for (let t = 0; t < seconds; t += 1 / 60) visitor.step(input, 1 / 60);
  };
  return { log, visitor, run };
}

describe('Visitor', () => {
  it.each(SITES)('walks to $id and arrives exactly once', ({ id }) => {
    const { log, visitor, run } = visit();
    visitor.walkTo(id);
    run(40);
    expect(log).toEqual([`+${id}`]);
    expect(distance(visitor.walker, doorOf(siteById(id)))).toBeLessThan(0.8);
  });

  it('visits every landmark in a row without touching an obstacle', () => {
    const { log, visitor } = visit();
    for (const { id } of SITES) {
      visitor.walkTo(id);
      for (let i = 0; i < 60 * 40; i++) {
        visitor.step(STILL, 1 / 60);
        if (!grid.isWalkable(visitor.walker)) throw new Error(`walked into something on the way to ${id}`);
      }
    }
    expect(log.filter((entry) => entry.startsWith('+'))).toEqual(SITES.map((s) => `+${s.id}`));
  });

  it('counts a click on the landmark one already stands at as a new arrival', () => {
    const { log, visitor, run } = visit();
    visitor.standAt('contact');
    run(1);
    expect(log).toEqual([]);
    visitor.walkTo('contact');
    run(1);
    expect(log).toEqual(['-contact', '+contact']);
  });

  it('reports leaving only after stepping well away', () => {
    const { log, visitor, run } = visit();
    visitor.standAt('contact');
    run(0.2, { x: -1, z: 0 });
    expect(log).toEqual([]);
    run(1, { x: -1, z: 0 });
    expect(log).toEqual(['-contact']);
  });

  it.each(SITES)('arrives at $id by walking into its walls from any side', (site) => {
    const missed: string[] = [];
    let touched = 0;
    // Start points all around the building, each heading straight for the nearest wall.
    for (let angle = 0; angle < 360; angle += 10) {
      const a = (angle * Math.PI) / 180;
      const out = { x: Math.sin(a) * (site.halfWidth + 2.6), z: Math.cos(a) * (site.halfDepth + 2.6) };
      const wall = {
        x: Math.max(-site.halfWidth, Math.min(site.halfWidth, out.x)),
        z: Math.max(-site.halfDepth, Math.min(site.halfDepth, out.z))
      };
      const start = toVillage(site, out.x, out.z);
      const end = toVillage(site, wall.x, wall.z);
      if (!grid.isWalkable(start)) continue;
      const { log, visitor, run } = visit();
      Object.assign(visitor.walker, start);
      const length = distance(start, end);
      run(2, { x: (end.x - start.x) / length, z: (end.z - start.z) / length });
      // Something else, such as a tree or a bench, can stand in the way.
      if (gapToSite(site, visitor.walker) > 0.9) continue;
      touched++;
      if (log[0] !== `+${site.id}`) missed.push(`${angle}°: ${log.join()}`);
    }
    expect(touched).toBeGreaterThan(10);
    expect(missed).toEqual([]);
  });

  it.each(SITES)('arrives at $id by walking up to its front steps', (site) => {
    const { log, visitor, run } = visit();
    Object.assign(visitor.walker, toVillage(site, 0, site.doorDistance - 1.2));
    run(2, { x: -Math.sin(site.facing), z: -Math.cos(site.facing) });
    expect(log[0]).toBe(`+${site.id}`);
  });

  it('does not ask again while the visitor walks along the walls after arriving', () => {
    const { log, visitor, run } = visit();
    const relia = siteById('relia');
    Object.assign(visitor.walker, toVillage(relia, relia.halfWidth + 2, 0));
    run(1, { x: -1, z: 0 });
    run(0.5, { x: 0, z: 1 });
    run(0.5, { x: 0, z: -1 });
    expect(log).toEqual(['+relia']);
    run(1, { x: 1, z: 0 });
    expect(log).toEqual(['+relia', '-relia']);
  });

  it('walks on to the door when a route brushes a wall', () => {
    const { log, visitor, run } = visit();
    const relia = siteById('relia');
    Object.assign(visitor.walker, toVillage(relia, 0, -relia.halfDepth - 0.8));
    visitor.walkTo('relia');
    run(10);
    expect(log.at(-1)).toBe('+relia');
    expect(distance(visitor.walker, doorOf(relia))).toBeLessThan(0.8);
  });

  it('forgets the landmark when the keys take over', () => {
    const { log, visitor, run } = visit();
    visitor.walkTo('relia');
    run(0.5);
    run(0.1, { x: 0, z: 1 });
    run(20);
    expect(log).toEqual([]);
    expect(distance(visitor.walker, SPAWN)).toBeLessThan(5);
  });
});
