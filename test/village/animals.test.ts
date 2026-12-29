import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { buffalo } from '../../src/village/buffalo';
import { Builder, emptyStructure } from '../../src/village/builder';
import { Clay, lines } from '../../src/village/clay';
import { hen } from '../../src/village/hen';
import { randomFrom } from '../../src/village/random';
import { triangles } from './helpers';

const clay = new Clay().egg([0, 0, 0], [0.5, 0.4, 0.6], '#ffffff', 0.1).bone([0, 0, 0.4], [0, 0.3, 1], 0.2, 0.1, '#ffffff', 0.1);
const net = lines([-1.3, 0.1], [1.3, 0]);
const skin = clay.skin([net, net, net]);

function build(make: (b: Builder) => void) {
  const out = emptyStructure();
  make(new Builder(out, new Matrix4(), randomFrom(1)));
  const [shape] = out.solids;
  shape.computeBoundingBox();
  return shape;
}

describe('clay', () => {
  it('has a closed skin: every edge joins two triangles that run opposite ways', () => {
    const index = [...skin.index!.array];
    const edges = new Set<string>();
    for (let i = 0; i < index.length; i += 3) {
      for (let k = 0; k < 3; k++) edges.add(`${index[i + k]}-${index[i + ((k + 1) % 3)]}`);
    }
    expect(edges.size).toBe(index.length);
    for (const edge of edges) expect(edges.has(edge.split('-').reverse().join('-'))).toBe(true);
  });

  it('turns the triangles outwards and lays them on the surface', () => {
    const at = skin.getAttribute('position');
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(at, skin.index!.getX(k)));
    const face = b.clone().sub(a).cross(c.clone().sub(a));
    expect(face.dot(clay.normal(a))).toBeGreaterThan(0);
    for (let i = 0; i < at.count; i++) expect(Math.abs(clay.distance(at.getX(i), at.getY(i), at.getZ(i)))).toBeLessThan(0.002);
  });
});

describe('animals', () => {
  it.each([
    ['buffalo', buffalo, 1.8, 9500],
    ['standing hen', (b: Builder) => hen(b, 'white', 'standing'), 0.65, 3300],
    ['pecking rooster', (b: Builder) => hen(b, 'red', 'pecking'), 0.65, 3300]
  ] as const)('%s stands on the ground and stays light', (_name, make, height, budget) => {
    const shape = build(make);
    const { min, max } = shape.boundingBox!;
    expect(min.y).toBeGreaterThan(-0.03);
    expect(min.y).toBeLessThan(0.02);
    expect(max.y).toBeLessThan(height);
    expect(triangles(shape)).toBeLessThan(budget);
    expect([...shape.getAttribute('position').array].every(Number.isFinite)).toBe(true);
    expect([...shape.getAttribute('color').array].every(Number.isFinite)).toBe(true);
  });
});
