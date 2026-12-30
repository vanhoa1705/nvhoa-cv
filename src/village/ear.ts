/** Ears of animals: a scoop with a hollow, lighter inside and a furry back. */
import { Color, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { geometryFrom } from './geometry';

export interface EarStyle {
  /** Which side of the head it is on: -1 or 1. */
  side: number;
  root: Vector3;
  /** From the root to the tip. */
  along: Vector3;
  /** Where the opening looks. */
  front: Vector3;
  length: number;
  /** Half the width at a place between root (0) and tip (1). */
  half: (t: number) => number;
  /** How far the tip bends down, how deep the hollow is, and how thick the ear. */
  bend: number;
  hollow: number;
  thick: number;
  inner: string;
  outer: string;
  rim: string;
}

export function ear(style: EarStyle): BufferGeometry {
  const { side, root, length, half: halfAt, bend, hollow, thick } = style;
  const along = style.along.clone().normalize();
  const front = style.front.clone().normalize();
  const up = front.clone().cross(along).multiplyScalar(side).normalize();
  const [rows, columns] = [8, 6];
  const position: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const [inner, outer, rim] = [style.inner, style.outer, style.rim].map((c) => new Color(c));
  // The hollow side first, then the back, a finger's breadth behind it.
  for (const back of [0, 1]) {
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const half = halfAt(t);
      for (let k = 0; k <= columns; k++) {
        const v = (k / columns) * 2 - 1;
        const edge = Math.max(Math.abs(v), t > 0.85 ? (t - 0.85) / 0.15 : 0);
        const deep = (1 - v * v) * (hollow * (1 - t * 0.6)) + back * thick * (1 - edge ** 4);
        const p = root.clone()
          .addScaledVector(along, t * length)
          .addScaledVector(up, v * half - bend * t * t)
          .addScaledVector(front, -deep);
        position.push(p.x, p.y, p.z);
        const hair = 0.88 + 0.2 * (k % 2);
        const color = back ? outer.clone() : inner.clone().multiplyScalar(hair).lerp(rim, edge ** 5 * 0.9);
        colors.push(color.r, color.g, color.b);
        if (i === rows || k === columns) continue;
        const o = back * (rows + 1) * (columns + 1);
        const a = o + i * (columns + 1) + k;
        const [b, c, d] = [a + 1, a + columns + 1, a + columns + 2];
        if (side > 0 === !back) index.push(a, c, b, b, c, d);
        else index.push(a, b, c, b, d, c);
      }
    }
  }
  const g = geometryFrom(position, position.slice(), index, colors);
  g.computeVertexNormals();
  return g;
}
