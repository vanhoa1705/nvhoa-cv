import { BoxGeometry, Group, InstancedMesh, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ChunkedField, chooseDetail, placementInstance } from '../../src/village/chunks';
import type { Placement } from '../../src/village/scatter';

describe('chooseDetail', () => {
  it.each([
    [37, 'far', 'far', 'near'],
    [39, 'near', 'far', 'near'],
    [42, 'near', 'far', 'far'],
    [39, 'far', 'far', 'far'],
    [42, 'near', 'hidden', 'hidden'],
    [39, 'hidden', 'hidden', 'hidden']
  ] as const)('at %d m, coming from %s with %s as farthest, picks %s', (distance, current, farthest, expected) => {
    expect(chooseDetail(distance, 38, current, farthest)).toBe(expected);
  });

  it('never picks near when the limit is zero', () => {
    expect(chooseDetail(1, 0, 'near', 'far')).toBe('far');
  });
});

describe('ChunkedField', () => {
  const placements: Placement[] = Array.from({ length: 50 }, (_, i) => ({
    x: (i % 10) * 9 - 40,
    z: Math.floor(i / 10) * 11 - 20,
    scale: 1,
    turn: i,
    tint: '#ffffff'
  }));
  const near = new BoxGeometry(1, 1, 1, 2, 2, 2);
  const far = new BoxGeometry();
  const material = new MeshBasicMaterial();
  const field = (parent: Group, farShape: BoxGeometry | null = far) =>
    new ChunkedField(parent, { near, far: farShape, material, instances: placements.map(placementInstance), cell: 16, castShadow: true });
  const shown = (parent: Group, shape: BoxGeometry) =>
    parent.children
      .filter((o): o is InstancedMesh => o instanceof InstancedMesh && o.visible && o.geometry === shape)
      .reduce((sum, mesh) => sum + mesh.count, 0);

  it('draws every placement exactly once, near or far', () => {
    const parent = new Group();
    const plants = field(parent);
    for (const x of [-40, 0, 40, 500]) {
      plants.update(new Vector3(x, 5, 0), 38);
      expect(shown(parent, near) + shown(parent, far)).toBe(placements.length);
    }
    expect(shown(parent, near)).toBe(0);
  });

  it('hides distant chunks that have no far shape', () => {
    const parent = new Group();
    const grass = field(parent, null);
    grass.update(new Vector3(0, 5, 0), 200);
    expect(shown(parent, near)).toBe(placements.length);
    grass.update(new Vector3(900, 5, 0), 200);
    expect(shown(parent, near)).toBe(0);
  });

  it('shows full detail around the middle for the shadow pass', () => {
    const parent = new Group();
    const plants = field(parent);
    plants.update(new Vector3(500, 5, 0), 38);
    plants.showForShadow(500);
    expect(shown(parent, near)).toBe(placements.length);
  });

  it('keeps the places of near and far shapes in memory only once', () => {
    const parent = new Group();
    field(parent);
    const buffers = new Set(parent.children.map((o) => (o as InstancedMesh).instanceMatrix));
    expect(buffers.size).toBe(parent.children.length / 2);
  });

  it('leaves nothing behind after dispose', () => {
    const parent = new Group();
    const plants = field(parent);
    plants.dispose();
    plants.dispose();
    expect(parent.children).toHaveLength(0);
  });
});
