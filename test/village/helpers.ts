import type { BufferGeometry } from 'three';
import type { Vec2 } from '../../src/village/layout';

export function triangles(geometry: BufferGeometry): number {
  return (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** Points along a polyline, at most `step` apart. */
export function samples(path: readonly Vec2[], step: number): Vec2[] {
  const points: Vec2[] = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const count = Math.max(1, Math.ceil(distance(a, b) / step));
    for (let k = 0; k <= count; k++) {
      points.push({ x: a.x + ((b.x - a.x) * k) / count, z: a.z + ((b.z - a.z) * k) / count });
    }
  }
  return points;
}
