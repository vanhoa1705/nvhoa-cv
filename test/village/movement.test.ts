import { describe, expect, it } from 'vitest';
import { SITES, SPAWN, STATIC_OBSTACLES, doorOf } from '../../src/village/layout';
import type { Vec2 } from '../../src/village/layout';
import { KeyState, stepWalker, stickInput } from '../../src/village/movement';
import type { Walker } from '../../src/village/movement';
import { NavGrid } from '../../src/village/navigation';
import { distance } from './helpers';

const grid = new NavGrid(STATIC_OBSTACLES);
const STILL = { x: 0, z: 0 };
const summaryDoor = doorOf(SITES.find((s) => s.id === 'summary')!);
const walkerAt = (p: Vec2): Walker => ({ x: p.x, z: p.z, heading: 0, path: [], moving: false });

describe('stepWalker', () => {
  it('follows a path to its end and then stops', () => {
    const walker = walkerAt(SPAWN);
    walker.path = grid.findPath(SPAWN, summaryDoor);
    for (let i = 0; i < 60 * 30 && walker.path.length > 0; i++) stepWalker(walker, STILL, 1 / 60, grid);
    expect(distance(walker, summaryDoor)).toBeLessThan(0.75);
    stepWalker(walker, STILL, 1 / 60, grid);
    expect(walker.moving).toBe(false);
  });

  it('does not jump through walls after a ten second frame', () => {
    const walker = walkerAt(summaryDoor);
    stepWalker(walker, { x: 0, z: -1 }, 10, grid);
    expect(grid.isWalkable(walker)).toBe(true);
    expect(distance(walker, summaryDoor)).toBeLessThan(0.25);
  });

  it('slides along a wall when walking into it at an angle', () => {
    const walker = walkerAt(grid.nearestWalkable({ x: -4, z: 0.6 }));
    const startX = walker.x;
    for (let i = 0; i < 20; i++) stepWalker(walker, { x: 0.7, z: -0.7 }, 1 / 60, grid);
    expect(walker.x - startX).toBeGreaterThan(0.5);
    expect(grid.isWalkable(walker)).toBe(true);
  });

  it('lets the keyboard cancel a click route', () => {
    const walker = walkerAt(SPAWN);
    walker.path = grid.findPath(SPAWN, summaryDoor);
    stepWalker(walker, { x: 1, z: 0 }, 1 / 60, grid);
    expect(walker.path).toEqual([]);
  });

  it('faces the way it walks', () => {
    const walker = walkerAt(SPAWN);
    for (let i = 0; i < 60; i++) stepWalker(walker, { x: 0.2, z: 0 }, 1 / 60, grid);
    expect(walker.heading).toBeCloseTo(Math.PI / 2, 1);
  });
});

describe('KeyState', () => {
  const length = (keys: KeyState) => Math.hypot(keys.direction().x, keys.direction().z);

  it('reads physical keys, so a Vietnamese input method or Caps Lock does not matter', () => {
    const keys = new KeyState();
    expect(keys.press('KeyW')).toBe(true);
    expect(keys.direction().x).toBeCloseTo(0);
    expect(keys.direction().z).toBeCloseTo(-1);
  });

  it('ignores keys that do not move the character', () => {
    expect(new KeyState().press('KeyQ')).toBe(false);
  });

  it('cancels opposite keys', () => {
    const keys = new KeyState();
    keys.press('ArrowLeft');
    keys.press('KeyD');
    expect(length(keys)).toBe(0);
  });

  it('does not walk faster diagonally', () => {
    const keys = new KeyState();
    keys.press('KeyW');
    keys.press('KeyD');
    expect(length(keys)).toBeCloseTo(1);
  });

  it('forgets every held key when cleared', () => {
    const keys = new KeyState();
    keys.press('KeyW');
    keys.clear();
    expect(length(keys)).toBe(0);
  });
});

describe('stickInput', () => {
  it('ignores a finger resting near the middle', () => {
    expect(stickInput(0.1, -0.1)).toEqual({ x: 0, z: 0 });
  });

  it('keeps the direction and walks faster the further it is pulled', () => {
    const [near, far] = [stickInput(0.3, 0.3), stickInput(0.45, 0.45)];
    expect(near.x).toBeCloseTo(near.z);
    expect(far.x).toBeGreaterThan(near.x);
  });

  it('never goes beyond full speed, however far the finger slides', () => {
    const { x, z } = stickInput(5, -3);
    expect(Math.hypot(x, z)).toBeCloseTo(1);
    expect(z / x).toBeCloseTo(-0.6);
  });
});
