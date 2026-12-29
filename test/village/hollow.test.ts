import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { emptyStructure } from '../../src/village/builder';
import { CameraRig } from '../../src/village/camera-rig';
import { isInside, pullOut } from '../../src/village/hollow';
import { structureSteps } from '../../src/village/landmarks';
import { GATE, HUTS, SITES, doorOf, siteById } from '../../src/village/layout';

const out = emptyStructure();
for (const run of structureSteps(out)) run();
const { hollows } = out;
const inside = (x: number, y: number, z: number) => isInside(hollows, new Vector3(x, y, z));

describe('hollows', () => {
  it.each(['summary', 'education', 'skills', 'unibiz', 'goldeneye', 'flynk', 'relia'])('fill the ground floor of %s', (id) => {
    const { x, z } = siteById(id);
    expect(inside(x, 1.8, z)).toBe(true);
  });

  it('fill the attics of the homes', () => {
    for (const { x, z } of HUTS) expect(inside(x, 2.8, z)).toBe(true);
  });

  it('leave doors, the way through the gate and the sky open', () => {
    for (const site of SITES) {
      const door = doorOf(site);
      expect(inside(door.x, 1.4, door.z)).toBe(false);
      expect(inside(site.x, 30, site.z)).toBe(false);
    }
    expect(inside(GATE.x, 1.4, GATE.z)).toBe(false);
  });
});

describe('pullOut', () => {
  it('leaves a camera in the open alone', () => {
    const eye = new Vector3(0, 40, 0);
    pullOut(hollows, eye, new Vector3(0, 1.4, 6));
    expect(eye.toArray()).toEqual([0, 40, 0]);
  });

  // Every place, direction and height the visitor can look from: by each door, all around, near and far.
  it.each(SITES)('never leaves the camera inside a building near $id', (site) => {
    const door = doorOf(site);
    const target = new Vector3(door.x, 1.4, door.z);
    for (let turn = 0; turn < Math.PI * 2; turn += 0.1) {
      for (const polar of [0.6, 1, 1.25, 1.4]) {
        for (const distance of [7, 10, 14, 20]) {
          const eye = new Vector3().setFromSphericalCoords(distance, polar, turn).add(target);
          const wanted = eye.clone();
          pullOut(hollows, eye, target);
          expect(isInside(hollows, eye)).toBe(false);
          expect(eye.distanceTo(target)).toBeGreaterThanOrEqual(1.5);
          const view = eye.sub(target).normalize();
          expect(view.dot(wanted.sub(target).normalize())).toBeCloseTo(1);
        }
      }
    }
  });
});

describe('CameraRig near a building', () => {
  class FakeElement extends EventTarget {
    style = {};
    ownerDocument = new EventTarget();
    getRootNode() {
      return this;
    }
  }

  it('comes closer while a building is in the way, and goes back afterwards', () => {
    const camera = new PerspectiveCamera(32, 1.6, 0.3, 500);
    const rig = new CameraRig(camera, new FakeElement() as unknown as HTMLElement, true);
    const open = { x: 0, z: 200 };
    rig.follow();
    rig.update(0.016, open);
    const free = camera.position.clone();
    const y = free.y / 2;
    const wall = { y: 0, height: y * 4, halfWidth: 3, halfDepth: 3, topHalfWidth: 3, topHalfDepth: 3 };
    rig.avoid([{ toLocal: new Matrix4().makeTranslation(-free.x, 0, -free.z), shape: wall }]);
    rig.update(0.016, open);
    expect(camera.position.distanceTo(free)).toBeGreaterThan(2);
    rig.avoid([]);
    rig.update(0.016, open);
    expect(camera.position.distanceTo(free)).toBeLessThan(0.01);
  });
});
