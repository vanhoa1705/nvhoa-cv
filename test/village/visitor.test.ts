import { describe, expect, it } from 'vitest';
import { SITES, SPAWN, STATIC_OBSTACLES, doorOf, siteById } from '../../src/village/layout';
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
