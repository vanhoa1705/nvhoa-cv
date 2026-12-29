import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { buildSite } from '../../src/village/landmarks';
import { SITES } from '../../src/village/layout';
import { Picker, hitSize } from '../../src/village/picker';

describe('hitSize', () => {
  it.each(SITES)('covers the walls and the whole roof of $id', (site) => {
    const { width, height, depth } = hitSize(site);
    const { solids, tiles } = buildSite(site.id);
    const points = tiles.map((tile) => new Vector3().setFromMatrixPosition(tile.matrix));
    for (const { attributes } of solids) {
      for (let i = 0; i < attributes.position.count; i++) points.push(new Vector3().fromBufferAttribute(attributes.position, i));
    }
    // Below the roof stand things that belong to the yard, such as urns and benches.
    const missed = points.filter(
      ({ x, y, z }) => y > 3 && (Math.abs(x) > width / 2 || Math.abs(z) > depth / 2 || y > height)
    );
    expect(missed).toEqual([]);
  });
});

describe('Picker', () => {
  function pickerOn() {
    const camera = new PerspectiveCamera(50, 0.5, 0.3, 500);
    camera.position.set(0, 60, 60);
    camera.lookAt(0, 0, 40);
    camera.updateMatrixWorld();
    const canvas = Object.assign(new EventTarget(), { clientWidth: 400, clientHeight: 800, style: {} });
    const onGround = vi.fn();
    new Picker(camera, canvas as unknown as HTMLCanvasElement, { onGround, onSite: onGround, onHover: () => {} });
    const send = (type: string, x: number, more: object = {}) =>
      canvas.dispatchEvent(Object.assign(new Event(type), { button: 0, isPrimary: true, pointerType: 'touch', offsetX: x, offsetY: 400, ...more }));
    return { send, onGround };
  }

  it('takes a slightly shaky finger for a tap, but not a shaky mouse', () => {
    const { send, onGround } = pickerOn();
    send('pointerdown', 200, { pointerType: 'mouse' });
    send('pointerup', 209, { pointerType: 'mouse' });
    expect(onGround).not.toHaveBeenCalled();
    send('pointerdown', 200);
    send('pointerup', 209);
    expect(onGround).toHaveBeenCalledTimes(1);
  });

  it('does not walk anywhere after a pinch', () => {
    const { send, onGround } = pickerOn();
    send('pointerdown', 200);
    send('pointerdown', 260, { isPrimary: false });
    send('pointerup', 260, { isPrimary: false });
    send('pointerup', 200);
    expect(onGround).not.toHaveBeenCalled();
  });

  it('forgets a touch the browser took over', () => {
    const { send, onGround } = pickerOn();
    send('pointerdown', 200);
    send('pointercancel', 200);
    send('pointerup', 200);
    expect(onGround).not.toHaveBeenCalled();
  });
});
