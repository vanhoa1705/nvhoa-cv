/**
 * Modelling clay for living bodies. Lumps melt into each other where they meet, so shoulders, hips and cheeks flow into
 * one skin. The skin is then covered with triangles, and folds between the lumps are darkened.
 */
import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Surface } from './character-shapes';
import type { Point } from './geometry';

interface Lump {
  /** Distance to the lump; negative inside. */
  distance: (x: number, y: number, z: number) => number;
  /** How far the lump melts into the ones before it. */
  melt: number;
  color: Color;
  dug: boolean;
}

/** Grid lines on one axis. Close lines give fine detail. */
export type Lines = readonly number[];
/** Colour of the skin at a point, from the mixed colour of the lumps there. */
export type Tint = (color: Color, at: Vector3, normal: Vector3) => void;

/** Lines from the first stop to the last; each stop gives the step that is used up to the next one. */
export function lines(...stops: readonly (readonly [at: number, step: number])[]): Lines {
  const out: number[] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const [from, step] = stops[i];
    const length = stops[i + 1][0] - from;
    const count = Math.max(1, Math.round(length / step));
    for (let k = 0; k < count; k++) out.push(from + (length * k) / count);
  }
  return [...out, stops[stops.length - 1][0]];
}

/** All parts of one animal as a single shape. */
export function joined(parts: readonly BufferGeometry[]): BufferGeometry {
  for (const part of parts) part.deleteAttribute('uv');
  return mergeGeometries([...parts]);
}

export class Clay {
  private readonly lumps: Lump[] = [];
  private readonly mixed = new Color();

  /** An egg-shaped lump; `tilt` turns it around the X axis (positive: the front goes down). */
  egg(at: Point, radius: Point, color: string, melt: number, tilt = 0): this {
    return this.lump(eggDistance(at, radius, tilt), color, melt);
  }

  /** A rod with round ends of different thickness. */
  bone(from: Point, to: Point, r0: number, r1: number, color: string, melt: number): this {
    const [ax, ay, az] = from;
    const [bx, by, bz] = [to[0] - ax, to[1] - ay, to[2] - az];
    const square = bx * bx + by * by + bz * bz;
    const distance = (x: number, y: number, z: number) => {
      const [px, py, pz] = [x - ax, y - ay, z - az];
      const t = MathUtils.clamp((px * bx + py * by + pz * bz) / square, 0, 1);
      return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - r0 - (r1 - r0) * t;
    };
    return this.lump(distance, color, melt);
  }

  /** Takes an egg-shaped hollow out of the clay. */
  dig(at: Point, radius: Point, color: string, melt: number): this {
    this.lumps.push({ distance: eggDistance(at, radius, 0), melt, color: new Color(color), dug: true });
    return this;
  }

  distance(x: number, y: number, z: number): number {
    let d = Infinity;
    for (const lump of this.lumps) d = blend(d, lump, lump.distance(x, y, z)).d;
    return d;
  }

  normal(at: Vector3): Vector3 {
    const e = 0.002;
    const { x, y, z } = at;
    return new Vector3(
      this.distance(x + e, y, z) - this.distance(x - e, y, z),
      this.distance(x, y + e, z) - this.distance(x, y - e, z),
      this.distance(x, y, z + e) - this.distance(x, y, z - e)
    ).normalize();
  }

  /** Moves a nearby point onto the skin. */
  settle(at: Vector3): Vector3 {
    for (let i = 0; i < 4; i++) {
      const d = this.distance(at.x, at.y, at.z);
      // A tenth of a millimetre off: nobody can see it.
      if (Math.abs(d) < 0.0001) break;
      at.addScaledVector(this.normal(at), -d);
    }
    return at;
  }

  /** Where a ray from inside the body comes out. */
  cast(from: Point, direction: Point): Vector3 {
    const at = new Vector3(...from);
    const step = new Vector3(...direction).normalize();
    for (let i = 0; i < 40; i++) {
      const d = this.distance(at.x, at.y, at.z);
      if (d > -0.0005) break;
      at.addScaledVector(step, Math.max(0.0005, -d * 0.8));
    }
    return this.settle(at);
  }

  /** The skin around a point, for pressing flat shapes onto it: x runs along `forward`, y to its left seen from outside. */
  patch(center: Vector3, forward: Point): Surface {
    const normal = this.normal(center);
    const along = new Vector3(...forward);
    along.addScaledVector(normal, -along.dot(normal)).normalize();
    const across = normal.clone().cross(along);
    return (x, y) => {
      const at = this.settle(center.clone().addScaledVector(along, x).addScaledVector(across, y));
      return { at, normal: this.normal(at) };
    };
  }

