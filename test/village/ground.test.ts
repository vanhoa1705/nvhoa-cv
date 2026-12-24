import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { solidChunks } from '../../src/village/chunks';
import { block } from '../../src/village/geometry';
import { groundSolids, groundSurfaces } from '../../src/village/ground';
import { triangles } from './helpers';

/** Height of the cross product of the first corner of every triangle: positive means visible from above. */
function facesUp(g: BufferGeometry): boolean {
  const p = g.getAttribute('position');
  const corner = (i: number) => new Vector3().fromBufferAttribute(p, g.index ? g.index.getX(i) : i);
  for (let i = 0; i < triangles(g) * 3; i += 3) {
    const a = corner(i);
    if (corner(i + 1).sub(a).cross(corner(i + 2).sub(a)).y <= 0) return false;
  }
  return true;
}

describe('ground', () => {
  it.each(Object.entries(groundSurfaces()))('%s lies flat, faces up and has texture coordinates', (_name, g) => {
    g.computeBoundingBox();
    expect(g.boundingBox!.min.y).toBeGreaterThanOrEqual(0);
    expect(g.boundingBox!.max.y).toBeLessThan(0.12);
    expect(facesUp(g)).toBe(true);
    expect(g.getAttribute('uv').count).toBe(g.getAttribute('position').count);
  });

  it('has a pond rim, lotus and paddy banks', () => {
    const solids = groundSolids();
    expect(solids.length).toBeGreaterThan(100);
    for (const g of solids) expect([...g.getAttribute('position').array].every(Number.isFinite)).toBe(true);
  });
});

describe('solidChunks', () => {
  it('merges shapes per square without losing any', () => {
    const shapes = [[1, 1], [3, 3], [30, 1], [-30, 1]].map(([x, z]) => block(1, 1, 1, '#ffffff', [x, 0, z]));
    const total = shapes.reduce((sum, g) => sum + triangles(g), 0);
    const chunks = solidChunks(shapes, 20);
    expect(chunks).toHaveLength(3);
    expect(chunks.reduce((sum, g) => sum + triangles(g), 0)).toBe(total);
  });
});
