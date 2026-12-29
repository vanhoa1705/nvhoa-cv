import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CameraRig, framing, rotateInput } from '../../src/village/camera-rig';
import { CANAL, SITES, bridgeHeight } from '../../src/village/layout';

/** The few DOM members the orbit controls touch. */
class FakeElement extends EventTarget {
  style = {};
  ownerDocument = new EventTarget();
  setPointerCapture() {}
  getRootNode() {
    return this;
  }
}

function rigOn(reducedMotion: boolean) {
  const camera = new PerspectiveCamera(32, 1.6, 0.3, 500);
  const dom = new FakeElement();
  return { camera, dom, rig: new CameraRig(camera, dom as unknown as HTMLElement, reducedMotion) };
}

const walker = { x: 0, z: 34 };
const run = (rig: CameraRig, seconds: number, at = walker) => {
  for (let t = 0; t < seconds; t += 0.05) rig.update(0.05, at);
};

describe('rotateInput', () => {
  it('keeps "up" pointing north when the camera looks north', () => {
    const up = rotateInput({ x: 0, z: -1 }, 0);
    expect(up.x).toBeCloseTo(0);
    expect(up.z).toBeCloseTo(-1);
  });

  it('walks away from the camera wherever the camera stands', () => {
    const { camera, rig } = rigOn(true);
    rig.follow();
    run(rig, 1);
    const view = camera.getWorldDirection(new Vector3());
    const length = Math.hypot(view.x, view.z);
    const up = rotateInput({ x: 0, z: -1 }, rig.yaw);
    expect(up.x).toBeCloseTo(view.x / length);
    expect(up.z).toBeCloseTo(view.z / length);
  });

  it('keeps the speed of a diagonal step', () => {
    const turned = rotateInput({ x: Math.SQRT1_2, z: Math.SQRT1_2 }, Math.PI / 2);
    expect(Math.hypot(turned.x, turned.z)).toBeCloseTo(1);
  });
});

describe('CameraRig', () => {
  const distanceTo = (camera: PerspectiveCamera, x: number, z: number) => Math.hypot(camera.position.x - x, camera.position.z - z);

  it('opens on the overview, then comes down behind the visitor', () => {
    const { camera, rig } = rigOn(false);
    rig.playIntro();
    run(rig, 2);
    expect(camera.position.y).toBeGreaterThan(45);
    run(rig, 3.5);
    expect(camera.position.y).toBeLessThan(15);
    expect(distanceTo(camera, walker.x, walker.z)).toBeLessThan(20);
  });

  it.each(['pointerdown', 'wheel', 'keydown'])('cuts the opening short on %s', (type) => {
    const { camera, dom, rig } = rigOn(false);
    rig.playIntro();
    run(rig, 0.3);
    (type === 'keydown' ? dom.ownerDocument : dom).dispatchEvent(new Event(type));
    run(rig, 1);
    expect(camera.position.y).toBeLessThan(15);
  });

  it('skips the flight for people who prefer reduced motion', () => {
    const { camera, rig } = rigOn(true);
    rig.playIntro();
    rig.update(0.016, walker);
    expect(camera.position.y).toBeLessThan(15);
  });

  it('moves along with the visitor', () => {
    const { camera, rig } = rigOn(true);
    rig.follow();
    rig.update(0.016, walker);
    const before = camera.position.clone();
    rig.update(0.016, { x: 5, z: 30 });
    expect(camera.position.x - before.x).toBeCloseTo(5);
    expect(camera.position.z - before.z).toBeCloseTo(-4);
  });

  it('stays put in the overview', () => {
    const { camera, rig } = rigOn(true);
    rig.showOverview();
    run(rig, 0.2);
    const before = camera.position.clone();
    run(rig, 0.5, { x: 20, z: 0 });
    expect(camera.position.distanceTo(before)).toBeLessThan(0.01);
  });
});

describe('framing', () => {
  it('leaves a desktop window as it was', () => {
    expect(framing(1.6)).toMatchObject({ fov: 32, overview: 1, follow: 1 });
  });

  it.each([360 / 740, 390 / 844, 768 / 1024])('shows every landmark on an upright screen of %f without flying far away', (aspect) => {
    const { fov, overview } = framing(aspect);
    const camera = new PerspectiveCamera(fov, aspect, 0.3, 500);
    const rig = new CameraRig(camera, new FakeElement() as unknown as HTMLElement, true);
    rig.showOverview();
    rig.update(0.016, walker);
    camera.updateMatrixWorld();
    for (const { x, z } of SITES) expect(Math.abs(new Vector3(x, 0, z).project(camera).x)).toBeLessThan(1);
    expect(overview).toBeLessThan(1.8);
  });
});

describe('bridgeHeight', () => {
  it('rises over the canal and is flat elsewhere', () => {
    expect(bridgeHeight({ x: 0, z: CANAL.z })).toBeCloseTo(1.15);
    expect(bridgeHeight({ x: 0, z: 20 })).toBe(0);
    expect(bridgeHeight({ x: 10, z: CANAL.z })).toBe(0);
  });
});