  /** Covers the clay with triangles: one point per grid cell that the skin crosses, pulled exactly onto the skin. */
  skin(grid: readonly [Lines, Lines, Lines], tint?: Tint, fold = 0.05): BufferGeometry {
    const size = grid.map((axis) => axis.length);
    const stride = [1, size[0], size[0] * size[1]];
    const values = new Float32Array(size[0] * size[1] * size[2]);
    let n = 0;
    for (const z of grid[2]) for (const y of grid[1]) for (const x of grid[0]) values[n++] = this.distance(x, y, z);

    const position: number[] = [];
    const normals: number[] = [];
    const colors: number[] = [];
    const index: number[] = [];
    const pointOf = new Int32Array(values.length).fill(-1);
    const cell = [0, 0, 0];
    for (cell[2] = 0; cell[2] < size[2] - 1; cell[2]++) {
      for (cell[1] = 0; cell[1] < size[1] - 1; cell[1]++) {
        for (cell[0] = 0; cell[0] < size[0] - 1; cell[0]++) {
          const id = cell[0] + cell[1] * stride[1] + cell[2] * stride[2];
          const at = crossing(grid, cell, id, stride, values);
          if (!at) continue;
          this.settle(at);
          const normal = this.normal(at);
          const color = this.colorAt(at, normal, fold);
          tint?.(color, at, normal);
          pointOf[id] = position.length / 3;
          position.push(at.x, at.y, at.z);
          normals.push(normal.x, normal.y, normal.z);
          colors.push(color.r, color.g, color.b);
          for (let axis = 0; axis < 3; axis++) {
            const inside = values[id] < 0;
            const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
            if (inside === values[id + stride[axis]] < 0 || !cell[u] || !cell[v]) continue;
            const ring = [id - stride[u] - stride[v], id - stride[v], id, id - stride[u]].map((k) => pointOf[k]);
            const [a, b, c, d] = inside ? ring : ring.reverse();
            index.push(a, b, c, a, c, d);
          }
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new Float32BufferAttribute(normals, 3));
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    g.setIndex(index);
    return g;
  }

  private lump(distance: Lump['distance'], color: string, melt: number): this {
    this.lumps.push({ distance, melt, color: new Color(color), dug: false });
    return this;
  }

  /** Mixed colour of the lumps, darker where the skin around the point closes in. */
  private colorAt(at: Vector3, normal: Vector3, fold: number): Color {
    let d = Infinity;
    for (const lump of this.lumps) {
      const next = blend(d, lump, lump.distance(at.x, at.y, at.z));
      if (d === Infinity) this.mixed.copy(lump.color);
      else this.mixed.lerp(lump.color, next.share);
      d = next.d;
    }
    let closed = 0;
    for (const reach of [1, 2.5, 5]) {
      const out = at.clone().addScaledVector(normal, reach * fold);
      closed += Math.max(0, 1 - this.distance(out.x, out.y, out.z) / (reach * fold)) / 3;
    }
    return this.mixed.clone().multiplyScalar(1 - 0.65 * Math.min(1, closed));
  }
}

function eggDistance([cx, cy, cz]: Point, [rx, ry, rz]: Point, tilt: number): Lump['distance'] {
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  return (x, y, z) => {
    const dy = y - cy;
    const dz = z - cz;
    const px = (x - cx) / rx;
    const py = (dy * cos + dz * sin) / ry;
    const pz = (dz * cos - dy * sin) / rz;
    const k = Math.hypot(px, py, pz);
    const slope = Math.hypot(px / rx, py / ry, pz / rz);
    return slope < 1e-6 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / slope;
  };
}

/** Joins one more lump; `share` is how much of the skin there belongs to it. */
function blend(d: number, { melt, dug }: Lump, other: number): { d: number; share: number } {
  if (d === Infinity) return { d: other, share: 1 };
  const b = dug ? -other : other;
  const share = MathUtils.clamp(0.5 + ((dug ? b - d : d - b) * 0.5) / melt, 0, 1);
  const bump = melt * share * (1 - share);
  return { d: MathUtils.lerp(d, b, share) + (dug ? bump : -bump), share };
}

/** Middle of the places where the skin crosses the edges of a grid cell. */
function crossing(
  grid: readonly [Lines, Lines, Lines],
  cell: readonly number[],
  id: number,
  stride: readonly number[],
  values: Float32Array
): Vector3 | null {
  const sum = [0, 0, 0];
  let count = 0;
  for (let axis = 0; axis < 3; axis++) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    for (let corner = 0; corner < 4; corner++) {
      const [du, dv] = [corner & 1, corner >> 1];
      const from = id + du * stride[u] + dv * stride[v];
      const a = values[from];
      const b = values[from + stride[axis]];
      if (a < 0 === b < 0) continue;
      const t = a / (a - b);
      sum[axis] += MathUtils.lerp(grid[axis][cell[axis]], grid[axis][cell[axis] + 1], t);
      sum[u] += grid[u][cell[u] + du];
      sum[v] += grid[v][cell[v] + dv];
      count++;
    }
  }
  return count ? new Vector3(sum[0] / count, sum[1] / count, sum[2] / count) : null;
}
