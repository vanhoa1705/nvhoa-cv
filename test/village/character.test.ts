import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Character } from '../../src/village/character';
import { triangles } from './helpers';

const walker = { x: 0, z: 0, heading: 0, path: [], moving: false };
const character = new Character();
character.update(0.016, walker, 0);
character.group.updateMatrixWorld(true);
const solids: Mesh[] = [];
character.group.traverse((part) => {
  if (part instanceof Mesh && part.renderOrder === 2) solids.push(part);
});

describe('Character', () => {
  it('stands on the road at the height of a person', () => {
    const box = new Box3();
    for (const mesh of solids) box.expandByObject(mesh, true);
    expect(box.min.y).toBeGreaterThan(0.08);
    expect(box.max.y).toBeLessThan(2.6);
  });

  it('stays light', () => {
    expect(solids.reduce((sum, mesh) => sum + triangles(mesh.geometry), 0)).toBeLessThan(20000);
  });

  it('shows no hole in the head and the turban from any side', () => {
    const middle = new Vector3(0, 0.1 + 1.65 * 1.12, 0);
    const ray = new Raycaster();
    const eye = new Vector3();
    for (let turn = 0; turn < 6.28; turn += 0.13) {
      for (let polar = 0.05; polar < 1.6; polar += 0.13) {
        eye.setFromSphericalCoords(5, polar, turn).add(middle);
        ray.set(eye, middle.clone().sub(eye).normalize());
        // Only front faces count, as on screen: through a hole the ray would travel past the middle.
        const [hit] = ray.intersectObjects(solids, false);
        expect(hit.distance).toBeLessThan(5);
      }
    }
  });

  it('swings legs and panels while walking and comes to rest', () => {
    const figure = new Character();
    const at = { ...walker, moving: true };
    for (let i = 0; i < 30; i++) figure.update(0.016, { ...at, z: i * 0.09 }, 0);
    expect(figure.moving).toBe(true);
    for (let i = 0; i < 60; i++) figure.update(0.016, { ...walker, z: 29 * 0.09 }, 0);
    expect(figure.moving).toBe(false);
  });
});
